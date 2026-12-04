<?php

namespace App\Models;

use App\Services\CloudinaryService;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Lesson extends Model
{
    protected $fillable = [
        'skill_id',
        'instructor_id',
        'title',
        'description',
        'video_url',
        'video_public_id',
        'thumbnail_url',
        'duration_seconds',
        'transcript',
        'summary',
        'difficulty_level',
        'processing_status',
        'status',
    ];

    protected function videoPlaybackUrl(): Attribute
    {
        return Attribute::get(function (): ?string {
            if ($this->video_public_id) {
                return app(CloudinaryService::class)->generatePlaybackUrl($this->video_public_id);
            }

            $url = $this->video_url;

            return $url && preg_match(CloudinaryService::LESSON_VIDEO_URL, $url)
                ? app(CloudinaryService::class)->lessonVideoPlaybackUrl($url)
                : $url;
        });
    }

    public function scopeReadyForQuizGeneration(Builder $query): Builder
    {
        return $query->where('status', 'published')
            ->where('processing_status', 'ready')
            ->whereNotNull('transcript');
    }

    public function nextContentVersion(): int
    {
        return max((int) $this->content_version, (int) $this->pending_content_version, (int) $this->cancelled_content_version) + 1;
    }

    public function skill(): BelongsTo
    {
        return $this->belongsTo(Skill::class);
    }

    public function instructor(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function guidedPaths(): HasMany
    {
        return $this->hasMany(Path::class, 'project_guide_lesson_id');
    }

    public function pathItems(): HasMany
    {
        return $this->hasMany(PathItem::class);
    }

    public function tutorMessages(): HasMany
    {
        return $this->hasMany(TutorMessage::class);
    }

    public function generatedQuizzes(): HasMany
    {
        return $this->hasMany(Quiz::class, 'source_lesson_id');
    }
}
