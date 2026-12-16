<?php

namespace App\Http\Controllers;

use App\Models\CareerGoal;
use App\Models\Path;
use App\Services\Learning\CurriculumCoverageService;
use App\Services\Learning\EnrollmentCompletionService;
use App\Services\Learning\LearnerJourney;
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
            : $active;
        abort_if($requestedId && ! $focus, 404);
        if ($active && app(PersonalizedPathService::class)->refresh($active)) {
            $active->loadCount($lessonCounts);
        }
        $items = $focus?->visiblePathItems()
            ->with('lesson:id,title,description,duration_seconds,status,skill_id,difficulty_level')
            ->get(['id', 'lesson_id', 'completed_at', 'reason', 'source', 'sequence']) ?? collect();
        $contentUnavailable = $focus && $items->isEmpty();

        return [
            'enrollments' => $enrollments,
            'focus_enrollment_id' => $focus?->id,
            'content_unavailable' => $contentUnavailable,
            'journey' => app(LearnerJourney::class)->for($active),
            'completion' => $focus ? app(EnrollmentCompletionService::class)->for($focus) : null,
            'coverage' => $focus ? app(CurriculumCoverageService::class)->forPath($focus->path) : null,
            'lessons' => $items,
            'roadmap' => $focus ? app(PersonalRoadmap::class)->for($focus) : [],
        ];
    }

    public function activate(Request $request, Path $path): Response
    {
        $student = $request->user();

        $student->getConnection()->transaction(function () use ($student, $path) {
            $student->newQuery()->lockForUpdate()->findOrFail($student->id);
            $available = Path::query()->availableToLearners()->lockForUpdate()->findOrFail($path->id);

            $student->enrollments()->where('status', 'active')
                ->where('path_id', '<>', $available->id)->update(['status' => 'paused']);
            $enrollment = $student->enrollments()->updateOrCreate(['path_id' => $available->id], ['status' => 'active']);
            if (app(LearnerJourney::class)->canGeneratePlan($enrollment->load('path', 'user'))) {
                app(PersonalizedPathService::class)->generate($enrollment);
            }
        }, 3);

        return response()->noContent();
    }
}
