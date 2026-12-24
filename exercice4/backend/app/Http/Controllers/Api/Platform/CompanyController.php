<?php

namespace App\Http\Controllers\Api\Platform;

use App\Enums\Role;
use App\Http\Controllers\Api\SignupController;
use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\User;
use App\Support\Onboarding;
use App\Support\Plans;
use App\Support\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Client companies in the back office: usage figures (accounts, rows, last activity), create a company with its first
 * administrator, a new activation link, suspend / reactivate / change plan, delete. Never the companies' data itself.
 */
class CompanyController extends Controller
{
    public function index(): JsonResponse
    {
        $rows = [];
        foreach (Tenant::tables() as $table) {
            foreach (DB::table($table)->selectRaw('company_id, count(*) as n')->groupBy('company_id')->pluck('n', 'company_id') as $id => $n) {
                $rows[$id] = ($rows[$id] ?? 0) + (int) $n;
            }
        }
        $lastSeen = DB::table('personal_access_tokens')
            ->join('users', 'users.id', '=', 'personal_access_tokens.tokenable_id')
            ->where('tokenable_type', User::class)
            ->selectRaw('users.company_id, max(personal_access_tokens.last_used_at) as seen')
            ->groupBy('users.company_id')->pluck('seen', 'company_id');
        $linked = User::whereNotNull('employee_id')->selectRaw('company_id, count(*) as n')->groupBy('company_id')->pluck('n', 'company_id');
        $reminders = DB::table('sent_reminders')->where('sent_on', '>=', now()->subDays(7)->toDateString())->selectRaw('company_id, count(*) as n')->groupBy('company_id')->pluck('n', 'company_id');
        $admins = User::where('role', Role::Admin->value)->orderBy('id')->get(['company_id', 'email'])->groupBy('company_id')->map(fn ($u) => $u->first()->email);
        $companies = Company::withCount('users')->orderBy('id')->get()->map(fn (Company $c): array => [
            'id' => $c->id,
            'name' => $c->name,
            'sector' => $c->sector,
            'size' => $c->size,
            'currency' => $c->currency,
            'plan' => $c->plan,
            'status' => $c->status,
            'demo' => $c->isDemo(),
            'users' => $c->users_count,
            'max_users' => Plans::maxUsers($c),
            'linked' => (int) ($linked[$c->id] ?? 0),
            'reminders_7d' => (int) ($reminders[$c->id] ?? 0),
            'admin_email' => $admins[$c->id] ?? null,
            'ends_at' => $c->subscription_ends_at?->toDateString(),
            'rows' => $rows[$c->id] ?? 0,
            'last_seen' => $lastSeen[$c->id] ?? null,
            'created_at' => $c->created_at?->toDateString(),
        ]);

        return response()->json(['companies' => $companies, 'mail' => self::mailStatus(), 'plans' => Company::PLANS, 'sizes' => SignupController::SIZES, 'currencies' => SignupController::CURRENCIES]);
    }

