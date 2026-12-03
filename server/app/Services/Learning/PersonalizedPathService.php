<?php

namespace App\Services\Learning;

use App\Models\Enrollment;
use App\Models\Lesson;
use Illuminate\Support\Facades\DB;

class PersonalizedPathService
{
    public function generate(Enrollment $enrollment): void
    {
        DB::transaction(function () use ($enrollment) {
            $enrollment = Enrollment::lockForUpdate()->findOrFail($enrollment->id);
            $requirements = $enrollment->path->skills()->wherePivot('is_required', true)->orderByPivot('sequence')->orderBy('skills.id')->get();
            $mastery = DB::table('user_skills')->where('user_id', $enrollment->user_id)->pluck('mastery_score', 'skill_id')->all();
            $gaps = app(MasteryService::class)->gaps($requirements, $mastery);
            $order = $requirements->pluck('id')->flip();
            usort($gaps, fn ($a, $b) => $order[$a['skill_id']] <=> $order[$b['skill_id']]);
            $sequence = (int) $enrollment->pathItems()->max('sequence');
            foreach ($gaps as $gap) {
                $lesson = Lesson::where('skill_id', $gap['skill_id'])->where('status', 'published')->where('processing_status', 'ready')->orderBy('id')->first();
                if (! $lesson) {
                    continue;
                }
                $enrollment->pathItems()->firstOrCreate(['lesson_id' => $lesson->id], ['sequence' => ++$sequence,
                    'source' => 'placement', 'reason' => $gap['assessed'] ? 'Practice a skill below its target mastery.' : 'Build evidence for an unassessed required skill.']);
            }
        }, 3);
    }
}
