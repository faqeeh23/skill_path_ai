<?php

use App\Http\Middleware\EnsureFeatureAccess;
use App\Http\Middleware\RedirectIfAuthenticated;
use App\Http\Middleware\RejectInactiveSession;
use App\Http\Middleware\SetRequestLanguage;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->statefulApi();
        $middleware->alias(['guest' => RedirectIfAuthenticated::class, 'feature' => EnsureFeatureAccess::class]);
        $middleware->validateCsrfTokens(except: ['stripe/webhook']);
        $middleware->web(prepend: [SetRequestLanguage::class], append: [RejectInactiveSession::class]);
        $middleware->api(prepend: [SetRequestLanguage::class], append: [RejectInactiveSession::class]);
        $middleware->prependToPriorityList(AuthenticatesRequests::class, RejectInactiveSession::class);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
