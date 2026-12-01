<?php

namespace App\Http\Controllers;

use App\Models\CareerGoal;
use Illuminate\Http\Request;

class StudentSkillController extends Controller
{
    public function __invoke(Request $request): array
    {
        $student = $request->user();
        $enrollment = $student->enrollments()->where('status', 'active')->with('path:id,career_goal_id,title', 'path.careerGoal:'.CareerGoal::SUMMARY_COLUMNS)->first();
        $evidence = $student->skills()->get(['skills.id', 'skills.name', 'skills.slug', 'skills.icon_url', 'skills.catalog_key'])->keyBy('id');
        $assigned = $enrollment?->path->skills()
            ->orderByRaw('path_skills.sequence IS NULL')->orderBy('path_skills.sequence')->orderBy('skills.name')
            ->get(['skills.id', 'skills.name', 'skills.slug', 'skills.icon_url', 'skills.catalog_key'])->keyBy('id') ?? collect();

        return [
            'path' => $enrollment?->path,
            'skills' => $assigned->concat($evidence->sortBy('name')->values())->unique('id')->values()->map(function ($skill) use ($evidence, $assigned) {
                $mastery = $evidence->get($skill->id)?->pivot;
                $goal = $assigned->get($skill->id)?->pivot;

                return $skill->only(['id', 'name', 'slug', 'icon_url', 'catalog_key']) + [
                    'mastery_score' => $mastery?->mastery_score,
                    'target_mastery' => $goal?->target_mastery,
                    'is_required' => $goal?->is_required,
                    'updated_at' => $mastery?->updated_at,
                ];
            }),
        ];
    }
}
