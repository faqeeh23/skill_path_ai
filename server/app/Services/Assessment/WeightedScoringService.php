<?php

namespace App\Services\Assessment;

use InvalidArgumentException;

class WeightedScoringService
{
    /** Questions and correct options must come from the database, never a client score. */
    public function score(iterable $questions, array $answers): array
    {
        $skills = $wrongBySkill = [];
        $earned = $total = 0;
        foreach ($questions as $question) {
            $points = (int) $question['points'];
            if ($points <= 0) {
                throw new InvalidArgumentException('Question points must be positive.');
            }
            $options = $question['options'];
            $correct = array_filter($options, fn ($option) => $option['is_correct']);
            if (count($correct) !== 1) {
                throw new InvalidArgumentException('A question requires exactly one correct option.');
            }
            $selected = $answers[$question['id']] ?? null;
            if ($selected !== null && ! in_array((int) $selected, array_column($options, 'id'), true)) {
                throw new InvalidArgumentException('Option does not belong to this question.');
            }
            $won = $selected !== null && (int) $selected === (int) reset($correct)['id'] ? $points : 0;
            $earned += $won;
            $total += $points;
            $id = $question['skill_id'];
            if (! $won) {
                $wrongBySkill[$id] = ($wrongBySkill[$id] ?? 0) + 1;
            }
            $skills[$id] ??= ['earned' => 0, 'total' => 0];
            $skills[$id]['earned'] += $won;
            $skills[$id]['total'] += $points;
        }
        if ($total <= 0) {
            throw new InvalidArgumentException('Assessment has no questions.');
        }

        return ['earned' => $earned, 'total' => $total, 'score' => $earned / $total,
            'wrong_by_skill' => $wrongBySkill,
            'skills' => array_map(fn ($row) => $row['earned'] / $row['total'], $skills)];
    }
}
