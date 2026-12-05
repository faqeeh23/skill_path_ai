<?php

namespace App\Services\Billing;

use Illuminate\Http\Request;
use Laravel\Cashier\Http\Controllers\WebhookController;

// Adapter around Cashier's supported subscription handlers; no second subscription engine.
class CashierSynchronizer extends WebhookController
{
    public function subscription(array $data): void
    {
        $this->handleCustomerSubscriptionUpdated(['data' => ['object' => $data]]);
    }

    public function customer(array $event): void
    {
        parent::handleWebhook(Request::create('/stripe/webhook', 'POST', [], [], [], [], json_encode($event)));
    }
}
