<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CareerGoal;
use App\Models\Path;
use App\Models\Skill;
use App\Services\CurriculumCatalog;
use App\Services\Learning\CurriculumCoverageService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PathController extends Controller
{
    private const REQUIRED_SKILL_MESSAGE = 'Assign at least one required skill before making this path available.';

    public function __construct(private CurriculumCatalog $catalog) {}

    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'career_goal_id' => ['nullable', 'integer'],
            'skill_id' => ['nullable', 'integer', 'min:1'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $paths = Path::with('careerGoal:'.CareerGoal::SUMMARY_COLUMNS, 'skills:id,parent_id,name,slug,icon_url,catalog_key')->withCount('enrollments')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('title', 'like', "%{$search}%"))
            ->when($filters['career_goal_id'] ?? null, fn ($query, $goal) => $query->where('career_goal_id', $goal))
            ->when($filters['skill_id'] ?? null, fn ($query, $skill) => $query->whereHas('skills', fn ($skills) => $skills->whereKey($skill)))
            ->when($request->filled('is_active'), fn ($query) => $query->where('is_active', $request->boolean('is_active')))
            ->orderBy('title')->orderBy('id')->paginate(20);
        $coverage = app(CurriculumCoverageService::class)->forPaths($paths->getCollection());

        return $paths->through(fn (Path $path) => $this->present($path, $coverage[$path->id]));
    }

    public function templates(): array
    {
        return $this->catalog->templates();
    }

    public function show(Path $path): array
    {
        $path->load([
            'careerGoal:'.CareerGoal::SUMMARY_COLUMNS,
            'skills' => fn ($skills) => $skills->select('skills.id', 'parent_id', 'name', 'skills.slug', 'icon_url', 'skills.catalog_key')
                ->orderBy('path_skills.sequence')->orderBy('skills.id'),
            'projectGuideLesson:id,title',
        ])
            ->loadCount(['enrollments', 'enrollments as completed_curricula_count' => fn ($query) => $query
                ->whereHas('pathItems')->whereDoesntHave('pathItems', fn ($items) => $items->whereNull('completed_at'))]);

        return $this->present($path);
    }

    private function present(Path $path, ?array $coverage = null): array
    {
        return $path->toArray() + ['technology_keys' => $this->catalog->technologyKeys($path->template_slug), 'coverage' => $coverage ?? app(CurriculumCoverageService::class)->forPath($path)];
    }

    public function store(Request $request)
    {
        return response()->json($this->save($request, new Path), 201);
    }

    public function update(Request $request, Path $path)
    {
        return $this->save($request, $path);
    }

    private function save(Request $request, Path $path): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'career_goal_id' => ['required', 'integer', 'exists:career_goals,id'],
            'project_guide_lesson_id' => ['nullable', 'integer', 'exists:lessons,id'],
            'thumbnail_url' => ['nullable', 'url:https', 'max:255', 'regex:~^https://res\.cloudinary\.com/[^/]+/image/upload/~i'],
            'is_active' => ['required', 'boolean'],
            'template_slug' => ['nullable', 'string', 'max:255'],
            'template_version' => ['required_with:template_slug', 'nullable', 'integer', 'min:1'],
            'skills' => ['present', Rule::requiredIf($request->boolean('is_active')), 'array', 'list', 'max:300'],
            'skills.*' => ['required', 'array:id,importance_score,target_mastery,stage,is_required'],
            'skills.*.id' => ['required', 'distinct', 'integer'],
            'skills.*.importance_score' => ['required', 'numeric', 'between:0,1'],
            'skills.*.target_mastery' => ['required', 'numeric', 'between:0,1'],
            'skills.*.stage' => ['nullable', 'string', 'max:120'],
            'skills.*.is_required' => ['sometimes', 'boolean'],
        ], ['skills.required' => self::REQUIRED_SKILL_MESSAGE]);
        $assignments = collect($data['skills'])->mapWithKeys(fn (array $skill, int $index) => [
            $skill['id'] => [
                'importance_score' => $skill['importance_score'],
                'target_mastery' => $skill['target_mastery'],
                'sequence' => $index + 1,
                'stage' => $skill['stage'] ?? null,
                'is_required' => (bool) ($skill['is_required'] ?? true),
            ],
        ])->all();
        if ($data['is_active'] && ! collect($assignments)->contains('is_required', true)) {
            throw ValidationException::withMessages(['skills' => self::REQUIRED_SKILL_MESSAGE]);
        }

        $templateSlug = $data['template_slug'] ?? null;
        $templateVersion = (int) ($data['template_version'] ?? 0);
        unset($data['skills'], $data['template_slug'], $data['template_version']);

        try {
            $record = $path->getConnection()->transaction(function () use ($path, $data, $assignments, $templateSlug, $templateVersion) {
                $record = $path->exists ? Path::query()->lockForUpdate()->findOrFail($path->id) : $path;
                if (! $record->exists) {
                    $data['slug'] = Str::slug($data['title']);
                    validator($data, ['slug' => ['required', 'max:255', Rule::unique('paths')]])->validate();
                    if ($templateSlug !== null) {
                        $this->validateTemplate($templateSlug, $templateVersion, (int) $data['career_goal_id']);
                        $data['template_slug'] = $templateSlug;
                        $data['template_version'] = $templateVersion;
                    }
                }

                if ($record->template_slug !== null && (int) $record->career_goal_id !== (int) $data['career_goal_id']) {
                    throw ValidationException::withMessages(['career_goal_id' => 'A template-based path keeps the career goal of its template.']);
                }

                $this->validateAssignedSkills($record, array_keys($assignments));
                $this->validatePrerequisites($assignments);
                if ($record->exists && $record->quizzes()->where('status', '<>', 'archived')->whereHas('questions',
                    fn ($questions) => $questions->whereNotIn('skill_id', array_keys($assignments)))->exists()) {
                    throw ValidationException::withMessages(['skills' => 'Keep skills used by assessments, or archive those assessments first.']);
                }
                $record->fill($data)->saveOrFail();
                $record->skills()->sync($assignments);

                return $record;
            }, 3);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['title' => 'A learning path with this or a similar title already exists.']);
        }

        return $this->show($record);
    }

    private function validateTemplate(string $slug, int $version, int $careerGoalId): void
    {
        $template = $this->catalog->template($slug);
        if (! $template || $template['curriculum_version'] !== $version) {
            throw ValidationException::withMessages(['template_slug' => 'Reload the form and choose a current learning path template.']);
        }

        if (! CareerGoal::whereKey($careerGoalId)->where('catalog_key', $template['career_goal_slug'])->exists()) {
            throw ValidationException::withMessages(['career_goal_id' => 'Choose a template for this career goal.']);
        }
    }

    private function validateAssignedSkills(Path $path, array $ids): void
    {
        if ($ids === []) {
            return;
        }

        $catalogKeys = Skill::whereKey($ids)->pluck('catalog_key', 'id');
        $errors = [];
        foreach ($ids as $index => $id) {
            if (! $catalogKeys->has($id)) {
                $errors["skills.{$index}.id"] = __('validation.exists', ['attribute' => "skills.{$index}.id"]);
            }
        }
        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        $existingIds = $path->exists ? $path->skills()->pluck('skills.id')->all() : [];
        $addedKeys = $catalogKeys->except($existingIds);
        if ($addedKeys->intersect($this->catalog->groupKeys())->isNotEmpty()) {
            throw ValidationException::withMessages(['skills' => 'Assign individual skills from each catalog group.']);
        }
        $addedParents = Skill::whereKey($addedKeys->keys()->all())->whereHas('children')->exists();
        if ($addedParents) {
            throw ValidationException::withMessages(['skills' => 'Assign assessable skills, not parent categories. Existing parent-linked content is not remapped.']);
        }
    }

    private function validatePrerequisites(array $assignments): void
    {
        $links = DB::table('skill_prerequisites')->whereIn('skill_id', array_keys($assignments))->get();

        foreach ($links as $link) {
            $skill = $assignments[$link->skill_id];
            $prerequisite = $assignments[$link->prerequisite_skill_id] ?? null;
            if ($prerequisite && $prerequisite['sequence'] < $skill['sequence']
                && (! $skill['is_required'] || $prerequisite['is_required'])) {
                continue;
            }

            $names = Skill::whereKey([$link->skill_id, $link->prerequisite_skill_id])->pluck('name', 'id');
            throw ValidationException::withMessages([
                'skills' => "{$names[$link->prerequisite_skill_id]} must come before {$names[$link->skill_id]} and be required if {$names[$link->skill_id]} is required.",
            ]);
        }
    }
}
