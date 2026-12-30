<?php

namespace App\Http\Controllers;

use App\Models\CareerGoal;
use App\Models\Path;
use App\Services\Learning\CurriculumCoverageService;
use App\Services\Learning\EnrollmentCompletionService;
use App\Services\Learning\LearnerJourney;
use App\Services\Learning\LearningWork;
use App\Services\Learning\PersonalizedPathService;
use App\Services\Learning\PersonalRoadmap;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class StudentPathController extends Controller
{
    public function index(Request $request): array
    {
        $request->validate(['enrollment_id' => 'nullable|integer|min:1']);
        $lessonCounts = [
            'visiblePathItems as lessons_count',
            'visiblePathItems as completed_lessons_count' => fn ($items) => $items->whereNotNull('completed_at'),
        ];
        $enrollments = $request->user()->enrollments()
            ->with('path:id,career_goal_id,title,slug,description,is_active', 'path.careerGoal:'.CareerGoal::SUMMARY_COLUMNS)
            ->withCount($lessonCounts)
            ->orderByDesc('enrolled_at')->orderByDesc('id')->get();
        $active = $enrollments->firstWhere('status', 'active');
        $requestedId = $request->integer('enrollment_id') ?: null;
        $focus = $requestedId
            ? $enrollments->firstWhere('id', $requestedId)
            : ($active ?? $enrollments->first());
        abort_if($requestedId && ! $focus, 404);
        if ($active && app(PersonalizedPathService::class)->refresh($active)) {
            $active->loadCount($lessonCounts);
        }
        $plan = null;
        $items = collect();
        if ($focus) {
            $plan = app(LearningWork::class)->plan($focus);
            $plan['completion'] = app(EnrollmentCompletionService::class)->for($focus, $plan);
            $plan['coverage'] = app(CurriculumCoverageService::class)->forPath($focus->path);
            $items = $plan['items']->filter(fn ($item) => $item->lesson->readyForPlayback())
                ->map(fn ($item) => $item->only(['id', 'lesson_id', 'completed_at', 'reason', 'source', 'sequence']) + [
                    'lesson' => $item->lesson->only(['id', 'title', 'description', 'duration_seconds', 'status', 'skill_id', 'difficulty_level']),
                ])->values();
        }
        $contentUnavailable = $focus && $items->isEmpty();

        return [
            'enrollments' => $enrollments,
            'focus_enrollment_id' => $focus?->id,
            'content_unavailable' => $contentUnavailable,
            'journey' => app(LearnerJourney::class)->for($active, $focus === $active ? $plan : null),
            'completion' => $plan['completion'] ?? null,
            'coverage' => $plan['coverage'] ?? null,
            'lessons' => $items,
            'roadmap' => $focus ? app(PersonalRoadmap::class)->for($focus, $plan) : [],
        ];
    }

    public function activate(Request $request, Path $path, PersonalizedPathService $plans): Response
    {
        $student = $request->user();

        $student->getConnection()->transaction(function () use ($student, $path, $plans) {
            $student->newQuery()->lockForUpdate()->findOrFail($student->id);
            $available = Path::query()->availableToLearners()->lockForUpdate()->findOrFail($path->id);

            // The student row lock serializes first selections, including requests from two tabs.
            $selected = $student->enrollments()->orderByRaw("CASE WHEN status = 'active' THEN 0 ELSE 1 END")
                ->latest('enrolled_at')->latest('id')->lockForUpdate()->first();
            if ($selected && $selected->path_id !== $available->id) {
                abort(response()->json([
                    'reason' => 'path_already_selected',
                    'message' => 'You already chose a learning path. You cannot switch to another path.',
                ], 409));
            }
            $enrollment = $selected ?? $student->enrollments()->create(['path_id' => $available->id, 'status' => 'active']);
            if ($enrollment->status === 'paused') {
                $enrollment->update(['status' => 'active']);
            }
            $plans->generate($enrollment);
        }, 3);

        return response()->noContent();
    }
}
