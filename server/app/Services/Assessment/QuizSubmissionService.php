<?php

namespace App\Services\Assessment;

use App\Models\Enrollment;
use App\Models\Quiz;
use App\Models\QuizSubmission;
use App\Services\Learning\MasteryService;
use App\Services\Learning\PersonalizedPathService;
use App\Services\Learning\RemediationService;
use App\Notifications\LearningUpdate;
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
            $attempts = $enrollment->quizSubmissions()->where('quiz_id', $quiz->id);
            $pending = (clone $attempts)->whereNull('submitted_at')->where('started_at', '>', now()->subMinutes($quiz->time_limit_minutes ?? 10))->latest('id')->first();
            if ($pending) {
                return $pending;
            }
            abort_if($quiz->max_attempts && (clone $attempts)->count() >= $quiz->max_attempts, 409, 'Attempt limit reached.');
            abort_if($quiz->questions->isEmpty(), 409, 'This quiz has no questions.');
            $snapshot = $quiz->questions->map(fn ($q) => ['id' => $q->id, 'skill_id' => $q->skill_id, 'text' => $q->text,
                'points' => $q->points, 'options' => $q->options->map(fn ($o) => ['id' => $o->id, 'text' => $o->text, 'is_correct' => (bool) $o->is_correct])->all()])->all();
            $attempt = new QuizSubmission(['enrollment_id' => $enrollment->id, 'quiz_id' => $quiz->id, 'started_at' => now()]);
            $attempt->question_snapshot = $snapshot;
            $attempt->save();

            return $attempt;
        }, 3);
    }

    public function submit(QuizSubmission $attempt, array $answers): array
    {
        return DB::transaction(function () use ($attempt, $answers) {
            // Serialize mastery changes across all concurrent attempts by this learner.
            DB::table('users')->where('id', $attempt->enrollment->user_id)->lockForUpdate()->first();
            $attempt = QuizSubmission::lockForUpdate()->findOrFail($attempt->id);
            abort_if($attempt->submitted_at, 409, 'This attempt has already been submitted.');
            abort_unless($attempt->enrollment->status === 'active', 409, 'Resume this enrollment before submitting.');
            abort_if($attempt->started_at->addMinutes($attempt->quiz->time_limit_minutes ?? 10)->isPast(), 409, 'Assessment time expired.');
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
            foreach ($score['skills'] as $skillId => $value) {
                $previous = DB::table('user_skills')->where('user_id', $attempt->enrollment->user_id)->where('skill_id', $skillId)->value('mastery_score');
                $mastery = app(MasteryService::class)->update($previous === null ? null : (float) $previous, $value);
                DB::table('user_skills')->updateOrInsert(['user_id' => $attempt->enrollment->user_id, 'skill_id' => $skillId], ['mastery_score' => $mastery, 'updated_at' => now()]);
                if ($value < 0.7) {
                    if (app(RemediationService::class)->assign($attempt->enrollment, (int) $skillId, $attempt->id)) {
                        $attempt->enrollment->user->notify(new LearningUpdate('Practice recommendation updated', 'Your learning path includes practice based on your latest checkpoint.'));
                    }
                }
            }
            $attempt->score_result = $score;
            $attempt->draft_answers = $answers;
            $attempt->submitted_at = now();
            $attempt->save();
            app(PersonalizedPathService::class)->generate($attempt->enrollment);

            return $score;
        }, 3);
    }
}
