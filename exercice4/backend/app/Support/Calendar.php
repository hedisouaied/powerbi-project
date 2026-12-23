<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * dim_date, the calendar shared by every company. Every write through the API adds an activity_log row dated today,
 * and activity_date is a foreign key to dim_date: without a row for today, every save would fail. The data set's
 * calendar ends on 2026-12-31, so the missing days are added in the same format (English names, ISO weeks, as in the
 * CSV and Power BI).
 */
final class Calendar
{
    public const UNTIL = '2030-12-31';

    /** Adds every missing day after the last one in dim_date (from 2025-01-01 when empty). Returns the number of days added. */
    public static function extend(string $until = self::UNTIL): int
    {
        $last = DB::table('dim_date')->max('date');
        $day = $last ? CarbonImmutable::parse($last)->addDay() : CarbonImmutable::parse('2025-01-01');
        $end = CarbonImmutable::parse($until);
        $rows = [];
        for (; $day->lte($end); $day = $day->addDay()) {
            $rows[] = [
                'date' => $day->toDateString(),
                'date_key' => (int) $day->format('Ymd'),
                'year' => $day->year,
                'quarter' => 'Q'.$day->quarter,
                'month_number' => $day->month,
                'month_name' => $day->format('F'),
                'month_year' => $day->format('M Y'),
                'week_number' => $day->isoWeek(),
                'day_name' => $day->format('l'),
                'is_weekend' => $day->isWeekend() ? 1 : 0,
                'is_month_end' => $day->isLastOfMonth() ? 1 : 0,
            ];
        }
        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('dim_date')->insertOrIgnore($chunk);
        }

        return count($rows);
    }
}
