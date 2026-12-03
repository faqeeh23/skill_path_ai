<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Services\Learning\LessonAccess;
use Illuminate\Http\Request;

class LessonController extends Controller
{
    public function show(Request $request, Lesson $lesson, LessonAccess $access): array
    {
        $item = $access->item($request->user(), $lesson);

        return ['lesson' => $lesson->only(['id', 'title', 'description', 'transcript', 'summary', 'duration_seconds', 'content_version']),
            'playback_url' => $lesson->video_playback_url,
            'position_seconds' => $item->last_position_seconds, 'completed_at' => $item->completed_at];
    }

    public function progress(Request $request, Lesson $lesson, LessonAccess $access)
    {
        $data = $request->validate(['position_seconds' => 'required|integer|min:0|max:86400', 'completed' => 'sometimes|boolean']);
        $item = $access->item($request->user(), $lesson);
        $item->last_position_seconds = min($data['position_seconds'], $lesson->duration_seconds ?: 86400);
        $item->last_accessed_at = now();
        if ($data['completed'] ?? false) {
            $item->completed_at ??= now();
        }
        $item->save();

        return response()->noContent();
    }
}
