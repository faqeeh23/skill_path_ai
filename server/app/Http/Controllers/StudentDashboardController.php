<?php

namespace App\Http\Controllers;

use App\Models\CareerGoal;
use App\Models\Quiz;
use App\Models\Skill;
use App\Exceptions\BillingDenied;
use App\Services\Billing\EntitlementService;
use App\Services\Billing\SubscriptionService;
use App\Services\Learning\CurriculumCoverageService;
use App\Services\Learning\EnrollmentCompletionService;
use App\Services\Learning\LearnerJourney;
use App\Services\Learning\LearningWork;
use App\Services\Learning\MasteryService;
use App\Services\Learning\PersonalizedPathService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StudentDashboardController extends Controller
{
    public function __invoke(Request $request, SubscriptionService $subscriptions): JsonResponse
    {
        $student = $request->user();
        abort_unless($student->role === 'student', 403);
        if ($subscriptions->requiresPlanSelection($student, $subscriptions->plan($student))) {
            throw new BillingDenied('plan_selection_required', 'Choose a learning plan before opening your dashboard.');
        }

        $enrollment = $student->enrollments()->where('status', 'active')->with([
            'path:id,career_goal_id,title,slug,description',
            'path.careerGoal:'.CareerGoal::SUMMARY_COLUMNS,
            'path.skills:id,parent_id,name,slug,icon_url,catalog_key',
            'project:id,enrollment_id,title,status',
            'user',
        ])->first();

        if (! $enrollment) {
            return response()->json([
                'path' => null,
                'journey' => app(LearnerJourney::class)->for(null),
            ]);
        }

        app(PersonalizedPathService::class)->refresh($enrollment);
        $items = app(LearningWork::class)->items($enrollment);

        $requiredPending = $items->first(fn ($item) => $item->completed_at === null && $item->is_required_work);
        $next = $requiredPending ?? $items->firstWhere('completed_at', null);
        $submissionIds = $enrollment->quizSubmissions()->whereNotNull('submitted_at')->select('quiz_id');
        $checkpoints = Quiz::where(fn ($query) => $query->where('path_id', $enrollment->path_id)->orWhereIn('skill_id', $enrollment->path->skills->pluck('id')))
            ->where(fn ($query) => $query->where('status', 'published')->orWhereIn('id', $submissionIds))
            ->withExists(['submissions as submitted' => fn ($query) => $query
                ->where('enrollment_id', $enrollment->id)->whereNotNull('submitted_at')])
            ->orderBy('id')->get();

        $path = $enrollment->path;
        $technologies = Skill::includingAncestors($path->skills)->whereNull('parent_id')
            ->sortBy('name')->values()->map(fn (Skill $skill) => $skill->only(['id', 'name', 'slug', 'icon_url', 'catalog_key']));
        $requirements = $path->skills()->wherePivot('is_required', true)->whereDoesntHave('children')->get();
        $mastery = $student->skills()->pluck('mastery_score', 'skills.id')->all();
        $gaps = app(MasteryService::class)->gaps($requirements, $mastery);
        $minutes = (int) (($student->learning_preferences['minutes'] ?? 30));
        $daily = [];
        $used = 0;
        foreach ($items->whereNull('completed_at')->where('is_required_work', true) as $item) {
            $duration = $item->lesson->duration_seconds ? (int) ceil($item->lesson->duration_seconds / 60) : null;
            if ($duration === null) {
                continue;
            }
            if ($daily !== [] && $used + $duration > $minutes) {
                break;
            }
            $daily[] = ['id' => $item->lesson_id, 'title' => $item->lesson->title, 'minutes' => $duration];
            $used += $duration;
        }

        return response()->json([
            'path' => $path->withoutRelations()->toArray() + [
                'career_goal' => $path->careerGoal,
                'skills' => $technologies,
            ],
            'lessons' => [
                'total' => $items->count(),
                'completed' => $items->whereNotNull('completed_at')->count(),
                'required_remaining' => $items->whereNull('completed_at')->where('is_required_work', true)->count(),
            ],
            'next_lesson' => $next ? [
                ...$next->lesson->only(['id', 'title', 'description', 'duration_seconds', 'skill_id']),
                'video_url' => app(EntitlementService::class)->lessonStatus($student, $next->lesson)['allowed'] ? $next->lesson->video_playback_url : null,
                'resume_at' => $next->last_position_seconds,
                'reason' => $next->reason,
                'source' => $next->source,
            ] : null,
            'checkpoint' => [
                'total' => $checkpoints->count(),
                'submitted' => $checkpoints->where('submitted', true)->count(),
                'next' => $checkpoints->firstWhere('submitted', false)?->title,
                'next_id' => $checkpoints->firstWhere('submitted', false)?->id,
            ],
            'project' => $enrollment->project,
            'journey' => app(LearnerJourney::class)->for($enrollment),
            'completion' => app(EnrollmentCompletionService::class)->for($enrollment),
            'coverage' => app(CurriculumCoverageService::class)->forPath($path),
            'gaps' => array_map(fn ($gap) => $gap + ['name' => $requirements->firstWhere('id', $gap['skill_id'])?->name], array_slice($gaps, 0, 5)),
            'daily_plan' => [
                'target_minutes' => $minutes,
                'planned_minutes' => $used,
                'lessons' => $daily,
                'purpose' => 'Your study-time preference helps preview remaining lessons with known durations. It does not change mastery, scoring, or which skills are required.',
            ],
        ]);
    }
}
