<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Quiz;
use App\Models\QuizSubmission;
use App\Services\Assessment\QuizSubmissionService;
use Illuminate\Http\Request;

class AssessmentController extends Controller
{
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
