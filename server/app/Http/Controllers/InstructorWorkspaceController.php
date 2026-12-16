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
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InstructorWorkspaceController extends Controller
{
    public function overview(Request $r)
    {
        $lessons = Lesson::where('instructor_id', $r->user()->id);

        return ['lessons' => (clone $lessons)->count(), 'published' => (clone $lessons)->where('status', 'published')->count(),
            'processing' => (clone $lessons)->where('processing_status', 'transcribing')->count(), 'failed' => (clone $lessons)->where('processing_status', 'failed')->count(),
            'ready_to_publish' => (clone $lessons)->where('status', 'draft')->where('processing_status', 'ready')->count(),
            'pending_reviews' => $this->projectQuery($r)->where('status', 'proposed')->count(),
            'draft_quizzes' => Quiz::where('created_by', $r->user()->id)->where('status', 'draft')->count()];
    }

    public function skills()
    {
        return Skill::orderBy('name')->get(['id', 'name', 'parent_id']);
    }

    public function paths(Request $r)
    {
        return Path::with('careerGoal', 'skills')->withCount('enrollments')
            ->whereLike('title', $this->searchPattern($r))->orderBy('title')->paginate(20);
    }

    public function lessons(Request $r)
    {
        $filters = $r->validate(['stage' => 'nullable|in:draft,published,processing,ready,failed,uploaded,archived', 'videos' => 'nullable|boolean']);
        $query = Lesson::where('instructor_id', $r->user()->id)->with('skill:id,name')
            ->select(['id', 'skill_id', 'title', 'status', 'processing_status', 'processing_stage', 'processing_error',
                'transcription_progress', 'duration_seconds', 'video_public_id', 'video_url', 'content_version', 'pending_content_version'])
            ->whereLike('title', $this->searchPattern($r));
        if ($r->boolean('videos')) {
            $query->where(fn ($lesson) => $lesson->whereNotNull('video_public_id')->orWhereNotNull('video_url'));
        }
        match ($filters['stage'] ?? null) {
            'ready' => $query->where('status', 'draft')->where('processing_status', 'ready'),
            'processing' => $query->where('processing_status', 'transcribing'),
            'failed', 'uploaded' => $query->where('processing_status', $filters['stage']),
            'draft', 'published', 'archived' => $query->where('status', $filters['stage']),
            default => null,
        };

        return $query->orderByDesc('id')->paginate(20);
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
        $status = $r->validate(['status' => 'nullable|in:draft,published,archived'])['status'] ?? null;

        return Quiz::where('created_by', $r->user()->id)->with('skill:id,name')->withCount('questions')
            ->whereLike('title', $this->searchPattern($r))->when($status, fn ($query) => $query->where('status', $status))
            ->latest('id')->paginate(20);
    }

    public function quizGenerationSkills(Request $r)
    {
        $instructorId = $r->user()->id;
        $ownedReadyLessons = fn ($query) => $query->where('instructor_id', $instructorId);
        return Skill::whereDoesntHave('children')
            ->whereHas('lessons', fn ($query) => $ownedReadyLessons($query)->readyForQuizGeneration())
            ->with(['quizSourceLessons' => $ownedReadyLessons])
            ->orderBy('name')->get(['id', 'name'])
            ->filter(fn (Skill $skill) => $skill->quizGenerationContext() !== null)
            ->map(fn (Skill $skill) => $skill->only(['id', 'name']))->values();
    }

    public function quiz(Request $r, Quiz $quiz)
    {
        abort_unless($quiz->created_by === $r->user()->id, 404);

        return $quiz->load('questions.options')->loadCount('submissions');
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
        $lessons = $skill->lessons()->where('instructor_id', $r->user()->id);
        abort_unless($lessons->exists(), 403, 'You can generate assessments for skills you teach.');
        abort_unless($lessons->where('status', 'published')->exists(), 409, 'Publish one of your lessons for this skill before generating an assessment.');

        return app(GenerateQuizController::class)->__invoke($r, $skill);
    }

    private function taughtPathIds(Request $r)
    {
        return Path::whereHas('instructors', fn ($users) => $users->where('users.id', $r->user()->id))->select('id');
    }

    private function enrolled(Request $r)
    {
        return Enrollment::whereIn('path_id', $this->taughtPathIds($r));
    }

    public function students(Request $r)
    {
        $search = $this->searchPattern($r);

        return $this->enrolled($r)->with('user:id,name', 'path:id,title')
            ->whereHas('user', fn ($user) => $user->whereLike('name', $search))
            ->withCount(['pathItems', 'pathItems as completed_lessons_count' => fn ($items) => $items->whereNotNull('completed_at'), 'quizSubmissions'])
            ->orderByDesc('id')->paginate(20);
    }

    public function projects(Request $r)
    {
        $status = $r->validate(['status' => 'nullable|in:proposed,needs_changes,approved'])['status'] ?? null;

        return $this->projectQuery($r)->with('enrollment.user:id,name', 'enrollment.path:id,title')
            ->whereLike('title', $this->searchPattern($r))->when($status, fn ($query) => $query->where('status', $status))
            ->orderByRaw("CASE WHEN status = 'proposed' THEN 0 ELSE 1 END")->latest('updated_at')->orderByDesc('id')->paginate(20);
    }

    private function projectQuery(Request $r): Builder
    {
        return Project::whereIn('enrollment_id', $this->enrolled($r)->select('id'));
    }

    private function searchPattern(Request $r): string
    {
        $search = $r->validate(['search' => 'nullable|string|max:100'])['search'] ?? '';

        return '%'.trim($search).'%';
    }

    public function review(Request $r, Project $project)
    {
        abort_unless($this->enrolled($r)->whereKey($project->enrollment_id)->exists(), 404);
        $data = $r->validate(['status' => 'required|in:approved,needs_changes', 'feedback' => 'required|string|min:10|max:6000', 'proposal_revision' => 'required|integer|min:0']);

        return DB::transaction(function () use ($project, $data) {
            $current = Project::lockForUpdate()->findOrFail($project->id);
            abort_if($current->proposal_revision !== $data['proposal_revision'], 409, 'The learner changed this idea. Reload before reviewing it.');
            $current->update(['status' => $data['status'], 'ai_feedback' => $data['feedback']]);
            $current->enrollment->user->notify(new LearningUpdate(
                'Project idea reviewed',
                $data['feedback'],
                '/dashboard/projects?enrollment='.$current->enrollment_id
            ));

            return $current;
        });
    }
}
