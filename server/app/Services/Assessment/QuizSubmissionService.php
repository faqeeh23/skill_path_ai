<?php

namespace App\Services\Assessment;

use App\Enums\Feature;
use App\Models\Enrollment;
use App\Models\Quiz;
use App\Models\QuizSubmission;
use App\Models\Skill;
use App\Notifications\LearningUpdate;
use App\Services\Billing\EntitlementService;
use App\Services\Learning\LearnerJourney;
use App\Services\Learning\MasteryService;
use App\Services\Learning\PersonalizedPathService;
use App\Services\Learning\RemediationService;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

class QuizSubmissionService
{
    public function start(Enrollment $enrollment, Quiz $quiz): QuizSubmission
    {
        return DB::transaction(function () use ($enrollment, $quiz) {
            $enrollment = Enrollment::lockForUpdate()->findOrFail($enrollment->id);
            $quiz = Quiz::with('questions.options')->lockForUpdate()->findOrFail($quiz->id);
            abort_unless($enrollment->status === 'active' && $quiz->status === 'published', 409);
            abort_unless($quiz->path_id === $enrollment->path_id || ($quiz->skill_id && $enrollment->path->skills()->where('skills.id', $quiz->skill_id)->exists()), 403);
            $access = app(EntitlementService::class);
            if ($quiz->path_id) {
                $access->ensure($enrollment->user, Feature::Placement);
            } else {
                $access->checkpoint($enrollment->user, (int) $quiz->skill_id);
            }
            $attempts = $enrollment->quizSubmissions()->where('quiz_id', $quiz->id);
            $pending = (clone $attempts)->whereNull('submitted_at')->latest('id')->first();
            if ($pending) {
                if ($this->deadline($pending, $quiz)->isPast()) {
                    $this->finalizeExpired($pending);

                    $pending = null;
                } else {
                    return $pending;
                }
            }
            abort_if($quiz->max_attempts && (clone $attempts)->count() >= $quiz->max_attempts, 409, 'Attempt limit reached.');
            abort_if(! $quiz->path_id && ! app(LearnerJourney::class)->canGeneratePlan($enrollment), 409, 'Complete relevant placement before starting checkpoints.');
            $questions = $this->eligibleQuestions($enrollment, $quiz);
            abort_if($questions->isEmpty(), 409, $quiz->path_id
                ? 'Every required skill in this placement already has evidence. Placement is not needed.'
                : 'This quiz has no questions.');
            $snapshot = $questions->map(fn ($q) => ['id' => $q->id, 'skill_id' => $q->skill_id, 'text' => $q->text,
                'points' => $q->points, 'options' => $q->options->map(fn ($o) => ['id' => $o->id, 'text' => $o->text, 'is_correct' => (bool) $o->is_correct])->all()])->all();
            $attempt = new QuizSubmission(['enrollment_id' => $enrollment->id, 'quiz_id' => $quiz->id, 'started_at' => now()]);
            $attempt->question_snapshot = $snapshot;
            $attempt->save();

            return $attempt;
        }, 3);
    }

