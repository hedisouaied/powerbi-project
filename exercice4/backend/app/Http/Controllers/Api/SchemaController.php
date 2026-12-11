<?php

namespace App\Http\Controllers\Api;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Support\ColumnEnums;
use App\Support\MissionData;
use App\Support\TableAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * What the data management screen needs to build its forms: for each table its label, primary key, writable columns
 * (type, allowed enum values, referenced table) and what the signed-in user's role may do with it.
 */
class SchemaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $refs = [];
        foreach (config('mission_control.relationships') as $r) {
            if ($r['refTable'] !== 'dim_date') {
                $refs["{$r['table']}.{$r['column']}"] = ['table' => $r['refTable'], 'column' => $r['refColumn']];
            }
        }
        $tables = [];
        foreach (MissionData::tables() as $name => $t) {
            if (! $t['feed']) {
                continue;
            }
            $types = MissionData::types($name);
            $tables[$name] = [
                'label' => TableAccess::LABELS[$name] ?? $name,
                'primaryKey' => $t['primaryKey'],
                'minimumRole' => TableAccess::minimumRole($name)?->value,
                'deleteRole' => TableAccess::deleteRole($name)?->value,
                'ownRowsOnly' => isset(TableAccess::OWN_ROWS[$name]) && ! TableAccess::role($user)->atLeast(Role::Admin),
                'can' => TableAccess::abilities($user, $name),
                'columns' => array_map(fn (string $c): array => [
                    'name' => $c,
                    'type' => $types[$c],
                    'enum' => ColumnEnums::values($name, $c),
                    'ref' => $refs["{$name}.{$c}"] ?? null,
                ], MissionData::writableColumns($name)),
            ];
        }

        return response()->json([
            'role' => TableAccess::role($user)->value,
            'roles' => array_map(fn (Role $r): array => ['value' => $r->value, 'label' => $r->label()], Role::cases()),
            'tables' => $tables,
        ]);
    }
}
