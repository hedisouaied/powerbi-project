<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

/** Web-only columns: the project's first deadline and reason, and the project an expense is charged to. */
class ProjectCostsTest extends TestCase
{
    use RefreshDatabase;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        Artisan::call('mc:import');
        $this->token = User::factory()->create(['role' => Role::Manager])->createToken('dashboard')->plainTextToken;
    }

    /** @return array<string, array<string, mixed>> */
    private function rows(string $table, string $key): array
    {
        $feed = $this->withToken($this->token)->getJson('/api/feeds')->assertOk()->json("feeds.{$table}");

        return collect($feed['r'])->map(fn (array $r): array => array_combine($feed['c'], $r))->keyBy($key)->all();
    }

    public function test_projects_carry_their_first_deadline_and_reason(): void
    {
        $projects = $this->rows('projects', 'project_id');

        $this->assertSame('2026-09-30', $projects['PR003']['original_end_date']);
        $this->assertStringStartsWith('Reprise des données', $projects['PR003']['status_reason']);
        $this->assertSame('En pause', $projects['PR008']['project_status']);
        $this->assertNotEmpty($projects['PR008']['status_reason']);
        $this->assertNull($projects['PR001']['original_end_date']);
    }

    public function test_expenses_are_charged_to_projects(): void
    {
        $expenses = collect($this->rows('expenses', 'expense_id'));
        $spent = $expenses->whereNotNull('project_id')->groupBy('project_id')->map(fn ($e) => round($e->sum('amount_tnd'), 2));

        $this->assertEquals(155300, $spent['PR003']);
        $this->assertEquals(64500, $spent['PR002']);
        $this->assertSame(202, $expenses->count());
        $this->assertSame(175, $expenses->whereNull('project_id')->count());
    }

    public function test_an_expense_can_be_charged_to_a_project_but_not_to_an_unknown_one(): void
    {
        $api = $this->withToken($this->token);
        $expense = ['expense_id' => 'EX09001', 'expense_date' => '2026-11-20', 'department_id' => 'D05', 'expense_category' => 'Équipement', 'amount_tnd' => 1200,
            'approval_status' => 'En attente', 'submitted_by_employee_id' => 'E005', 'reference_code' => 'PRJ-TEST', 'project_id' => 'PR001'];

        $api->postJson('/api/tables/expenses', $expense)->assertCreated()->assertJsonPath('row.project_id', 'PR001');
        $api->postJson('/api/tables/expenses', ['expense_id' => 'EX09002', 'project_id' => 'PR999'] + $expense)->assertUnprocessable();
        $api->patchJson('/api/tables/projects/PR001', ['status_reason' => 'Retard du câblage'])->assertOk()->assertJsonPath('row.status_reason', 'Retard du câblage');
    }
}
