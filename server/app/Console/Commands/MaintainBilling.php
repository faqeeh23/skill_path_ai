<?php

namespace App\Console\Commands;

use App\Enums\BillingPlan;
use App\Models\User;
use App\Services\Billing\BillingNotifier;
use App\Services\Billing\BillingReconciler;
use App\Services\Billing\SubscriptionService;
use Illuminate\Console\Command;

class MaintainBilling extends Command
{
    protected $signature = 'billing:maintain {--reconcile}';

    protected $description = 'Send one trial reminder and optionally reconcile current Stripe state without changing learning records.';

    public function handle(BillingReconciler $reconciler): int
    {
        if (! config('billing.enabled')) {
            return self::SUCCESS;
        }
        $failures = 0;
        User::where('role', 'student')->whereNotNull('email_verified_at')->orderBy('id')->chunkById(100, function ($users) use ($reconciler, &$failures) {
            foreach ($users as $user) {
                if ($this->option('reconcile') && $user->stripe_id) {
                    try {
                        $reconciler->forUser($user);
                    } catch (\Throwable $error) {
                        $failures++;
                    }
                }
                if (app(SubscriptionService::class)->plan($user) === BillingPlan::Pro) {
                    continue;
                }
                if (! $user->trial_ends_at || ! $user->trial_ends_at->isFuture() || $user->trial_ends_at->gt(now()->addDays(2))) {
                    continue;
                }
                app(BillingNotifier::class)->once($user, 'trial-reminder:'.$user->trial_ends_at->timestamp, 'Trial ending soon', 'Your card-free trial ends '.$user->trial_ends_at->toDateString().'. It does not convert automatically. Your history remains available.');
            }
        });
        $this->info('Billing maintenance completed; reconciliation failures: '.$failures);

        return $failures ? self::FAILURE : self::SUCCESS;
    }
}
