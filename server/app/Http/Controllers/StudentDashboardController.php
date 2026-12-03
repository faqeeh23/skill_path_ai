<?php

namespace App\Http\Controllers;

use App\Models\CareerGoal;
use App\Models\Skill;
use App\Models\Quiz;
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
            'path.careerGoal:'.CareerGoal::SUMMARY_COLUMNS,
            'path.skills:id,parent_id,name,slug,icon_url,catalog_key',
            'project:id,enrollment_id,title,status',
        ])->first();

        if (! $enrollment) {
            return response()->json(['path' => null]);
        }

        $items = $enrollment->visiblePathItems()
            ->with('lesson:id,title,description,duration_seconds,video_url,video_public_id')
            ->get(['id', 'lesson_id', 'completed_at', 'last_position_seconds']);

        $next = $items->firstWhere('completed_at', null);
        $submissionIds = $enrollment->quizSubmissions()->whereNotNull('submitted_at')->select('quiz_id');
        $checkpoints = Quiz::where(fn ($query) => $query->where('path_id', $enrollment->path_id)->orWhereIn('skill_id', $enrollment->path->skills->pluck('id')))
            ->where(fn ($query) => $query->where('status', 'published')->orWhereIn('id', $submissionIds))
            ->withExists(['submissions as submitted' => fn ($query) => $query
                ->where('enrollment_id', $enrollment->id)->whereNotNull('submitted_at')])
            ->orderBy('id')->get();

        $path = $enrollment->path;
        $technologies = Skill::includingAncestors($path->skills)->whereNull('parent_id')
            ->sortBy('name')->values()->map(fn (Skill $skill) => $skill->only(['id', 'name', 'slug', 'icon_url', 'catalog_key']));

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
                ...$next->lesson->makeHidden('video_public_id')->toArray(),
                'video_url' => $next->lesson->video_playback_url,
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
