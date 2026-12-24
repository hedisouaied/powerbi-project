<?php

use App\Models\Company;
use App\Support\MissionData;
use App\Support\Tenant;
use Carbon\CarbonImmutable;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Web-only columns (not in Power BI): projects.original_end_date (the deadline before it moved) and
 * projects.status_reason (why a project is at risk or paused), and expenses.project_id (the project an expense is
 * charged to, which gives each project its real spending). A fresh database already has them (config), so each step
 * checks first. On an existing database the demonstration company receives the same values as the CSV files, moved by
 * its date shift (App\Support\DemoClock).
 */
return new class extends Migration
{
    private const FK = 'fk_mc_61';

    public function up(): void
    {
        if (! Schema::hasColumn('projects', 'original_end_date')) {
            Schema::table('projects', function (Blueprint $table) {
                $table->date('original_end_date')->nullable();
                $table->string('status_reason', 191)->nullable();
            });
        }
        if (! Schema::hasColumn('expenses', 'project_id')) {
            Schema::table('expenses', function (Blueprint $table) {
                $table->string('project_id', MissionData::stringLength('project_id', 5))->nullable();
            });
            Schema::table('expenses', function (Blueprint $table) {
                $table->foreign(['company_id', 'project_id'], self::FK)->references(['company_id', 'project_id'])->on('projects')->restrictOnDelete();
            });
            $this->seedDemo();
        }
    }

    public function down(): void
    {
        Schema::table('expenses', function (Blueprint $table) {
            $table->dropForeign(self::FK);
            $table->dropIndex(self::FK);
            $table->dropColumn('project_id');
        });
        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['original_end_date', 'status_reason']);
        });
    }

    /** The demonstration company gets the CSV's deadlines, reasons and project spending (dates moved like its data). */
    private function seedDemo(): void
    {
        $company = DB::table('companies')->where('id', Company::DEMO_ID)->first();
        if (! $company || ! DB::table('projects')->where('company_id', Company::DEMO_ID)->exists()) {
            return;
        }
        $shift = (int) ($company->date_shift_days ?? 0);
        $move = fn (?string $d): ?string => $d ? CarbonImmutable::parse($d)->addDays($shift)->toDateString() : null;
        $projects = DB::table('projects')->where('company_id', Company::DEMO_ID)->pluck('project_id')->all();

        foreach ($this->csv('projects') as $r) {
            if (in_array($r['project_id'], $projects, true) && ($r['original_end_date'] || $r['status_reason'])) {
                DB::table('projects')->where('company_id', Company::DEMO_ID)->where('project_id', $r['project_id'])
                    ->update(['original_end_date' => $move($r['original_end_date'] ?: null), 'status_reason' => $r['status_reason'] ?: null]);
            }
        }
        $categories = ['Cloud & Software' => 'Cloud et logiciels', 'Equipment' => 'Équipement', 'Facilities' => 'Locaux', 'Logistics' => 'Logistique', 'Marketing' => 'Marketing', 'Training' => 'Formation', 'Travel' => 'Déplacements'];
        $fr = json_decode((string) file_get_contents(database_path('data/translations_fr.json')), true)['values'] ?? [];
        foreach ($this->csv('expenses') as $r) {
            if (! $r['project_id'] || ! in_array($r['project_id'], $projects, true) || DB::table('expenses')->where('company_id', Company::DEMO_ID)->where('expense_id', $r['expense_id'])->exists()) {
                continue;
            }
            Tenant::run(Company::DEMO_ID, fn () => DB::table('expenses')->insert(Tenant::stamp('expenses', [
                'expense_id' => $r['expense_id'], 'expense_date' => $move($r['expense_date']), 'department_id' => $r['department_id'],
                'expense_category' => $fr[$r['expense_category']] ?? $categories[$r['expense_category']] ?? $r['expense_category'],
                'amount_tnd' => $r['amount_tnd'], 'approval_status' => $fr[$r['approval_status']] ?? $r['approval_status'],
                'submitted_by_employee_id' => $r['submitted_by_employee_id'], 'reference_code' => $r['reference_code'], 'project_id' => $r['project_id'],
            ])));
        }
        Tenant::run(Company::DEMO_ID, fn () => MissionData::bump());
    }

    /** @return list<array<string, string>> */
    private function csv(string $table): array
    {
        $fh = fopen(database_path("data/{$table}.csv"), 'r');
        $head = array_map(fn ($h) => trim(preg_replace('/^\xEF\xBB\xBF/', '', $h)), fgetcsv($fh, escape: ''));
        $rows = [];
        while (($line = fgetcsv($fh, escape: '')) !== false) {
            if ($line !== [null]) {
                $rows[] = array_combine($head, array_pad($line, count($head), ''));
            }
        }
        fclose($fh);

        return $rows;
    }
};
