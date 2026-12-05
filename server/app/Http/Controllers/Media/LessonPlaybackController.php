<?php

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Services\Billing\EntitlementService;
use App\Services\Learning\LessonAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LessonPlaybackController extends Controller
{
    public function show(Request $request, Lesson $lesson): JsonResponse
    {
        $user = $request->user();
        $canPlay = match ($user->role) {
            'admin' => true,
            'instructor' => (int) $lesson->instructor_id === (int) $user->id,
            'student' => $lesson->status === 'published' && $lesson->pathItems()
                ->whereHas('enrollment', fn (Builder $query) => $query->whereBelongsTo($user)->where('status', 'active'))
                ->exists(),
            default => false,
        };

        abort_unless($canPlay, 403);
        if ($user->role === 'student') {
            app(LessonAccess::class)->item($user, $lesson);
            app(EntitlementService::class)->ensureLesson($user, $lesson);
        }
        $url = $lesson->video_playback_url;
        abort_unless($url, 404);

        return response()->json([
            'lesson_id' => $lesson->id,
            'playback_url' => $url,
            'duration_seconds' => $lesson->duration_seconds,
        ])->header('Cache-Control', 'private, no-store');
    }
}
