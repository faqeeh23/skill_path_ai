<?php

namespace App\Services\Learning;

use App\Models\Skill;
use Illuminate\Validation\ValidationException;

class AssessableSkill
{
    public static function assertLeaf(int $skillId, string $attribute = 'skill_id'): void
    {
        if (Skill::whereKey($skillId)->whereHas('children')->exists()) {
            throw ValidationException::withMessages([
                $attribute => 'Choose an assessable skill, not a parent category.',
            ]);
        }
    }

    public static function assertLeaves(iterable $skillIds, string $attributePrefix): void
    {
        $ids = collect($skillIds)->filter()->map(fn ($id) => (int) $id)->unique()->values();
        if ($ids->isEmpty()) {
            return;
        }
        $parents = Skill::whereKey($ids->all())->whereHas('children')->pluck('id')->all();
        foreach ($skillIds as $index => $id) {
            if (in_array((int) $id, $parents, true)) {
                throw ValidationException::withMessages([
                    "{$attributePrefix}.{$index}.skill_id" => 'Choose an assessable skill, not a parent category.',
                ]);
            }
        }
    }
}
