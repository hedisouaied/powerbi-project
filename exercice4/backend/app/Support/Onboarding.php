<?php

namespace App\Support;

use App\Enums\Role;
use App\Models\Company;
use App\Models\PlatformAdmin;
use App\Models\SubscriptionPayment;
use App\Models\User;
use App\Notifications\ActivationLink;
use App\Notifications\NewSignup;
use App\Notifications\SignupWelcome;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification as Notifier;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Throwable;

/**
 * Creating a company with its first administrator, in one transaction:
 * - provision(): after a sign-up is paid (or at once for the free trial), with the password the visitor chose;
 * - createByAdmin(): from the back office, with a random password and an activation link valid 48 hours.
 */
final class Onboarding
{
    /**
     * Creates the company of a paid sign-up, once. Returns null when it was already created (the payment row is locked,
     * so two confirmations at the same time never create two companies).
     */
    public static function provision(SubscriptionPayment $payment): ?User
    {
        $user = DB::transaction(function () use ($payment): ?User {
            $payment = SubscriptionPayment::whereKey($payment->id)->lockForUpdate()->firstOrFail();
            if ($payment->isPaid() || ! $payment->signup) {
                return null;
            }
            $signup = $payment->signup;
            $plan = Plans::get($payment->plan);
            $company = Company::create([
                'name' => $signup['company_name'],
                'slug' => Company::uniqueSlug($signup['company_name']),
                'sector' => $signup['sector'] ?? null,
                'size' => $signup['size'] ?? null,
                'currency' => $signup['currency'] ?? 'TND',
                'plan' => $payment->plan,
                'status' => 'active',
                'subscription_ends_at' => now()->addDays($plan['days'])->toDateString(),
            ]);
            $user = new User(['company_id' => $company->id, 'name' => $signup['name'], 'email' => $payment->email, 'role' => Role::Admin]);
            $user->forceFill(['password' => $signup['password_hash']])->save();
            $payment->forceFill(['status' => SubscriptionPayment::PAID, 'paid_at' => now(), 'company_id' => $company->id, 'signup' => null, 'failure' => null])->save();
            self::audit(null, $payment->amount > 0 ? 'Inscription payée' : 'Inscription (essai)', "{$company->name} (#{$company->id})", "{$payment->plan} · {$payment->amountLabel()} · {$payment->reference}");

            return $user;
        });
        if ($user) {
            self::mail($user->email, new SignupWelcome($payment->company_name, $payment->plan, $payment->amountLabel(), $payment->reference));
            foreach (PlatformAdmin::pluck('email') as $adminEmail) {
                self::mail($adminEmail, new NewSignup($payment->company_name, $payment->plan, $payment->amountLabel()));
            }
        }

        return $user;
    }

    /**
     * @param  array{name: string, sector?: string|null, size?: string|null, currency: string, plan: string, admin_name: string, admin_email: string}  $data
     * @return array{company: Company, user: User, activation_url: string}
     */
    public static function createByAdmin(array $data, PlatformAdmin $admin): array
    {
        [$company, $user] = DB::transaction(function () use ($data, $admin): array {
            $company = Company::create([
                'name' => $data['name'],
                'slug' => Company::uniqueSlug($data['name']),
                'sector' => $data['sector'] ?? null,
                'size' => $data['size'] ?? null,
                'currency' => $data['currency'],
                'plan' => $data['plan'],
                'status' => 'active',
                'subscription_ends_at' => now()->addDays(Plans::get($data['plan'])['days'])->toDateString(),
            ]);
            $user = User::create([
                'company_id' => $company->id,
                'name' => $data['admin_name'],
                'email' => $data['admin_email'],
                'password' => Str::password(32),
                'role' => Role::Admin,
            ]);
            self::audit($admin, 'Entreprise créée', "{$company->name} (#{$company->id})", "Administrateur : {$user->email} · {$company->plan}");

            return [$company, $user];
        });
        $url = self::activationUrl($user);
        self::mail($user->email, new ActivationLink($company->name, $url));

        return ['company' => $company, 'user' => $user, 'activation_url' => $url];
    }

    /** A link to /app/activer where the user chooses a password (valid 48 hours, config auth.passwords.users.expire). */
    public static function activationUrl(User $user): string
    {
        $token = Password::broker('users')->createToken($user);

        return url('/app/activer').'?'.http_build_query(['token' => $token, 'email' => $user->email]);
    }

    public static function audit(?PlatformAdmin $admin, string $action, string $target, ?string $details = null): void
    {
        DB::table('platform_audit')->insert([
            'platform_admin_id' => $admin?->id,
            'action' => $action,
            'target' => Str::limit($target, 155),
            'details' => $details === null ? null : Str::limit($details, 495),
            'created_at' => now(),
        ]);
    }

    /** Sends an e-mail without letting a mail failure undo what was done (the back office also shows the links). */
    public static function mail(string $email, Notification $notification): void
    {
        try {
            Notifier::route('mail', $email)->notify($notification);
        } catch (Throwable $e) {
            report($e);
        }
    }
}
