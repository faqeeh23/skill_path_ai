<?php

namespace App\Services\Billing;

use App\Exceptions\BillingDenied;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class TrialService
{
    public function start(User $user): void
    {
        DB::transaction(function () use ($user) {
            $user = User::lockForUpdate()->findOrFail($user->id);
            if ($user->role !== 'student' || ! $user->hasVerifiedEmail()) {
                throw new BillingDenied('trial_ineligible', 'Verify a student account before starting a trial.');
            }
            if ($user->trial_started_at || $user->trial_ends_at || $user->subscriptions()->exists()) {
                return;
            }
            $user->forceFill(['trial_started_at' => now(), 'trial_ends_at' => now()->addDays(max(1, config('billing.trial.days')))])->save();
        });
    }

    public function verified(User $user): void
    {
        if ($user->role === 'student' && $user->billing_eligible_at && config('billing.enabled')) {
            $this->start($user);
        }
    }
}
