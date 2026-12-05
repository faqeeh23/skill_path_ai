<?php

namespace App\Services\Learning;

use App\Models\Enrollment;

class EnrollmentCompletionService
{
    public function for(Enrollment $enrollment): array
    {
        $requirements = $enrollment->path->skills()->wherePivot('is_required', true)
            ->whereDoesntHave('children')->get();
        $mastery = $enrollment->user->skills()->pluck('mastery_score', 'skills.id')->all();
        $gaps = app(MasteryService::class)->gaps($requirements, $mastery);
        $pending = app(LearningWork::class)->items($enrollment)->whereNull('completed_at');
        $pendingRequired = $pending->where('is_required_work', true);
        $pendingRemedial = $pending->where('source', 'remedial');
        $projectApproved = $enrollment->project?->status === 'approved';
        $skillsAtTarget = $requirements->isNotEmpty() && $gaps === [];
        $learningComplete = $pendingRequired->isEmpty();
        $remediationResolved = $pendingRemedial->isEmpty();
        $policyApproved = (bool) config('learning.completion_policy_approved', false);
        $complete = $policyApproved && $requirements->isNotEmpty() && $skillsAtTarget && $learningComplete && $remediationResolved && $projectApproved;

        return [
            'complete' => $complete,
            'policy_approved' => $policyApproved,
            'policy_note' => 'Program completion criteria have not been approved. These are learning evidence indicators, not a completion award.',
            'skills_at_target' => $skillsAtTarget,
            'required_learning_complete' => $learningComplete,
            'remediation_resolved' => $remediationResolved,
            'project_idea_approved' => $projectApproved,
            'certifies_implementation' => false,
            'remaining' => array_values(array_filter([
                $skillsAtTarget ? null : 'Bring every required skill to its target mastery.',
                $learningComplete ? null : 'Finish required lessons and remediation.',
                $remediationResolved ? null : 'Resolve outstanding checkpoint practice.',
                $projectApproved ? null : 'Submit a project idea and receive instructor approval.',
            ])),
        ];
    }
}
