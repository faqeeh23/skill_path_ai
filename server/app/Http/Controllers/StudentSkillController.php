<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class StudentSkillController extends Controller
{
    public function __invoke(Request $request): array
    {
        $student = $request->user();
        $enrollment = $student->enrollments()->where('status', 'active')->with('path:id,career_goal_id,title', 'path.careerGoal:id,name')->first();
        $evidence = $student->skills()->get(['skills.id', 'skills.name', 'skills.slug', 'skills.icon_url'])->keyBy('id');
        $assigned = $enrollment?->path->skills()->get(['skills.id', 'skills.name', 'skills.slug', 'skills.icon_url']) ->keyBy('id') ?? collect();

        return [
            'path' => $enrollment?->path,
            'skills' => $assigned->concat($evidence->values())->unique('id')->sortBy('name')->values()->map(function ($skill) use ($evidence, $assigned) {
                $mastery = $evidence->get($skill->id)?->pivot;

                return $skill->only(['id', 'name', 'slug', 'icon_url']) + [
                    'mastery_score' => $mastery?->mastery_score,
                    'target_mastery' => $assigned->get($skill->id)?->pivot->target_mastery,
                    'updated_at' => $mastery?->updated_at,
                ];
            }),
        ];
    }
}
