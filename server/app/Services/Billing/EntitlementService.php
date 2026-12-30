<?php

namespace App\Services\Billing;

use App\Enums\BillingPlan;
use App\Enums\Feature;
use App\Exceptions\BillingDenied;
use App\Models\Lesson;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class EntitlementService
{
    public function __construct(private SubscriptionService $subscriptions) {}

    public function allows(User $user, Feature $feature): bool
    {
        return $feature === Feature::History || $this->planAllows($this->subscriptions->plan($user), $feature);
    }

    private function planAllows(BillingPlan $plan, Feature $feature): bool
    {
        return match ($plan) {
            BillingPlan::Open, BillingPlan::Pro => true,
            BillingPlan::Trial => $feature !== Feature::Project,
            default => false,
        };
    }

    public function ensure(User $user, Feature $feature): void
    {
        if (! $this->allows($user, $feature)) {
            throw new BillingDenied($this->subscriptions->plan($user) === BillingPlan::Eligible ? 'trial_available' : 'subscription_required', 'Activate your available trial or upgrade to continue this learning feature.');
        }
    }

    public function lessonStatus(User $user, Lesson $lesson): array
    {
        return $this->lessonStatuses($user, [$lesson->id])[$lesson->id];
    }

    public function lessonStatuses(User $user, array $lessonIds): array
    {
        if (! $lessonIds) {
            return [];
        }
        $plan = $this->subscriptions->plan($user);
        $allowed = $this->planAllows($plan, Feature::Lesson);
        $trial = $plan === BillingPlan::Trial;
        $access = $trial ? DB::table('trial_lesson_access')->where('user_id', $user->id)->pluck('lesson_id')->flip() : null;
        $remaining = $trial ? max(0, config('billing.trial.lesson_limit') - $access->count()) : null;
        $statuses = [];
        foreach ($lessonIds as $id) {
            $unlocked = ! $trial || $access->has($id);
            $statuses[$id] = [
                'allowed' => $allowed && $unlocked,
                'can_unlock' => $allowed && ! $unlocked && $remaining > 0,
                'reason' => ! $allowed ? 'subscription_required' : (! $unlocked ? 'lesson_locked' : null),
                'remaining' => $remaining,
            ];
        }

        return $statuses;
    }

    public function remainingLessons(User $user): ?int
    {
        if ($this->subscriptions->plan($user) !== BillingPlan::Trial) {
            return null;
        }

        return max(0, config('billing.trial.lesson_limit') - DB::table('trial_lesson_access')->where('user_id', $user->id)->count());
    }

    public function ensureLesson(User $user, Lesson $lesson): void
    {
        $state = $this->lessonStatus($user, $lesson);
        if (! $state['allowed']) {
            throw new BillingDenied($state['reason'], 'This lesson is locked. Review your remaining allowance before unlocking or upgrade.');
        }
    }

    public function unlock(User $user, Lesson $lesson): array
    {
        // Caller must resolve ownership/enrollment/availability before this transaction.
        return DB::transaction(function () use ($user, $lesson) {
            $user = User::lockForUpdate()->findOrFail($user->id);
            $this->ensure($user, Feature::Lesson);
            if (! $lesson->video_playback_url) {
                throw new BillingDenied('media_unavailable', 'No playable media is available. No allowance was consumed.', 409);
            }
            if ($this->subscriptions->plan($user) === BillingPlan::Trial) {
                $existing = DB::table('trial_lesson_access')->where('user_id', $user->id)->where('lesson_id', $lesson->id)->exists();
                if (! $existing && $this->remainingLessons($user) === 0) {
                    throw new BillingDenied('lesson_limit_reached', 'Your distinct-lesson trial allowance is exhausted.');
                }
                if (! $existing) {
                    DB::table('trial_lesson_access')->insert(['user_id' => $user->id, 'lesson_id' => $lesson->id, 'created_at' => now()]);
                }
            }

            return $this->lessonStatus($user, $lesson);
        });
    }

    public function checkpoint(User $user, int $skillId): void
    {
        $this->ensure($user, Feature::Checkpoint);
        if ($this->subscriptions->plan($user) === BillingPlan::Trial
            && ! DB::table('trial_lesson_access')->join('lessons', 'lessons.id', '=', 'trial_lesson_access.lesson_id')
                ->where('trial_lesson_access.user_id', $user->id)->where('lessons.skill_id', $skillId)->exists()) {
            throw new BillingDenied('checkpoint_locked', 'Unlock an eligible lesson for this skill before taking its checkpoint.');
        }
    }
}
