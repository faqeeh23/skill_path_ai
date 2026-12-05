<?php

namespace App\Services\Billing;

use App\Exceptions\BillingDenied;
use App\Models\User;
use Laravel\Cashier\Cashier;
use Stripe\Exception\ApiErrorException;

class StripeGateway
{
    private function call(callable $call): mixed
    {
        $secret = config('cashier.secret', '');
        if (! config('billing.enabled') || ! config('billing.test_mode') || ! preg_match('/^(sk|rk)_test_/', $secret)) {
            throw new BillingDenied('billing_unavailable', 'Test-mode billing is not configured.', 503);
        }
        try {
            return $call(Cashier::stripe());
        } catch (ApiErrorException $error) {
            throw new BillingDenied('provider_unavailable', 'Stripe could not complete this operation. Retry or contact the administrator.', 503);
        }
    }

    public function price(): array
    {
        $id = config('billing.pro.price_id');
        if (! is_string($id) || ! str_starts_with($id, 'price_')) {
            throw new BillingDenied('price_unconfigured', 'The Pro price has not been configured.', 503);
        }
        $price = $this->call(fn ($stripe) => $stripe->prices->retrieve($id, ['expand' => ['product']])->toArray());

        return $this->validatePrice($price);
    }

    public function validatePrice(array $price): array
    {
        if (($price['livemode'] ?? true) || ! ($price['active'] ?? false) || ($price['unit_amount'] ?? null) !== 1999
            || ($price['currency'] ?? null) !== 'usd' || ($price['recurring']['interval'] ?? null) !== 'month'
            || ($price['recurring']['interval_count'] ?? 0) !== 1 || ($price['recurring']['usage_type'] ?? 'licensed') !== 'licensed'
            || ! ($price['product']['active'] ?? false)) {
            throw new BillingDenied('invalid_price', 'Configured price must be an active test-mode USD19.99 monthly recurring price.', 503);
        }

        return $price;
    }

    public function customer(User $user): string
    {
        return $this->call(fn () => $user->createOrGetStripeCustomer([], ['idempotency_key' => 'skillpath-customer-'.$user->id])->id);
    }

    public function subscriptions(string $customer): array
    {
        return $this->call(function ($stripe) use ($customer) {
            $items = [];
            foreach ($stripe->subscriptions->all(['customer' => $customer, 'status' => 'all', 'limit' => 100])->autoPagingIterator() as $item) {
                $items[] = $item->toArray();
            }

return $items;
        });
    }

    public function checkout(string $customer, string $key): array
    {
        $url = rtrim(config('billing.frontend_url'), '/');

        return $this->call(fn ($stripe) => $stripe->checkout->sessions->create(['mode' => 'subscription', 'customer' => $customer,
            'line_items' => [['price' => config('billing.pro.price_id'), 'quantity' => 1]], 'subscription_data' => ['metadata' => ['type' => 'default']],
            'success_url' => $url.'/billing/success?session_id={CHECKOUT_SESSION_ID}', 'cancel_url' => $url.'/billing/canceled'], ['idempotency_key' => $key])->toArray());
    }

    public function session(string $id): array
    {
        return $this->call(fn ($stripe) => $stripe->checkout->sessions->retrieve($id)->toArray());
    }

    public function subscription(string $id): array
    {
        return $this->call(fn ($stripe) => $stripe->subscriptions->retrieve($id)->toArray());
    }

    public function invoice(string $id): array
    {
        return $this->call(fn ($stripe) => $stripe->invoices->retrieve($id)->toArray());
    }

    public function invoices(User $user): array
    {
        return ! $user->stripe_id ? [] : $this->call(fn ($stripe) => $stripe->invoices->all(['customer' => $user->stripe_id, 'limit' => 20])->toArray()['data']);
    }

    public function portal(User $user): string
    {
        if (! $user->stripe_id) {
            throw new BillingDenied('customer_missing', 'No Stripe billing account is associated with your account.', 409);
        }

        return $this->call(fn ($stripe) => $stripe->billingPortal->sessions->create(['customer' => $user->stripe_id, 'configuration' => config('billing.portal_configuration'), 'return_url' => rtrim(config('billing.frontend_url'), '/').'/dashboard/billing'])->url);
    }
}
