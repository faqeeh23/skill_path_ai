<?php

namespace App\Services\Learning;

use App\Models\Lesson;
use App\Models\PathItem;
use App\Models\User;

class LessonAccess
{
    public function item(User $user, Lesson $lesson): PathItem
    {
        abort_unless($lesson->status === 'published' && $lesson->processing_status === 'ready', 404);

        $item = PathItem::query()->where('lesson_id', $lesson->id)
            ->whereHas('enrollment', fn ($query) => $query->where('user_id', $user->id)->where('status', 'active'))
            ->firstOrFail();

        abort_unless($lesson->readyForPlayback(), response()->json([
            'reason' => 'media_unavailable',
            'message' => 'The lesson video is unavailable. No allowance was consumed.',
        ], 409));

        return $item;
    }
}
