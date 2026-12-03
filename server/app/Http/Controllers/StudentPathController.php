<?php

namespace App\Http\Controllers;

use App\Models\CareerGoal;
use App\Models\Path;
use App\Services\Learning\PersonalizedPathService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class StudentPathController extends Controller
{
    public function index(Request $request): array
    {
        $enrollments = $request->user()->enrollments()
            ->with('path:id,career_goal_id,title,slug,description,is_active', 'path.careerGoal:'.CareerGoal::SUMMARY_COLUMNS)
            ->withCount([
                'visiblePathItems as lessons_count',
                'visiblePathItems as completed_lessons_count' => fn ($items) => $items->whereNotNull('completed_at'),
            ])
            ->orderByDesc('enrolled_at')->orderByDesc('id')->get();
        $active = $enrollments->firstWhere('status', 'active');

        return [
            'enrollments' => $enrollments,
            'lessons' => $active?->visiblePathItems()
                ->with('lesson:id,title,description,duration_seconds,status')
                ->get(['id', 'lesson_id', 'completed_at', 'reason']) ?? [],
        ];
    }

    public function activate(Request $request, Path $path): Response
    {
        $student = $request->user();

        $student->getConnection()->transaction(function () use ($student, $path) {
            $student->newQuery()->lockForUpdate()->findOrFail($student->id);
            $available = Path::query()->availableToLearners()->lockForUpdate()->findOrFail($path->id);

            $student->enrollments()->where('status', 'active')
                ->where('path_id', '<>', $available->id)->update(['status' => 'paused']);
            $enrollment = $student->enrollments()->updateOrCreate(['path_id' => $available->id], ['status' => 'active']);
            app(PersonalizedPathService::class)->generate($enrollment);
        }, 3);

        return response()->noContent();
    }
}
