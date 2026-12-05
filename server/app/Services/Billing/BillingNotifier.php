<?php

namespace App\Services\Billing;

use App\Models\User;
use App\Notifications\Billing\BillingNotice;
use Illuminate\Support\Facades\DB;

class BillingNotifier
{
    public function once(User $user, string $key, string $title, string $message): void
    {
        DB::transaction(function () use ($user, $key, $title, $message) {
            User::lockForUpdate()->findOrFail($user->id);
            $hash = hash('sha256', $user->id.':'.$key);
            $id = substr($hash, 0, 8).'-'.substr($hash, 8, 4).'-'.substr($hash, 12, 4).'-'.substr($hash, 16, 4).'-'.substr($hash, 20, 12);
            if (DB::table('notifications')->where('id', $id)->exists()) {
                return;
            }
            $notice = new BillingNotice($title, $message);
            $notice->id = $id;
            $user->notify($notice);
        });
    }
}
