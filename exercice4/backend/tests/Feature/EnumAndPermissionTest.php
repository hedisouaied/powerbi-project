<?php

namespace Tests\Feature;

use App\Enums\Priority;
use App\Enums\SalesOrderStatus;
use App\Models\User;
use App\Support\ColumnEnums;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EnumAndPermissionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Artisan::call('mc:import');
    }

    public function test_categorical_columns_are_mysql_enums_holding_every_imported_value(): void
    {
        $type = DB::selectOne("SELECT COLUMN_TYPE AS t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tasks' AND COLUMN_NAME = 'priority'")->t;
        $this->assertSame("enum('Faible','Moyenne','Élevée','Critique')", $type);

        foreach (ColumnEnums::MAP as $key => $enum) {
            [$table, $column] = explode('.', $key);
            $stored = DB::table($table)->whereNotNull($column)->distinct()->pluck($column)->all();
            $this->assertSame([], array_values(array_diff($stored, ColumnEnums::values($table, $column))), "{$key} holds a value outside its enum");
        }
        $this->assertSame(0, Artisan::call('mc:import', ['--check' => true]), 'The Power BI reference values are unchanged');
    }

    public function test_an_unknown_enum_value_is_rejected(): void
    {
        $api = $this->withToken(User::factory()->create()->createToken('t')->plainTextToken);

        $api->patchJson('/api/tables/tasks/T0001', ['priority' => 'Très urgente'])->assertUnprocessable()->assertJsonValidationErrors('priority');
        $api->patchJson('/api/tables/tasks/T0001', ['priority' => Priority::Faible->value])->assertOk()->assertJsonPath('row.priority', 'Faible');
    }

    public function test_an_analyst_cannot_write_business_data_but_a_manager_can(): void
    {
        $order = ['order_id' => 'O99999', 'customer_id' => 'C0001', 'order_date' => '2026-11-20', 'sales_owner_id' => 'E020', 'sales_channel' => 'Direct',
            'order_status' => SalesOrderStatus::EnTraitement->value, 'net_amount_tnd' => 1000, 'tax_amount_tnd' => 190, 'gross_amount_tnd' => 1190];

        $analyst = $this->withToken(User::factory()->create()->createToken('t')->plainTextToken);
        $analyst->postJson('/api/tables/sales_orders', $order)->assertForbidden()->assertJsonPath('message', 'Votre rôle ne permet pas de modifier « Commandes » (rôle requis : Responsable).');

        $this->app['auth']->forgetGuards();
        $manager = $this->withToken(User::factory()->manager()->create()->createToken('t')->plainTextToken);
        $manager->postJson('/api/tables/sales_orders', $order)->assertCreated();
        $manager->postJson('/api/tables/payments', ['payment_id' => 'P99999', 'order_id' => 'O99999', 'payment_date' => '2026-11-21', 'payment_method' => 'Carte', 'amount_tnd' => 1190, 'payment_status' => 'Payé'])
            ->assertCreated()->assertJsonPath('row.customer_id', 'C0001');
        $manager->postJson('/api/tables/departments', ['department_id' => 'D99'])->assertForbidden();
    }

    public function test_the_activity_log_is_append_only_and_salary_cannot_be_written(): void
    {
        $admin = $this->withToken(User::factory()->admin()->create()->createToken('t')->plainTextToken);
        $id = DB::table('activity_log')->value('activity_id');

        $admin->patchJson("/api/tables/activity_log/{$id}", ['result' => 'Échec'])->assertForbidden();
        $admin->deleteJson("/api/tables/activity_log/{$id}")->assertForbidden();

        $before = DB::table('employees')->where('employee_id', 'E001')->value('monthly_salary_tnd');
        $admin->patchJson('/api/tables/employees/E001', ['monthly_salary_tnd' => 1])->assertOk();
        $this->assertEquals($before, DB::table('employees')->where('employee_id', 'E001')->value('monthly_salary_tnd'));
    }

    public function test_a_referenced_row_cannot_be_deleted(): void
    {
        $manager = $this->withToken(User::factory()->manager()->create()->createToken('t')->plainTextToken);

        $manager->deleteJson('/api/tables/customers/C0001')->assertUnprocessable()->assertJsonPath('message', "Impossible de supprimer : d'autres enregistrements y font référence.");
    }

    public function test_the_schema_lists_columns_enums_references_and_the_users_rights(): void
    {
        $schema = $this->withToken(User::factory()->create()->createToken('t')->plainTextToken)->getJson('/api/schema')->assertOk();

        $schema->assertJsonPath('role', 'analyst')
            ->assertJsonPath('tables.tasks.can', ['create' => true, 'update' => true, 'delete' => true])
            ->assertJsonPath('tables.sales_orders.can', ['create' => false, 'update' => false, 'delete' => false])
            ->assertJsonPath('tables.activity_log.can', ['create' => true, 'update' => false, 'delete' => false]);
        $columns = collect($schema->json('tables.tasks.columns'))->keyBy('name');
        $this->assertSame(['Faible', 'Moyenne', 'Élevée', 'Critique'], $columns['priority']['enum']);
        $this->assertSame(['table' => 'projects', 'column' => 'project_id'], $columns['project_id']['ref']);
        $this->assertNotContains('monthly_salary_tnd', collect($schema->json('tables.employees.columns'))->pluck('name'));
    }
}
