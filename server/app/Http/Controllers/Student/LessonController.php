<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Models\Quiz;
use App\Services\Billing\EntitlementService;
use App\Services\Learning\LessonAccess;
use Illuminate\Http\Request;

class LessonController extends Controller
{
    public function show(Request $request, Lesson $lesson, LessonAccess $access): array
    {
        $item = $access->item($request->user(), $lesson);

        $entitlements = app(EntitlementService::class);
        $state = $entitlements->lessonStatus($request->user(), $lesson);
        $hasQuiz = $state['allowed'] && Quiz::where('status', 'published')
            ->whereNull('path_id')->where('skill_id', $lesson->skill_id)
            ->whereHas('questions')
            ->whereHas('skill.paths', fn ($paths) => $paths->whereKey($item->enrollment->path_id))
            ->exists();

        return ['access' => $state, 'lesson' => $lesson->only(['id', 'title', 'description', 'duration_seconds', 'content_version']),
            'skill_quizzes_href' => $hasQuiz ? '/dashboard/assessment?skill='.$lesson->skill_id : null,
            'playback_url' => $state['allowed'] ? $lesson->video_playback_url : null,
            'position_seconds' => $item->last_position_seconds, 'completed_at' => $item->completed_at];
    }

    public function unlock(Request $request, Lesson $lesson, LessonAccess $access): array
    {
        $access->item($request->user(), $lesson);

        return app(EntitlementService::class)->unlock($request->user(), $lesson);
    }

    public function transcript(Request $request, Lesson $lesson, LessonAccess $access): array
    {
        $access->item($request->user(), $lesson);

        app(EntitlementService::class)->ensureLesson($request->user(), $lesson);

        return ['transcript' => $lesson->transcript, 'summary' => $lesson->summary, 'content_version' => $lesson->content_version];
    }

    public function progress(Request $request, Lesson $lesson, LessonAccess $access)
    {
        $data = $request->validate(['position_seconds' => 'required|integer|min:0|max:86400', 'completed' => 'sometimes|boolean']);
        $item = $access->item($request->user(), $lesson);
        app(EntitlementService::class)->ensureLesson($request->user(), $lesson);
        $item->last_position_seconds = min($data['position_seconds'], $lesson->duration_seconds ?: 86400);
        $item->last_accessed_at = now();
        if ($data['completed'] ?? false) {
            $item->completed_at ??= now();
        }
        $item->save();

        return response()->noContent();
    }
}
