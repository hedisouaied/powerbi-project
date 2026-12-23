<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\Company;
use App\Models\User;
use Illuminate\Console\Command;

/**
 * Creates the public demo account if it does not exist (used on deploy so visitors can sign in without registering),
 * and makes it an administrator so visitors can try every feature, user management included.
 * Credentials come from DEMO_EMAIL / DEMO_PASSWORD (config app.demo_email / app.demo_password).
 */
class EnsureDemoUser extends Command
{
    protected $signature = 'mc:demo-user';

    protected $description = 'Crée le compte de démonstration s\'il manque';

    public function handle(): int
    {
        $email = (string) config('app.demo_email');
        User::where('email', $email)->where('name', 'Demo Analyst')->update(['name' => 'Analyste Démo']);
        $user = User::where('email', $email)->where('company_id', Company::DEMO_ID)->first();
        if ($user) {
            $user->forceFill(['role' => Role::Admin])->save();
            $this->info("Le compte de démonstration {$email} existe déjà (administrateur).");

            return self::SUCCESS;
        }
        User::create(['company_id' => Company::DEMO_ID, 'name' => 'Analyste Démo', 'email' => $email, 'password' => (string) config('app.demo_password'), 'role' => Role::Admin]);
        $this->info("Compte de démonstration {$email} créé (administrateur).");

        return self::SUCCESS;
    }
}
