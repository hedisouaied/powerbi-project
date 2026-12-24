<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Department spaces: a "department only" account sees and changes only its department's rows; admins see everything. */
class DepartmentScopeTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Artisan::call('mc:import');
    }

    private function token(Role $role, bool $departmentOnly, ?string $employee = 'E010'): string
    {
        return User::factory()->create(['company_id' => 1, 'role' => $role, 'employee_id' => $employee, 'department_only' => $departmentOnly])->createToken('t')->plainTextToken;
    }

    /** @return list<string> */
    private function departments(string $token, string $table): array
    {
        $this->app['auth']->forgetGuards();
        $feed = $this->withToken($token)->getJson('/api/feeds')->assertOk()->json("feeds.{$table}");
        $at = array_search('department_id', $feed['c'], true);

        return array_values(array_unique(array_map(fn (array $r): ?string => $r[$at], $feed['r'])));
    }

    public function test_a_department_account_sees_only_its_department(): void
    {
        $token = $this->token(Role::Manager, true);

        $this->assertSame(['D02'], $this->departments($token, 'tasks'));
        $this->assertSame(['D02'], $this->departments($token, 'projects'));
        $this->withToken($token)->getJson('/api/feeds')->assertJsonPath('scope.department_id', 'D02')->assertJsonPath('scope.department_name', 'Ventes')
            ->assertJsonCount(75, 'feeds.customers.r')->assertJsonCount(20, 'feeds.employees.r');
    }

    public function test_admins_and_unrestricted_accounts_see_everything(): void
    {
        $this->assertGreaterThan(1, count($this->departments($this->token(Role::Admin, true), 'tasks')));
        $this->assertGreaterThan(1, count($this->departments($this->token(Role::Manager, false), 'tasks')));
        $this->assertGreaterThan(1, count($this->departments($this->token(Role::Manager, true, null), 'tasks')));
    }

    public function test_writes_outside_the_department_are_refused(): void
    {
        $token = $this->token(Role::Manager, true);
        $other = DB::table('tasks')->where('company_id', 1)->where('department_id', 'D03')->value('task_id');
        $own = DB::table('tasks')->where('company_id', 1)->where('department_id', 'D02')->value('task_id');

        $this->withToken($token)->patchJson("/api/tables/tasks/{$other}", ['task_status' => 'Bloqué'])->assertForbidden();
        $this->withToken($token)->patchJson("/api/tables/tasks/{$own}", ['task_status' => 'Bloqué'])->assertOk();
        $this->withToken($token)->patchJson("/api/tables/tasks/{$own}", ['department_id' => 'D03'])->assertForbidden();
        $this->withToken($token)->postJson('/api/tables/tasks', ['task_id' => 'T9100', 'task_title' => 'Ailleurs', 'department_id' => 'D03'])->assertForbidden();
        $this->withToken($token)->postJson('/api/tables/tasks', ['task_id' => 'T9101', 'task_title' => 'Chez nous', 'department_id' => 'D02'])->assertCreated();
        $this->withToken($token)->postJson('/api/import/tasks', ['mode' => 'upsert', 'rows' => [['task_id' => $other, 'task_status' => 'Bloqué']]])->assertStatus(422);
        $this->withToken($token)->postJson('/api/import/tasks', ['mode' => 'upsert', 'rows' => [['task_id' => $own, 'task_status' => 'En cours']]])->assertOk();
    }
}
