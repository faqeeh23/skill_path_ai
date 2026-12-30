<?php

namespace App\Http\Controllers;

use App\Models\CareerGoal;
use App\Models\Lesson;
use App\Models\Path;
use App\Models\Skill;
use App\Services\CurriculumCatalog;
use App\Services\Learning\CurriculumCoverageService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class LearningCatalogController extends Controller
{
    public function __construct(private CurriculumCatalog $catalog) {}

    public function goals()
    {
        return CareerGoal::query()->select(explode(',', CareerGoal::SUMMARY_COLUMNS))
            ->whereHas('paths', fn ($paths) => $paths->availableToLearners())
            ->orderBy('name')->orderBy('id')->get();
    }

    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:160'],
            'career_goal_id' => ['nullable', 'integer', 'min:1'],
        ]);

        $paths = $this->publishedPaths()
            ->when($filters['career_goal_id'] ?? null, fn ($paths, $id) => $paths->where('career_goal_id', $id))
            ->when($filters['search'] ?? null, function ($paths, $search) {
                $pattern = "%{$search}%";
                $paths->where(fn ($query) => $query->where('title', 'like', $pattern)
                    ->orWhere('description', 'like', $pattern)
                    ->orWhereHas('careerGoal', fn ($goals) => $goals->where('name', 'like', $pattern))
                    ->orWhereHas('skills', fn ($skills) => $skills->where('name', 'like', $pattern)));
            })
            ->orderBy('title')->orderBy('id')->paginate(12);
        $hierarchy = Skill::includingAncestors($paths->getCollection()->flatMap->skills);
        $coverage = app(CurriculumCoverageService::class)->forPaths($paths->getCollection());

        return $paths->through(fn (Path $path) => $this->present($path, $hierarchy, $coverage[$path->id]));
    }

    public function show(Request $request, string $slug): array
    {
        $path = $this->publishedPaths()->where('slug', $slug)->firstOrFail();

        $curriculum = $path->skills->whereNotNull('pivot.sequence')->sortBy('pivot.sequence')
            ->chunkWhile(fn (Skill $skill, $key, $stage) => $skill->pivot->stage === $stage->last()->pivot->stage)
            ->map(fn ($skills) => [
                'title' => $skills->first()->pivot->stage ?? 'Assigned skills',
                'skills' => $skills->map(fn (Skill $skill) => $skill->only(['id', 'name']) + [
                    'is_required' => $skill->pivot->is_required,
                ])->values(),
            ])->values();

        $result = $this->present($path, Skill::includingAncestors($path->skills)) + ['curriculum' => $curriculum];

        if ($request->boolean('preview')) {
            $readyLessons = Lesson::query()
                ->whereIn('skill_id', $path->skills->modelKeys())
                ->readyForLearning();

            $result['published_video_seconds'] = (int) (clone $readyLessons)->sum('duration_seconds');
            $firstPerSkill = (clone $readyLessons)->selectRaw('MIN(id)')->groupBy('skill_id');
            $result['lesson_previews'] = Lesson::query()->whereIn('id', $firstPerSkill)
                ->get(['id', 'skill_id', 'title', 'description', 'duration_seconds'])
                ->map(fn (Lesson $lesson) => [
                    'skill_id' => $lesson->skill_id,
                    'title' => $lesson->title,
                    'description' => str($lesson->description ?? '')->stripTags()->squish()->limit(220)->toString(),
                    'duration_seconds' => $lesson->duration_seconds,
                ])->values();
        }

        return $result;
    }

    private function publishedPaths(): Builder
    {
        return Path::query()->select('id', 'career_goal_id', 'title', 'slug', 'description', 'thumbnail_url', 'template_slug')
            ->availableToLearners()->with('careerGoal:'.CareerGoal::SUMMARY_COLUMNS, 'skills:id,parent_id,name,slug,icon_url,catalog_key');
    }

    private function present(Path $path, Collection $hierarchy, ?array $coverage = null): array
    {
        $tree = $path->skills->keyBy('id');
        foreach ($path->skills as $skill) {
            while ($skill->parent_id !== null && ! $tree->has($skill->parent_id) && $hierarchy->has($skill->parent_id)) {
                $skill = $hierarchy->get($skill->parent_id);
                $tree->put($skill->id, $skill);
            }
        }

        $presentSkill = fn (Skill $skill) => $skill->only(['id', 'parent_id', 'name', 'slug', 'icon_url', 'catalog_key']);

        return [
            'slug' => $path->slug,
            'coverage' => collect($coverage ?? app(CurriculumCoverageService::class)->forPath($path))->only(['required_leaf_count', 'ready_lesson_outcomes', 'curriculum_ready', 'placement_ready'])->all(),
            'title' => $path->title,
            'description' => $path->description,
            'thumbnail_url' => $path->thumbnail_url,
            'preview_skills' => $path->skills->filter(fn ($skill) => $skill->pivot->sequence !== null)->sortBy('pivot.sequence')->take(4)->values()->map($presentSkill),
            'skill_order' => $path->skills->sortBy([
                fn (Skill $a, Skill $b) => ($a->pivot->sequence ?? PHP_INT_MAX) <=> ($b->pivot->sequence ?? PHP_INT_MAX),
                ['id', 'asc'],
            ])->values()->modelKeys(),
            'technology_keys' => $this->catalog->technologyKeys($path->template_slug),
            'career_goal' => $path->careerGoal,
            'skills' => $path->skills->sortBy('name')->values()->map($presentSkill),
            'skill_tree' => $tree->sortBy('name')->values()->map($presentSkill),
        ];
    }
}
