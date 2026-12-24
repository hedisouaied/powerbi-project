<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

/**
 * A member of the Mission Control team: reviews subscription requests and manages client companies in the back
 * office. Kept apart from `users` (own table, own guard "platform"): a company account can never open the back
 * office, and a platform admin never sees a company's data. Created with `php artisan mc:platform-admin`.
 */
#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'remember_token'])]
class PlatformAdmin extends Authenticatable
{
    use HasApiTokens;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['password' => 'hashed'];
    }
}
