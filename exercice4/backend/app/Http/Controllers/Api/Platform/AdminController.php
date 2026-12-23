<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use App\Support\Onboarding;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/**
 * The Mission Control team (platform_admins): list, add (with a password shown once), remove, and change one's own
 * password. Nobody can remove their own account, and the last account always stays.
 */
class AdminController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $lastSeen = PlatformAdmin::query()
            ->join('personal_access_tokens', function ($join) {
                $join->on('personal_access_tokens.tokenable_id', '=', 'platform_admins.id')->where('personal_access_tokens.tokenable_type', PlatformAdmin::class);
            })
            ->selectRaw('platform_admins.id, max(personal_access_tokens.last_used_at) as seen')
            ->groupBy('platform_admins.id')->pluck('seen', 'id');

        return response()->json(['admins' => PlatformAdmin::orderBy('name')->get()->map(fn (PlatformAdmin $a): array => [
            'id' => $a->id,
            'name' => $a->name,
            'email' => $a->email,
            'me' => $a->is($request->user('platform')),
            'last_seen' => $lastSeen[$a->id] ?? null,
            'created_at' => $a->created_at?->toDateString(),
        ])]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:80'],
            'email' => ['required', 'string', 'email', 'max:190', Rule::unique('platform_admins', 'email')],
            'password' => ['nullable', 'string', Password::min(12)->letters()->numbers()],
        ], ['email.unique' => 'Un compte Mission Control existe déjà avec cet e-mail.'], ['name' => 'nom', 'password' => 'mot de passe']);
        $password = ($data['password'] ?? '') ?: 'Mc-'.Str::password(18, symbols: false);
        $admin = PlatformAdmin::create(['name' => $data['name'], 'email' => strtolower($data['email']), 'password' => $password]);
        Onboarding::audit($request->user('platform'), 'Administrateur ajouté', $admin->email);

        return response()->json([
            'admin' => ['id' => $admin->id, 'name' => $admin->name, 'email' => $admin->email],
            'password' => empty($data['password']) ? $password : null,
        ], 201);
    }

    public function destroy(Request $request, PlatformAdmin $admin): JsonResponse
    {
        abort_if($admin->is($request->user('platform')), 422, 'Vous ne pouvez pas supprimer votre propre compte.');
        abort_if(PlatformAdmin::count() <= 1, 422, 'Il faut garder au moins un compte Mission Control.');
        $admin->tokens()->delete();
        $admin->delete();
        Onboarding::audit($request->user('platform'), 'Administrateur supprimé', $admin->email);

        return response()->json(['ok' => true]);
    }

    public function password(Request $request): JsonResponse
    {
        $me = $request->user('platform');
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed', Password::min(12)->letters()->numbers()],
        ], [], ['current_password' => 'mot de passe actuel', 'password' => 'nouveau mot de passe']);
        if (! Hash::check($data['current_password'], $me->password)) {
            throw ValidationException::withMessages(['current_password' => 'Mot de passe actuel incorrect.']);
        }
        $me->forceFill(['password' => $data['password']])->save();
        $me->tokens()->where('id', '!=', $me->currentAccessToken()->id)->delete();
        Onboarding::audit($me, 'Mot de passe modifié', $me->email);

        return response()->json(['ok' => true]);
    }
}
