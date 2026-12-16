<?php

namespace App\Http\Controllers\Billing;

use App\Enums\BillingPlan;
use App\Enums\Feature;
use App\Http\Controllers\Controller;
use App\Services\Billing\BillingReconciler;
use App\Services\Billing\CheckoutService;
use App\Services\Billing\EntitlementService;
use App\Services\Billing\StripeGateway;
use App\Services\Billing\SubscriptionService;
use App\Services\Billing\TrialService;
use App\Services\Billing\UsageLimitService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BillingController extends Controller
{
    public function plans(): array
    {
        return ['enabled' => (bool) config('billing.enabled'), 'test_mode' => true, 'currency' => 'usd', 'amount' => 1999, 'interval' => 'month',
            'trial_days' => config('billing.trial.days'), 'trial_lessons' => config('billing.trial.lesson_limit'),
            'trial_tutor_limit' => config('billing.trial.tutor_limit'), 'pro_tutor_limit' => config('billing.pro.tutor_limit'),
            'checkout_configured' => config('billing.enabled') && filled(config('billing.pro.price_id')),
            'trial_requires_card' => false, 'auto_converts_trial' => false];
    }

    public function subscription(Request $request, SubscriptionService $service, EntitlementService $entitlements, UsageLimitService $usage): array
    {
        $user = $request->user();
        $subscription = $user->subscription('default');
        $checkout = null;
        if ($request->filled('session_id')) {
            $session = $this->ownedSession($request, app(StripeGateway::class));
            $checkout = ['status' => $session['status'], 'payment_status' => $session['payment_status']];
            if ($checkout['status'] === 'complete' && $checkout['payment_status'] === 'paid'
                && ($session['currency'] ?? null) === 'usd' && is_int($session['amount_total'] ?? null)) {
                $checkout['amount_total'] = $session['amount_total'];
                $checkout['currency'] = $session['currency'];
            }
        }

        $plan = $service->plan($user);

        return $this->plans() + ['plan' => $plan->value, 'requires_plan_selection' => $service->requiresPlanSelection($user, $plan),
            'requires_path_selection' => ! $user->enrollments()->exists(),
            'trial_started_at' => $user->trial_started_at, 'trial_ends_at' => $user->trial_ends_at,
            'provider_status' => $subscription?->stripe_status, 'ends_at' => $subscription?->ends_at, 'cancel_at_period_end' => $subscription?->onGracePeriod() ?? false,
            'lesson_remaining' => $entitlements->remainingLessons($user), 'usage' => $usage->usage($user), 'checkout' => $checkout,
            'portal_available' => config('billing.enabled') && filled($user->stripe_id),
            'features' => collect(Feature::cases())->mapWithKeys(fn ($feature) => [$feature->value => $entitlements->allows($user, $feature)])->all()];
    }

    public function trial(Request $request, TrialService $service)
    {
        abort_unless(config('billing.enabled'), 503, 'Billing is not enabled.');
        $service->start($request->user());

        return response()->noContent();
    }

    public function checkout(Request $request, CheckoutService $service)
    {
        return response()->json($service->create($request->user()));
    }

    public function portal(Request $request, StripeGateway $stripe)
    {
        return ['portal_url' => $stripe->portal($request->user())];
    }

    public function reconcile(Request $request, StripeGateway $stripe, BillingReconciler $reconciler, SubscriptionService $subscriptions)
    {
        $session = $this->ownedSession($request, $stripe);
        abort_unless($session['status'] === 'complete' && $session['payment_status'] === 'paid', 409, 'Stripe has not confirmed this payment yet.');
        $user = $request->user();
        if ($subscriptions->plan($user) !== BillingPlan::Pro) {
            $reconciler->forUser($user);
        }

        return response()->noContent();
    }

    private function ownedSession(Request $request, StripeGateway $stripe): array
    {
        $sessionId = $request->validate(['session_id' => 'required|string|max:255|starts_with:cs_test_'])['session_id'];
        $user = $request->user();
        abort_unless($user->stripe_id && DB::table('billing_checkout_operations')->where('user_id', $user->id)->where('stripe_session_id', $sessionId)->exists(), 404);
        $session = $stripe->session($sessionId);
        abort_unless(($session['customer'] ?? null) === $user->stripe_id && ! ($session['livemode'] ?? true), 404);

        return $session;
    }

    public function invoices(Request $request, StripeGateway $stripe): array
    {
        return ['test_mode' => true, 'invoices' => collect($stripe->invoices($request->user()))->map(fn ($invoice) => [
            'id' => $invoice['id'], 'number' => $invoice['number'] ?? null, 'status' => $invoice['status'], 'amount_paid' => $invoice['amount_paid'],
            'currency' => $invoice['currency'], 'created' => $invoice['created'], 'url' => $invoice['hosted_invoice_url'] ?? null])->all()];
    }
}
