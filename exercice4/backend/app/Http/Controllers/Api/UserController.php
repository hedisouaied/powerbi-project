<?php

namespace App\Http\Controllers\Api;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/**
 * User management (administrators): list, create, edit (name, e-mail, role, password) and delete accounts.
 */
class UserController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('viewAny', User::class);

        return response()->json(['users' => User::orderBy('name')->get()->map(fn (User $u): array => $this->present($u))->all()]);
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $user = User::create($request->validated());

        return response()->json(['user' => $this->present($user)], 201);
    }

    public function update(UpdateUserRequest $request, User $user): JsonResponse
    {
        $data = $request->validated();
        if (empty($data['password'])) {
            unset($data['password']);
        }
        if ($user->is($request->user())) {
            unset($data['role']);
        }
        $user->update($data);

        return response()->json(['user' => $this->present($user->refresh())]);
    }

    public function destroy(User $user): JsonResponse
    {
        Gate::authorize('delete', $user);
        $user->tokens()->delete();
        $user->delete();

        return response()->json(['ok' => true]);
    }

    /**
     * @return array{id: int, name: string, email: string, role: string, role_label: string, protected: bool, created_at: string|null}
     */
    private function present(User $user): array
    {
        $role = $user->role ?? Role::Analyst;

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $role->value,
            'role_label' => $role->label(),
            'protected' => $user->isProtectedDemoAccount(),
            'created_at' => $user->created_at?->toDateString(),
        ];
    }
}
