<?php

namespace App\Http\Controllers;

use App\Models\Skill;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StudentDashboardController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $student = $request->user();
        abort_unless($student->role === 'student', 403);

        $enrollment = $student->enrollments()->where('status', 'active')->with([
            'path:id,career_goal_id,title,slug,description',
            'path.careerGoal:id,name',
            'path.skills:id,parent_id,name,slug,icon_url',
            'project:id,enrollment_id,title,status',
        ])->first();

        if (! $enrollment) {
            return response()->json(['path' => null]);
        }

        $items = $enrollment->visiblePathItems()
            ->with('lesson:id,title,description,duration_seconds,video_url')
            ->get(['id', 'lesson_id', 'completed_at', 'last_position_seconds']);

        $next = $items->firstWhere('completed_at', null);
        $submissionIds = $enrollment->quizSubmissions()->whereNotNull('submitted_at')->select('quiz_id');
        $checkpoints = $enrollment->path->quizzes()
            ->where(fn ($query) => $query->where('status', 'published')->orWhereIn('id', $submissionIds))
            ->withExists(['submissions as submitted' => fn ($query) => $query
                ->where('enrollment_id', $enrollment->id)->whereNotNull('submitted_at')])
            ->orderBy('id')->get();

        $path = $enrollment->path;
        $technologies = Skill::includingAncestors($path->skills)->whereNull('parent_id')
            ->sortBy('name')->values()->map(fn (Skill $skill) => $skill->only(['id', 'name', 'slug', 'icon_url']));

        return response()->json([
            'path' => $path->withoutRelations()->toArray() + [
                'career_goal' => $path->careerGoal,
                'skills' => $technologies,
            ],
            'lessons' => [
                'total' => $items->count(),
                'completed' => $items->whereNotNull('completed_at')->count(),
            ],
            'next_lesson' => $next ? [
                ...$next->lesson->toArray(),
                'resume_at' => $next->last_position_seconds,
            ] : null,
            'checkpoint' => [
                'total' => $checkpoints->count(),
                'submitted' => $checkpoints->where('submitted', true)->count(),
                'next' => $checkpoints->firstWhere('submitted', false)?->title,
            ],
            'project' => $enrollment->project,
        ]);
    }
}
