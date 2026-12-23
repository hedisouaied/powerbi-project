<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Support\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * After auth:sanctum: every company API call works on the signed-in user's company, and stops when it is suspended.
 */
class SetCompany
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User, 401);
        abort_if($user->company?->isSuspended(), 403, 'Votre entreprise est suspendue. Contactez l\'équipe Mission Control.');
        Tenant::set((int) $user->company_id);
        try {
            return $next($request);
        } finally {
            Tenant::set(null);
        }
    }
}
