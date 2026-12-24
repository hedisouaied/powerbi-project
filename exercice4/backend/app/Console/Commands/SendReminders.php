<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\Company;
use App\Models\User;
use App\Notifications\TaskReminder;
use App\Notifications\WeeklyDigest;
use App\Support\Tenant;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Reminder e-mails, for every account linked to an employee (and with reminders on):
 *  - every morning: tasks due tomorrow, tasks that have just become late, approvals waiting for the person for 3 days
 *    or more; and, to the head of a department (its "Responsable", else the "Directeur"), tasks of the department late
 *    by 3 days or more and approvals waiting for 3 days or more (escalation);
 *  - with --digest (Mondays): a summary of the person's week and, for administrators, of the company.
 * Each reminder is recorded in sent_reminders, so it is sent once.
 */
class SendReminders extends Command
{
    protected $signature = 'mc:reminders {--digest : Send the Monday summary instead of the daily reminders} {--date= : Today, as Y-m-d (tests)} {--company= : Only this company}';

    protected $description = 'Send the reminder e-mails (daily) or the Monday summary (--digest)';

    public const ESCALATE_AFTER_DAYS = 3;

    public const MAX_LINES = 10;

    private const DONE = 'Terminé';

    public function handle(): int
    {
        $today = CarbonImmutable::parse($this->option('date') ?: now('Africa/Tunis')->toDateString());
        $sent = 0;
        Company::query()->where('status', '!=', 'suspendue')
            ->when($this->option('company'), fn ($q, $id) => $q->whereKey((int) $id))
            ->each(function (Company $company) use ($today, &$sent): void {
                $sent += Tenant::run($company->id, fn (): int => $this->option('digest') ? $this->digest($company, $today) : $this->daily($company, $today));
            });
        $this->info("{$sent} e-mail(s) envoyé(s).");

        return self::SUCCESS;
    }

    private function daily(Company $company, CarbonImmutable $today): int
    {
        $users = $this->users($company);
        if ($users->isEmpty()) {
            return 0;
        }
        $employees = Tenant::table('employees')->get()->keyBy('employee_id');
        $heads = $this->heads($employees);
        $open = Tenant::table('tasks')->where('task_status', '!=', self::DONE)->whereNotNull('due_date')->get();
        $waiting = Tenant::table('approval_requests')->where('approval_status', 'En attente')->whereNotNull('request_date')->get();
        $limit = $today->subDays(self::ESCALATE_AFTER_DAYS)->toDateString();
        $name = fn (?string $id): string => $id ? (string) ($employees[$id]->employee_name ?? $id) : 'personne';
        $count = 0;

        foreach ($users as $user) {
            $me = $user->employee_id;
            /** @var array<string, list<array{kind: string, ref: string, line: string}>> $sections */
            $sections = [];
            foreach ($open->where('assignee_employee_id', $me) as $t) {
                if ($t->due_date === $today->addDay()->toDateString()) {
                    $sections['À rendre demain'][] = ['kind' => 'due', 'ref' => $t->task_id, 'line' => "{$t->task_title} ({$t->task_id})"];
                } elseif ($t->due_date < $today->toDateString() && $t->due_date >= $limit) {
                    $sections['Passées en retard'][] = ['kind' => 'late', 'ref' => $t->task_id, 'line' => "{$t->task_title} ({$t->task_id}) · prévue le {$this->day($t->due_date)}"];
                }
            }
            foreach ($waiting->where('approver_employee_id', $me) as $a) {
                if ($a->request_date <= $limit) {
                    $sections['Demandes à valider'][] = ['kind' => 'approval', 'ref' => $a->approval_id, 'line' => "{$a->request_description} ({$a->approval_id}) · demandée par {$name($a->requester_employee_id)} il y a {$this->age($a->request_date, $today)}"];
                }
            }
            foreach ($heads as $department => $head) {
                if ($head !== $me) {
                    continue;
                }
                foreach ($open->where('department_id', $department) as $t) {
                    if ($t->due_date <= $limit && $t->assignee_employee_id !== $me) {
                        $sections['En retard de plus de 3 jours dans votre département'][] = ['kind' => 'escalate-task', 'ref' => $t->task_id, 'line' => "{$t->task_title} ({$t->task_id}) · {$name($t->assignee_employee_id)} · prévue le {$this->day($t->due_date)}"];
                    }
                }
                foreach ($waiting as $a) {
                    if ($a->request_date <= $limit && $a->approver_employee_id !== $me && ($employees[$a->approver_employee_id]->department_id ?? null) === $department) {
                        $sections['Validations en attente depuis plus de 3 jours dans votre département'][] = ['kind' => 'escalate-approval', 'ref' => $a->approval_id, 'line' => "{$a->request_description} ({$a->approval_id}) · chez {$name($a->approver_employee_id)} depuis {$this->age($a->request_date, $today)}"];
                    }
                }
            }
            $count += $this->send($user, $company, $today, $sections, fn (array $lines): TaskReminder => new TaskReminder($company->name, $lines, url('/app/tasks')));
        }

        return $count;
    }

