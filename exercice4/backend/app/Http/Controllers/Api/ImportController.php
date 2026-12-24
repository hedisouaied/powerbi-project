<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\DepartmentScope;
use App\Support\MissionData;
use App\Support\TableAccess;
use App\Support\Tenant;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/**
 * Imports many rows of one editable table at once (from an Excel or CSV file read in the browser). Every row is checked
 * like a single save (column types, enum values, required key) plus its references; nothing is written unless every
 * row is valid. With `check` the rows are only checked, for the preview.
 */
class ImportController extends Controller
{
    /** Tables never imported: the log is append-only and comments belong to their author. */
    private const EXCLUDED = ['activity_log', 'collaboration_comments'];

    public const MAX_ROWS = 2000;

    public function store(Request $request, string $table): JsonResponse
    {
        $meta = MissionData::table($table);
        abort_unless($meta && $meta['editable'] && ! in_array($table, self::EXCLUDED, true), 404, 'Cette table ne peut pas être importée.');
        $input = $request->validate([
            'mode' => ['required', 'in:add,update,upsert'],
            'check' => ['sometimes', 'boolean'],
            'rows' => ['required', 'array', 'min:1', 'max:'.self::MAX_ROWS],
            'rows.*' => ['array'],
        ]);
        $mode = $input['mode'];
        $pk = $meta['primaryKey'];
        $user = $request->user();
        if (in_array($mode, ['add', 'upsert'], true)) {
            abort_unless(TableAccess::can($user, $table, 'create'), 403, TableAccess::denialMessage($table, 'create'));
        }
        if (in_array($mode, ['update', 'upsert'], true)) {
            abort_unless(TableAccess::can($user, $table, 'update'), 403, TableAccess::denialMessage($table, 'update'));
        }

        $existing = array_flip(array_map('strval', Tenant::table($table)->pluck($pk)->all()));
        $department = in_array($table, DepartmentScope::tables(), true) ? DepartmentScope::for($user) : null;
        $rowDepartments = $department === null ? [] : Tenant::table($table)->pluck('department_id', $pk)->all();
        $refs = $this->references($table);
        $known = [];
        $seen = [];
        $errors = [];
        $writes = [];
        foreach ($input['rows'] as $i => $row) {
            $line = $i + 1;
            $id = trim((string) ($row[$pk] ?? ''));
            if ($id === '') {
                $errors[] = ['row' => $line, 'messages' => ["La colonne {$pk} (identifiant) est vide."]];

                continue;
            }
            if (isset($seen[$id])) {
                $errors[] = ['row' => $line, 'messages' => ["{$id} apparaît déjà à la ligne {$seen[$id]} du fichier."]];

                continue;
            }
            $seen[$id] = $line;
            $exists = isset($existing[$id]);
            if ($mode === 'add' && $exists) {
                $errors[] = ['row' => $line, 'messages' => ["{$id} existe déjà."]];

                continue;
            }
            if ($mode === 'update' && ! $exists) {
                $errors[] = ['row' => $line, 'messages' => ["{$id} n'existe pas."]];

                continue;
            }
            $row = array_map(fn (mixed $v): mixed => is_string($v) && trim($v) === '' ? null : $v, $row);
            $validator = Validator::make($row, MissionData::rules($table, ! $exists));
            $messages = $validator->fails() ? $validator->errors()->all() : [];
            $data = $messages ? [] : MissionData::toDb($table, $validator->validated());
            foreach ($refs as $column => $ref) {
                $value = $data[$column] ?? null;
                if ($value === null || $value === '') {
                    continue;
                }
                $known[$ref] ??= array_flip(array_map('strval', Tenant::table($ref)->pluck(MissionData::table($ref)['primaryKey'])->all()));
                if (! isset($known[$ref][(string) $value]) && ! ($ref === $table && isset($seen[(string) $value]))) {
                    $messages[] = "{$column} : {$value} n'existe pas (".(TableAccess::LABELS[$ref] ?? $ref).').';
                }
            }
            if ($department !== null && ! $messages && (($exists && ($rowDepartments[$id] ?? null) !== $department) || (array_key_exists('department_id', $data) ? $data['department_id'] : ($exists ? $rowDepartments[$id] ?? null : null)) !== $department)) {
                $messages[] = "Votre compte ne peut importer que des lignes de votre département ({$department}).";
            }
            if ($messages) {
                $errors[] = ['row' => $line, 'messages' => $messages];

                continue;
            }
            $writes[] = ['id' => $id, 'exists' => $exists, 'data' => $data];
        }

        $created = count(array_filter($writes, fn (array $w): bool => ! $w['exists']));
        $summary = ['created' => $created, 'updated' => count($writes) - $created, 'errors' => $errors];
        if ($errors) {
            return response()->json(['message' => count($errors).' ligne(s) à corriger : rien n\'a été importé.', ...$summary], 422);
        }
        if ($input['check'] ?? false) {
            return response()->json(['ok' => true, 'checked' => true, ...$summary]);
        }

        try {
            DB::transaction(function () use ($table, $pk, $writes, $user, $created, $summary): void {
                foreach ($writes as $w) {
                    $data = $w['data'];
                    if ($table === 'payments' && ! empty($data['order_id'])) {
                        $data['customer_id'] = Tenant::table('sales_orders')->where('order_id', $data['order_id'])->value('customer_id');
                    }
                    if ($w['exists']) {
                        unset($data[$pk]);
                        if ($data) {
                            Tenant::table($table)->where($pk, $w['id'])->update($data);
                        }
                    } else {
                        DB::table($table)->insert(Tenant::stamp($table, $data));
                    }
                }
                DB::table('activity_log')->insert(Tenant::stamp('activity_log', [
                    'activity_id' => 'WEB'.now()->format('ymdHisv').random_int(10, 99),
                    'activity_date' => now()->toDateString(),
                    'employee_id' => null,
                    'action_type' => $created > 0 ? 'Créé' : 'Mis à jour',
                    'module_name' => $table,
                    'result' => 'Succès',
                    'event_details' => "Import : {$summary['created']} créé(s), {$summary['updated']} mis à jour par {$user->name} (application web)",
                ]));
            });
        } catch (QueryException $e) {
            return response()->json(['message' => 'L\'import enfreint une relation ou une contrainte : '.$e->errorInfo[2], ...$summary], 422);
        }
        MissionData::bump();

        return response()->json(['ok' => true, 'version' => MissionData::version(), ...$summary]);
    }

    /**
     * The table's columns that point at another table (dates excluded), as column => referenced table.
     *
     * @return array<string, string>
     */
    private function references(string $table): array
    {
        $refs = [];
        foreach (config('mission_control.relationships') as $r) {
            if ($r['table'] === $table && $r['refTable'] !== 'dim_date') {
                $refs[$r['column']] = $r['refTable'];
            }
        }

        return $refs;
    }
}
