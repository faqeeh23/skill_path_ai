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
use App\Services\Learning\PersonalizedPathService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StudentDashboardController extends Controller
{
    public function __construct(
        private readonly PersonalizedPathService $plans,
        private readonly LearningWork $work,
        private readonly EnrollmentCompletionService $completion,
        private readonly CurriculumCoverageService $coverage,
        private readonly LearnerJourney $journeys,
        private readonly EntitlementService $access,
    ) {}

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
                'journey' => $this->journeys->for(null),
            ]);
        }

        $this->plans->refresh($enrollment);
        $plan = $this->work->plan($enrollment);
        $plan['completion'] = $this->completion->for($enrollment, $plan);
        $plan['coverage'] = $this->coverage->forPath($enrollment->path);
        $items = $plan['items'];
        $journey = $this->journeys->for($enrollment, $plan);
        $queue = isset($journey['lesson_id']) ? $plan['queue'] : collect();
        $next = $queue->first();
        $submissionIds = $enrollment->quizSubmissions()->whereNotNull('submitted_at')->select('quiz_id');
        $checkpoints = Quiz::where(fn ($query) => $query->where('path_id', $enrollment->path_id)->orWhereIn('skill_id', $enrollment->path->skills->pluck('id')))
            ->where(fn ($query) => $query->where('status', 'published')->orWhereIn('id', $submissionIds))
            ->withExists(['submissions as submitted' => fn ($query) => $query
                ->where('enrollment_id', $enrollment->id)->whereNotNull('submitted_at')])
            ->orderBy('id')->get();

        $path = $enrollment->path;
        $technologies = Skill::includingAncestors($path->skills)->whereNull('parent_id')
            ->sortBy('name')->values()->map(fn (Skill $skill) => $skill->only(['id', 'name', 'slug', 'icon_url', 'catalog_key']));
        $requirements = $plan['requirements'];
        $gaps = $plan['gaps'];
        $minutes = (int) (($student->learning_preferences['minutes'] ?? 30));
        $daily = [];
        $used = 0;
        foreach ($queue as $item) {
            $seconds = $item->lesson->duration_seconds;
            $duration = $seconds ? max(1, (int) ceil(($seconds - $item->last_position_seconds) / 60)) : null;
            if ($duration === null) {
                $daily[] = ['id' => $item->lesson_id, 'title' => $item->lesson->title, 'minutes' => null];
                break;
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
                'video_url' => $this->access->lessonStatus($student, $next->lesson)['allowed'] ? $next->lesson->video_playback_url : null,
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
            'journey' => $journey,
            'completion' => $plan['completion'],
            'coverage' => $plan['coverage'],
            'gaps' => array_map(fn ($gap) => $gap + ['name' => $requirements->firstWhere('id', $gap['skill_id'])?->name], array_slice($gaps, 0, 5)),
            'daily_plan' => [
                'target_minutes' => $minutes,
                'planned_minutes' => $used,
                'lessons' => $daily,
                'purpose' => 'Lessons follow your current plan. Only known remaining durations count toward the preview.',
            ],
        ]);
    }
}
