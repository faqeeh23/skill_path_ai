<?php

namespace App\Services\Learning;

use App\Models\Enrollment;
use App\Models\Lesson;

class RemediationService
{
    public function assign(Enrollment $enrollment, int $skillId, int $submissionId): bool
    {
        $items = $enrollment->pathItems()->whereHas('lesson', fn ($q) => $q->where('skill_id', $skillId));
        $alternative = Lesson::where('skill_id', $skillId)->where('status', 'published')->where('processing_status', 'ready')
            ->whereNotIn('id', (clone $items)->select('lesson_id'))->orderBy('id')->first();
        if ($alternative) {
            $enrollment->pathItems()->create(['lesson_id' => $alternative->id, 'sequence' => (int) $enrollment->pathItems()->max('sequence') + 1,
                'source' => 'remedial', 'reason' => 'Try another explanation after your checkpoint.', 'trigger_submission_id' => $submissionId]);
            return true;
        }
        return $items->whereHas('lesson', fn ($q) => $q->where('status', 'published')->where('processing_status', 'ready'))
            ->update(['completed_at' => null, 'source' => 'remedial', 'reason' => 'Checkpoint evidence suggests more practice.', 'trigger_submission_id' => $submissionId]) > 0;
    }
}
