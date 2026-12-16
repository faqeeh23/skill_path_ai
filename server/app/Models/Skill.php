<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

class Skill extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'parent_id',
        'name',
        'slug',
        'icon_url',
        'icon_public_id',
    ];

    protected $hidden = [
        'icon_public_id',
    ];

    public static function includingAncestors(Collection $skills): Collection
    {
        $hierarchy = $skills->keyBy('id');
        $pending = $hierarchy;

        while ($pending->isNotEmpty()) {
            $parentIds = $pending->pluck('parent_id')
                ->filter(fn ($id) => $id !== null && ! $hierarchy->has($id))
                ->unique()->values();
            if ($parentIds->isEmpty()) {
                break;
            }

            $pending = self::query()->whereKey($parentIds->all())
                ->get(['id', 'parent_id', 'name', 'slug', 'icon_url', 'catalog_key'])->keyBy('id');
            $hierarchy = $hierarchy->union($pending);
        }

        return $hierarchy;
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Skill::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Skill::class, 'parent_id');
    }

    public function prerequisites(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'skill_prerequisites', 'skill_id', 'prerequisite_skill_id');
    }

    public function paths(): BelongsToMany
    {
        return $this->belongsToMany(Path::class, 'path_skills')
            ->using(PathSkill::class)->withPivot('importance_score', 'target_mastery');
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'user_skills')
            ->using(UserSkill::class)->withPivot('mastery_score', 'updated_at');
    }

    public function lessons(): HasMany
    {
        return $this->hasMany(Lesson::class);
    }

    public function quizSourceLessons(): HasMany
    {
        return $this->lessons()->readyForQuizGeneration()->orderBy('id')->limit(3);
    }

    public function loadInstructorQuizSources(int $instructorId): void
    {
        $this->load(['quizSourceLessons' => fn ($query) => $query->where('instructor_id', $instructorId)]);
    }

    public function quizGenerationContext(): ?string
    {
        $context = mb_substr(trim($this->quizSourceLessons->pluck('transcript')->implode("\n\n")), 0, 16000);

        return mb_strlen($context) >= 50 ? $context : null;
    }

    public function quizzes(): HasMany
    {
        return $this->hasMany(Quiz::class);
    }

    public function quizQuestions(): HasMany
    {
        return $this->hasMany(QuizQuestion::class);
    }
}
