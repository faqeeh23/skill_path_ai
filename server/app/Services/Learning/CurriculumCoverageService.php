<?php

namespace App\Services\Learning;

use App\Models\Lesson;
use App\Models\Path;
use App\Models\QuizQuestion;
use Illuminate\Support\Collection;

class CurriculumCoverageService
{
    public function forPath(Path $path): array
    {
        $required = $path->skills()->wherePivot('is_required', true)
            ->with('children:id,parent_id')
            ->orderByPivot('sequence')->orderBy('skills.id')->get();

        $parents = $required->filter(fn ($skill) => $skill->children->isNotEmpty())
            ->values()->map(fn ($skill) => $skill->only(['id', 'name']));
        $leaves = $required->filter(fn ($skill) => $skill->children->isEmpty())->values();
        $leafIds = $leaves->pluck('id');

        $readyLessons = $leafIds->isEmpty() ? collect() : Lesson::query()
            ->whereIn('skill_id', $leafIds)
            ->where('status', 'published')
            ->where('processing_status', 'ready')
            ->selectRaw('skill_id, COUNT(*) as total')
            ->groupBy('skill_id')
            ->pluck('total', 'skill_id');

        $assessed = $leafIds->isEmpty() ? collect() : QuizQuestion::query()
            ->whereIn('skill_id', $leafIds)
            ->whereHas('quiz', fn ($quiz) => $quiz->where('status', 'published')->where('path_id', $path->id))
            ->distinct()
            ->pluck('skill_id');

        $publishedReadyVideos = Lesson::query()
            ->whereIn('skill_id', $required->pluck('id'))
            ->where('status', 'published')
            ->where('processing_status', 'ready')
            ->count();

        $outcomes = $leaves->map(function ($skill) use ($readyLessons, $assessed) {
            $lessons = (int) ($readyLessons[$skill->id] ?? 0);

            return [
                'id' => $skill->id,
                'name' => $skill->name,
                'sequence' => $skill->pivot->sequence,
                'ready_lessons' => $lessons,
                'has_assessment' => $assessed->contains($skill->id),
                'ready' => $lessons > 0,
            ];
        });

        $missingLessons = $outcomes->where('ready', false)->values();
        $missingAssessments = $outcomes->where('has_assessment', false)->values();

        return [
            'path_id' => $path->id,
            'required_leaf_count' => $leaves->count(),
            'parent_assignments' => $parents,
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
        return $paths->map(fn (Path $path) => [
            'id' => $path->id,
            'title' => $path->title,
            'slug' => $path->slug,
        ] + $this->forPath($path))->values()->all();
    }
}
