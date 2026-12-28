<?php

namespace App\Services\Learning;

use App\Models\Enrollment;
use App\Models\Quiz;

class LearnerJourney
{
    public function __construct(
        private readonly LearningWork $work,
        private readonly CurriculumCoverageService $coverage,
        private readonly EnrollmentCompletionService $completion,
    ) {}

    public function for(?Enrollment $enrollment, ?array $plan = null): array
    {
        if (! $enrollment) {
            return [
                'step' => 'select_path',
                'title' => 'Choose a learning path',
                'detail' => 'Select a career goal and path before any personalized plan is created.',
                'href' => '/dashboard/explore',
            ];
        }

        $placementId = $enrollment->completedPlacementId();
        $plan ??= $this->work->plan($enrollment);
        $step = $this->nextStep($enrollment, $placementId !== null, $plan);

        return [
            'placement_completed' => $placementId !== null,
            'placement_attempt_id' => $placementId,
            'resume_href' => $this->resumeHref($enrollment, $plan, $step, $placementId !== null),
        ] + $step;
    }

    private function resumeHref(Enrollment $enrollment, array $plan, array $step, bool $placed): ?string
    {
        // Resume the existing timed attempt, never start a new timer on a GET.
        $attempts = $enrollment->quizSubmissions()->whereNull('submitted_at')
            ->whereNotNull('started_at')->whereNotNull('question_snapshot')
            ->with('quiz:id,path_id,time_limit_minutes')->latest('started_at')->latest('id')
            ->get(['id', 'quiz_id', 'started_at']);
        foreach ($attempts as $attempt) {
            if ($attempt->quiz && ! ($placed && $attempt->quiz->path_id)
                && ! $attempt->expired()) {
                return '/dashboard/assessment?attempt='.$attempt->id;
            }
        }

        // Resume the last eligible work even when the next recommendation is remediation.
        // Explicit legacy assignments outside the current curriculum remain accessible.
        $legacy = $plan['items']->whereNull('completed_at')
            ->whereNotIn('lesson.skill_id', $plan['requirements']->pluck('id'));
        $assigned = $plan['queue']->concat($legacy)
            ->filter(fn ($item) => ! $item->optional_review && ($item->last_accessed_at || $item->last_position_seconds > 0))
            ->sortByDesc('last_accessed_at')->first();
        if ($assigned) {
            return '/dashboard/lessons/'.$assigned->lesson_id;
        }
        if (isset($step['lesson_id']) || isset($step['quiz_id']) || in_array($step['step'], ['complete', 'project'], true)) {
            return $step['href'];
        }

        $fallback = $legacy->first(fn ($item) => ! $item->optional_review);
        if ($fallback) {
            return '/dashboard/lessons/'.$fallback->lesson_id;
        }
        // A manually completed lesson may still have unwatched video. Preserve completion.
        $partial = $plan['items']->whereNotNull('completed_at')->filter(fn ($item) => $item->lesson->status === 'published'
            && $item->lesson->processing_status === 'ready' && ! $item->optional_review && $item->last_position_seconds > 0
            && $item->last_position_seconds < $item->lesson->duration_seconds)->sortByDesc('last_accessed_at')->first();

        return $partial ? '/dashboard/lessons/'.$partial->lesson_id.'?resume=1' : null;
    }

