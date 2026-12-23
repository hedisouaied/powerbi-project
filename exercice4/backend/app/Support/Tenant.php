<?php

namespace App\Support;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * The company whose data a request (or a console command) works on, and queries limited to it.
 *
 * Every business table holds a `company_id` column (dim_date, the calendar, is shared). The API reads and writes those
 * tables with DB::table(), so a model scope would not cover them: go through Tenant::table() instead. The company is
 * set by the SetCompany middleware from the signed-in user, never from the request.
 */
final class Tenant
{
    /** Tables shared by every company. */
    public const SHARED = ['dim_date'];

    private static ?int $companyId = null;

    public static function set(?int $companyId): void
    {
        self::$companyId = $companyId;
    }

    public static function id(): int
    {
        return self::$companyId ?? throw new RuntimeException('Aucune entreprise courante.');
    }

    public static function has(): bool
    {
        return self::$companyId !== null;
    }

    /** Runs a callback for one company, then restores the previous one (console commands, tests). */
    public static function run(int $companyId, callable $callback): mixed
    {
        $previous = self::$companyId;
        self::$companyId = $companyId;
        try {
            return $callback();
        } finally {
            self::$companyId = $previous;
        }
    }

    /**
     * The business tables that belong to a company.
     *
     * @return list<string>
     */
    public static function tables(): array
    {
        return array_values(array_diff(array_keys(config('mission_control.tables')), self::SHARED));
    }

    public static function isShared(string $table): bool
    {
        return in_array($table, self::SHARED, true);
    }

    /** A query on one table, limited to the current company's rows (shared tables are not limited). */
    public static function table(string $table, ?string $alias = null): Builder
    {
        $query = DB::table($alias ? "{$table} as {$alias}" : $table);

        return self::isShared($table) ? $query : $query->where(($alias ?? $table).'.company_id', self::id());
    }

    /**
     * Adds the current company to rows about to be inserted into a company table.
     *
     * @param  array<string, mixed>  $row
     * @return array<string, mixed>
     */
    public static function stamp(string $table, array $row): array
    {
        return self::isShared($table) ? $row : ['company_id' => self::id()] + $row;
    }
}
