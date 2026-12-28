<?php

namespace App\Services\Learning;

use App\Models\Enrollment;
use App\Models\Lesson;
use Illuminate\Support\Facades\DB;

class PersonalizedPathService
{
    public function __construct(
        private readonly PlacementPolicy $placement,
        private readonly MasteryService $scores,
    ) {}

    public function refresh(Enrollment $enrollment): bool
    {
        // Publication can happen after placement. Skip plan generation when no ready lesson can fill a gap.
        $assignedSkills = $enrollment->visiblePathItems()->reorder()
            ->join('lessons', 'lessons.id', '=', 'path_items.lesson_id')
            ->select('lessons.skill_id');
        $needsLesson = $enrollment->path->placementSkills()
            ->whereNotIn('skills.id', $assignedSkills)
            ->whereHas('lessons', fn ($lessons) => $lessons->where('status', 'published')->where('processing_status', 'ready'))
            ->whereNotExists(fn ($evidence) => $evidence->from('user_skills')->where('user_id', $enrollment->user_id)
                ->whereColumn('user_skills.skill_id', 'skills.id')
                ->whereColumn('user_skills.mastery_score', '>=', 'path_skills.target_mastery'))
            ->exists();

        return $needsLesson && $this->generate($enrollment);
    }

    public function generate(Enrollment $enrollment): bool
    {
        return DB::transaction(function () use ($enrollment) {
            $enrollment = Enrollment::lockForUpdate()->findOrFail($enrollment->id);
            if ($enrollment->status !== 'active' || ! $this->placement->canGeneratePlan($enrollment)) {
                return false;
            }
            $requirements = $enrollment->path->placementSkills()->with('prerequisites:id')->get();
            $mastery = DB::table('user_skills')->where('user_id', $enrollment->user_id)->pluck('mastery_score', 'skill_id')->all();
            $this->reconcile($enrollment, $requirements, $mastery);
            $gaps = $this->scores->gaps($requirements, $mastery);
            $ready = $this->scores->readySkills($requirements, $gaps);
            $sequence = (int) $enrollment->pathItems()->max('sequence');
            $assignedSkills = $enrollment->visiblePathItems()->with('lesson:id,skill_id')->get()
                ->pluck('lesson.skill_id')->filter()->unique();
            $added = false;
            foreach ($gaps as $gap) {
                if (! isset($ready[$gap['skill_id']]) || $assignedSkills->contains($gap['skill_id'])) {
                    continue;
                }
                $lesson = Lesson::where('skill_id', $gap['skill_id'])->forLearnerLevel($gap['mastery'])->first();
                if (! $lesson) {
                    continue;
                }
                $item = $enrollment->pathItems()->firstOrCreate(['lesson_id' => $lesson->id], [
                    'sequence' => ++$sequence,
                    'source' => 'placement',
                    'reason' => $this->reason($gap, $lesson),
                ]);
                $added = $added || $item->wasRecentlyCreated;
                $assignedSkills->push($gap['skill_id']);
            }

            return $added;
        }, 3);
    }

    private function reconcile(Enrollment $enrollment, $requirements, array $mastery): void
    {
        $targets = $requirements->keyBy('id');
        $pending = $enrollment->pathItems()->whereNull('completed_at')->with('lesson:id,skill_id')->get();
        foreach ($pending as $item) {
            $skillId = $item->lesson?->skill_id;
            $requirement = $targets->get($skillId);
            if (! $requirement || $item->source === 'remedial') {
                continue;
            }
            $known = array_key_exists($skillId, $mastery);
            $score = $known ? (float) $mastery[$skillId] : null;
            if ($known && $score >= (float) $requirement->pivot->target_mastery) {
                $item->update([
                    'reason' => 'Optional review — you already meet the target for this skill.',
                ]);
            } elseif (str_starts_with($item->reason ?? '', 'Optional review')) {
                $item->update(['reason' => 'Practice this skill again because its latest mastery is below the path target.']);
            }
        }
    }

    private function reason(array $gap, Lesson $lesson): string
    {
        $level = $lesson->difficulty_level ?: 'available';
        if (! $gap['assessed']) {
            return "Build evidence for an unassessed required skill using a {$level} lesson.";
        }

        return 'Practice a skill below its target mastery with a '.$level.' lesson matching your current evidence.';
    }
}
