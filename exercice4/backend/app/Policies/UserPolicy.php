<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\User;

/**
 * User management is for administrators. Nobody can edit or delete the public demo account, and an administrator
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
        return $user->hasRole(Role::Admin) && ! $model->isProtectedDemoAccount();
    }

    public function delete(User $user, User $model): bool
    {
        return $user->hasRole(Role::Admin) && ! $model->isProtectedDemoAccount() && ! $user->is($model);
    }
}
