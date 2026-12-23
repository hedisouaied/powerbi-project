<?php

namespace App\Console\Commands;

use App\Models\PlatformAdmin;
use Illuminate\Console\Command;

/**
 * Creates (or updates the password of) a Mission Control back office account. Without arguments it uses
 * PLATFORM_ADMIN_EMAIL / PLATFORM_ADMIN_PASSWORD (Railway variables, read on every start), and does nothing when they
 * are not set.
 */
class CreatePlatformAdmin extends Command
{
    protected $signature = 'mc:platform-admin {email?} {--name=Équipe Mission Control} {--password=}';

    protected $description = 'Crée un compte de l\'équipe Mission Control (back office)';

    public function handle(): int
    {
        $email = (string) ($this->argument('email') ?: config('app.platform_admin_email'));
        $password = (string) ($this->option('password') ?: config('app.platform_admin_password'));
        if ($email === '' || $password === '') {
            $this->line('Aucun compte Mission Control à créer (PLATFORM_ADMIN_EMAIL / PLATFORM_ADMIN_PASSWORD absents).');

            return self::SUCCESS;
        }
        if (strlen($password) < 12) {
            $this->error('Le mot de passe doit avoir au moins 12 caractères.');

            return self::FAILURE;
        }
        $admin = PlatformAdmin::firstOrNew(['email' => strtolower($email)]);
        $created = ! $admin->exists;
        if (! $created && ! $this->option('password')) {
            // On start (variables only), never undo a password changed in the back office.
            $this->line("Compte Mission Control {$admin->email} déjà présent.");

            return self::SUCCESS;
        }
        $admin->fill(['name' => $admin->name ?: (string) $this->option('name'), 'password' => $password])->save();
        $this->info($created ? "Compte Mission Control {$admin->email} créé." : "Compte Mission Control {$admin->email} mis à jour.");

        return self::SUCCESS;
    }
}
