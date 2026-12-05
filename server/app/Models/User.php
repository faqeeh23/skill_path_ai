<?php

namespace App\Models;

use App\Services\EmailVerificationService;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, \Laravel\Cashier\Billable, Notifiable;

    protected static function booted(): void
    {
        static::creating(function (User $user) {
            $user->billing_eligible_at = now();
        });
    }

    protected $attributes = [
        'role' => 'student',
        'is_active' => true,
    ];

    protected $fillable = [
        'name',
        'email',
        'password_hash',
        'password',
        'tow_factor_secret',
        'tow_factor_recovery_codes',
        'google_id',
    ];

    protected $hidden = [
        'password_hash',
        'remember_token',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'google_id', 'stripe_id', 'pm_type', 'pm_last_four',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password_hash' => 'hashed',
            'is_active' => 'boolean',
            'learning_preferences' => 'array',
            'trial_ends_at' => 'datetime', 'trial_started_at' => 'datetime', 'billing_eligible_at' => 'datetime',
        ];
    }

    public function getAuthPasswordName(): string
    {
        return 'password_hash';
    }

    public function isActive(): bool
    {
        return $this->is_active;
    }

    protected function password(): Attribute
    {
        // Keep existing Laravel callers and factories compatible with the renamed column.
        return Attribute::make(
            get: fn (): ?string => $this->password_hash,
            set: fn (string $value): array => [
                'password_hash' => $this->castAttributeAsHashedString('password_hash', $value),
            ],
        );
    }

    public function instructedLessons(): HasMany
    {
        return $this->hasMany(Lesson::class, 'instructor_id');
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    public function tutorMessages(): HasMany
    {
        return $this->hasMany(TutorMessage::class);
    }

    public function createdQuizzes(): HasMany
    {
        return $this->hasMany(Quiz::class, 'created_by');
    }

    public function reviewedQuizzes(): HasMany
    {
        return $this->hasMany(Quiz::class, 'reviewed_by');
    }

    public function skills(): BelongsToMany
    {
        return $this->belongsToMany(Skill::class, 'user_skills')
            ->using(UserSkill::class)->withPivot('mastery_score', 'updated_at');
    }

    public function sendEmailVerificationNotification(): void
    {
        app(EmailVerificationService::class)->send($this);
    }
}