    private function digest(Company $company, CarbonImmutable $today): int
    {
        $week = $today->format('o-\WW');
        $open = Tenant::table('tasks')->where('task_status', '!=', self::DONE)->get();
        $waiting = Tenant::table('approval_requests')->where('approval_status', 'En attente')->get();
        $late = fn (object $t): bool => $t->due_date !== null && $t->due_date < $today->toDateString();
        $companyFigures = [
            'Incidents critiques non résolus' => (string) Tenant::table('incidents')->where('severity', 'Critique')->where('incident_status', '!=', 'Résolu')->count(),
            'Tâches en retard' => (string) $open->filter($late)->count(),
            'Projets à risque ou en pause' => (string) Tenant::table('projects')->whereIn('project_status', ['À risque', 'En pause'])->count(),
            'Paiements clients en retard' => number_format((float) Tenant::table('payments')->where('payment_status', 'En retard')->sum('amount_tnd'), 0, ',', "\u{202F}").' TND',
            'Demandes en attente de validation' => (string) $waiting->count(),
        ];
        $count = 0;
        foreach ($this->users($company, true) as $user) {
            if (DB::table('sent_reminders')->where('user_id', $user->id)->where('kind', 'digest')->where('ref', $week)->exists()) {
                continue;
            }
            $isAdmin = ($user->role ?? Role::Analyst)->atLeast(Role::Admin);
            $mine = [];
            $due = [];
            if ($user->employee_id) {
                $tasks = $open->where('assignee_employee_id', $user->employee_id);
                $mine = ['Tâches ouvertes' => (string) $tasks->count(), 'Dont en retard' => (string) $tasks->filter($late)->count(), 'Demandes à valider' => (string) $waiting->where('approver_employee_id', $user->employee_id)->count()];
                $due = $tasks->filter(fn (object $t): bool => $t->due_date !== null && $t->due_date >= $today->toDateString() && $t->due_date <= $today->addDays(6)->toDateString())
                    ->sortBy('due_date')->map(fn (object $t): string => "{$t->task_title} ({$t->task_id}) · {$this->day($t->due_date)}")->values()->take(self::MAX_LINES)->all();
            }
            if (! $mine && ! $isAdmin) {
                continue;
            }
            $user->notify(new WeeklyDigest($company->name, $mine, $isAdmin ? $companyFigures : [], $due, url('/app/')));
            DB::table('sent_reminders')->insert(['company_id' => $company->id, 'user_id' => $user->id, 'kind' => 'digest', 'ref' => $week, 'sent_on' => $today->toDateString()]);
            $count++;
        }

        return $count;
    }

    /**
     * Accounts that receive e-mails: reminders on, linked to an employee (or, for the summary, administrators too).
     * Never the shared demo account, which has no real mailbox.
     *
     * @return Collection<int, User>
     */
    private function users(Company $company, bool $withAdmins = false): Collection
    {
        return User::where('company_id', $company->id)->where('email_reminders', true)
            ->where(fn ($q) => $withAdmins ? $q->whereNotNull('employee_id')->orWhere('role', Role::Admin->value) : $q->whereNotNull('employee_id'))
            ->get()
            ->reject(fn (User $u): bool => $u->isProtectedDemoAccount())
            ->values();
    }

    /**
     * Head of each department: its "Responsable" (an active one first), else the company's "Directeur".
     *
     * @param  Collection<string, object>  $employees
     * @return array<string, string> department_id => employee_id
     */
    private function heads(Collection $employees): array
    {
        $director = $employees->first(fn (object $e): bool => $e->job_title === 'Directeur')?->employee_id;
        $heads = [];
        foreach (Tenant::table('departments')->pluck('department_id') as $department) {
            $managers = $employees->filter(fn (object $e): bool => $e->department_id === $department && $e->job_title === 'Responsable')
                ->sortBy(fn (object $e): int => $e->employment_status === 'Actif' ? 0 : 1);
            $head = $managers->first()?->employee_id ?? $director;
            if ($head !== null) {
                $heads[$department] = $head;
            }
        }

        return $heads;
    }

    /**
     * Sends what has not been sent yet (at most MAX_LINES lines per section) and records it.
     *
     * @param  array<string, list<array{kind: string, ref: string, line: string}>>  $sections
     * @param  callable(array<string, list<string>>): object  $make
     */
    private function send(User $user, Company $company, CarbonImmutable $today, array $sections, callable $make): int
    {
        $done = DB::table('sent_reminders')->where('user_id', $user->id)->get(['kind', 'ref'])->map(fn (object $r): string => "{$r->kind}|{$r->ref}")->flip();
        $lines = [];
        $records = [];
        foreach ($sections as $heading => $items) {
            $fresh = array_values(array_filter($items, fn (array $i): bool => ! isset($done["{$i['kind']}|{$i['ref']}"])));
            if (! $fresh) {
                continue;
            }
            $lines[$heading] = array_map(fn (array $i): string => $i['line'], array_slice($fresh, 0, self::MAX_LINES));
            if (count($fresh) > self::MAX_LINES) {
                $lines[$heading][] = 'et '.(count($fresh) - self::MAX_LINES).' autre(s) dans Mission Control';
            }
            foreach ($fresh as $i) {
                $records[] = ['company_id' => $company->id, 'user_id' => $user->id, 'kind' => $i['kind'], 'ref' => $i['ref'], 'sent_on' => $today->toDateString()];
            }
        }
        if (! $lines) {
            return 0;
        }
        $user->notify($make($lines));
        DB::table('sent_reminders')->insertOrIgnore($records);

        return 1;
    }

    private function day(string $date): string
    {
        return CarbonImmutable::parse($date)->locale('fr')->isoFormat('D MMM YYYY');
    }

    private function age(string $date, CarbonImmutable $today): string
    {
        $days = (int) CarbonImmutable::parse($date)->diffInDays($today);

        return $days.' jour'.($days > 1 ? 's' : '');
    }
}
