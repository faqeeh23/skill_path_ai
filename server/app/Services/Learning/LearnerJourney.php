<?php

namespace App\Services\Learning;

use App\Models\Enrollment;
use App\Models\Quiz;

class LearnerJourney
{
    public function for(?Enrollment $enrollment): array
    {
        if (! $enrollment) {
            return [
                'step' => 'select_path',
                'title' => 'Choose a learning path',
                'detail' => 'Select a career goal and path before any personalized plan is created.',
                'href' => '/dashboard/explore',
            ];
        }

        $requirements = $enrollment->path->skills()->wherePivot('is_required', true)
            ->whereDoesntHave('children')->get();
        $mastery = $enrollment->user->skills()->pluck('mastery_score', 'skills.id')->all();
        $unassessed = $requirements->filter(fn ($skill) => ! array_key_exists($skill->id, $mastery));
        $placementQuiz = $this->placementQuiz($enrollment);

        if ($unassessed->isNotEmpty()) {
            if ($placementQuiz && $placementQuiz->questions()->whereIn('skill_id', $unassessed->pluck('id'))->exists()) {
                return [
                    'step' => 'placement',
                    'title' => 'Take the placement assessment',
                    'detail' => $unassessed->count().' required skills still need evidence. Already measured skills will not be retested.',
                    'href' => '/dashboard/assessment?quiz='.$placementQuiz->id,
                    'quiz_id' => $placementQuiz->id,
                    'unassessed_count' => $unassessed->count(),
                ];
            }

            return [
                'step' => 'missing_placement',
                'title' => 'Placement is not available yet',
                'detail' => 'This path has required skills that have not been assessed, and no published placement assessment exists.',
                'href' => '/dashboard/explore',
                'unassessed_count' => $unassessed->count(),
            ];
        }

        $coverage = app(CurriculumCoverageService::class)->forPath($enrollment->path);
        $items = $enrollment->visiblePathItems()->with('lesson:id,title,skill_id,status')->get();
        $pending = app(LearningWork::class)->items($enrollment)->where('is_required_work', true)->firstWhere('completed_at', null);
        $completion = app(EnrollmentCompletionService::class)->for($enrollment);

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
                'reason' => $reason,
                'completion' => $completion,
            ];
        }

        $gaps = app(MasteryService::class)->gaps($requirements, $mastery);
        $checkpoint = Quiz::where('status', 'published')->whereIn('skill_id', array_column($gaps, 'skill_id'))->orderBy('id')->first();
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

    public function canGeneratePlan(Enrollment $enrollment): bool
    {
        $requirements = $enrollment->path->skills()->wherePivot('is_required', true)
            ->whereDoesntHave('children')->pluck('skills.id');
        if ($requirements->isEmpty()) {
            return false;
        }
        $assessed = $enrollment->user->skills()->whereIn('skills.id', $requirements)->pluck('skills.id');
        if ($assessed->count() === $requirements->count()) {
            return true;
        }

        return false;
    }

    public function placementQuiz(Enrollment $enrollment): ?Quiz
    {
        $known = $enrollment->user->skills()->pluck('skills.id');
        $required = $enrollment->path->skills()->wherePivot('is_required', true)->whereDoesntHave('children')->pluck('skills.id');

        return Quiz::query()
            ->where('path_id', $enrollment->path_id)
            ->where('status', 'published')
            ->whereHas('questions', fn ($questions) => $questions->whereIn('skill_id', $required)->whereNotIn('skill_id', $known))
            ->orderBy('id')
            ->first();
    }
}
