<?php

use App\Support\ColumnEnums;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Turns the categorical text columns (statuses, priorities, severities, types, categories…) into MySQL ENUM columns,
 * using the PHP enums of App\Support\ColumnEnums as the list of allowed values.
 *
 * Existing data is never changed: a column is converted only when every value it already holds is in its enum.
 * A column holding any other value keeps its VARCHAR type (a warning is logged); the API still validates new writes.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }
        foreach (ColumnEnums::MAP as $key => $enum) {
            [$table, $column] = explode('.', $key);
            $allowed = array_column($enum::cases(), 'value');
            $existing = DB::table($table)->whereNotNull($column)->distinct()->pluck($column)->map(fn ($v): string => (string) $v)->all();
            $unknown = array_values(array_diff($existing, $allowed));
            if ($unknown !== []) {
                Log::warning("{$key} n'est pas converti en ENUM : valeurs hors liste", ['values' => $unknown]);

                continue;
            }
            $list = implode(', ', array_map(fn (string $v): string => DB::getPdo()->quote($v), $allowed));
            DB::statement("ALTER TABLE `{$table}` MODIFY `{$column}` ENUM({$list}) NULL");
        }
    }

    public function down(): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }
        foreach (array_keys(ColumnEnums::MAP) as $key) {
            [$table, $column] = explode('.', $key);
            DB::statement("ALTER TABLE `{$table}` MODIFY `{$column}` VARCHAR(191) NULL");
        }
    }
};
