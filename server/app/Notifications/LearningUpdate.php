<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class LearningUpdate extends Notification
{
    public function __construct(public string $title, public string $message, public ?string $actionUrl = null) {}

    public function via(object $notifiable): array
    {
        return ($notifiable->learning_preferences['notifications'] ?? true) ? ['database'] : [];
    }

    public function toDatabase(object $notifiable): array
    {
        return ['title' => $this->title, 'message' => $this->message]
            + (isset($this->actionUrl) ? ['action_url' => $this->actionUrl] : []);
    }
}
