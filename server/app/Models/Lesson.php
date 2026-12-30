<?php

namespace App\Models;

use App\Services\CloudinaryService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Lesson extends Model
{
    protected $hidden = ['review_feedback'];

    // Keep review fingerprints stable before and after the first database reload.
    protected $attributes = [
        'status' => 'draft',
        'processing_status' => 'uploaded',
        'review_required' => false,
    ];

    protected $casts = [
        'review_required' => 'boolean',
        'instructor_id' => 'integer',
        'skill_id' => 'integer',
        'duration_seconds' => 'integer',
        'content_version' => 'integer',
        'pending_content_version' => 'integer',
    ];

    protected static function booted(): void
    {
        static::saving(function (Lesson $lesson) {
            // A submission is tied to a specific private draft, including its media.
            if ($lesson->review_submitted_at && ($lesson->status !== 'draft' || $lesson->pending_content_version)) {
                $lesson->review_submitted_at = null;
            }
        });
    }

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

            if (str_starts_with($url ?? '', 'practice:')) {
                return \Illuminate\Support\Facades\URL::temporarySignedRoute(
                    'practice.video', now()->addMinutes(30), ['lesson' => $this->id]
                );
            }

            return $url && preg_match(CloudinaryService::LESSON_VIDEO_URL, $url)
                ? app(CloudinaryService::class)->lessonVideoPlaybackUrl($url)
                : $url;
        });
    }

    public function scopeReadyForLearning(Builder $query): Builder
    {
        return $query->where('status', 'published')->where('processing_status', 'ready')
            ->where(fn ($media) => $media->whereRaw("TRIM(video_public_id) <> ''")
                ->orWhereRaw("TRIM(video_url) <> ''"));
    }

    public function readyForPlayback(): bool
    {
        return $this->status === 'published' && $this->processing_status === 'ready'
            && (filled($this->video_public_id) || filled($this->video_url));
    }

    public function scopeForLearnerLevel(Builder $query, ?float $mastery): Builder
    {
        $levels = match (true) {
            $mastery === null || $mastery < 0.4 => ['beginner', 'intermediate', 'advanced'],
            $mastery < 0.7 => ['intermediate', 'beginner', 'advanced'],
            default => ['advanced', 'intermediate', 'beginner'],
        };

        return $query->readyForLearning()
            ->orderByRaw('CASE difficulty_level WHEN ? THEN 0 WHEN ? THEN 1 WHEN ? THEN 2 ELSE 3 END', $levels)
            ->orderBy('id');
    }

    public function scopeReadyForQuizGeneration(Builder $query): Builder
    {
        return $query->where('status', 'published')
            ->where('processing_status', 'ready')
            ->whereNotNull('transcript');
    }

    public function reviewVersion(): string
    {
        // Exclude signed playback URLs and relationship counts, which can change between reads.
        $fields = [...$this->getFillable(), 'content_version', 'pending_content_version', 'review_submitted_at', 'review_feedback', 'review_required'];
        $values = array_map(fn ($key) => $this->getAttribute($key), $fields);

        return hash('sha256', json_encode($values, JSON_THROW_ON_ERROR));
    }

    public function loadEditorDetails(): self
    {
        $this->setAttribute('review_version', $this->reviewVersion());

        return $this->makeVisible('review_feedback')->load('skill:id,name,icon_url', 'instructor:id,name')
            ->loadCount('pathItems', 'guidedPaths', 'generatedQuizzes')->loadExists('tutorMessages')->append('video_playback_url');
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
