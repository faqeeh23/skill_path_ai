<?php

namespace App\Services\Assessment;

use InvalidArgumentException;

class WeightedScoringService
{
    /** Questions and correct options must come from the database, never a client score. */
    public function score(iterable $questions, array $answers): array
    {
        $skills = [];
        $earned = $total = 0;
        foreach ($questions as $question) {
            $points = (int) $question->points;
            if ($points <= 0) {
                throw new InvalidArgumentException('Question points must be positive.');
            }
            $correct = $question->options->where('is_correct', true);
            if ($correct->count() !== 1) {
                throw new InvalidArgumentException('A question requires exactly one correct option.');
            }
            $selected = $answers[$question->id] ?? null;
            if ($selected !== null && ! $question->options->contains('id', $selected)) {
                throw new InvalidArgumentException('Option does not belong to this question.');
            }
            $won = $selected !== null && (int) $selected === (int) $correct->first()->id ? $points : 0;
            $earned += $won;
            $total += $points;
            $id = $question->skill_id;
            $skills[$id] ??= ['earned' => 0, 'total' => 0];
            $skills[$id]['earned'] += $won;
            $skills[$id]['total'] += $points;
        }
        if ($total <= 0) {
            throw new InvalidArgumentException('Assessment has no questions.');
        }

        return ['earned' => $earned, 'total' => $total, 'score' => $earned / $total,
            'skills' => array_map(fn ($row) => $row['earned'] / $row['total'], $skills)];
    }
}