    private function nextStep(Enrollment $enrollment, bool $placed, array $plan): array
    {
        $requirements = $plan['requirements'];
        $mastery = $plan['mastery'];
        $unassessed = $requirements->filter(fn ($skill) => ! array_key_exists($skill->id, $mastery));
        if (! $placed && $unassessed->isNotEmpty()) {
            $placementQuiz = $this->placementQuiz($enrollment);
            if ($placementQuiz) {
                return [
                    'step' => 'placement',
                    'title' => 'Take the placement assessment',
                    'detail' => 'Complete one placement assessment to start your personalized lessons.',
                    'href' => '/dashboard/assessment?quiz='.$placementQuiz->id,
                    'quiz_id' => $placementQuiz->id,
                    'unassessed_count' => $unassessed->count(),
                ];
            }

            return [
                'step' => 'missing_placement',
                'title' => 'Placement is not available yet',
                'detail' => 'No published placement assessment covers your remaining required skills yet.',
                'href' => '/dashboard/assessment',
                'unassessed_count' => $unassessed->count(),
            ];
        }

        $coverage = $plan['coverage'] ?? $this->coverage->forPath($enrollment->path);
        $items = $plan['items'];
        $pending = $plan['queue']->first();
        $completion = $plan['completion'] ?? $this->completion->for($enrollment, $plan);

        if ($items->isEmpty() && ! $completion['skills_at_target'] && ! $coverage['curriculum_ready']) {
            return [
                'step' => 'missing_curriculum',
                'title' => 'Lessons are not ready for this path',
                'detail' => 'Your placement evidence is saved. Published, ready lessons for the required skills are not available yet.',
                'href' => '/dashboard/path',
                'coverage' => $coverage,
            ];
        }

        if ($completion['complete']) {
            return [
                'step' => 'complete',
                'title' => 'Learning path complete',
                'detail' => 'Required skills, learning work, remediation, and instructor idea approval are all in place. This does not certify implemented code.',
                'href' => '/dashboard/progress',
                'completion' => $completion,
            ];
        }

        if ($completion['skills_at_target'] && $completion['required_learning_complete'] && $completion['remediation_resolved']) {
            return [
                'step' => 'project',
                'title' => 'Propose a project idea',
                'detail' => 'Required skills meet their targets. Submit or revise a project idea for instructor review. Approval is not a code evaluation.',
                'href' => '/dashboard/projects',
                'completion' => $completion,
            ];
        }

        if ($pending) {
            $reason = $pending->reason ?: 'This lesson was selected from your current skill evidence.';

            return [
                'step' => 'learning',
                'title' => $pending->source === 'remedial' ? 'Practice from your last checkpoint' : 'Continue learning',
                'detail' => $reason,
                'href' => '/dashboard/lessons/'.$pending->lesson_id,
                'lesson_id' => $pending->lesson_id,
                'lesson_title' => $pending->lesson->title,
                'lesson_source' => $pending->source,
                'reason' => $reason,
                'completion' => $completion,
            ];
        }

        $rank = array_flip(array_column($plan['eligible'], 'skill_id'));
        $checkpoint = Quiz::where('status', 'published')->whereNull('path_id')->whereIn('skill_id', array_keys($rank))
            ->whereHas('questions')->select('id', 'skill_id', 'max_attempts')
            ->withCount(['submissions as attempts_used' => fn ($query) => $query->where('enrollment_id', $enrollment->id)])
            ->with(['submissions' => fn ($query) => $query->where('enrollment_id', $enrollment->id)
                ->whereNull('submitted_at')->with('quiz:id,time_limit_minutes')])
            ->orderBy('id')->get()->sortBy(fn ($quiz) => $rank[$quiz->skill_id])
            ->first(fn ($quiz) => ! $quiz->max_attempts || $quiz->attempts_used < $quiz->max_attempts
                || $quiz->submissions->contains(fn ($attempt) => $attempt->resumable()));
        if ($checkpoint) {
            return ['step' => 'checkpoint', 'title' => 'Check your latest understanding',
                'detail' => 'Your required lessons are complete, but assessment evidence is still below the target. A checkpoint can update that evidence.',
                'href' => '/dashboard/assessment?quiz='.$checkpoint->id, 'quiz_id' => $checkpoint->id];
        }

        return [
            'step' => 'learning',
            'title' => 'Review your progress',
            'detail' => 'No required lesson is waiting. Check skills, assessments, or your project idea.',
            'href' => '/dashboard/skills',
            'completion' => $completion,
        ];
    }

    public function placementQuiz(Enrollment $enrollment): ?Quiz
    {
        $pending = $enrollment->pendingPlacement();
        if ($pending?->resumable()) {
            return $pending->quiz;
        }

        $known = $enrollment->user->skills()->pluck('skills.id');
        $required = $enrollment->path->placementSkills()->reorder()->pluck('skills.id');

        return Quiz::query()
            ->where('path_id', $enrollment->path_id)
            ->where('status', 'published')
            ->whereHas('questions', fn ($questions) => $questions->whereIn('skill_id', $required)->whereNotIn('skill_id', $known))
            ->orderBy('id')
            ->first();
    }
}
