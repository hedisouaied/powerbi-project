<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The demonstration company's dates move forward every day so that its data ends today (App\Support\DemoClock).
 * date_shift_days is the total shift applied so far; monthly columns move by whole months derived from it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->integer('date_shift_days')->default(0)->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn('date_shift_days');
        });
    }
};
