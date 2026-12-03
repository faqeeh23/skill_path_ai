<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TutorMessage extends Model
{
    protected function casts(): array
    {
        return ['sources' => 'array'];
    }

    public const UPDATED_AT = null;

    protected $fillable = [
        'user_id',
        'lesson_id',
        'role',
        'content',
        'sources',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }
}