    /** Creates a company and its first administrator, who gets an activation link (valid 48 hours). */
    /**
     * Whether e-mails really leave: 'log' only writes them to the log; brevo needs its key; smtp needs a host.
     *
     * @return array{driver: string, sends: bool, from: string|null}
     */
    public static function mailStatus(): array
    {
        $driver = (string) config('mail.default');
        $sends = match ($driver) {
            'brevo' => (string) config('services.brevo.key') !== '',
            'smtp' => ! in_array((string) config('mail.mailers.smtp.host'), ['', '127.0.0.1', 'localhost'], true),
            'log', 'array' => false,
            default => true,
        };

        return ['driver' => $driver, 'sends' => $sends, 'from' => config('mail.from.address')];
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'sector' => ['nullable', 'string', 'max:80'],
            'size' => ['nullable', Rule::in(SignupController::SIZES)],
            'currency' => ['required', Rule::in(SignupController::CURRENCIES)],
            'plan' => ['required', Rule::in(Company::PLANS)],
            'admin_name' => ['required', 'string', 'min:2', 'max:80'],
            'admin_email' => ['required', 'string', 'email', 'max:190', Rule::unique('users', 'email')],
        ], ['admin_email.unique' => 'Un compte existe déjà avec cet e-mail.'], [
            'name' => 'nom de l\'entreprise', 'admin_name' => 'nom de l\'administrateur', 'admin_email' => 'e-mail de l\'administrateur',
            'size' => 'taille', 'currency' => 'devise', 'sector' => 'secteur', 'plan' => 'formule',
        ]);
        $data['admin_email'] = strtolower(trim($data['admin_email']));
        $result = Onboarding::createByAdmin($data, $request->user('platform'));

        return response()->json([
            'company' => ['id' => $result['company']->id, 'name' => $result['company']->name],
            'activation_url' => $result['activation_url'],
        ], 201);
    }

    /** A new activation link for the company's first administrator (when the first one expired or got lost). */
    public function link(Request $request, Company $company): JsonResponse
    {
        $user = $company->users()->where('role', Role::Admin->value)->orderBy('id')->first();
        abort_if($user === null, 404, 'Cette entreprise n\'a pas d\'administrateur.');
        abort_if($company->isDemo(), 422, 'Le compte de démonstration n\'a pas de lien d\'activation.');
        $url = Onboarding::activationUrl($user);
        Onboarding::audit($request->user('platform'), 'Nouveau lien d\'activation', "{$company->name} (#{$company->id})", $user->email);

        return response()->json(['activation_url' => $url, 'email' => $user->email]);
    }

    public function update(Request $request, Company $company): JsonResponse
    {
        $data = $request->validate([
            'status' => ['sometimes', Rule::in(Company::STATUSES)],
            'plan' => ['sometimes', Rule::in(Company::PLANS)],
            'ends_at' => ['sometimes', 'nullable', 'date'],
        ]);
        abort_if($company->isDemo() && ($data['status'] ?? 'active') !== 'active', 422, 'L\'entreprise de démonstration ne peut pas être suspendue.');
        $target = "{$company->name} (#{$company->id})";
        $admin = $request->user('platform');
        if (isset($data['plan']) && $data['plan'] !== $company->plan) {
            Onboarding::audit($admin, 'Formule modifiée', $target, "{$company->plan} → {$data['plan']}");
        }
        if (isset($data['status']) && $data['status'] !== $company->status) {
            Onboarding::audit($admin, $data['status'] === 'suspendue' ? 'Entreprise suspendue' : 'Entreprise réactivée', $target);
        }
        if (array_key_exists('ends_at', $data)) {
            Onboarding::audit($admin, 'Échéance modifiée', $target, $data['ends_at'] ?? 'sans échéance');
            $data['subscription_ends_at'] = $data['ends_at'];
            unset($data['ends_at']);
        }
        $company->update($data);
        if (($data['status'] ?? null) === 'suspendue') {
            DB::table('personal_access_tokens')->where('tokenable_type', User::class)->whereIn('tokenable_id', $company->users()->pluck('id'))->delete();
        }

        return response()->json(['ok' => true]);
    }

    /**
     * Deletes a suspended company for good: its data in every table, its accounts and their tokens. The demonstration
     * company and active companies cannot be deleted (suspend first, so nobody is working in it).
     */
    public function destroy(Request $request, Company $company): JsonResponse
    {
        abort_if($company->isDemo(), 422, 'L\'entreprise de démonstration ne peut pas être supprimée.');
        abort_unless($company->isSuspended(), 422, 'Suspendez l\'entreprise avant de la supprimer.');
        $name = "{$company->name} (#{$company->id})";
        $rows = 0;
        DB::transaction(function () use ($company, &$rows): void {
            $userIds = $company->users()->pluck('id');
            $emails = $company->users()->pluck('email');
            DB::statement('SET FOREIGN_KEY_CHECKS=0');
            try {
                foreach (Tenant::tables() as $table) {
                    $rows += DB::table($table)->where('company_id', $company->id)->delete();
                }
            } finally {
                DB::statement('SET FOREIGN_KEY_CHECKS=1');
            }
            DB::table('personal_access_tokens')->where('tokenable_type', User::class)->whereIn('tokenable_id', $userIds)->delete();
            DB::table('password_reset_tokens')->whereIn('email', $emails)->delete();
            $company->users()->delete();
            $company->delete();
        });
        Onboarding::audit($request->user('platform'), 'Entreprise supprimée', $name, "{$rows} ligne(s) supprimée(s)");

        return response()->json(['ok' => true, 'rows' => $rows]);
    }

    public function audit(): JsonResponse
    {
        return response()->json(['entries' => DB::table('platform_audit')
            ->leftJoin('platform_admins', 'platform_admins.id', '=', 'platform_audit.platform_admin_id')
            ->orderByDesc('platform_audit.id')->limit(300)
            ->get(['platform_audit.id', 'platform_audit.action', 'platform_audit.target', 'platform_audit.details', 'platform_audit.created_at', 'platform_admins.name as admin'])]);
    }
}
