<?php

use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\Billing\WebhookController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});
Route::get('/auth/google', [
    GoogleAuthController::class,
    'redirect',
])->name('google.redirect');

Route::get('/auth/google/callback', [GoogleAuthController::class, 'callback'])
    ->name('google.callback');

Route::post('/stripe/webhook', [WebhookController::class, 'handleWebhook'])->name('cashier.webhook');

// Issued by the lesson playback accessor after the existing access checks.
Route::get('/practice-video/{lesson}', function (\App\Models\Lesson $lesson) {
    abort_unless($lesson->readyForPlayback()
        && preg_match('/^practice:([a-z0-9-]+)$/D', $lesson->video_url ?? '', $matches), 404);
    return response()->file(storage_path("app/private/labs/{$matches[1]}.mp4"), [
        'Content-Type' => 'video/mp4',
        'Cache-Control' => 'private, no-store',
    ]);
})->middleware('signed')->name('practice.video');
