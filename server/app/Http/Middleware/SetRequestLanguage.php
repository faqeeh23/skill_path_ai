<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetRequestLanguage
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->expectsJson() || ! $request->hasHeader('Accept-Language')) {
            return $next($request);
        }

        $previous = app()->getLocale();
        $language = $request->getPreferredLanguage($previous === 'ar' ? ['ar', 'en'] : ['en', 'ar']);

        try {
            app()->setLocale($language);

            $response = $next($request);
            $response->setVary('Accept-Language', false);

            return $response;
        } finally {
            app()->setLocale($previous);
        }
    }
}
