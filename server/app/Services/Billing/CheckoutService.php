<?php

namespace App\Services\Billing;

use App\Exceptions\BillingDenied;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CheckoutService
{
    public function __construct(private StripeGateway $stripe) {}

    public function create(User $user): array
    {
        if (! config('billing.enabled')) {
            throw new BillingDenied('billing_unavailable', 'Billing is unavailable.', 503);
        }
        $lock = Cache::lock('billing-checkout:'.$user->id, 120);
        if (! $lock->get()) {
            throw new BillingDenied('checkout_in_progress', 'Another checkout request is in progress. Please retry.', 409);
        }
        try {
            $this->stripe->price();
            // Persist the operation before contacting Stripe: a timeout must reuse the same idempotency key.
            DB::transaction(function () use ($user) {
                User::lockForUpdate()->findOrFail($user->id);
                if (! DB::table('billing_checkout_operations')->where('user_id', $user->id)->exists()) {
                    DB::table('billing_checkout_operations')->insert(['id' => (string) Str::uuid(), 'user_id' => $user->id, 'generation' => 1, 'created_at' => now(), 'updated_at' => now()]);
                }
            });
            $operation = DB::table('billing_checkout_operations')->where('user_id', $user->id)->first();
            $customer = $this->stripe->customer($user);
            $subscriptions = $this->stripe->subscriptions($customer);
            $session = $operation->stripe_session_id ? $this->stripe->session($operation->stripe_session_id) : null;
            if ($session !== null) {
                if (($session['customer'] ?? null) !== $customer) {
                    throw new BillingDenied('checkout_owner_mismatch', 'The checkout does not belong to this account.', 409);
                }
            }
            $blocking = collect($subscriptions)->reject(fn ($subscription) => in_array($subscription['status'], ['canceled', 'incomplete_expired'], true));
            if ($blocking->isNotEmpty()) {
                if (($session['status'] ?? null) === 'complete' && ($session['payment_status'] ?? null) === 'paid'
                    && ($session['livemode'] ?? true) === false
                    && filled($session['subscription'] ?? null)
                    && $blocking->contains(fn ($subscription) => $subscription['status'] === 'active' && ($subscription['id'] ?? null) === ($session['subscription'] ?? null))) {
                    return ['session_id' => $operation->stripe_session_id, 'checkout_completed' => true, 'test_mode' => true];
                }
                throw new BillingDenied('payment_pending', 'You already have a Stripe subscription or a payment in progress. Open Manage in Stripe to review it.', 409);
            }
            if ($session !== null) {
                if (($session['status'] ?? null) === 'open') {
                    return $this->response($session);
                }
                if (in_array($session['status'] ?? null, ['expired', 'complete'], true)) {
                    DB::table('billing_checkout_operations')->where('id', $operation->id)->update(['generation' => ++$operation->generation, 'stripe_session_id' => null, 'updated_at' => now()]);
                }
            }
            $session = $this->stripe->checkout($customer, 'skillpath-checkout-'.$operation->id.'-'.$operation->generation);
            $response = $this->response($session);
            DB::table('billing_checkout_operations')->where('id', $operation->id)->update(['stripe_session_id' => $session['id'], 'updated_at' => now()]);

            return $response;
        } finally {
            $lock->release();
        }
    }

    private function response(array $session): array
    {
        if (($session['livemode'] ?? true) || ! str_starts_with($session['url'] ?? '', 'https://checkout.stripe.com/')) {
            throw new BillingDenied('invalid_checkout', 'A valid test checkout is unavailable.', 503);
        }

        return ['checkout_url' => $session['url'], 'session_id' => $session['id'], 'test_mode' => true];
    }
}
