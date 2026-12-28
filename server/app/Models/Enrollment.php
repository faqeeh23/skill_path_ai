<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Enrollment extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'path_id',
        'status',
        'enrolled_at',
    ];

    protected $hidden = ['active_user_id'];

    protected function casts(): array
    {
        return [
            'enrolled_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function path(): BelongsTo
    {
        return $this->belongsTo(Path::class);
    }

    public function pathItems(): HasMany
    {
        return $this->hasMany(PathItem::class)
            ->orderBy('sequence')->orderBy('id');
    }

    public function visiblePathItems(): HasMany
    {
        return $this->pathItems()->where(fn ($items) => $items->whereNotNull('completed_at')
            ->orWhereHas('lesson', fn ($lesson) => $lesson->where('status', 'published')->where('processing_status', 'ready')));
    }

    public function quizSubmissions(): HasMany
    {
        return $this->hasMany(QuizSubmission::class);
    }

    public function pendingPlacement(): ?QuizSubmission
    {
        return $this->quizSubmissions()->whereNull('submitted_at')
            ->whereNotNull('started_at')->whereNotNull('question_snapshot')
            ->whereHas('quiz', fn ($query) => $query->where('path_id', $this->path_id))
            ->with('quiz')->latest('id')->first();
    }

    public function completedPlacementId(): ?int
    {
        return $this->quizSubmissions()
            ->whereNotNull('submitted_at')
            ->whereHas('quiz', fn ($quiz) => $quiz->where('path_id', $this->path_id))
            ->latest('submitted_at')->latest('id')->value('id');
    }

    public function project(): HasOne
    {
        return $this->hasOne(Project::class);
    }
}
