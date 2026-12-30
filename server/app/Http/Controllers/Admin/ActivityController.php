<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CareerGoal;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Path;
use App\Models\Project;
use App\Models\ProjectSubmission;
use App\Models\Quiz;
use App\Models\QuizSubmission;
use App\Models\Skill;
use App\Models\TutorMessage;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ActivityController extends Controller
{
    public function enrollments(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'user_id' => ['nullable', 'integer'],
            'path_id' => ['nullable', 'integer'],
            'status' => ['nullable', 'in:active,paused'],
        ]);

        return Enrollment::with('user:id,name,email', 'path:id,title')
            ->withCount(['pathItems', 'pathItems as completed_lessons_count' => fn ($items) => $items->whereNotNull('completed_at'),
                'quizSubmissions as completed_assessments_count' => fn ($quiz) => $quiz->whereNotNull('submitted_at')])
            ->when($filters['user_id'] ?? null, fn ($query, $id) => $query->where('user_id', $id))
            ->when($filters['path_id'] ?? null, fn ($query, $id) => $query->where('path_id', $id))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn (Builder $enrollments) => $enrollments
                    ->whereHas('user', fn ($user) => $user->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%"))
                    ->orWhereHas('path', fn ($path) => $path->where('title', 'like', "%{$search}%"))))
            ->latest('enrolled_at')->orderByDesc('id')->paginate(20);
    }

    public function enrollment(Enrollment $enrollment)
    {
        return $enrollment->load('user:id,name', 'path:id,title', 'pathItems:id,enrollment_id,lesson_id,sequence,completed_at',
            'pathItems.lesson:id,title', 'quizSubmissions:id,enrollment_id,quiz_id,started_at,submitted_at',
            'quizSubmissions.quiz:id,title', 'project:id,enrollment_id,title,status');
    }

    public function projects(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:proposed,needs_changes,approved'],
            'project_id' => ['nullable', 'integer'],
        ]);

        return Project::select('id', 'title', 'enrollment_id', 'status', 'created_at')
            ->with('enrollment:id,user_id,path_id', 'enrollment.user:id,name', 'enrollment.path:id,title')
            ->withCount('submissions')
            ->when($filters['project_id'] ?? null, fn ($query, $id) => $query->whereKey($id))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('title', 'like', "%{$search}%"))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->latest()->orderByDesc('id')->paginate(20);
    }

    public function project(Project $project)
    {
        return $project->load(['enrollment:id,user_id,path_id', 'enrollment.user:id,name', 'enrollment.path:id,title',
            'submissions' => fn ($submissions) => $submissions
                ->select('id', 'project_id', 'status', 'commit_sha', 'repo_url', 'build_passed', 'tests_passed', 'ai_summary', 'submitted_at', 'finished_at')
                ->latest('submitted_at')->orderByDesc('id')]);
    }

    public function statistics(Request $request): array
    {
        $days = (int) ($request->validate(['days' => ['nullable', 'in:7,30,90']])['days'] ?? 30);
        $from = now()->startOfDay()->subDays($days - 1);
        $registrations = $this->dailyCounts(User::query(), 'created_at', $from);
        $enrollments = $this->dailyCounts(Enrollment::query(), 'enrolled_at', $from);
        $trend = collect(range(0, $days - 1))->map(function ($offset) use ($from, $registrations, $enrollments) {
            $day = $from->copy()->addDays($offset)->toDateString();

            return ['date' => $day, 'registrations' => $registrations[$day] ?? 0, 'enrollments' => $enrollments[$day] ?? 0];
        });

        return [
            'users' => User::count(),
            'users_by_role' => User::query()->selectRaw('role, COUNT(*) as total')->groupBy('role')->pluck('total', 'role'),
            'active_users' => User::where('is_active', true)->count(),
            'suspended_users' => User::where('is_active', false)->count(),
            'career_goals' => CareerGoal::count(),
            'skills' => Skill::count(),
            'active_paths' => Path::where('is_active', true)->count(),
            'paths' => Path::count(),
            'enrollments' => Enrollment::count(),
            'enrollments_by_status' => Enrollment::query()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status'),
            'lessons_by_status' => Lesson::query()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status'),
            'pending_lesson_reviews' => Lesson::where('status', 'draft')->whereNotNull('review_submitted_at')->count(),
            'quizzes_by_status' => Quiz::query()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status'),
            'assessment_submissions' => QuizSubmission::whereNotNull('submitted_at')->count(),
            'project_submissions' => ProjectSubmission::count(),
            'ai_quizzes' => Quiz::where('source', 'ai')->count(),
            'tutor_messages_by_role' => TutorMessage::query()->selectRaw('role, COUNT(*) as total')->groupBy('role')->pluck('total', 'role'),
            'tutor_learner_lesson_pairs' => DB::query()->fromSub(TutorMessage::select('user_id', 'lesson_id')->distinct(), 'tutor_pairs')->count(),
            'trends' => $trend,
            'popular_paths' => Path::select('id', 'title')->whereHas('enrollments', fn ($query) => $query->where('enrolled_at', '>=', $from))
                ->withCount(['enrollments' => fn ($query) => $query->where('enrolled_at', '>=', $from)])
                ->orderByDesc('enrollments_count')->orderBy('title')->orderBy('id')->limit(5)->get(),
            'recent_enrollments' => Enrollment::select('id', 'path_id', 'user_id', 'status', 'enrolled_at')
                ->with('path:id,title', 'user:id,name')->latest('enrolled_at')->orderByDesc('id')->limit(5)->get(),
        ];
    }

    private function dailyCounts(Builder $query, string $column, \DateTimeInterface $from)
    {
        // The column is supplied only by the controller and each database supports DATE().
        return $query->where($column, '>=', $from)
            ->selectRaw("DATE($column) as day, COUNT(*) as total")->groupBy('day')->pluck('total', 'day');
    }
}
