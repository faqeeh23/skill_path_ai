<?php

namespace App\Http\Controllers\Billing;

use App\Enums\Feature;
use App\Http\Controllers\Controller;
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
            $request->validate(['session_id' => 'required|string|max:255|starts_with:cs_test_']);
            $operation = DB::table('billing_checkout_operations')->where('user_id', $user->id)->where('stripe_session_id', $request->string('session_id')->toString())->first();
            abort_unless($operation, 404);
            $session = app(StripeGateway::class)->session($operation->stripe_session_id);
            abort_unless(($session['customer'] ?? null) === $user->stripe_id, 404);
            $checkout = ['status' => $session['status'], 'payment_status' => $session['payment_status']];
            if ($checkout['status'] === 'complete' && $checkout['payment_status'] === 'paid'
                && ($session['currency'] ?? null) === 'usd' && is_int($session['amount_total'] ?? null)) {
                $checkout['amount_total'] = $session['amount_total'];
                $checkout['currency'] = $session['currency'];
            }
        }

        return $this->plans() + ['plan' => $service->plan($user)->value, 'trial_started_at' => $user->trial_started_at, 'trial_ends_at' => $user->trial_ends_at,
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

    public function invoices(Request $request, StripeGateway $stripe): array
    {
        return ['test_mode' => true, 'invoices' => collect($stripe->invoices($request->user()))->map(fn ($invoice) => [
            'id' => $invoice['id'], 'number' => $invoice['number'] ?? null, 'status' => $invoice['status'], 'amount_paid' => $invoice['amount_paid'],
            'currency' => $invoice['currency'], 'created' => $invoice['created'], 'url' => $invoice['hosted_invoice_url'] ?? null])->all()];
    }
}
