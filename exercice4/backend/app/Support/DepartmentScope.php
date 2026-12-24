<?php

namespace App\Support;

use App\Enums\Role;
use App\Models\User;

/**
 * Department spaces. An account marked "department only" and linked to an employee sees and changes only the rows of
 * that employee's department, in every table that has a department (tasks, projects, incidents, expenses…). Other
 * tables (customers, products, employees as a directory…) stay whole. Administrators always see the whole company.
 */
class DepartmentScope
{
    /** @var array<int, string|null> */
    private static array $memo = [];

    /** The department the user is limited to, or null when they see everything. */
    public static function for(User $user): ?string
    {
        if (! $user->department_only || $user->employee_id === null || ($user->role ?? Role::Analyst)->atLeast(Role::Admin)) {
            return null;
        }

        return self::$memo[$user->id] ??= Tenant::table('employees')->where('employee_id', $user->employee_id)->value('department_id');
    }

    public static function forget(): void
    {
        self::$memo = [];
    }

    /**
     * Tables that carry a department_id column (dim_date and departments excluded).
     *
     * @return list<string>
     */
    public static function tables(): array
    {
        $out = [];
        foreach (MissionData::tables() as $name => $t) {
            if ($name === 'departments' || $name === 'employees') {
                continue;
            }
            foreach ($t['columns'] as $c) {
                if ($c['name'] === 'department_id') {
                    $out[] = $name;
                }
            }
        }

        return $out;
    }

    /**
     * Keeps only the department's rows in the department tables of a set of feeds.
     *
     * @param  array<string, array{c: list<string>, r: list<list<mixed>>}>  $feeds
     * @return array<string, array{c: list<string>, r: list<list<mixed>>}>
     */
    public static function filterFeeds(array $feeds, string $department): array
    {
        foreach (self::tables() as $table) {
            if (! isset($feeds[$table])) {
                continue;
            }
            $at = array_search('department_id', $feeds[$table]['c'], true);
            if ($at === false) {
                continue;
            }
            $feeds[$table]['r'] = array_values(array_filter($feeds[$table]['r'], fn (array $r): bool => $r[$at] === $department));
        }

        return $feeds;
    }

    /**
     * Stops with 403 when a limited user writes a department row outside their department: the row as it is now and as
     * it will be after the change must both be theirs.
     *
     * @param  array<string, mixed>  $data
     */
    public static function authorizeWrite(User $user, string $table, ?object $existing, array $data = []): void
    {
        $department = self::for($user);
        if ($department === null || ! in_array($table, self::tables(), true)) {
            return;
        }
        $before = $existing->department_id ?? null;
        $after = array_key_exists('department_id', $data) ? $data['department_id'] : $before;
        abort_if(($existing !== null && $before !== $department) || $after !== $department, 403, 'Votre compte ne peut modifier que les données de votre département.');
    }
}
