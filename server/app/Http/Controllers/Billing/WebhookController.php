<?php

namespace App\Http\Controllers\Billing;

use App\Http\Controllers\Controller;
use App\Services\Billing\BillingEventProcessor;
use Illuminate\Http\Request;
use Stripe\Webhook;

class WebhookController extends Controller
{
    public function handleWebhook(Request $request, BillingEventProcessor $events)
    {
        $secret = config('cashier.webhook.secret');
        if (! $secret || ! config('billing.enabled')) {
            return response()->json(['reason' => 'billing_unavailable'], 503);
        }
        try {
            $event = Webhook::constructEvent($request->getContent(), $request->header('Stripe-Signature', ''), $secret)->toArray();
        } catch (\Throwable $error) {
            return response()->json(['reason' => 'invalid_signature'], 400);
        }
        if (! config('billing.test_mode') || ($event['livemode'] ?? true)) {
            return response()->json(['reason' => 'live_mode_rejected'], 403);
        }
        $events->handle($event);

        return response()->json(['received' => true]);
    }
}