    public function submit(QuizSubmission $attempt, array $answers, bool $expired = false): array
    {
        return DB::transaction(function () use ($attempt, $answers, $expired) {
            DB::table('users')->where('id', $attempt->enrollment->user_id)->lockForUpdate()->first();
            $attempt = QuizSubmission::lockForUpdate()->findOrFail($attempt->id);
            if ($attempt->submitted_at && $expired) {
                return $attempt->score_result;
            }
            abort_if($attempt->submitted_at, 409, 'This attempt has already been submitted.');
            abort_unless($attempt->enrollment->status === 'active' || ($expired && $this->deadline($attempt)->isPast()), 409, 'Resume this enrollment before submitting.');
            $deadline = $this->deadline($attempt, $attempt->quiz);
            $timedOut = $deadline->isPast();
            abort_if(! $timedOut && $expired, 409, 'This attempt is still in progress.');
            if ($timedOut) {
                $answers = $this->savedAnswers($attempt, []);
                $expired = true;
            }
            $snapshot = $attempt->question_snapshot;
            abort_unless(is_array($snapshot) && count($snapshot), 409, 'This attempt does not have a question snapshot.');
            $ids = array_column($snapshot, 'id');
            abort_if(array_diff(array_keys($answers), $ids), 422, 'An answer references a question outside this attempt.');
            $questions = collect($snapshot)->map(fn ($q) => (object) [...$q, 'options' => collect($q['options'])->map(fn ($o) => (object) $o)]);
            try {
                $score = app(WeightedScoringService::class)->score($questions, $answers);
            } catch (\InvalidArgumentException $error) {
                abort(422, $error->getMessage());
            }
            foreach ($questions as $question) {
                $attempt->answers()->create(['question_id' => $question->id, 'option_id' => $answers[$question->id] ?? null]);
            }
            $score['expired'] = $expired;
            $score['skill_changes'] = [];
            $wrongBySkill = [];
            foreach ($questions as $question) {
                $correct = collect($question->options)->firstWhere('is_correct', true);
                $selected = $answers[$question->id] ?? null;
                if (! $correct || (int) $selected !== (int) $correct->id) {
                    $wrongBySkill[$question->skill_id] = ($wrongBySkill[$question->skill_id] ?? 0) + 1;
                }
            }
            $targets = $attempt->enrollment->path->skills()->wherePivot('is_required', true)
                ->pluck('target_mastery', 'skills.id');
            foreach ($score['skills'] as $skillId => $value) {
                $previous = DB::table('user_skills')->where('user_id', $attempt->enrollment->user_id)->where('skill_id', $skillId)->value('mastery_score');
                $mastery = app(MasteryService::class)->update($previous === null ? null : (float) $previous, $value);
                DB::table('user_skills')->updateOrInsert(['user_id' => $attempt->enrollment->user_id, 'skill_id' => $skillId], ['mastery_score' => $mastery, 'updated_at' => now()]);
                $target = $targets[$skillId] ?? null;
                $score['skill_changes'][] = [
                    'skill_id' => (int) $skillId,
                    'name' => Skill::find($skillId)?->name,
                    'previous' => $previous === null ? null : (float) $previous,
                    'measured' => $value,
                    'mastery_after' => $mastery,
                    'target' => $target === null ? null : (float) $target,
                    'gap_after' => $target === null ? null : max(0, (float) $target - $mastery),
                ];
                if (! $this->isPlacement($attempt->quiz) && ($wrongBySkill[$skillId] ?? 0) >= 2) {
                    $item = app(RemediationService::class)->assign($attempt->enrollment, (int) $skillId, $attempt->id);
                    if ($item) {
                        $attempt->enrollment->user->notify(new LearningUpdate(
                            'Practice recommendation updated',
                            'Your learning path includes practice based on your latest checkpoint.',
                            '/dashboard/lessons/'.$item->lesson_id
                        ));
                    }
                }
            }
            $attempt->score_result = $score;
            $attempt->draft_answers = $answers;
            $attempt->submitted_at = now();
            $attempt->save();
            if ($attempt->enrollment->status === 'active') {
                app(PersonalizedPathService::class)->generate($attempt->enrollment);
            } else {
                $active = $attempt->enrollment->user->enrollments()->where('status', 'active')->first();
                if ($active) {
                    app(PersonalizedPathService::class)->generate($active);
                }
            }

            return $score;
        }, 3);
    }

    public function finalizeExpired(QuizSubmission $attempt): ?array
    {
        if (empty($attempt->question_snapshot)) {
            return null; // Historical evidence cannot be safely reconstructed.
        }
        if ($attempt->submitted_at || ! $this->deadline($attempt, $attempt->quiz)->isPast()) {
            return $attempt->score_result;
        }

        return $this->submit($attempt, $this->savedAnswers($attempt, []), true);
    }

    public function deadline(QuizSubmission $attempt, ?Quiz $quiz = null): CarbonInterface
    {
        return $attempt->started_at->copy()->addMinutes(($quiz ?? $attempt->quiz)->time_limit_minutes ?? 10);
    }

    private function savedAnswers(QuizSubmission $attempt, array $answers): array
    {
        $draft = is_array($attempt->draft_answers) ? $attempt->draft_answers : [];
        $merged = $draft + $answers;
        $ids = array_column($attempt->question_snapshot ?? [], 'id');

        return collect($ids)->mapWithKeys(fn ($id) => [$id => $merged[$id] ?? $answers[$id] ?? null])->all();
    }

    private function eligibleQuestions(Enrollment $enrollment, Quiz $quiz)
    {
        $questions = $quiz->questions;
        if (! $this->isPlacement($quiz)) {
            return $questions;
        }
        $assessed = DB::table('user_skills')->where('user_id', $enrollment->user_id)->pluck('skill_id');

        $required = $enrollment->path->skills()->wherePivot('is_required', true)->whereDoesntHave('children')->pluck('skills.id');

        return $questions->filter(fn ($question) => $required->contains($question->skill_id) && ! $assessed->contains($question->skill_id))->values();
    }

    private function isPlacement(Quiz $quiz): bool
    {
        return $quiz->path_id !== null;
    }
}
