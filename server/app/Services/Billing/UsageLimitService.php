<?php

namespace App\Services\Billing;

use App\Exceptions\BillingDenied;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class UsageLimitService
{
    public function reserve(User $user): string
    {
        return DB::transaction(function () use ($user) {
            $user = User::lockForUpdate()->findOrFail($user->id);
            $usage = $this->usage($user);
            if ($usage['remaining'] < 1) {
                throw new BillingDenied('tutor_limit_reached', 'Your daily tutor allowance is exhausted.', 429);
            }
            $id = (string) Str::uuid();
            DB::table('tutor_usage_reservations')->insert(['id' => $id, 'user_id' => $user->id, 'usage_date' => $this->day(),
                'status' => 'reserved', 'expires_at' => now()->addSeconds(config('ai.timeout') + 90), 'created_at' => now(), 'updated_at' => now()]);

            return $id;
        });
    }

    public function usage(User $user): array
    {
        $start = now(config('billing.timezone'))->startOfDay()->utc();
        // Successful persisted tutor replies remain the source of truth; failures are not billed.
        $used = $user->tutorMessages()->where('role', 'assistant')->where('created_at', '>=', $start)->count();
        $reserved = DB::table('tutor_usage_reservations')->where('user_id', $user->id)->where('usage_date', $this->day())->where('status', 'reserved')->where('expires_at', '>', now())->count();
        $limit = app(SubscriptionService::class)->tutorLimit($user);

        return ['used' => $used, 'reserved' => $reserved, 'limit' => $limit, 'remaining' => max(0, $limit - $used - $reserved),
            'timezone' => config('billing.timezone'), 'resets_at' => now(config('billing.timezone'))->addDay()->startOfDay()->toIso8601String()];
    }

    public function assertActive(User $user, string $id): void
    {
        $user = User::lockForUpdate()->findOrFail($user->id);
        $reservation = DB::table('tutor_usage_reservations')->where('id', $id)->where('user_id', $user->id)->where('status', 'reserved')->where('expires_at', '>', now())->first();
        if (! $reservation) {
            throw new BillingDenied('tutor_reservation_expired', 'The request reservation expired. Retry; no successful reply was recorded.', 409);
        }
        $usage = $this->usage($user);
        if ($usage['used'] >= $usage['limit'] || ($reservation->usage_date !== $this->day() && $usage['remaining'] < 1)) {
            throw new BillingDenied('tutor_limit_reached', 'The current daily allowance is exhausted.', 429);
        }
    }

    public function finish(string $id, bool $success): void
    {
        DB::table('tutor_usage_reservations')->where('id', $id)->update(['status' => $success ? 'completed' : 'released', 'updated_at' => now()]);
    }

    private function day(): string
    {
        return now(config('billing.timezone'))->toDateString();
    }
}
