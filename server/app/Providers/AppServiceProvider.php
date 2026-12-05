<?php

namespace App\Providers;

use App\Models\User;
use App\Services\Billing\TrialService;
use Illuminate\Auth\Events\Verified;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Laravel\Cashier\Cashier;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        Cashier::ignoreRoutes();
        config(['queue.connections.ai' => config('queue_ai.connection')]);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Event::listen(Verified::class, fn ($event) => app(TrialService::class)->verified($event->user));
        Gate::define('active-account', fn (User $user) => $user->isActive());

        Gate::define('access-student', function (User $user) {
            return $user->role === 'student';
        });

        Gate::define('access-instructor', function (User $user) {
            return $user->role === 'instructor';
        });

        Gate::define('access-admin', function (User $user) {
            return $user->isActive() && $user->role === 'admin';
        });
        $resetUrl = static function (User $user, string $token): string {
            $query = http_build_query([
                'token' => $token,
                'email' => $user->email,
            ]);

            return rtrim(config('app.frontend_url'), '/').'/reset-password?'.$query;
        };

        ResetPassword::createUrlUsing($resetUrl);
        ResetPassword::toMailUsing(function (User $user, string $token) use ($resetUrl): MailMessage {
            $url = $resetUrl($user, $token);

            return (new MailMessage)
                ->subject('SkillPath AI - Reset your password')
                ->action('Reset password', $url)
                ->view([
                    'html' => 'emails.reset-password',
                    'text' => 'emails.reset-password-text',
                ], [
                    'name' => $user->name,
                    'resetUrl' => $url,
                    'expiresIn' => config('auth.passwords.'.config('auth.defaults.passwords').'.expire'),
                ]);
        });
    }
}
