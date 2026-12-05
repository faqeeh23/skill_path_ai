<?php

namespace App\Services\Learning;

use App\Models\Enrollment;
use Illuminate\Support\Collection;

class LearningWork
{
    public function items(Enrollment $enrollment): Collection
    {
        $targets = $enrollment->path->skills()->wherePivot('is_required', true)->pluck('target_mastery', 'skills.id');
        $mastery = $enrollment->user->skills()->pluck('mastery_score', 'skills.id');

        return $enrollment->visiblePathItems()->with('lesson')->get()->map(function ($item) use ($targets, $mastery) {
            $skill = $item->lesson->skill_id;
            $atTarget = $targets->has($skill) && $mastery->has($skill)
                && (float) $mastery[$skill] >= (float) $targets[$skill];
            $item->setAttribute('is_required_work', $item->source === 'remedial' || ($targets->has($skill) && ! $atTarget));
            $item->setAttribute('optional_review', $atTarget && $item->source !== 'remedial');

            return $item;
        });
    }
}
