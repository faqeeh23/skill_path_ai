<?php

namespace App\Services\Learning;

use App\Models\Path;
use Illuminate\Support\Collection;
use RuntimeException;

class ProposalOutcomePolicy
{
    public const POLICY = 'approved_project_outcomes';

    public function skills(Path $path): Collection
    {
        $ids = config('learning.project_outcomes.'.$path->id, []);
        if (! is_array($ids) || $ids === []) {
            throw new RuntimeException('AI suggestions are paused until project-specific outcomes are approved. Your instructor can review this idea.');
        }
        $skills = $path->skills()->wherePivot('is_required', true)->whereDoesntHave('children')
            ->whereIn('skills.id', $ids)->orderByPivot('sequence')->get(['skills.id', 'skills.name']);
        if ($skills->count() !== count(array_unique($ids)) || $skills->count() > 100) {
            throw new RuntimeException('The approved project outcome set must contain at most 100 valid required leaf skills. No outcomes were silently removed.');
        }

        return $skills;
    }
}
