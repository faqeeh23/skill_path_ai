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

        return PathItem::query()->where('lesson_id', $lesson->id)
            ->whereHas('enrollment', fn ($query) => $query->where('user_id', $user->id)->where('status', 'active'))
            ->firstOrFail();
    }
}
