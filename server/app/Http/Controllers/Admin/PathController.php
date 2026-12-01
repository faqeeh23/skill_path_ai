<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Path;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PathController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'career_goal_id' => ['nullable', 'integer'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        return Path::with('careerGoal:id,name', 'skills:id,parent_id,name,icon_url')->withCount('enrollments')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('title', 'like', "%{$search}%"))
            ->when($filters['career_goal_id'] ?? null, fn ($query, $goal) => $query->where('career_goal_id', $goal))
            ->when($request->filled('is_active'), fn ($query) => $query->where('is_active', $request->boolean('is_active')))
            ->orderBy('title')->orderBy('id')->paginate(20);
    }

    public function show(Path $path)
    {
        return $path->load('careerGoal:id,name', 'skills:id,parent_id,name,icon_url', 'projectGuideLesson:id,title')
            ->loadCount(['enrollments', 'enrollments as completed_curricula_count' => fn ($query) => $query
                ->whereHas('pathItems')->whereDoesntHave('pathItems', fn ($items) => $items->whereNull('completed_at'))]);
    }

    public function store(Request $request)
    {
        return response()->json($this->save($request, new Path), 201);
    }

    public function update(Request $request, Path $path)
    {
        return $this->save($request, $path);
    }

    private function save(Request $request, Path $path): Path
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'career_goal_id' => ['required', 'integer', 'exists:career_goals,id'],
            'project_guide_lesson_id' => ['nullable', 'integer', 'exists:lessons,id'],
            'thumbnail_url' => ['nullable', 'url:https', 'max:255', 'regex:~^https://res\.cloudinary\.com/[^/]+/image/upload/~i'],
            'is_active' => ['required', 'boolean'],
            'skills' => ['present', Rule::requiredIf($request->boolean('is_active')), 'array', 'list', 'max:100'],
            'skills.*' => ['required', 'array:id,importance_score,target_mastery'],
            'skills.*.id' => ['required', 'distinct', 'integer', 'exists:skills,id'],
            'skills.*.importance_score' => ['required', 'numeric', 'between:0,1'],
            'skills.*.target_mastery' => ['required', 'numeric', 'between:0,1'],
        ], ['skills.required' => 'Assign at least one skill before making this path available.']);
        $assignments = collect($data['skills'])->mapWithKeys(fn (array $skill) => [
            $skill['id'] => ['importance_score' => $skill['importance_score'], 'target_mastery' => $skill['target_mastery']],
        ])->all();
        unset($data['skills']);

        try {
            $record = $path->getConnection()->transaction(function () use ($path, $data, $assignments) {
                $record = $path->exists ? Path::query()->lockForUpdate()->findOrFail($path->id) : $path;
                if (! $record->exists) {
                    $data['slug'] = Str::slug($data['title']);
                    validator($data, ['slug' => ['required', 'max:255', Rule::unique('paths')]])->validate();
                }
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
}
