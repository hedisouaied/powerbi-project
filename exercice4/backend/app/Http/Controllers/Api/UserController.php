<?php

namespace App\Http\Controllers\Api;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Models\User;
use App\Notifications\AccountCreated;
use App\Support\Plans;
use App\Support\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * User management (administrators): list, create, edit (name, e-mail, role, password) and delete accounts.
 */
class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', User::class);

        return response()->json(['users' => User::where('company_id', $request->user()->company_id)->orderBy('name')->get()->map(fn (User $u): array => $this->present($u))->all()]);
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $company = $request->user()->company;
        $max = Plans::maxUsers($company);
        abort_if($max !== null && $company->users()->count() >= $max, 422, "La formule {$company->plan} permet {$max} comptes. Passez à une formule supérieure pour en ajouter.");
        $data = $request->validated();
        $this->checkEmployee($data, null);
        $user = User::create($data + ['company_id' => $company->id]);
        $user->notify(new AccountCreated($company->name, $request->user()->name, url('/app/')));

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
        $this->checkEmployee($data, $user);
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
     * The linked employee must exist in the company and belong to no other account.
     *
     * @param  array<string, mixed>  $data
     */
    private function checkEmployee(array &$data, ?User $user): void
    {
        if (! array_key_exists('employee_id', $data)) {
            return;
        }
        $data['employee_id'] = $data['employee_id'] === '' ? null : $data['employee_id'];
        if ($data['employee_id'] === null) {
            return;
        }
        if (! Tenant::table('employees')->where('employee_id', $data['employee_id'])->exists()) {
            throw ValidationException::withMessages(['employee_id' => "L'employé {$data['employee_id']} n'existe pas."]);
        }
        $other = User::where('company_id', Tenant::id())->where('employee_id', $data['employee_id'])->when($user, fn ($q) => $q->where('id', '!=', $user->id))->first();
        if ($other) {
            throw ValidationException::withMessages(['employee_id' => "Cet employé est déjà lié au compte de {$other->name}."]);
        }
    }

    /**
     * @return array{id: int, name: string, email: string, role: string, role_label: string, protected: bool, created_at: string|null, employee_id: string|null, department_only: bool, email_reminders: bool}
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
            'employee_id' => $user->employee_id,
            'department_only' => (bool) $user->department_only,
            'email_reminders' => (bool) ($user->email_reminders ?? true),
        ];
    }
}
