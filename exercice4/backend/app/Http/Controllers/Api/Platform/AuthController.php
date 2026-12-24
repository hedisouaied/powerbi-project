<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * Sign-in to the back office (guard "platform"): only platform_admins accounts, never a company account.
 */
class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'string', 'email'], 'password' => ['required', 'string']]);
        $admin = PlatformAdmin::where('email', $data['email'])->first();
        if (! $admin || ! Hash::check($data['password'], $admin->password)) {
            throw ValidationException::withMessages(['email' => 'Ces identifiants ne correspondent à aucun compte Mission Control.']);
        }

        return response()->json(['admin' => $this->profile($admin), 'token' => $admin->createToken('platform')->plainTextToken]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['admin' => $this->profile($request->user('platform'))]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user('platform')->currentAccessToken()->delete();

        return response()->json(['ok' => true]);
    }

    /**
     * @return array{id: int, name: string, email: string}
     */
    private function profile(PlatformAdmin $admin): array
    {
        return ['id' => $admin->id, 'name' => $admin->name, 'email' => $admin->email];
    }
}
