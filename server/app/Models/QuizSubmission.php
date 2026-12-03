<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class QuizSubmission extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'enrollment_id',
        'quiz_id',
        'started_at',
        'submitted_at',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'question_snapshot' => 'array',
            'draft_answers' => 'array',
            'score_result' => 'array',
            'submitted_at' => 'datetime',
        ];
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(Enrollment::class);
    }

    public function quiz(): BelongsTo
    {
        return $this->belongsTo(Quiz::class);
    }

    public function answers(): HasMany
    {
        return $this->hasMany(QuizAnswer::class, 'submission_id');
    }

    public function remedialItems(): HasMany
    {
        return $this->hasMany(PathItem::class, 'trigger_submission_id');
    }
}
