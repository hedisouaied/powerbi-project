<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\User;

/**
 * User management is for a company's administrators, inside their own company. Nobody can edit or delete the public demo account, and an administrator
 * cannot delete their own account (so the last administrator cannot lock everyone out).
 */
class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasRole(Role::Admin);
    }

    public function create(User $user): bool
    {
        return $user->hasRole(Role::Admin);
    }

    public function update(User $user, User $model): bool
    {
        return $user->hasRole(Role::Admin) && $user->company_id === $model->company_id && ! $model->isProtectedDemoAccount();
    }

    public function delete(User $user, User $model): bool
    {
        return $user->hasRole(Role::Admin) && $user->company_id === $model->company_id && ! $model->isProtectedDemoAccount() && ! $user->is($model);
    }
}
