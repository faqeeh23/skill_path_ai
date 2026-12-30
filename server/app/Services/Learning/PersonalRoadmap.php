<?php

namespace App\Services\Learning;

use App\Models\Enrollment;
use App\Services\Billing\EntitlementService;

class PersonalRoadmap
{
    public function for(Enrollment $enrollment, array $plan): array
    {
        $skills = $enrollment->path->skills()->whereDoesntHave('children')->with('prerequisites:id,name')
            ->orderByPivot('sequence')->orderBy('skills.id')->get();
        $evidence = collect($plan['mastery']);
        $available = $plan['items']->filter(fn ($item) => $item->lesson->readyForPlayback());
        $statuses = app(EntitlementService::class)->lessonStatuses($enrollment->user, $available->pluck('lesson_id')->all());
        $items = $available->groupBy('lesson.skill_id');

        return $skills->map(function ($skill) use ($evidence, $items, $statuses) {
            $mastery = $evidence->has($skill->id) ? (float) $evidence[$skill->id] : null;
            $target = (float) $skill->pivot->target_mastery;

            return $skill->only(['id', 'name', 'slug', 'catalog_key', 'icon_url']) + [
                'stage' => $skill->pivot->stage ?: 'Learning outcomes',
                'required' => (bool) $skill->pivot->is_required,
                'mastery' => $mastery, 'target' => $target,
                'gap' => $mastery === null ? null : max(0, $target - $mastery),
                'state' => $mastery === null ? 'unassessed' : ($mastery >= $target ? 'mastered' : 'below_target'),
                'prerequisites' => $skill->prerequisites->map->only(['id', 'name'])->all(),
                'lessons' => ($items[$skill->id] ?? collect())->map(fn ($item) => [
                    'id' => $item->lesson_id, 'title' => $item->lesson->title,
                    'difficulty' => $item->lesson->difficulty_level, 'reason' => $item->reason,
                    'source' => $item->source, 'completed_at' => $item->completed_at,
                    'required' => $item->is_required_work,
                    'access' => $statuses[$item->lesson_id], 'optional_review' => $item->optional_review,
                ])->values()->all(),
            ];
        })->all();
    }
}
