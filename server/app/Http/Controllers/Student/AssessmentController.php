<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Quiz;
use App\Models\QuizSubmission;
use App\Services\Assessment\QuizSubmissionService;
use App\Services\Learning\LearnerJourney;
use App\Services\Learning\PersonalizedPathService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AssessmentController extends Controller
{
    public function showAttempt(Request $request, QuizSubmission $attempt, QuizSubmissionService $service)
    {
        abort_unless($attempt->enrollment->user_id === $request->user()->id, 404);
        if (! $attempt->submitted_at && $attempt->expired()) {
            $service->finalizeExpired($attempt);
            $attempt->refresh();
        }
        $snapshot = $attempt->question_snapshot ?? [];
        $quiz = $attempt->quiz;
        $deadline = $attempt->deadline();

        return [
            'id' => $attempt->id,
            'quiz_id' => $attempt->quiz_id,
            'enrollment_id' => $attempt->enrollment_id,
            'title' => $quiz->title,
            'purpose' => $quiz->path_id ? 'placement' : 'checkpoint',
            'started_at' => $attempt->started_at,
            'expires_at' => $deadline,
            'server_now' => now(),
            'time_limit_minutes' => $quiz->time_limit_minutes ?? 10,
            'passing_score' => $quiz->passing_score,
            'max_attempts' => $quiz->max_attempts,
            'submitted_at' => $attempt->submitted_at,
            'result' => $attempt->submitted_at ? $attempt->score_result : null,
            'draft_answers' => $attempt->draft_answers ?? new \stdClass,
            'draft_revision' => $attempt->draft_revision,
            'questions' => array_map(fn ($q) => [...$q, 'options' => array_map(fn ($o) => ['id' => $o['id'], 'text' => $o['text']], $q['options'])], $snapshot),
        ];
    }

    public function draft(Request $request, QuizSubmission $attempt)
    {
        abort_unless($attempt->enrollment->user_id === $request->user()->id, 404);
        $data = $request->validate(['answers' => 'present|array', 'answers.*' => 'nullable|integer', 'revision' => 'required|integer|min:0']);

        return DB::transaction(function () use ($attempt, $data) {
            $attempt = QuizSubmission::lockForUpdate()->findOrFail($attempt->id);
            abort_if($attempt->submitted_at, 409, 'This attempt was already submitted.');
            abort_unless($attempt->enrollment->status === 'active', 409, 'Resume this enrollment before editing answers.');
            abort_if($attempt->expired(), 409, 'Assessment time expired.');
            abort_if((int) $attempt->draft_revision !== $data['revision'], 409, 'This attempt changed in another tab. Reload before continuing.');
            $snapshot = collect($attempt->question_snapshot ?? [])->keyBy('id');
            foreach ($data['answers'] as $id => $option) {
                abort_unless($snapshot->has($id), 422, 'Unknown question.');
                if ($option !== null) {
                    abort_unless(collect($snapshot[$id]['options'])->contains('id', $option), 422, 'Unknown answer option.');
                }
            }
            $attempt->draft_answers = $data['answers'];
            $attempt->draft_revision++;
            $attempt->save();

            return ['revision' => $attempt->draft_revision];
        });
    }

    public function index(Request $request, PersonalizedPathService $plans, LearnerJourney $journeys)
    {
        $enrollment = $request->user()->enrollments()->where('status', 'active')->first();
        if ($enrollment) {
            $plans->refresh($enrollment);
        }
        $journey = $journeys->for($enrollment);
        $policy = [
            'placement' => 'Placement measures previously unassessed required skills. Saved answers are scored if time expires. Already measured skills are not retested.',
            'checkpoint' => 'Checkpoints can recommend extra practice when two or more answers for a skill are wrong. Placement never triggers that remediation.',
        ];

        if (! $enrollment) {
            return ['journey' => $journey, 'policy' => $policy, 'attempts' => [], 'quizzes' => []];
        }

        $skills = $enrollment->path->skills()->pluck('skills.id');
        $quizzes = Quiz::where('status', 'published')->where(function ($query) use ($skills, $journey) {
            $query->whereIn('skill_id', $skills)->whereNull('path_id');
            if ($journey['step'] === 'placement') {
                $query->orWhere('id', $journey['quiz_id']);
            }
        })
            ->withCount(['questions', 'submissions as attempts_used' => fn ($attempts) => $attempts->where('enrollment_id', $enrollment->id)])
            ->get(['id', 'title', 'time_limit_minutes', 'max_attempts', 'passing_score', 'path_id', 'skill_id']);

        return [
            'journey' => $journey,
            'policy' => $policy,
            'attempts' => $enrollment->quizSubmissions()->with('quiz:id,title,time_limit_minutes')->latest('id')->limit(30)->get()
                ->map(fn (QuizSubmission $attempt) => [
                    'id' => $attempt->id,
                    'quiz_id' => $attempt->quiz_id,
                    'title' => $attempt->quiz->title,
                    'submitted_at' => $attempt->submitted_at,
                    'resumable' => $attempt->resumable(),
                ]),
            'quizzes' => $quizzes->map(fn (Quiz $quiz) => [
                'id' => $quiz->id,
                'title' => $quiz->title,
                'time_limit_minutes' => $quiz->time_limit_minutes,
                'passing_score' => $quiz->passing_score,
                'max_attempts' => $quiz->max_attempts,
                'attempts_used' => $quiz->attempts_used,
                'questions_count' => $quiz->questions_count,
                'purpose' => $quiz->path_id ? 'placement' : 'checkpoint',
                'skill_id' => $quiz->skill_id,
            ]),
        ];
    }

    public function start(Request $request, Quiz $quiz, QuizSubmissionService $service)
    {
        $enrollment = $request->user()->enrollments()->where('status', 'active')->firstOrFail();
        $attempt = $service->start($enrollment, $quiz);
        $deadline = $attempt->deadline();

        return response()->json([
            'id' => $attempt->id,
            'started_at' => $attempt->started_at,
            'expires_at' => $deadline,
            'server_now' => now(),
            'time_limit_minutes' => $quiz->time_limit_minutes ?? 10,
            'passing_score' => $quiz->passing_score,
            'max_attempts' => $quiz->max_attempts,
            'purpose' => $quiz->path_id ? 'placement' : 'checkpoint',
            'questions' => array_map(fn ($q) => [...$q, 'options' => array_map(fn ($o) => ['id' => $o['id'], 'text' => $o['text']], $q['options'])], $attempt->question_snapshot),
        ], 201);
    }

    public function submit(Request $request, QuizSubmission $attempt, QuizSubmissionService $service)
    {
        abort_unless($attempt->enrollment->user_id === $request->user()->id, 404);
        $data = $request->validate(['answers' => 'present|array', 'answers.*' => 'nullable|integer', 'revision' => 'sometimes|integer|min:0']);

        return $service->submit($attempt, $data['answers'], revision: $data['revision'] ?? null);
    }
}
