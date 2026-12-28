<?php

namespace App\Services\Learning;

use App\Models\Enrollment;

class PlacementPolicy
{
    public function canGeneratePlan(Enrollment $enrollment): bool
    {
        $requirements = $enrollment->path->placementSkills()->reorder()->pluck('skills.id');
        if ($requirements->isEmpty()) {
            return false;
        }
        // A placement samples the path. Untested skills remain unknown, even after the plan opens.
        return $enrollment->completedPlacementId() !== null
            || $enrollment->user->skills()->whereIn('skills.id', $requirements)->count() === $requirements->count();
    }
}
