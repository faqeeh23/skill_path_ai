<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $r)
    {
        return $r->user()->notifications()->latest()->paginate(30);
    }

    public function read(Request $r)
    {
        $r->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->noContent();
    }
}
