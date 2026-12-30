<?php

namespace App\Services\Assessment;

use App\Models\QuizSubmission;
use App\Models\Skill;
use App\Notifications\LearningUpdate;
use App\Services\Learning\MasteryService;
use App\Services\Learning\RemediationService;
use Illuminate\Support\Facades\DB;

class RecordAssessmentEvidence
{
    public function __construct(
        private readonly MasteryService $mastery,
        private readonly RemediationService $remediation,
    ) {}

    /** Called inside the submission transaction with the learner row locked. */
    public function record(QuizSubmission $attempt, array $skills, array $wrongBySkill): array
    {
        $targets = $attempt->enrollment->path->skills()->wherePivot('is_required', true)
            ->pluck('target_mastery', 'skills.id');
        $skillIds = array_keys($skills);
        $names = Skill::whereKey($skillIds)->pluck('name', 'id');
        $userId = $attempt->enrollment->user_id;
        $previousScores = DB::table('user_skills')->where('user_id', $userId)
            ->whereIn('skill_id', $skillIds)->pluck('mastery_score', 'skill_id');
        $changes = $rows = [];
        foreach ($skills as $skillId => $value) {
            $previous = $previousScores[$skillId] ?? null;
            // user_skills.mastery_score is DECIMAL(5,4). Keep the receipt and
            // prerequisite decisions in sync on MariaDB and SQLite.
            $mastery = round($this->mastery->update($previous === null ? null : (float) $previous, $value), 4);
            $rows[] = ['user_id' => $userId, 'skill_id' => $skillId, 'mastery_score' => $mastery, 'updated_at' => now()];
            $target = $targets[$skillId] ?? null;
            $changes[] = [
                'skill_id' => (int) $skillId,
                'name' => $names[$skillId] ?? null,
                'previous' => $previous === null ? null : (float) $previous,
                'measured' => $value,
                'mastery_after' => $mastery,
                'target' => $target === null ? null : (float) $target,
                'gap_after' => $target === null ? null : max(0, round((float) $target - $mastery, 4)),
            ];
        }

        DB::table('user_skills')->upsert($rows, ['user_id', 'skill_id'], ['mastery_score', 'updated_at']);
        if ($attempt->quiz->path_id !== null) {
            return $changes;
        }

        foreach ($wrongBySkill as $skillId => $wrong) {
            if ($wrong >= 2) {
                $item = $this->remediation->assign($attempt->enrollment, (int) $skillId, $attempt->id);
                if ($item) {
                    $attempt->enrollment->user->notify(new LearningUpdate(
                        'Practice recommendation updated',
                        'Your learning path includes practice based on your latest checkpoint.',
                        '/dashboard/lessons/'.$item->lesson_id
                    ));
                }
            }
        }

        return $changes;
    }
}
