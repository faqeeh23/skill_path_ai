<?php

namespace App\Services\Billing;

use App\Exceptions\BillingDenied;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class BillingEventProcessor
{
    public function __construct(private StripeGateway $stripe, private CashierSynchronizer $cashier, private BillingNotifier $notifications) {}

    public function handle(array $event): void
    {
        $id = $event['id'];
        $type = str_replace('reconciliation.', '', $event['type']);
        DB::table('billing_webhook_events')->insertOrIgnore(['id' => $id, 'type' => $event['type'], 'status' => 'received', 'test_mode' => true, 'created_at' => now(), 'updated_at' => now()]);
        try {
            DB::transaction(function () use ($event, $id, $type) {
                $record = DB::table('billing_webhook_events')->where('id', $id)->lockForUpdate()->first();
                if ($record->status === 'processed') {
                    return;
                }
                $object = $event['data']['object'];
                $customer = $object['customer'] ?? (str_starts_with($type, 'customer.') && ! str_starts_with($type, 'customer.subscription.') ? ($object['id'] ?? null) : null);
                $customer = is_array($customer) ? $customer['id'] : $customer;
                $user = $customer ? User::where('stripe_id', $customer)->lockForUpdate()->first() : null;
                $updates = ['status' => 'processed', 'processed_at' => now(), 'updated_at' => now(), 'user_id' => $user?->id];
                if ($user) {
                    $gateway = $this->stripe;
                    $subscriptionId = null;
                    if (str_starts_with($type, 'customer.subscription.')) {
                        $subscriptionId = $object['id'];
                    }
                    if (str_starts_with($type, 'checkout.session.')) {
                        $session = $gateway->session($object['id']);
                        if (($session['customer'] ?? null) !== $customer || ($session['livemode'] ?? true)) {
                            throw new \RuntimeException('Checkout ownership/mode mismatch.');
                        }
                        $subscriptionId = $session['subscription'] ?? null;
                    }
                    $invoice = null;
                    if (str_starts_with($type, 'invoice.')) {
                        $invoice = $gateway->invoice($object['id']);
                        if (($invoice['customer'] ?? null) !== $customer || ($invoice['livemode'] ?? true)) {
                            throw new \RuntimeException('Invoice ownership/mode mismatch.');
                        }
                        $subscriptionId = $invoice['subscription'] ?? $invoice['parent']['subscription_details']['subscription'] ?? null;
                    }
                    if (is_array($subscriptionId)) {
                        $subscriptionId = $subscriptionId['id'];
                    }
                    if ($subscriptionId) {
                        $subscription = $gateway->subscription($subscriptionId);
                        if (($subscription['customer'] ?? null) !== $customer || ($subscription['livemode'] ?? true)) {
                            throw new \RuntimeException('Subscription ownership/mode mismatch.');
                        }
                        // Always reconcile current provider state, never let a delayed event roll it backward.
                        // Cashier's updated handler creates missing records and preserves our generic trial.
                        $this->cashier->subscription($subscription);
                        $updates['subscription_id'] = $subscriptionId;
                    } elseif (in_array($type, ['customer.updated', 'customer.deleted', 'payment_method.automatically_updated'], true)) {
                        $this->cashier->customer($event);
                    }
                    if ($invoice && in_array($type, ['invoice.paid', 'invoice.payment_succeeded'], true) && ($invoice['status'] ?? null) === 'paid' && $subscriptionId) {
                        $end = 0;
                        foreach ($invoice['lines']['data'] ?? [] as $line) {
                            $price = $line['price']['id'] ?? $line['pricing']['price_details']['price'] ?? null;
                            if ($price === config('billing.pro.price_id')) {
                                $end = max($end, $line['period']['end'] ?? 0);
                            }
                        }
                        $updates += ['invoice_id' => $invoice['id'], 'amount_paid' => (int) $invoice['amount_paid'], 'currency' => $invoice['currency'], 'paid_through' => $end ? Carbon::createFromTimestampUTC($end) : null];
                        if ($end && $invoice['amount_paid'] > 0 && $invoice['currency'] === 'usd') {
                            $this->notifications->once($user, 'paid:'.$invoice['id'], ($invoice['billing_reason'] ?? null) === 'subscription_cycle' ? 'Subscription renewed' : 'Payment verified', 'Your Stripe test invoice was verified. Review your current access and invoice in billing.');
                        }
                    }
                    if (in_array($type, ['invoice.payment_failed', 'invoice.payment_action_required'], true) && ($invoice['status'] ?? null) !== 'paid') {
                        $this->notifications->once($user, 'payment-attention:'.$invoice['id'], 'Payment needs attention', 'Open billing management to resolve the latest invoice. A redirect alone does not confirm payment.');
                    }
                }
                DB::table('billing_webhook_events')->where('id', $id)->update($updates);
            }, 3);
        } catch (\Throwable $error) {
            DB::table('billing_webhook_events')->where('id', $id)->where('status', '!=', 'processed')->update(['status' => 'failed', 'updated_at' => now()]);
            throw new BillingDenied('billing_processing_failed', 'Billing state was not synchronized. Retry this event.', 503);
        }
    }
}
