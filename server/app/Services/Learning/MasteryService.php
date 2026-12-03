<?php

namespace App\Services\Learning;

use InvalidArgumentException;

class MasteryService
{
    public function update(?float $previous, float $score, float $alpha = 0.3): float
    {
        foreach ([$score, $alpha, $previous ?? 0] as $value) {
            if (! is_finite($value) || $value < 0 || $value > 1) {
                throw new InvalidArgumentException('Mastery values must be between zero and one.');
            }
        }

        return $previous === null ? $score : (1 - $alpha) * $previous + $alpha * $score;
    }

    public function gaps(iterable $requirements, array $mastery): array
    {
        $gaps = [];
        foreach ($requirements as $skill) {
            $known = array_key_exists($skill->id, $mastery);
            $score = $known ? (float) $mastery[$skill->id] : null;
            $gap = max(0, (float) $skill->pivot->target_mastery - ($score ?? 0));
            if ($gap > 0) {
                $gaps[] = ['skill_id' => $skill->id, 'mastery' => $score, 'gap' => $gap,
                    'priority' => $gap * (float) $skill->pivot->importance_score, 'assessed' => $known];
            }
        }
        usort($gaps, fn ($a, $b) => ($b['priority'] <=> $a['priority']) ?: ($a['skill_id'] <=> $b['skill_id']));

        return $gaps;
    }
}
