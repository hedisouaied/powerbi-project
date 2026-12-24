<?php

namespace App\Support;

use App\Models\Company;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Keeps the demonstration company current: every date of its data moves forward by the same number of days so that
 * its last order is dated today. Durations, delays and periods stay as they were; only "when" changes. Columns that
 * hold the first day of a month move by whole months, so they stay on the 1st. Other companies are never touched.
 */
final class DemoClock
{
    /** Columns holding the first day of a month: they move by whole months. */
    public const MONTHLY = ['kpi_targets' => ['month_start']];

    /** Moves the demo data at most once a day (cheap to call on every request). Returns the days added. */
    public static function rollDaily(): int
    {
        if (! config('app.demo_rolling')) {
            return 0;
        }
        $key = 'mc.demo-rolled.'.now()->toDateString();
        if (Cache::has($key)) {
            return 0;
        }

        return (int) Cache::lock('mc.demo-roll', 30)->get(function () use ($key): int {
            $days = self::roll();
            Cache::put($key, true, now()->addDay());

            return $days;
        });
    }

    /** Moves the demo data so that its last order is dated $today. Returns the number of days added (0 if current). */
    public static function roll(?string $today = null): int
    {
        $company = Company::find(Company::DEMO_ID);
        $last = DB::table('sales_orders')->where('company_id', Company::DEMO_ID)->max('order_date');
        if (! $company || ! $last) {
            return 0;
        }
        $today = CarbonImmutable::parse($today ?? now()->toDateString());
        $days = (int) CarbonImmutable::parse(substr((string) $last, 0, 10))->diffInDays($today, false);
        if ($days <= 0) {
            return 0;
        }
        $before = (int) $company->date_shift_days;
        $months = self::months($before + $days) - self::months($before);
        Calendar::extend(max(Calendar::UNTIL, $today->addYears(5)->endOfYear()->toDateString()));

        DB::transaction(function () use ($days, $months, $company, $before): void {
            foreach (Tenant::tables() as $table) {
                foreach (MissionData::types($table) as $column => $type) {
                    if ($type !== 'D' && $type !== 'T') {
                        continue;
                    }
                    $monthly = in_array($column, self::MONTHLY[$table] ?? [], true);
                    if ($monthly && $months === 0) {
                        continue;
                    }
                    $interval = $monthly ? "INTERVAL {$months} MONTH" : "INTERVAL {$days} DAY";
                    // latest first, so a unique key on a date never meets a row that has not moved yet
                    DB::statement("UPDATE `{$table}` SET `{$column}` = DATE_ADD(`{$column}`, {$interval}) WHERE company_id = ? AND `{$column}` IS NOT NULL ORDER BY `{$column}` DESC", [Company::DEMO_ID]);
                }
            }
            $company->forceFill(['date_shift_days' => $before + $days])->save();
        });
        Tenant::run(Company::DEMO_ID, fn () => MissionData::bump());

        return $days;
    }

    private static function months(int $days): int
    {
        return (int) round($days / 30.4375);
    }
}
