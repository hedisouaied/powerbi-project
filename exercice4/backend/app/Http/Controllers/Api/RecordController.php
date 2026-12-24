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

/**
 * Create / update / delete rows of the editable tables. Who may write which table depends on the user's role
 * (AppSupportTableAccess); categorical columns only accept their enum values. Every change is written to MySQL and
 * recorded in activity_log with the signed-in user.
 */
class RecordController extends Controller
{
    public function store(Request $request, string $table): JsonResponse
    {
        $meta = $this->editable($request, $table, 'create');
        $data = MissionData::toDb($table, $request->validate(MissionData::rules($table, true)));
        if ($table === 'payments' && ! empty($data['order_id'])) {
            $data['customer_id'] = Tenant::table('sales_orders')->where('order_id', $data['order_id'])->value('customer_id');
        }
        if (isset(TableAccess::OWN_ROWS[$table])) {
            $data[TableAccess::OWN_ROWS[$table]] = $request->user()->id;
        }
        DepartmentScope::authorizeWrite($request->user(), $table, null, $data);
        if (Tenant::table($table)->where($meta['primaryKey'], $data[$meta['primaryKey']])->exists()) {
            return response()->json(['message' => "{$data[$meta['primaryKey']]} existe déjà."], 409);
        }

        return $this->write($request, $table, 'Créé', (string) $data[$meta['primaryKey']], fn () => DB::table($table)->insert(Tenant::stamp($table, $data)));
    }

    public function update(Request $request, string $table, string $id): JsonResponse
    {
        $meta = $this->editable($request, $table, 'update');
        $data = MissionData::toDb($table, $request->validate(MissionData::rules($table, false)));
        unset($data[$meta['primaryKey']]);
        $row = $this->authorizeRow($request, $table, $meta['primaryKey'], $id);
        DepartmentScope::authorizeWrite($request->user(), $table, $row, $data);

        return $this->write($request, $table, 'Mis à jour', $id, fn () => $data ? Tenant::table($table)->where($meta['primaryKey'], $id)->update($data) : 0);
    }

    public function destroy(Request $request, string $table, string $id): JsonResponse
    {
        $meta = $this->editable($request, $table, 'delete');
        DepartmentScope::authorizeWrite($request->user(), $table, $this->authorizeRow($request, $table, $meta['primaryKey'], $id));

        return $this->write($request, $table, 'Supprimé', $id, fn () => Tenant::table($table)->where($meta['primaryKey'], $id)->delete());
    }

    /**
     * The table's metadata, once the table is known to be editable (404) and the user's role allows the action (403).
     *
     * @param  'create'|'update'|'delete'  $action
     * @return array{primaryKey: string, editable: bool}
     */
    private function editable(Request $request, string $table, string $action): array
    {
        $meta = MissionData::table($table);
        abort_unless($meta && $meta['editable'], 404, 'Cette table est en lecture seule.');
        abort_unless(TableAccess::can($request->user(), $table, $action), 403, TableAccess::denialMessage($table, $action));

        return $meta;
    }

    /**
     * The row, once it is known to exist (404) and not to belong to someone else (403, comments).
     */
    private function authorizeRow(Request $request, string $table, string $primaryKey, string $id): object
    {
        $row = Tenant::table($table)->where($primaryKey, $id)->first();
        abort_if($row === null, 404);
        abort_unless(TableAccess::canTouchRow($request->user(), $table, $row), 403, 'Vous ne pouvez modifier ou supprimer que vos propres commentaires.');

        return $row;
    }

    private function write(Request $request, string $table, string $action, string $id, callable $change): JsonResponse
    {
        try {
            DB::transaction(function () use ($request, $table, $action, $id, $change): void {
                $change();
                if ($table !== 'activity_log') {
                    DB::table('activity_log')->insert(Tenant::stamp('activity_log', [
                        'activity_id' => 'WEB'.now()->format('ymdHisv').random_int(10, 99),
                        'activity_date' => now()->toDateString(),
                        'employee_id' => null,
                        'action_type' => $action,
                        'module_name' => $table,
                        'result' => 'Succès',
                        'event_details' => "{$id} : {$action} par {$request->user()->name} (application web)",
                    ]));
                }
            });
        } catch (QueryException $e) {
            $message = match ((int) ($e->errorInfo[1] ?? 0)) {
                1451 => "Impossible de supprimer : d'autres enregistrements y font référence.",
                1452 => "Une référence pointe vers un enregistrement qui n'existe pas.",
                default => 'La modification enfreint une relation ou une contrainte : '.$e->errorInfo[2],
            };

            return response()->json(['message' => $message], 422);
        }
        MissionData::bump();
        $meta = MissionData::table($table);
        $row = Tenant::table($table)->where($meta['primaryKey'], $id)->first();
        if ($row !== null) {
            unset($row->company_id);
        }

        return response()->json(['ok' => true, 'version' => MissionData::version(), 'row' => $row], $action === 'Créé' ? 201 : 200);
    }
}
