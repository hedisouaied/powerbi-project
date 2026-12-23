<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Company;
use App\Models\User;
use App\Support\MissionData;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/**
 * Several companies in one database: each one sees and changes only its own rows, the same record codes can exist in
 * two companies, and a row can never point at another company's record.
 */
class CompanyIsolationTest extends TestCase
{
    use RefreshDatabase;

    private Company $other;

    private User $otherAdmin;

    private User $demoAdmin;

    protected function setUp(): void
    {
        parent::setUp();
        Artisan::call('mc:import');
        $this->other = Company::factory()->create(['name' => 'Atlas Logistique']);
        $this->otherAdmin = User::factory()->create(['company_id' => $this->other->id, 'role' => Role::Admin]);
        $this->demoAdmin = User::factory()->create(['role' => Role::Admin]);
    }

    public function test_a_new_company_starts_empty_and_names_itself(): void
    {
        $response = $this->actingAs($this->otherAdmin, 'sanctum')->getJson('/api/feeds')->assertOk();

        $this->assertSame('Atlas Logistique', $response->json('company.name'));
        $this->assertSame([], $response->json('feeds.sales_orders.r'));
        $this->assertSame([], $response->json('feeds.employees.r'));
        $this->assertCount(31, $response->json('feeds'));
        $this->actingAs($this->demoAdmin, 'sanctum')->getJson('/api/feeds')->assertJsonCount(450, 'feeds.sales_orders.r');
    }

    public function test_the_same_codes_exist_in_two_companies_and_writes_stay_in_their_company(): void
    {
        $this->actingAs($this->otherAdmin, 'sanctum')
            ->postJson('/api/tables/departments', ['department_id' => 'D01', 'department_name' => 'Exploitation'])->assertCreated();

        $this->assertSame('Exploitation', DB::table('departments')->where('company_id', $this->other->id)->value('department_name'));
        $this->assertSame('Direction générale', DB::table('departments')->where('company_id', Company::DEMO_ID)->where('department_id', 'D01')->value('department_name'));

        $this->actingAs($this->otherAdmin, 'sanctum')->patchJson('/api/tables/departments/D01', ['department_name' => 'Opérations'])->assertOk();
        $this->assertSame('Direction générale', DB::table('departments')->where('company_id', Company::DEMO_ID)->where('department_id', 'D01')->value('department_name'));
        $this->assertSame(1, DB::table('activity_log')->where('company_id', $this->other->id)->where('module_name', 'departments')->where('action_type', 'Mis à jour')->count());
    }

    public function test_another_companys_rows_cannot_be_changed_deleted_or_referenced(): void
    {
        $api = $this->actingAs($this->otherAdmin, 'sanctum');

        $api->patchJson('/api/tables/tasks/T0001', ['task_title' => 'piraté'])->assertNotFound();
        $api->deleteJson('/api/tables/tasks/T0001')->assertNotFound();
        $this->assertNotSame('piraté', DB::table('tasks')->where('task_id', 'T0001')->value('task_title'));

        // PR001 exists only in the demonstration company: the composite foreign key refuses the link
        $api->postJson('/api/tables/tasks', ['task_id' => 'T0001', 'project_id' => 'PR001', 'task_title' => 'Lien interdit', 'task_status' => 'À faire'])
            ->assertUnprocessable();
    }

    public function test_feeds_are_cached_per_company(): void
    {
        $this->actingAs($this->demoAdmin, 'sanctum')->getJson('/api/feeds')->assertJsonCount(450, 'feeds.sales_orders.r');
        $demoVersion = Tenant::run(Company::DEMO_ID, fn (): int => MissionData::version());
        $this->actingAs($this->otherAdmin, 'sanctum')->postJson('/api/tables/departments', ['department_id' => 'D01', 'department_name' => 'Exploitation'])->assertCreated();

        $this->actingAs($this->otherAdmin, 'sanctum')->getJson('/api/feeds')->assertJsonCount(1, 'feeds.departments.r');
        $this->assertSame($demoVersion, Tenant::run(Company::DEMO_ID, fn (): int => MissionData::version()));
        $this->actingAs($this->demoAdmin, 'sanctum')->getJson('/api/feeds')->assertJsonCount(450, 'feeds.sales_orders.r')->assertJsonPath('feeds.departments.r.0.1', 'Direction générale');
    }

    public function test_users_are_managed_inside_their_company(): void
    {
        $colleague = User::factory()->create(['company_id' => $this->other->id]);
        $api = $this->actingAs($this->otherAdmin, 'sanctum');

        $this->assertEqualsCanonicalizing([$this->otherAdmin->email, $colleague->email], array_column($api->getJson('/api/users')->assertOk()->json('users'), 'email'));
        $api->patchJson("/api/users/{$this->demoAdmin->id}", ['name' => 'X'])->assertForbidden();
        $api->deleteJson("/api/users/{$this->demoAdmin->id}")->assertForbidden();

        $created = $api->postJson('/api/users', ['name' => 'Nadia Trabelsi', 'email' => 'nadia@atlas.example', 'role' => 'analyst', 'password' => 'secret123'])->assertCreated();
        $this->assertSame($this->other->id, User::find($created->json('user.id'))->company_id);
    }

    public function test_a_suspended_company_is_locked_out(): void
    {
        $this->other->update(['status' => 'suspendue']);
        User::whereKey($this->otherAdmin->id)->update(['password' => bcrypt('secret123')]);

        $this->actingAs($this->otherAdmin, 'sanctum')->getJson('/api/feeds')->assertForbidden();
        $this->postJson('/api/auth/login', ['email' => $this->otherAdmin->email, 'password' => 'secret123'])->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'Votre entreprise est suspendue. Contactez l\'équipe Mission Control.');
    }

    public function test_the_import_only_touches_its_own_company(): void
    {
        $this->actingAs($this->otherAdmin, 'sanctum')->postJson('/api/tables/departments', ['department_id' => 'D01', 'department_name' => 'Exploitation'])->assertCreated();

        $this->assertSame(0, Artisan::call('mc:import'));
        $this->assertSame(1, DB::table('departments')->where('company_id', $this->other->id)->count());
    }

    /** Every query on company data in the API goes through Tenant::table(); a bare DB::table() read would leak. */
    public function test_controllers_do_not_read_company_tables_directly(): void
    {
        foreach (File::allFiles(app_path('Http/Controllers/Api')) as $file) {
            if (str_contains($file->getPathname(), 'Platform')) {
                continue;
            }
            preg_match_all('/DB::table\(([^)]*)\)->(\w+)/', $file->getContents(), $calls, PREG_SET_ORDER);
            foreach ($calls as [$call, , $method]) {
                $this->assertSame('insert', $method, "{$file->getFilename()}: {$call} must use Tenant::table()");
            }
        }
    }
}
