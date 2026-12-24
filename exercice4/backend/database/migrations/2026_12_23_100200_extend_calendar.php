<?php

use App\Support\Calendar;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The data set's calendar (dim_date) ends on 2026-12-31. Every save writes an activity_log row dated today, linked to
 * dim_date, so from 2027 every save would fail: add the days up to 2030-12-31.
 */
return new class extends Migration
{
    public function up(): void
    {
        Calendar::extend();
    }

    public function down(): void
    {
        DB::table('dim_date')->where('date', '>', '2026-12-31')->delete();
    }
};
