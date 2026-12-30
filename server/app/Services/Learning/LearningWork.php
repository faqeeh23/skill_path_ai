<?php

namespace App\Services\Learning;

use App\Models\Enrollment;
use Illuminate\Support\Collection;

class LearningWork
{
    public function __construct(private readonly MasteryService $scores) {}

    public function plan(Enrollment $enrollment): array
    {
        $requirements = $enrollment->path->placementSkills()->with('prerequisites:id')->get();
        $evidence = $enrollment->user->skills()->pluck('mastery_score', 'skills.id');
        $mastery = $evidence->all();
        $gaps = $this->scores->gaps($requirements, $mastery);
        $ready = $this->scores->readySkills($requirements, $gaps);
        $eligible = array_values(array_filter($gaps, fn ($gap) => isset($ready[$gap['skill_id']])));
        $rank = array_flip(array_column($eligible, 'skill_id'));
        $items = $this->items($enrollment, $evidence);
        // Older plans may only have explicit assignments, with no skill mapping.
        $legacy = $requirements->isEmpty() && ! $enrollment->path->skills()->exists();
        $queue = $items->whereNull('completed_at')->filter(function ($item) use ($legacy, $ready, $rank) {
            $skill = $item->lesson->skill_id;

            return $legacy || isset($rank[$skill]) || ($item->source === 'remedial' && isset($ready[$skill]));
        })->sortBy(function ($item) use ($rank) {
            $started = $item->last_position_seconds > 0;

            return [
                $item->source === 'remedial' ? 0 : 1,
                $started ? 0 : 1,
                $started ? -($item->last_accessed_at?->timestamp ?? 0) : 0,
                $rank[$item->lesson->skill_id] ?? PHP_INT_MAX,
                $item->sequence, $item->id,
            ];
        })->values();

        return compact('requirements', 'mastery', 'gaps', 'eligible', 'items', 'queue');
    }

    public function items(Enrollment $enrollment, ?Collection $mastery = null): Collection
    {
        $targets = $enrollment->path->skills()->wherePivot('is_required', true)->pluck('target_mastery', 'skills.id');
        $mastery ??= $enrollment->user->skills()->pluck('mastery_score', 'skills.id');

        return $enrollment->visiblePathItems()
            ->with('lesson:id,title,skill_id,difficulty_level,description,duration_seconds,status,processing_status,video_public_id,video_url')
            ->get()->map(function ($item) use ($targets, $mastery) {
                $skill = $item->lesson->skill_id;
                $atTarget = $targets->has($skill) && $mastery->has($skill)
                    && (float) $mastery[$skill] >= (float) $targets[$skill];
                $item->setAttribute('is_required_work', $item->source === 'remedial' || ($targets->has($skill) && ! $atTarget));
                $item->setAttribute('optional_review', $atTarget && $item->source !== 'remedial');

                return $item;
            });
    }
}
