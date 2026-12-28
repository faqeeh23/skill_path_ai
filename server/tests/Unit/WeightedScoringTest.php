<?php

namespace Tests\Unit;

use App\Services\Assessment\WeightedScoringService;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class WeightedScoringTest extends TestCase
{
    private function question(int $id, int $skill, int $points): array
    {
        return [
            'id' => $id, 'skill_id' => $skill, 'points' => $points,
            'options' => [
                ['id' => $id * 10, 'is_correct' => true],
                ['id' => $id * 10 + 1, 'is_correct' => false],
            ],
        ];
    }

    public function test_points_weight_scores_but_practice_counts_wrong_and_unanswered_questions(): void
    {
        $questions = [$this->question(1, 7, 3), $this->question(2, 7, 1), $this->question(3, 8, 2)];
        $score = (new WeightedScoringService)->score($questions, [1 => '10', 2 => 21]);
        $this->assertSame(0.5, $score['score']);
        $this->assertSame(0.75, $score['skills'][7]);
        $this->assertEquals(0, $score['skills'][8]);
        $this->assertSame([7 => 1, 8 => 1], $score['wrong_by_skill']);
    }

    public function test_answers_must_belong_to_their_snapshot_question(): void
    {
        $this->expectException(InvalidArgumentException::class);
        (new WeightedScoringService)->score([$this->question(1, 7, 1)], [1 => 20]);
    }
}
