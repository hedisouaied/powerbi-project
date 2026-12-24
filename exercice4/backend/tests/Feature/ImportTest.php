<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

/** Importing many rows from a spreadsheet: all-or-nothing, checked like a single save, references included. */
class ImportTest extends TestCase
{
    use RefreshDatabase;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        Artisan::call('mc:import');
        $this->token = User::factory()->create(['role' => Role::Manager])->createToken('dashboard')->plainTextToken;
    }

    /** @return array<string, mixed> */
    private function customer(string $id, array $extra = []): array
    {
        return [
            'customer_id' => $id, 'customer_name' => "Client {$id}", 'customer_segment' => 'PME', 'industry' => null,
            'region' => 'Sousse', 'acquisition_date' => '2026-12-01', 'customer_status' => 'Actif',
            'annual_contract_value_tnd' => '12500.5', ...$extra,
        ];
    }

    public function test_valid_rows_are_added_and_logged_once(): void
    {
        $this->withToken($this->token)->postJson('/api/import/customers', [
            'mode' => 'add',
            'rows' => [$this->customer('C9001'), $this->customer('C9002')],
        ])->assertOk()->assertJson(['created' => 2, 'updated' => 0]);

        Tenant::set(1);
        $this->assertSame('Client C9002', Tenant::table('customers')->where('customer_id', 'C9002')->value('customer_name'));
        $this->assertSame(1, Tenant::table('activity_log')->where('module_name', 'customers')->where('event_details', 'like', 'Import :%')->count());
    }

    public function test_one_bad_row_blocks_the_whole_file(): void
    {
        $response = $this->withToken($this->token)->postJson('/api/import/customers', [
            'mode' => 'add',
            'rows' => [$this->customer('C9001'), $this->customer('C9002', ['customer_status' => 'Inconnu']), $this->customer('C0001')],
        ])->assertStatus(422);

        $this->assertSame([2, 3], array_column($response->json('errors'), 'row'));
        Tenant::set(1);
        $this->assertFalse(Tenant::table('customers')->where('customer_id', 'C9001')->exists());
    }

    public function test_check_only_writes_nothing(): void
    {
        $this->withToken($this->token)->postJson('/api/import/customers', [
            'mode' => 'add', 'check' => true, 'rows' => [$this->customer('C9001')],
        ])->assertOk()->assertJson(['checked' => true, 'created' => 1]);

        Tenant::set(1);
        $this->assertFalse(Tenant::table('customers')->where('customer_id', 'C9001')->exists());
    }

    public function test_upsert_updates_existing_rows_and_checks_references(): void
    {
        $this->withToken($this->token)->postJson('/api/import/tasks', [
            'mode' => 'upsert',
            'rows' => [['task_id' => 'T0001', 'task_status' => 'Bloqué'], ['task_id' => 'T9999', 'task_title' => 'Nouvelle', 'project_id' => 'PR999']],
        ])->assertStatus(422)->assertJsonPath('errors.0.row', 2);

        $this->withToken($this->token)->postJson('/api/import/tasks', [
            'mode' => 'upsert',
            'rows' => [['task_id' => 'T0001', 'task_status' => 'Bloqué'], ['task_id' => 'T9999', 'task_title' => 'Nouvelle', 'project_id' => 'PR001']],
        ])->assertOk()->assertJson(['created' => 1, 'updated' => 1]);

        Tenant::set(1);
        $this->assertSame('Bloqué', Tenant::table('tasks')->where('task_id', 'T0001')->value('task_status'));
    }

    public function test_role_and_table_limits_apply(): void
    {
        $analyst = User::factory()->create(['role' => Role::Analyst])->createToken('dashboard')->plainTextToken;
        $this->withToken($analyst)->postJson('/api/import/customers', ['mode' => 'add', 'rows' => [$this->customer('C9001')]])->assertForbidden();
        $this->withToken($this->token)->postJson('/api/import/activity_log', ['mode' => 'add', 'rows' => [['activity_id' => 'X']]])->assertNotFound();
    }
}
