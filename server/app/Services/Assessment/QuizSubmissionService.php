<?php

namespace App\Services\Assessment;

use App\Enums\Feature;
use App\Models\Enrollment;
use App\Models\Quiz;
use App\Models\QuizSubmission;
use App\Services\Billing\EntitlementService;
use App\Services\Learning\PersonalizedPathService;
use App\Services\Learning\PlacementPolicy;
use Illuminate\Support\Facades\DB;

class QuizSubmissionService
{
    public function __construct(
        private readonly EntitlementService $access,
        private readonly PlacementPolicy $placement,
        private readonly WeightedScoringService $scoring,
        private readonly RecordAssessmentEvidence $evidence,
        private readonly PersonalizedPathService $plans,
    ) {}

    public function start(Enrollment $enrollment, Quiz $quiz): QuizSubmission
    {
        // Commit an expired score before a fresh attempt can be rejected by the limit.
        do {
            $attempt = $this->startOrFinalize($enrollment, $quiz);
        } while ($attempt === null);

        return $attempt;
    }

    private function startOrFinalize(Enrollment $enrollment, Quiz $quiz): ?QuizSubmission
    {
        return DB::transaction(function () use ($enrollment, $quiz) {
            DB::table('users')->where('id', $enrollment->user_id)->lockForUpdate()->first();
            $enrollment = Enrollment::lockForUpdate()->findOrFail($enrollment->id);
            $quiz = Quiz::with('questions.options')->lockForUpdate()->findOrFail($quiz->id);
            abort_unless($enrollment->status === 'active' && $quiz->status === 'published', 409);
            abort_unless($quiz->path_id === $enrollment->path_id || ($quiz->skill_id && $enrollment->path->skills()->where('skills.id', $quiz->skill_id)->exists()), 403);
            if ($quiz->path_id) {
                $this->access->ensure($enrollment->user, Feature::Placement);
            } else {
                $this->access->checkpoint($enrollment->user, (int) $quiz->skill_id);
            }
            $attempts = $enrollment->quizSubmissions()->where('quiz_id', $quiz->id);
            $pending = $quiz->path_id
                ? $enrollment->pendingPlacement()
                : (clone $attempts)->whereNull('submitted_at')->latest('id')->first();
            if ($pending) {
                abort_unless($pending->started_at && $pending->question_snapshot, 409, 'This attempt has no usable snapshot.');
                if ($pending->expired()) {
                    $this->finalizeExpired($pending);

                    return null;
                }
                abort_if($pending->quiz_id !== $quiz->id, 409, 'Resume the placement assessment already in progress.');

                return $pending;
            }
            abort_if($quiz->max_attempts && (clone $attempts)->count() >= $quiz->max_attempts, 409, 'Attempt limit reached.');
            abort_if(! $quiz->path_id && ! $this->placement->canGeneratePlan($enrollment), 409, 'Complete relevant placement before starting checkpoints.');
            $questions = $this->eligibleQuestions($enrollment, $quiz);
            abort_if($questions->isEmpty(), 409, $quiz->path_id
                ? 'Every required skill in this placement already has evidence. Placement is not needed.'
                : 'This quiz has no questions.');
            abort_if($quiz->path_id && $enrollment->completedPlacementId() !== null, 409,
                'Placement is complete. Continue with your learning plan.');
            $snapshot = $questions->map(fn ($q) => ['id' => $q->id, 'skill_id' => $q->skill_id, 'text' => $q->text,
                'points' => $q->points, 'options' => $q->options->map(fn ($o) => ['id' => $o->id, 'text' => $o->text, 'is_correct' => (bool) $o->is_correct])->all()])->all();
            $attempt = new QuizSubmission(['enrollment_id' => $enrollment->id, 'quiz_id' => $quiz->id, 'started_at' => now()]);
            $attempt->question_snapshot = $snapshot;
            $attempt->save();

            return $attempt;
        }, 3);
    }

