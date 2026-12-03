<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Admin\GenerateQuizController;
use App\Http\Controllers\Admin\LessonController;
use App\Http\Controllers\Admin\QuizController;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Path;
use App\Models\Project;
use App\Models\Quiz;
use App\Models\Skill;
use App\Notifications\LearningUpdate;
use App\Services\VideoVerificationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InstructorWorkspaceController extends Controller
{
    public function overview(Request $r)
    {
        $lessons = Lesson::where('instructor_id', $r->user()->id);

        return ['lessons' => (clone $lessons)->count(), 'published' => (clone $lessons)->where('status', 'published')->count(),
            'processing' => (clone $lessons)->where('processing_status', 'transcribing')->count(), 'failed' => (clone $lessons)->where('processing_status', 'failed')->count(),
            'draft_quizzes' => Quiz::where('created_by', $r->user()->id)->where('status', 'draft')->count()];
    }

    public function skills()
    {
        return Skill::orderBy('name')->get(['id', 'name', 'parent_id']);
    }

    public function paths()
    {
        return Path::with('careerGoal', 'skills')->withCount('enrollments')->orderBy('title')->paginate(20);
    }

    public function lessons(Request $r)
    {
        return Lesson::where('instructor_id', $r->user()->id)->with('skill:id,name')->orderByDesc('id')->paginate(20);
    }

    public function lesson(Request $r, Lesson $lesson)
    {
        abort_unless($lesson->instructor_id === $r->user()->id, 404);

        return app(LessonController::class)->show($lesson);
    }

    public function saveLesson(Request $r, VideoVerificationService $verification, ?Lesson $lesson = null)
    {
        if ($lesson?->exists) {
            abort_unless($lesson->instructor_id === $r->user()->id, 404);
        }
        $r->merge(['instructor_id' => $r->user()->id]);
        $controller = app(LessonController::class);

        return $lesson?->exists ? $controller->update($r, $lesson, $verification) : $controller->store($r, $verification);
    }

    public function quizzes(Request $r)
    {
        return Quiz::where('created_by', $r->user()->id)->with('skill:id,name')->withCount('questions')->latest('id')->paginate(20);
    }

    public function quiz(Request $r, Quiz $quiz)
    {
        abort_unless($quiz->created_by === $r->user()->id, 404);

        return $quiz->load('questions.options');
    }

    public function saveQuiz(Request $r, ?Quiz $quiz = null)
    {
        if ($quiz?->exists) {
            abort_unless($quiz->created_by === $r->user()->id, 404);
        }
        $controller = app(QuizController::class);

        return $quiz?->exists ? $controller->update($r, $quiz) : $controller->store($r);
    }

    public function generate(Request $r, Skill $skill)
    {
        abort_unless($skill->lessons()->where('instructor_id', $r->user()->id)->where('status', 'published')->exists(), 403);

        return app(GenerateQuizController::class)->__invoke($r, $skill);
    }

    private function enrolled(Request $r)
    {
        return Enrollment::whereHas('pathItems.lesson', fn ($q) => $q->where('instructor_id', $r->user()->id));
    }

    public function students(Request $r)
    {
        return $this->enrolled($r)->with('user:id,name', 'path:id,title')->withCount('pathItems', 'quizSubmissions')->orderByDesc('id')->paginate(20);
    }

    public function projects(Request $r)
    {
        return Project::whereIn('enrollment_id', $this->enrolled($r)->select('id'))->with('enrollment.user:id,name', 'enrollment.path:id,title')->latest()->paginate(20);
    }

    public function review(Request $r, Project $project)
    {
        abort_unless($this->enrolled($r)->whereKey($project->enrollment_id)->exists(), 404);
        $data = $r->validate(['status' => 'required|in:approved,needs_changes', 'feedback' => 'required|string|min:10|max:6000', 'proposal_revision' => 'required|integer|min:0']);
        return DB::transaction(function () use ($project, $data) {
            $current = Project::lockForUpdate()->findOrFail($project->id);
            abort_if($current->proposal_revision !== $data['proposal_revision'], 409, 'The learner changed this idea. Reload before reviewing it.');
            $current->update(['status' => $data['status'], 'ai_feedback' => $data['feedback']]);
            $current->enrollment->user->notify(new LearningUpdate('Project idea reviewed', $data['feedback']));
            return $current;
        });
    }
}
