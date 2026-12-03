<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Quiz;
use App\Models\QuizSubmission;
use App\Services\Assessment\QuizSubmissionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AssessmentController extends Controller
{
    public function showAttempt(Request $request, QuizSubmission $attempt)
    {
        abort_unless($attempt->enrollment->user_id === $request->user()->id, 404);
        $snapshot = $attempt->question_snapshot ?? [];

        return ['id' => $attempt->id, 'title' => $attempt->quiz->title, 'started_at' => $attempt->started_at, 'time_limit_minutes' => $attempt->quiz->time_limit_minutes ?? 10,
            'submitted_at' => $attempt->submitted_at, 'result' => $attempt->submitted_at ? $attempt->score_result : null, 'draft_answers' => $attempt->draft_answers ?? new \stdClass, 'draft_revision' => $attempt->draft_revision,
            'questions' => array_map(fn ($q) => [...$q, 'options' => array_map(fn ($o) => ['id' => $o['id'], 'text' => $o['text']], $q['options'])], $snapshot)];
    }

    public function draft(Request $request, QuizSubmission $attempt)
    {
        abort_unless($attempt->enrollment->user_id === $request->user()->id, 404);
        $data = $request->validate(['answers' => 'present|array', 'answers.*' => 'nullable|integer', 'revision' => 'required|integer|min:0']);

        return DB::transaction(function () use ($attempt, $data) {
            $attempt = QuizSubmission::lockForUpdate()->findOrFail($attempt->id);
            abort_if($attempt->submitted_at, 409, 'This attempt was already submitted.');
            abort_if($attempt->started_at->copy()->addMinutes($attempt->quiz->time_limit_minutes ?? 10)->isPast(), 409, 'Assessment time expired.');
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

    public function index(Request $request)
    {
        $enrollment = $request->user()->enrollments()->where('status', 'active')->firstOrFail();
        $skills = $enrollment->path->skills()->pluck('skills.id');

        return Quiz::where('status', 'published')->where(fn ($q) => $q->where('path_id', $enrollment->path_id)->orWhereIn('skill_id', $skills))
            ->get(['id', 'title', 'time_limit_minutes', 'max_attempts']);
    }

    public function start(Request $request, Quiz $quiz, QuizSubmissionService $service)
    {
        $enrollment = $request->user()->enrollments()->where('status', 'active')->firstOrFail();
        $attempt = $service->start($enrollment, $quiz);

        return response()->json(['id' => $attempt->id, 'started_at' => $attempt->started_at,
            'time_limit_minutes' => $quiz->time_limit_minutes ?? 10,
            'questions' => array_map(fn ($q) => [...$q, 'options' => array_map(fn ($o) => ['id' => $o['id'], 'text' => $o['text']], $q['options'])], $attempt->question_snapshot)], 201);
    }

    public function submit(Request $request, QuizSubmission $attempt, QuizSubmissionService $service)
    {
        abort_unless($attempt->enrollment->user_id === $request->user()->id, 404);
        $data = $request->validate(['answers' => 'present|array', 'answers.*' => 'nullable|integer']);

        return $service->submit($attempt, $data['answers']);
    }
}
