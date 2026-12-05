<?php

namespace App\Services\Billing;

use App\Models\User;

class BillingReconciler
{
    public function __construct(private StripeGateway $stripe, private BillingEventProcessor $events) {}

    public function forUser(User $user): void
    {
        if (! $user->stripe_id) {
            return;
        }
        foreach ($this->stripe->subscriptions($user->stripe_id) as $subscription) {
            $this->events->handle(['id' => 'reconcile_sub_'.hash('sha256', json_encode($subscription)), 'type' => 'reconciliation.customer.subscription.updated',
                'livemode' => false, 'data' => ['object' => ['id' => $subscription['id'], 'customer' => $user->stripe_id]]]);
            $invoiceId = $subscription['latest_invoice'] ?? null;
            if (is_array($invoiceId)) {
                $invoiceId = $invoiceId['id'];
            }
            if ($invoiceId) {
                $invoice = $this->stripe->invoice($invoiceId);
                if (($invoice['status'] ?? null) === 'paid') {
                    $this->events->handle(['id' => 'reconcile_invoice_'.$invoiceId, 'type' => 'reconciliation.invoice.paid',
                        'livemode' => false, 'data' => ['object' => ['id' => $invoiceId, 'customer' => $user->stripe_id]]]);
                }
            }
        }
    }
}
