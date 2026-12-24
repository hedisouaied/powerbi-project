<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Company;
use App\Models\PlatformAdmin;
use App\Models\SubscriptionPayment;
use App\Models\User;
use App\Notifications\ActivationLink;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/**
 * Pricing page sign-up -> payment -> new company with its administrator, signed in; and the back office: companies,
 * payments, the Mission Control team.
 */
class PlatformTest extends TestCase
{
    use RefreshDatabase;

    private PlatformAdmin $admin;

    /** @var array<string, string|bool> */
    private array $form = [
        'plan' => 'Standard', 'company_name' => 'Clinique El Amal', 'sector' => 'Santé', 'size' => '51-200', 'currency' => 'TND',
        'name' => 'Salma Gharbi', 'email' => 'Salma@ElAmal.example', 'password' => 'Clinique2026', 'password_confirmation' => 'Clinique2026', 'terms' => true,
    ];

    private array $card = ['holder' => 'Salma Gharbi', 'number' => '4242 4242 4242 4242', 'expiry' => '12/30', 'cvc' => '123'];

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->admin = PlatformAdmin::create(['name' => 'Équipe MC', 'email' => 'equipe@missioncontrol.local', 'password' => 'motdepasse-solide']);
    }

    public function test_there_is_no_free_plan(): void
    {
        $this->postJson('/api/signup', ['plan' => 'Essai'] + $this->form)->assertUnprocessable()->assertJsonValidationErrors('plan');
        $ref = $this->postJson('/api/signup', ['plan' => 'Essentiel'] + $this->form)->assertCreated()->assertJsonMissingPath('token')->json('reference');

        $this->getJson("/api/checkout/{$ref}")->assertOk()->assertJsonPath('payment.amount', 79)->assertJsonPath('payment.plan', 'Essentiel');
        $this->assertSame(1, Company::count());
        $this->assertSame(['Essentiel', 'Standard', 'Pro'], array_column($this->getJson('/api/plans')->json('plans'), 'id'));
    }

    /** Signs up for a plan and pays with the test card; returns the new administrator's token. */
    private function signUpAndPay(string $plan, array $extra = []): string
    {
        $ref = $this->postJson('/api/signup', ['plan' => $plan] + $extra + $this->form)->assertCreated()->json('reference');

        return $this->postJson("/api/checkout/{$ref}/pay", $this->card)->assertOk()->json('token');
    }

    public function test_a_paid_plan_waits_for_the_payment_then_signs_in(): void
    {
        $start = $this->postJson('/api/signup', $this->form)->assertCreated()->assertJsonMissingPath('token');
        $ref = $start->json('reference');
        $this->assertStringEndsWith("/inscription/paiement/{$ref}", $start->json('checkout_url'));
        $this->assertSame(1, Company::count());
        $this->getJson("/api/checkout/{$ref}")->assertOk()->assertJsonPath('payment.amount', 149)->assertJsonPath('payment.email', 'sa•••@elamal.example')->assertJsonMissingPath('payment.signup');

        $this->postJson("/api/checkout/{$ref}/pay", ['number' => '4000 0000 0000 0002'] + $this->card)->assertUnprocessable()->assertJsonValidationErrors('number');
        $this->assertSame([1, 'échoué'], [Company::count(), SubscriptionPayment::sole()->status]);
        $this->postJson("/api/checkout/{$ref}/pay", ['number' => '4242 4242 4242 4241'] + $this->card)->assertJsonPath('errors.number.0', 'Numéro de carte invalide.');
        $this->postJson("/api/checkout/{$ref}/pay", ['expiry' => '01/20'] + $this->card)->assertJsonPath('errors.number.0', 'Cette carte a expiré.');

        $token = $this->postJson("/api/checkout/{$ref}/pay", $this->card)->assertOk()->json('token');

        $this->withToken($token)->getJson('/api/auth/me')->assertJsonPath('user.company.name', 'Clinique El Amal');
        $payment = SubscriptionPayment::sole();
        $this->assertSame(['payé', '4242', 'Standard'], [$payment->status, $payment->card_last4, $payment->company->plan]);
        $this->postJson('/api/auth/login', ['email' => 'salma@elamal.example', 'password' => 'Clinique2026'])->assertOk();
        $this->postJson("/api/checkout/{$ref}/pay", $this->card)->assertConflict();
        $this->assertSame(2, Company::count());
    }

    public function test_sign_up_checks_the_form(): void
    {
        $this->postJson('/api/signup', ['terms' => false, 'password_confirmation' => 'autre'] + $this->form)->assertJsonValidationErrors(['terms', 'password']);
        User::factory()->create(['email' => 'deja@client.example']);
        $this->postJson('/api/signup', ['email' => 'deja@client.example'] + $this->form)->assertJsonValidationErrors('email');
        $this->postJson('/api/signup', ['website' => 'http://spam'] + $this->form)->assertUnprocessable();
        $this->assertSame(0, SubscriptionPayment::count());
        $this->getJson('/api/checkout/pas-une-reference')->assertNotFound();
        $this->getJson('/api/plans')->assertOk()->assertJsonPath('plans.1.price', 149)->assertJsonPath('payment', 'sandbox');
    }

    public function test_stripe_creates_the_company_only_once_stripe_confirms(): void
    {
        config(['services.payments.driver' => 'stripe', 'services.payments.stripe_secret' => 'sk_test_fake']);
        $paid = false;
        Http::fake(function (HttpRequest $request) use (&$paid) {
            if ($request->method() === 'POST') {
                return Http::response(['id' => 'cs_test_1', 'url' => 'https://checkout.stripe.com/c/pay/cs_test_1']);
            }

            return Http::response(['id' => 'cs_test_1', 'payment_status' => $paid ? 'paid' : 'unpaid', 'client_reference_id' => SubscriptionPayment::first()->reference]);
        });

        $ref = $this->postJson('/api/signup', $this->form)->assertCreated()->assertJsonPath('checkout_url', 'https://checkout.stripe.com/c/pay/cs_test_1')->json('reference');
        Http::assertSent(fn (HttpRequest $r): bool => $r->method() === 'POST' && (int) ($r->data()['line_items[0][price_data][unit_amount]'] ?? 0) === 4500 && ($r->data()['client_reference_id'] ?? null) === $ref);
        $this->postJson("/api/checkout/{$ref}/pay", $this->card)->assertNotFound();

        $this->getJson("/api/checkout/{$ref}/complete")->assertStatus(402);
        $this->assertSame(1, Company::count());
        $paid = true;
        $this->getJson("/api/checkout/{$ref}/complete")->assertOk()->assertJsonStructure(['token']);
        $this->getJson("/api/checkout/{$ref}/complete")->assertOk()->assertJsonMissingPath('token');
        $this->assertSame([2, 'EUR', '45.00'], [Company::count(), SubscriptionPayment::sole()->currency, SubscriptionPayment::sole()->amount]);
    }

    public function test_plans_limit_the_number_of_accounts(): void
    {
        $token = $this->signUpAndPay('Essentiel');
        foreach (['a', 'b', 'c', 'd'] as $i) {
            $this->withToken($token)->postJson('/api/users', ['name' => "Collègue {$i}", 'email' => "{$i}@elamal.example", 'role' => 'analyst', 'password' => 'Collegue2026'])->assertCreated();
        }
        $this->withToken($token)->postJson('/api/users', ['name' => 'Sixième', 'email' => 'f@elamal.example', 'role' => 'analyst', 'password' => 'Collegue2026'])
            ->assertUnprocessable()->assertJsonPath('message', 'La formule Essentiel permet 5 comptes. Passez à une formule supérieure pour en ajouter.');
    }

    public function test_company_accounts_and_platform_accounts_never_mix(): void
    {
        $companyToken = User::factory()->create(['role' => Role::Admin])->createToken('dashboard')->plainTextToken;
        $platformToken = $this->admin->createToken('platform')->plainTextToken;

        $this->withToken($companyToken)->getJson('/api/admin/companies')->assertUnauthorized();
        $this->app['auth']->forgetGuards();
        $this->withToken($platformToken)->getJson('/api/feeds')->assertUnauthorized();
        $this->app['auth']->forgetGuards();
        $this->withToken($platformToken)->getJson('/api/admin/companies')->assertOk();
    }

    public function test_the_back_office_shows_whether_emails_leave_and_linked_accounts(): void
    {
        User::factory()->create(['company_id' => 1, 'employee_id' => 'E010']);
        $api = $this->withToken($this->admin->createToken('platform')->plainTextToken);

        config(['mail.default' => 'log']);
        $api->getJson('/api/admin/companies')->assertOk()->assertJsonPath('mail.sends', false)->assertJsonPath('mail.driver', 'log')
            ->assertJsonPath('companies.0.linked', 1)->assertJsonPath('companies.0.reminders_7d', 0);
        config(['mail.default' => 'brevo', 'services.brevo.key' => 'cle']);
        $api->getJson('/api/admin/companies')->assertJsonPath('mail.sends', true);
    }

    public function test_platform_sign_in(): void
    {
        $this->postJson('/api/admin/login', ['email' => 'equipe@missioncontrol.local', 'password' => 'faux'])->assertUnprocessable();
        $this->postJson('/api/admin/login', ['email' => 'equipe@missioncontrol.local', 'password' => 'motdepasse-solide'])->assertOk()->assertJsonStructure(['token', 'admin' => ['name']]);
        $this->postJson('/api/auth/login', ['email' => 'equipe@missioncontrol.local', 'password' => 'motdepasse-solide'])->assertUnprocessable();
    }

    public function test_the_back_office_creates_a_company_whose_administrator_activates_the_account(): void
    {
        $api = $this->actingAs($this->admin, 'platform');
        $response = $api->postJson('/api/admin/companies', [
            'name' => 'Atlas Logistique', 'currency' => 'EUR', 'plan' => 'Pro', 'admin_name' => 'Karim Ben Ali', 'admin_email' => 'Karim@Atlas.example',
        ])->assertCreated();

        $company = Company::where('name', 'Atlas Logistique')->sole();
        $user = User::where('email', 'karim@atlas.example')->sole();
        $this->assertSame([$company->id, Role::Admin, 'Pro', 'EUR'], [$user->company_id, $user->role, $company->plan, $company->currency]);
        $this->assertDatabaseHas('platform_audit', ['action' => 'Entreprise créée', 'platform_admin_id' => $this->admin->id]);
        Notification::assertSentOnDemand(ActivationLink::class);
        $api->postJson('/api/admin/companies', ['name' => 'Autre', 'currency' => 'TND', 'plan' => 'Essentiel', 'admin_name' => 'X Y', 'admin_email' => 'karim@atlas.example'])
            ->assertJsonValidationErrors('admin_email');
        $this->assertSame('karim@atlas.example', $api->postJson("/api/admin/companies/{$company->id}/link")->assertOk()->json('email'));

        parse_str((string) parse_url($response->json('activation_url'), PHP_URL_QUERY), $query);
        $this->postJson('/api/auth/reset-password', ['token' => $query['token'], 'email' => $query['email'], 'password' => 'Nouveau2026', 'password_confirmation' => 'Nouveau2026'])
            ->assertUnprocessable();
        parse_str((string) parse_url($api->postJson("/api/admin/companies/{$company->id}/link")->json('activation_url'), PHP_URL_QUERY), $query);
        $this->postJson('/api/auth/reset-password', ['token' => $query['token'], 'email' => $query['email'], 'password' => 'Nouveau2026', 'password_confirmation' => 'Nouveau2026'])
            ->assertOk()->assertJsonPath('user.company.name', 'Atlas Logistique');
        $this->postJson('/api/auth/login', ['email' => 'karim@atlas.example', 'password' => 'Nouveau2026'])->assertOk();
    }

    public function test_the_team_manages_its_own_accounts(): void
    {
        $api = $this->actingAs($this->admin, 'platform');
        $created = $api->postJson('/api/admin/admins', ['name' => 'Nour', 'email' => 'nour@missioncontrol.local'])->assertCreated();
        $password = $created->json('password');
        $this->assertNotEmpty($password);
        $api->postJson('/api/admin/admins', ['name' => 'Nour', 'email' => 'nour@missioncontrol.local'])->assertJsonValidationErrors('email');
        $this->assertCount(2, $api->getJson('/api/admin/admins')->assertOk()->json('admins'));
        $api->deleteJson("/api/admin/admins/{$this->admin->id}")->assertUnprocessable();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/admin/login', ['email' => 'nour@missioncontrol.local', 'password' => $password])->assertOk();

        $api = $this->actingAs($this->admin, 'platform');
        $api->deleteJson('/api/admin/admins/'.$created->json('admin.id'))->assertOk();
        $this->assertDatabaseMissing('platform_admins', ['email' => 'nour@missioncontrol.local']);
        $this->assertDatabaseHas('platform_audit', ['action' => 'Administrateur supprimé']);
    }

    public function test_an_admin_changes_their_password(): void
    {
        $token = $this->admin->createToken('platform')->plainTextToken;
        $this->withToken($token)->putJson('/api/admin/me/password', ['current_password' => 'faux', 'password' => 'Nouveau-mot-2026', 'password_confirmation' => 'Nouveau-mot-2026'])
            ->assertJsonValidationErrors('current_password');
        $this->withToken($token)->putJson('/api/admin/me/password', ['current_password' => 'motdepasse-solide', 'password' => 'Nouveau-mot-2026', 'password_confirmation' => 'Nouveau-mot-2026'])
            ->assertOk();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/admin/login', ['email' => 'equipe@missioncontrol.local', 'password' => 'Nouveau-mot-2026'])->assertOk();
    }

    public function test_the_back_office_lists_the_payments(): void
    {
        $this->postJson('/api/signup', ['plan' => 'Essentiel'] + $this->form)->assertCreated();
        $ref = $this->postJson('/api/signup', ['email' => 'autre@elamal.example', 'company_name' => 'Autre'] + $this->form)->json('reference');
        $this->postJson("/api/checkout/{$ref}/pay", $this->card)->assertOk();

        $list = $this->actingAs($this->admin, 'platform')->getJson('/api/admin/payments')->assertOk();
        $this->assertSame([1, 1], [$list->json('counts.payé'), $list->json('counts.en_attente')]);
        $this->assertEquals(149, $list->json('revenue.TND'));
    }

    public function test_companies_can_be_suspended_but_not_the_demonstration(): void
    {
        $company = Company::factory()->create();
        $user = User::factory()->create(['company_id' => $company->id]);
        $user->createToken('dashboard');
        $api = $this->actingAs($this->admin, 'platform');

        $list = $api->getJson('/api/admin/companies')->assertOk()->json('companies');
        $this->assertSame([1, $company->id], array_column($list, 'id'));
        $api->patchJson("/api/admin/companies/{$company->id}", ['status' => 'suspendue', 'plan' => 'Standard'])->assertOk();
        $this->assertSame(['suspendue', 'Standard'], [$company->refresh()->status, $company->plan]);
        $this->assertSame(0, $user->tokens()->count());
        $api->patchJson('/api/admin/companies/1', ['status' => 'suspendue'])->assertUnprocessable();
        $this->assertCount(2, $api->getJson('/api/admin/audit')->assertOk()->json('entries'));
    }

    public function test_only_a_suspended_company_can_be_deleted_with_all_its_data(): void
    {
        $company = Company::factory()->create();
        $user = User::factory()->create(['company_id' => $company->id, 'role' => Role::Admin]);
        $this->actingAs($user, 'sanctum')->postJson('/api/tables/departments', ['department_id' => 'D01', 'department_name' => 'Atelier'])->assertCreated();
        $api = $this->actingAs($this->admin, 'platform');

        $api->deleteJson("/api/admin/companies/{$company->id}")->assertUnprocessable();
        $api->deleteJson('/api/admin/companies/1')->assertUnprocessable();
        $company->update(['status' => 'suspendue']);
        $api->deleteJson("/api/admin/companies/{$company->id}")->assertOk()->assertJsonPath('rows', 2);

        $this->assertModelMissing($company);
        $this->assertModelMissing($user);
        $this->assertDatabaseMissing('departments', ['company_id' => $company->id]);
        $this->assertDatabaseMissing('activity_log', ['company_id' => $company->id]);
    }

    public function test_the_platform_admin_command_needs_a_strong_password(): void
    {
        $this->assertSame(1, Artisan::call('mc:platform-admin', ['email' => 'autre@missioncontrol.local', '--password' => 'court']));
        $this->assertSame(0, Artisan::call('mc:platform-admin', ['email' => 'autre@missioncontrol.local', '--password' => 'un-mot-de-passe-long']));
        $this->assertDatabaseHas('platform_admins', ['email' => 'autre@missioncontrol.local']);
        config(['app.platform_admin_email' => 'autre@missioncontrol.local', 'app.platform_admin_password' => 'encore-un-autre-long']);
        $this->assertSame(0, Artisan::call('mc:platform-admin'));
        $this->postJson('/api/admin/login', ['email' => 'autre@missioncontrol.local', 'password' => 'un-mot-de-passe-long'])->assertOk();
    }
}
