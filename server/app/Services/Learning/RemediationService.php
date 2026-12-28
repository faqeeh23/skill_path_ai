<?php

namespace App\Services\Learning;

use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\PathItem;

class RemediationService
{
    public function assign(Enrollment $enrollment, int $skillId, int $submissionId): ?PathItem
    {
        $existing = $enrollment->pathItems()->whereHas('lesson', fn ($q) => $q->where('skill_id', $skillId));
        $alreadyRemedial = (clone $existing)->where('source', 'remedial')->where('trigger_submission_id', $submissionId)->exists();
        if ($alreadyRemedial) {
            return (clone $existing)->where('trigger_submission_id', $submissionId)->first();
        }
        $mastery = $enrollment->user->skills()->where('skills.id', $skillId)->value('mastery_score');
        $alternative = Lesson::where('skill_id', $skillId)->forLearnerLevel($mastery)
            ->whereNotIn('id', (clone $existing)->reorder()->select('lesson_id'))->first();
        if ($alternative) {
            return $enrollment->pathItems()->create([
                'lesson_id' => $alternative->id,
                'sequence' => (int) $enrollment->pathItems()->max('sequence') + 1,
                'source' => 'remedial',
                'reason' => 'Try another explanation after your checkpoint.',
                'trigger_submission_id' => $submissionId,
            ]);
        }
        $item = $existing->whereHas('lesson', fn ($q) => $q->where('status', 'published')->where('processing_status', 'ready'))
            ->orderBy('id')->first();
        if (! $item) {
            return null;
        }
        $item->update([
            'last_position_seconds' => $item->completed_at ? 0 : $item->last_position_seconds,
            'completed_at' => null,
            'source' => 'remedial',
            'reason' => 'Checkpoint evidence suggests more practice.',
            'trigger_submission_id' => $submissionId,
        ]);

        return $item->fresh();
    }
}
