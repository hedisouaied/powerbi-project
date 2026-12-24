<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

/**
 * Table metadata (config/mission_control.php) and the columnar feeds {c: columns, r: rows} the dashboard reads —
 * the same format and columns as the Power BI "Feed <table>" measures, so the dashboard engine is shared unchanged.
 * Salary (employees.monthly_salary_tnd) is never part of a feed.
 */
class MissionData
{
    public static function tables(): array
    {
        return config('mission_control.tables');
    }

    public static function table(string $name): ?array
    {
        return self::tables()[$name] ?? null;
    }

    public static function types(string $name): array
    {
        $out = [];
        foreach (self::table($name)['columns'] as $c) {
            $out[$c['name']] = $c['type'];
        }

        return $out;
    }

    /** Converts a DB/CSV value to the feed's JSON value for a column type. */
    public static function value(mixed $v, string $type): mixed
    {
        if ($type === 'B') {
            return (bool) $v;
        }
        if ($v === null || $v === '') {
            return null;
        }

        return match ($type) {
            'D', 'G' => substr((string) $v, 0, 10),
            'T' => substr(str_replace('T', ' ', (string) $v), 0, 16),
            'I' => (int) $v,
            'N', 'C', 'P' => round((float) $v, 4) + 0,
            default => (string) $v,
        };
    }

    /** Column width for text: identifiers stay compact, free text gets room for edits made in the app. */
    public static function stringLength(string $column, int $longest): int
    {
        return str_ends_with($column, '_id') ? max(32, (int) ceil($longest * 1.5)) : 191;
    }

    /** The current company's data version, raised on every write to its data. */
    public static function version(): int
    {
        return (int) Cache::get('mc.feeds.version.'.Tenant::id(), 1);
    }

    public static function bump(): void
    {
        Cache::forever('mc.feeds.version.'.Tenant::id(), self::version() + 1);
    }

    /** All feeds of the current company, cached until its next write. */
    public static function feeds(): array
    {
        return Cache::rememberForever('mc.feeds.'.Tenant::id().'.'.self::version(), function () {
            $out = [];
            foreach (self::tables() as $name => $t) {
                if ($t['feed']) {
                    $out[$name] = self::feed($name);
                }
            }

            return $out;
        });
    }

    public static function feed(string $name): array
    {
        $t = self::table($name);
        $types = self::types($name);
        $cols = $t['feedColumns'];
        $rows = Tenant::table($name)->select($cols)->orderBy($t['primaryKey'])->get();
        $r = [];
        foreach ($rows as $row) {
            $line = [];
            foreach ($cols as $c) {
                $line[] = self::value($row->{$c}, $types[$c]);
            }
            $r[] = $line;
        }

        return ['c' => $cols, 'r' => $r];
    }

    /** Converts incoming JSON values to DB values for a table, keeping only known non-generated columns. */
    public static function toDb(string $name, array $input): array
    {
        $types = self::types($name);
        $writable = self::writableColumns($name);
        $out = [];
        foreach ($input as $k => $v) {
            if (! in_array($k, $writable, true)) {
                continue;
            }
            $type = $types[$k];
            if ($type === 'B') {
                $out[$k] = filter_var($v, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
            } elseif ($v === null || $v === '') {
                $out[$k] = null;
            } elseif ($type === 'D') {
                $out[$k] = substr((string) $v, 0, 10);
            } elseif ($type === 'T') {
                $out[$k] = str_replace('T', ' ', substr((string) $v, 0, 16)).':00';
            } elseif (in_array($type, ['I'], true)) {
                $out[$k] = (int) $v;
            } elseif (in_array($type, ['N', 'C', 'P'], true)) {
                $out[$k] = (float) $v;
            } else {
                $out[$k] = trim((string) $v);
            }
        }

        return $out;
    }

    /**
     * Columns the API may write: the feed columns plus the primary key, never generated or hidden columns (salary).
     *
     * @return list<string>
     */
    public static function writableColumns(string $name): array
    {
        $t = self::table($name);
        $types = self::types($name);

        return array_values(array_filter(
            array_unique([$t['primaryKey'], ...$t['feedColumns']]),
            fn (string $c): bool => isset($types[$c]) && $types[$c] !== 'G',
        ));
    }

    /**
     * Validation rules for a table's writable columns: type checks, the enum of categorical columns, and the primary
     * key required on create.
     *
     * @return array<string, list<mixed>>
     */
    public static function rules(string $name, bool $create): array
    {
        $t = self::table($name);
        $writable = self::writableColumns($name);
        $rules = [];
        foreach ($t['columns'] as $c) {
            if (! in_array($c['name'], $writable, true)) {
                continue;
            }
            $base = match ($c['type']) {
                'D' => ['date'],
                'T' => ['date'],
                'I' => ['integer'],
                'N', 'C', 'P' => ['numeric'],
                'B' => ['boolean'],
                default => ['string', 'max:'.($c['max'] > 190 ? 5000 : self::stringLength($c['name'], $c['max']))],
            };
            $enum = ColumnEnums::for($name, $c['name']);
            if ($enum !== null) {
                $base[] = Rule::enum($enum);
            }
            $req = $c['name'] === $t['primaryKey'] && $create ? ['required'] : ['sometimes', 'nullable'];
            $rules[$c['name']] = array_merge($req, $base);
        }

        return $rules;
    }
}
