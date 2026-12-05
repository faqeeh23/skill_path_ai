<?php

namespace App\Http\Controllers\Billing;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Billing\SubscriptionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminBillingController extends Controller
{
    public function index(Request $request, SubscriptionService $service)
    {
        $filters = $request->validate(['search' => 'nullable|string|max:100', 'provider_status' => 'nullable|in:active,past_due,unpaid,incomplete,canceled,incomplete_expired,trialing', 'trial' => 'nullable|boolean']);

        return User::where('role', 'student')->with('subscriptions')
            ->when($filters['search'] ?? null, fn ($q, $term) => $q->where(fn ($q) => $q->where('name', 'like', '%'.$term.'%')->orWhere('email', 'like', '%'.$term.'%')))
            ->when($filters['provider_status'] ?? null, fn ($q, $status) => $q->whereHas('subscriptions', fn ($s) => $s->where('stripe_status', $status)))
            ->when($request->boolean('trial'), fn ($q) => $q->where('trial_ends_at', '>', now()))
            ->orderByDesc('id')->paginate(20)->through(fn ($user) => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email,
                'plan' => $service->plan($user)->value, 'trial_ends_at' => $user->trial_ends_at, 'provider_status' => $user->subscription('default')?->stripe_status,
                'ends_at' => $user->subscription('default')?->ends_at]);
    }

    public function statistics(): array
    {
        $paid = DB::table('billing_webhook_events')->where('status', 'processed')->where('test_mode', true)->whereNotNull('invoice_id')
            ->where('currency', 'usd')->selectRaw('invoice_id, MAX(amount_paid) as amount')->groupBy('invoice_id');

        return ['test_mode' => true, 'currency' => 'usd', 'verified_test_amount_paid' => (int) DB::query()->fromSub($paid, 'invoices')->sum('amount'),
            'paid_invoice_count' => DB::query()->fromSub($paid, 'invoices')->count(),
            'active_local_trials' => User::where('role', 'student')->where('trial_ends_at', '>', now())->count(),
            'failed_payment_events' => DB::table('billing_webhook_events')->where('status', 'processed')->where('type', 'invoice.payment_failed')->count(),
            'pending_or_failed_events' => DB::table('billing_webhook_events')->whereIn('status', ['received', 'failed'])->count(),
            'payments' => DB::table('billing_webhook_events')->where('status', 'processed')->whereNotNull('invoice_id')->where('test_mode', true)
                ->selectRaw('invoice_id, MAX(user_id) as user_id, MAX(amount_paid) as amount_paid, MAX(currency) as currency, MAX(processed_at) as verified_at')->groupBy('invoice_id')->orderByDesc('verified_at')->paginate(20)];
    }
}
