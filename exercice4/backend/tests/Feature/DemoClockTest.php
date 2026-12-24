<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\User;
use App\Support\DemoClock;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DemoClockTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Artisan::call('mc:import');
    }

    private function lastOrder(int $company = Company::DEMO_ID): string
    {
        return substr((string) DB::table('sales_orders')->where('company_id', $company)->max('order_date'), 0, 10);
    }

    public function test_the_demo_data_moves_so_that_it_ends_on_the_given_day(): void
    {
        $last = $this->lastOrder();
        $task = DB::table('tasks')->orderBy('task_id')->first(['task_id', 'created_date', 'due_date']);
        $event = DB::table('calendar_events')->orderBy('event_id')->first(['event_id', 'start_datetime']);
        $target = DB::table('kpi_targets')->orderBy('target_id')->first(['target_id', 'month_start']);
        $today = CarbonImmutable::parse($last)->addDays(10)->toDateString();

        $this->assertSame(10, DemoClock::roll($today));

        $this->assertSame($today, $this->lastOrder());
        $moved = DB::table('tasks')->where('task_id', $task->task_id)->first(['created_date', 'due_date']);
        $this->assertSame(CarbonImmutable::parse($task->due_date)->addDays(10)->toDateString(), substr((string) $moved->due_date, 0, 10));
        $this->assertSame(CarbonImmutable::parse($task->created_date)->addDays(10)->toDateString(), substr((string) $moved->created_date, 0, 10));
        $this->assertSame(CarbonImmutable::parse($event->start_datetime)->addDays(10)->format('Y-m-d H:i'), CarbonImmutable::parse(DB::table('calendar_events')->where('event_id', $event->event_id)->value('start_datetime'))->format('Y-m-d H:i'));
        // ten days are not a month: monthly targets stay where they are
        $this->assertEquals($target->month_start, DB::table('kpi_targets')->where('target_id', $target->target_id)->value('month_start'));
        $this->assertSame(10, Company::find(Company::DEMO_ID)->date_shift_days);

        // already current: nothing moves
        $this->assertSame(0, DemoClock::roll($today));
    }

    public function test_monthly_targets_move_by_whole_months_and_stay_on_the_first(): void
    {
        $target = DB::table('kpi_targets')->orderBy('target_id')->first(['target_id', 'month_start']);
        $last = CarbonImmutable::parse($this->lastOrder());

        DemoClock::roll($last->addDays(10)->toDateString());
        DemoClock::roll($last->addDays(41)->toDateString());

        $moved = substr((string) DB::table('kpi_targets')->where('target_id', $target->target_id)->value('month_start'), 0, 10);
        $this->assertSame(CarbonImmutable::parse($target->month_start)->addMonth()->toDateString(), $moved);
        $this->assertSame(41, Company::find(Company::DEMO_ID)->date_shift_days);
    }

    public function test_other_companies_are_never_moved(): void
    {
        $other = Company::factory()->create();
        DB::table('departments')->insert(['company_id' => $other->id, 'department_id' => 'D01', 'department_name' => 'Direction']);
        DB::table('customers')->insert(['company_id' => $other->id, 'customer_id' => 'C001', 'customer_name' => 'Client', 'acquisition_date' => '2025-03-01']);

        DemoClock::roll(CarbonImmutable::parse($this->lastOrder())->addDays(30)->toDateString());

        $this->assertSame('2025-03-01', substr((string) DB::table('customers')->where('company_id', $other->id)->value('acquisition_date'), 0, 10));
    }

    public function test_the_feeds_move_the_demo_once_a_day_when_enabled(): void
    {
        config(['app.demo_rolling' => true]);
        $token = User::factory()->create()->createToken('dashboard')->plainTextToken;

        $this->withToken($token)->getJson('/api/feeds')->assertOk()->assertJsonPath('reference_date', now()->toDateString());

        $this->assertSame(now()->toDateString(), $this->lastOrder());
    }
}
