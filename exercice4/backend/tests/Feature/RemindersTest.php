<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use App\Notifications\AccountCreated;
use App\Notifications\TaskReminder;
use App\Notifications\WeeklyDigest;
use App\Support\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** Reminder e-mails: due tomorrow, just late, waiting approvals, escalation to the department head, Monday summary. */
class RemindersTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Artisan::call('mc:import');
        Tenant::run(1, function (): void {
            $task = fn (string $id, string $due, string $who = 'E010'): array => Tenant::stamp('tasks', [
                'task_id' => $id, 'project_id' => 'PR001', 'department_id' => 'D02', 'assignee_employee_id' => $who, 'task_title' => "Tâche {$id}",
                'task_status' => 'À faire', 'priority' => 'Moyenne', 'created_date' => '2027-01-01', 'due_date' => $due, 'task_type' => 'Interne',
            ]);
            DB::table('tasks')->insert([$task('T9001', '2027-01-11'), $task('T9002', '2027-01-09'), $task('T9003', '2027-01-05')]);
        });
    }

    private function person(string $employee, Role $role = Role::Analyst, array $extra = []): User
    {
        return User::factory()->create(['company_id' => 1, 'role' => $role, 'employee_id' => $employee, ...$extra]);
    }

    private function remind(string $date = '2027-01-10', bool $digest = false): void
    {
        Artisan::call('mc:reminders', ['--date' => $date, '--company' => 1, '--digest' => $digest]);
    }

    public function test_due_tomorrow_and_just_late_are_sent_once(): void
    {
        Notification::fake();
        $sami = $this->person('E010');

        $this->remind();
        Notification::assertSentTo($sami, TaskReminder::class, function (TaskReminder $n): bool {
            return str_contains(implode(' ', $n->sections['À rendre demain'] ?? []), 'T9001')
                && str_contains(implode(' ', $n->sections['Passées en retard'] ?? []), 'T9002')
                && ! str_contains(json_encode($n->sections), 'T9003');
        });

        $this->remind();
        Notification::assertSentToTimes($sami, TaskReminder::class, 1);
    }

    public function test_department_head_gets_tasks_late_by_three_days(): void
    {
        Notification::fake();
        $head = $this->person('E002', Role::Manager);

        $this->remind();
        Notification::assertSentTo($head, TaskReminder::class, fn (TaskReminder $n): bool => str_contains(implode(' ', $n->sections['En retard de plus de 3 jours dans votre département'] ?? []), 'T9003'));
    }

    public function test_nothing_is_sent_when_reminders_are_off(): void
    {
        Notification::fake();
        $sami = $this->person('E010', Role::Analyst, ['email_reminders' => false]);

        $this->remind();
        $this->remind('2027-01-11', true);
        Notification::assertNothingSentTo($sami);
    }

    public function test_monday_summary_once_a_week_with_company_figures_for_admins(): void
    {
        Notification::fake();
        $sami = $this->person('E010');
        $admin = User::factory()->create(['company_id' => 1, 'role' => Role::Admin]);

        $this->remind('2027-01-11', true);
        $this->remind('2027-01-12', true);
        Notification::assertSentToTimes($sami, WeeklyDigest::class, 1);
        Notification::assertSentTo($sami, WeeklyDigest::class, fn (WeeklyDigest $n): bool => $n->company === [] && $n->mine['Dont en retard'] >= '2');
        Notification::assertSentTo($admin, WeeklyDigest::class, fn (WeeklyDigest $n): bool => isset($n->company['Tâches en retard']) && $n->mine === []);
    }

    public function test_new_account_gets_a_welcome_email_and_its_employee_is_checked(): void
    {
        Notification::fake();
        $token = User::factory()->create(['company_id' => 1, 'role' => Role::Admin])->createToken('t')->plainTextToken;
        $body = ['name' => 'Sami Dridi', 'email' => 'sami@example.test', 'role' => 'analyst', 'password' => 'Secret123', 'employee_id' => 'E010', 'department_only' => true];

        $this->withToken($token)->postJson('/api/users', [...$body, 'employee_id' => 'E999'])->assertStatus(422)->assertJsonValidationErrors('employee_id');
        $id = $this->withToken($token)->postJson('/api/users', $body)->assertCreated()->assertJsonPath('user.employee_id', 'E010')->assertJsonPath('user.department_only', true)->json('user.id');
        Notification::assertSentTo(User::find($id), AccountCreated::class);
        $this->withToken($token)->postJson('/api/users', [...$body, 'email' => 'other@example.test'])->assertStatus(422)->assertJsonValidationErrors('employee_id');
    }

    public function test_a_person_turns_their_reminders_off(): void
    {
        $sami = $this->person('E010');
        $this->withToken($sami->createToken('t')->plainTextToken)->putJson('/api/me/reminders', ['email_reminders' => false])->assertOk()->assertJson(['email_reminders' => false]);
        $this->assertFalse($sami->refresh()->email_reminders);
    }

    public function test_brevo_mailer_sends_through_the_https_api(): void
    {
        Http::fake(['api.brevo.com/*' => Http::response(['messageId' => 'x'], 201)]);
        config(['mail.default' => 'brevo', 'services.brevo.key' => 'test-key', 'mail.from.address' => 'equipe@example.test']);
        $sami = $this->person('E010');

        $this->remind();
        Http::assertSent(fn ($r): bool => $r->url() === 'https://api.brevo.com/v3/smtp/email' && $r->hasHeader('api-key', 'test-key')
            && $r['to'][0]['email'] === $sami->email && str_contains($r['htmlContent'], 'T9001'));
    }
}
