<?php

namespace App\Http\Controllers\Api;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;

/**
 * Token authentication (Laravel Sanctum personal access tokens) for the company accounts.
 * There is no open registration: a company's first administrator is created when Mission Control accepts its
 * subscription request, and sets a password with the activation link; colleagues are added by that administrator.
 */
class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);
        $user = User::where('email', $data['email'])->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'Ces identifiants ne correspondent à aucun compte.']);
        }
        if ($user->company?->isSuspended()) {
            throw ValidationException::withMessages(['email' => 'Votre entreprise est suspendue. Contactez l\'équipe Mission Control.']);
        }

        return response()->json(['user' => $this->profile($user), 'token' => $user->createToken('dashboard')->plainTextToken]);
    }

    /**
     * Sets the password from an activation (or reset) link, then signs the user in.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'confirmed', PasswordRule::min(8)->letters()->numbers()],
        ]);
        $user = null;
        $status = Password::broker('users')->reset($data, function (User $account, string $password) use (&$user): void {
            $account->forceFill(['password' => $password, 'email_verified_at' => $account->email_verified_at ?? now()])->save();
            event(new PasswordReset($account));
            $user = $account;
        });
        if ($status !== Password::PASSWORD_RESET || ! $user instanceof User) {
            throw ValidationException::withMessages(['token' => 'Ce lien n\'est plus valable. Demandez un nouveau lien à l\'équipe Mission Control.']);
        }

        return response()->json(['user' => $this->profile($user), 'token' => $user->createToken('dashboard')->plainTextToken]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->profile($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['ok' => true]);
    }

    /**
     * @return array{id: int, name: string, email: string, role: string, employee_id: string|null, email_reminders: bool, company: array{id: int, name: string, currency: string}}
     */
    private function profile(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => ($user->role ?? Role::Analyst)->value,
            'employee_id' => $user->employee_id,
            'email_reminders' => (bool) ($user->email_reminders ?? true),
            'company' => ['id' => (int) $user->company_id, 'name' => (string) $user->company?->name, 'currency' => (string) $user->company?->currency],
        ];
    }
}
