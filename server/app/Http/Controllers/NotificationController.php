<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $r)
    {
        $unread = $r->user()->unreadNotifications();
        $notifications = $r->boolean('unread') ? (clone $unread) : $r->user()->notifications();

        return [...$notifications->latest()->paginate(30)->toArray(), 'unread_count' => $unread->count()];
    }

    public function read(Request $r)
    {
        $r->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->noContent();
    }
}
