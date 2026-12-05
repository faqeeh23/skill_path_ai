<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

class Path extends Model
{
    protected $fillable = [
        'career_goal_id',
        'title',
        'slug',
        'description',
        'thumbnail_url',
        'project_guide_lesson_id',
        'is_active',
        'template_slug',
        'template_version',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'template_version' => 'integer',
        ];
    }

    public function scopeAvailableToLearners(Builder $query): Builder
    {
        return $query->where('is_active', true)
            ->whereHas('skills', fn ($skills) => $skills->where('path_skills.is_required', true));
    }

    public function careerGoal(): BelongsTo
    {
        return $this->belongsTo(CareerGoal::class);
    }

    public function projectGuideLesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }

    public function skills(): BelongsToMany
    {
        return $this->belongsToMany(Skill::class, 'path_skills')
            ->using(PathSkill::class)->withPivot('importance_score', 'target_mastery', 'sequence', 'stage', 'is_required');
    }

    public function instructors(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'path_instructors');
    }

    public function placementSkills(): BelongsToMany
    {
        return $this->skills()->wherePivot('is_required', true)->whereDoesntHave('children')
            ->orderByPivot('sequence')->orderBy('skills.id');
    }

    public function publishedPlacementSkillIds(): Collection
    {
        return QuizQuestion::query()->whereHas('quiz', fn ($quiz) =>
            $quiz->where('path_id', $this->id)->where('status', 'published'))->distinct()->pluck('skill_id');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    public function quizzes(): HasMany
    {
        return $this->hasMany(Quiz::class);
    }
}