    public function submit(QuizSubmission $attempt, array $answers, bool $expired = false, ?int $revision = null): array
    {
        return DB::transaction(function () use ($attempt, $answers, $expired, $revision) {
            DB::table('users')->where('id', $attempt->enrollment->user_id)->lockForUpdate()->first();
            $attempt = QuizSubmission::lockForUpdate()->findOrFail($attempt->id);
            if ($attempt->submitted_at && $expired) {
                return $attempt->score_result;
            }
            abort_if($attempt->submitted_at, 409, 'This attempt has already been submitted.');
            $timedOut = $attempt->expired();
            abort_unless($attempt->enrollment->status === 'active' || ($expired && $timedOut), 409, 'Resume this enrollment before submitting.');
            abort_if(! $timedOut && $expired, 409, 'This attempt is still in progress.');
            if ($timedOut) {
                $answers = $this->savedAnswers($attempt);
                $expired = true;
            } elseif ($revision !== null && (int) $attempt->draft_revision !== $revision) {
                abort(409, 'This attempt changed in another tab. Reload before submitting.');
            }
            $snapshot = $attempt->question_snapshot;
            abort_unless(is_array($snapshot) && count($snapshot), 409, 'This attempt does not have a question snapshot.');
            $ids = array_column($snapshot, 'id');
            abort_if(array_diff(array_keys($answers), $ids), 422, 'An answer references a question outside this attempt.');
            try {
                $score = $this->scoring->score($snapshot, $answers);
            } catch (\InvalidArgumentException $error) {
                abort(422, $error->getMessage());
            }
            foreach ($ids as $id) {
                $attempt->answers()->create(['question_id' => $id, 'option_id' => $answers[$id] ?? null]);
            }
            // Compare integer points before any display rounding. Mastery has its own path targets.
            $score['passing_score'] = (int) $attempt->quiz->passing_score;
            $score['passed'] = $score['earned'] * 100 >= $score['total'] * $score['passing_score'];
            $score['expired'] = $expired;
            $score['skill_changes'] = $this->evidence->record($attempt, $score['skills'], $score['wrong_by_skill']);
            unset($score['wrong_by_skill']);
            $attempt->score_result = $score;
            $attempt->draft_answers = $answers;
            $attempt->submitted_at = now();
            $attempt->save();
            if ($attempt->enrollment->status === 'active') {
                $this->plans->generate($attempt->enrollment);
            } else {
                $active = $attempt->enrollment->user->enrollments()->where('status', 'active')->first();
                if ($active) {
                    $this->plans->generate($active);
                }
            }

            return $score;
        }, 3);
    }

    public function finalizeExpired(QuizSubmission $attempt): ?array
    {
        if (! $attempt->started_at || empty($attempt->question_snapshot)) {
            return null; // Historical evidence cannot be safely reconstructed.
        }
        if ($attempt->submitted_at || ! $attempt->expired()) {
            return $attempt->score_result;
        }

        return $this->submit($attempt, [], true);
    }

    private function savedAnswers(QuizSubmission $attempt): array
    {
        $draft = is_array($attempt->draft_answers) ? $attempt->draft_answers : [];
        $ids = array_column($attempt->question_snapshot ?? [], 'id');

        return collect($ids)->mapWithKeys(fn ($id) => [$id => $draft[$id] ?? null])->all();
    }

    private function eligibleQuestions(Enrollment $enrollment, Quiz $quiz)
    {
        $questions = $quiz->questions;
        if (! $this->isPlacement($quiz)) {
            return $questions;
        }
        $assessed = DB::table('user_skills')->where('user_id', $enrollment->user_id)->pluck('skill_id');

        $required = $enrollment->path->placementSkills()->reorder()->pluck('skills.id');

        return $questions->filter(fn ($question) => $required->contains($question->skill_id) && ! $assessed->contains($question->skill_id))->values();
    }

    private function isPlacement(Quiz $quiz): bool
    {
        return $quiz->path_id !== null;
    }
}
