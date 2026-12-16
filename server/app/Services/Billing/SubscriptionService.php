<?php

namespace App\Services\Billing;

use App\Enums\BillingPlan;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class SubscriptionService
{
    public function plan(User $user): BillingPlan
    {
        if (! config('billing.enabled') || $user->role !== 'student') {
            return BillingPlan::Open;
        }
        $subscription = $user->subscriptions()->where('type', 'default')->first();
        if ($subscription && $subscription->stripe_status === 'active' && ! $subscription->ended()
            && $subscription->stripe_price === config('billing.pro.price_id')
            && DB::table('billing_webhook_events')->where('user_id', $user->id)->where('subscription_id', $subscription->stripe_id)
                ->where('status', 'processed')->whereNotNull('invoice_id')->where('amount_paid', '>', 0)->where('paid_through', '>', now())
                ->where('currency', 'usd')->where('test_mode', config('billing.test_mode'))->exists()) {
            return BillingPlan::Pro;
        }
        // An unpaid/incomplete upgrade never destroys a still-valid local trial.
        if ($user->trial_ends_at?->isFuture()) {
            return BillingPlan::Trial;
        }

        return $user->trial_started_at || $user->trial_ends_at || $user->subscriptions()->exists() ? BillingPlan::Expired : BillingPlan::Eligible;
    }

    public function requiresPlanSelection(User $user, BillingPlan $plan): bool
    {
        if (in_array($plan, [BillingPlan::Open, BillingPlan::Trial, BillingPlan::Pro], true)
            || ! $user->billing_eligible_at || $user->trial_started_at || $user->trial_ends_at) {
            return false;
        }

        return ! DB::table('billing_webhook_events')->where('user_id', $user->id)
            ->where('status', 'processed')->whereNotNull('invoice_id')->where('amount_paid', '>', 0)
            ->where('currency', 'usd')->where('test_mode', config('billing.test_mode'))->exists();
    }

    public function tutorLimit(User $user): int
    {
        return match ($this->plan($user)) {
            BillingPlan::Open => config('ai.daily_tutor_limit'), BillingPlan::Trial => max(0, config('billing.trial.tutor_limit')), BillingPlan::Pro => max(0, config('billing.pro.tutor_limit')), default => 0
        };
    }
}
