<?php

namespace App\Notifications\Billing;

use Illuminate\Notifications\Notification;

class BillingNotice extends Notification
{
    public function __construct(public string $title, public string $message) {}

    public function via($notifiable): array
    {
        return ['database'];
    }

    public function toArray($notifiable): array
    {
        return ['title' => $this->title, 'message' => $this->message, 'action_url' => '/dashboard/billing'];
    }
}
