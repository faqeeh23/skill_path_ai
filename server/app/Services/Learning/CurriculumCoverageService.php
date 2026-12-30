<?php

namespace App\Services\Learning;

use App\Models\Lesson;
use App\Models\Path;
use App\Models\QuizQuestion;
use App\Models\Skill;
use Illuminate\Database\Eloquent\Collection as ModelCollection;
use Illuminate\Support\Collection;

class CurriculumCoverageService
{
    public function forPath(Path $path): array
    {
        return $this->forPaths(collect([$path]))[$path->id];
    }

    /** Batch page-wide evidence by skill, keeping placement evidence specific to each path. */
    public function forPaths(Collection $paths): Collection
    {
        $models = new ModelCollection($paths->map(fn (Path $path) => clone $path)->all());
        $models->loadMissing('skills:id,name');
        $requirements = $models->mapWithKeys(fn (Path $path) => [
            $path->id => $path->skills->where('pivot.is_required', true)
                ->sortBy([['pivot.sequence', 'asc'], ['id', 'asc']]),
        ]);
        $ids = $requirements->collapse()->pluck('id')->unique();
        $parents = Skill::whereIn('parent_id', $ids)->distinct()->pluck('parent_id')->flip();

        $readyLessons = Lesson::query()
            ->whereIn('skill_id', $ids)
            ->readyForLearning()
            ->selectRaw('skill_id, COUNT(*) as total')
            ->groupBy('skill_id')
            ->pluck('total', 'skill_id');

        $assessments = QuizQuestion::query()
            ->join('quizzes', 'quizzes.id', '=', 'quiz_questions.quiz_id')
            ->whereIn('quizzes.path_id', $requirements->keys())
            ->where('quizzes.status', 'published')
            ->distinct()->toBase()->get(['quizzes.path_id', 'quiz_questions.skill_id'])
            ->groupBy('path_id');

        return $requirements->map(fn ($required, $pathId) => $this->coverage(
            $pathId, $required, $parents, $readyLessons,
            $assessments->get($pathId, collect())->pluck('skill_id')->flip()
        ));
    }

    private function coverage(int $pathId, Collection $required, Collection $parentIds, Collection $readyLessons, Collection $assessed): array
    {
        [$parents, $leaves] = $required->partition(fn ($skill) => $parentIds->has($skill->id));
        $publishedReadyVideos = $required->sum(fn ($skill) => (int) ($readyLessons[$skill->id] ?? 0));

        $outcomes = $leaves->map(function ($skill) use ($readyLessons, $assessed) {
            $lessons = (int) ($readyLessons[$skill->id] ?? 0);

            return [
                'id' => $skill->id,
                'name' => $skill->name,
                'sequence' => $skill->pivot->sequence,
                'ready_lessons' => $lessons,
                'has_assessment' => $assessed->has($skill->id),
                'ready' => $lessons > 0,
            ];
        });

        $missingLessons = $outcomes->where('ready', false)->values();
        $missingAssessments = $outcomes->where('has_assessment', false)->values();

        return [
            'path_id' => $pathId,
            'required_leaf_count' => $leaves->count(),
            'parent_assignments' => $parents->values()->map(fn ($skill) => $skill->only(['id', 'name'])),
            'ready_lesson_outcomes' => $outcomes->where('ready', true)->count(),
            'assessed_outcomes' => $outcomes->where('has_assessment', true)->count(),
            'published_ready_videos' => $publishedReadyVideos,
            'curriculum_ready' => $leaves->isNotEmpty() && $parents->isEmpty() && $missingLessons->isEmpty(),
            'placement_ready' => $leaves->isNotEmpty() && $parents->isEmpty() && $missingAssessments->isEmpty(),
            'missing_lessons' => $missingLessons,
            'missing_assessments' => $missingAssessments,
            'outcomes' => $outcomes->values(),
        ];
    }

    public function summarize(Collection $paths): array
    {
        $coverage = $this->forPaths($paths);

        return $paths->map(fn (Path $path) => [
            'id' => $path->id,
            'title' => $path->title,
            'slug' => $path->slug,
        ] + $coverage[$path->id])->values()->all();
    }
}
