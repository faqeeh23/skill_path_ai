<?php

namespace App\Http\Middleware;

use App\Enums\Feature;
use App\Services\Billing\EntitlementService;
use Closure;
use Illuminate\Http\Request;

class EnsureFeatureAccess
{
    public function handle(Request $request, Closure $next, string $feature)
    {
        app(EntitlementService::class)->ensure($request->user(), Feature::from($feature));

        return $next($request);
    }
}
