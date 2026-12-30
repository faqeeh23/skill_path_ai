<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use GuzzleHttp\Exception\GuzzleException;
use GuzzleHttp\Exception\RequestException;
use Illuminate\Auth\Events\Verified;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Two\User as GoogleUser;

class GoogleAuthController extends Controller
{
    public function redirect(Request $request)
    {
        $path = $request->query('path');
        $goal = $request->query('goal');
        $returnTo = $request->query('return_to');
        if (is_string($path) && preg_match('/\A[a-z0-9][a-z0-9_-]{0,159}\z/i', $path)
            && is_string($goal) && preg_match('/\A[1-9][0-9]{0,15}\z/', $goal)) {
            $request->session()->put('google_path_intent', ['path' => $path, 'goal' => $goal]);
        } elseif (is_string($returnTo) && $this->isStudentPage($returnTo)) {
            $request->session()->put('google_path_intent', ['return_to' => $returnTo]);
        } else {
            $request->session()->forget('google_path_intent');
        }

        return Socialite::driver('google')->redirect();
    }

    private function isStudentPage(string $page): bool
    {
        return preg_match('~\A/dashboard/lessons/[1-9]\d*(?:\?resume=1)?(?:#lesson-tutor)?\z~', $page)
            || preg_match('~\A/dashboard/assessment(?:\?(?:attempt|quiz|skill)=[1-9]\d*)?\z~', $page)
            || preg_match('~\A/dashboard/path(?:\?(?:enrollment|skill)=[1-9]\d*(?:&skill=[1-9]\d*)?)?\z~', $page)
            || preg_match('~\A/dashboard/explore/[a-z0-9_-]+\z~i', $page);
    }

    public function callback(Request $request): RedirectResponse
    {
        $frontend = rtrim(config('app.frontend_url'), '/');
        $intent = $request->session()->pull('google_path_intent', []);
        $fail = fn (string $reason) => redirect()->away(
            $frontend.'/login?'.http_build_query(['google_error' => $reason] + $intent)
        );

        if ($request->query('error') === 'access_denied') {
            $request->session()->forget('state');

            return $fail('cancelled');
        }

        if ($request->filled('error') || ! $request->filled('code')) {
            return $fail('sign_in_failed');
        }

        try {
            $profile = Socialite::driver('google')->user();
        } catch (InvalidStateException) {
            return $fail('session_expired');
        } catch (GuzzleException $exception) {
            $response = $exception instanceof RequestException ? $exception->getResponse() : null;
            $body = $response ? json_decode((string) $response->getBody(), true) : [];
            $reason = $body['error'] ?? null;

            Log::warning('Google OAuth exchange failed.', [
                'status' => $response?->getStatusCode(),
                'reason' => in_array($reason, ['invalid_client', 'invalid_grant', 'redirect_uri_mismatch', 'unauthorized_client'], true)
                    ? $reason : 'provider_unavailable',
            ]);

            return $fail($reason === 'invalid_grant' ? 'session_expired' : 'provider_unavailable');
        }

        if (! ($profile instanceof GoogleUser)) {
            return $fail('provider_unavailable');
        }

        $googleId = $profile->getId();
        $email = $profile->getEmail();
        if (! $googleId || ! $email || ($profile->getRaw()['email_verified'] ?? false) !== true) {
            return $fail('unverified_google_email');
        }

        $user = User::where('google_id', $googleId)->first();
        if (! $user) {
            try {
                $user = User::firstOrCreate(['google_id' => $googleId], [
                    'name' => Str::substr($profile->getName() ?: $email, 0, 100),
                    'email' => $email,
                    'password' => Str::random(64),
                ]);
            } catch (UniqueConstraintViolationException) {
                return redirect()->away($frontend.'/login?'.http_build_query(['google_error' => 'account_exists'] + $intent));
            }
        }

        if (! $user->isActive()) {
            return $fail('account_unavailable');
        }

        if (! $user->hasVerifiedEmail() && $user->email === $email) {
            if ($user->markEmailAsVerified()) {
                event(new Verified($user));
            }
        }

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        if ($user->role === 'student' && isset($intent['return_to'])) {
            return redirect()->away($frontend.$intent['return_to']);
        }

        $destination = match (true) {
            ! $user->hasVerifiedEmail() => '/verify-email',
            $user->role === 'student' && $intent !== [] => '/dashboard/onboarding',
            $user->role === 'student' => '/dashboard',
            $user->role === 'instructor' => '/instructor',
            $user->role === 'admin' => '/admin',
            default => '/',
        };

        $query = $user->role === 'student' && $intent !== [] ? '?'.http_build_query($intent) : '';

        return redirect()->away($frontend.$destination.$query);
    }
}
