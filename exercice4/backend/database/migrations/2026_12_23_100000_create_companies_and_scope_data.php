<?php

use App\Support\Tenant;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Several client companies in one database.
 *
 *  - `companies`; the data already there becomes company #1, "Entreprise de démonstration" (nothing is lost).
 *  - `users.company_id`: every account belongs to one company.
 *  - Every business table gets `company_id` (not dim_date, the shared calendar). Record codes (EV0001, C001…) repeat
 *    from one company to the next, so primary keys become (company_id, code) and foreign keys
 *    (company_id, column) -> (company_id, code): a row can never point at another company's record.
 *
 * Web only: company_id is not in config/mission_control.php, so the feeds stay identical to Power BI.
 */
return new class extends Migration
{
    public function up(): void
    {
        // keys change on live data: keep a copy of every table first (Railway's MySQL has no outside access for a dump)
        if (! app()->runningUnitTests() && DB::table('sales_orders')->exists()) {
            foreach ([...Tenant::tables(), 'users'] as $name) {
                DB::statement("CREATE TABLE IF NOT EXISTS `backup_pretenancy_{$name}` AS SELECT * FROM `{$name}`");
            }
        }

        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('slug', 140)->unique();
            $table->string('sector', 80)->nullable();
            $table->string('size', 20)->nullable();
            $table->string('currency', 3)->default('TND');
            $table->string('plan', 20)->default('Essai');
            $table->string('status', 20)->default('active');
            $table->timestamps();
        });
        DB::table('companies')->insert([
            'id' => 1, 'name' => 'Entreprise de démonstration', 'slug' => 'demonstration', 'sector' => 'Services',
            'currency' => 'TND', 'plan' => 'Pro', 'status' => 'active', 'created_at' => now(), 'updated_at' => now(),
        ]);

        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('company_id')->nullable()->after('id');
        });
        DB::table('users')->update(['company_id' => 1]);
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('company_id')->nullable(false)->change();
            $table->foreign('company_id')->references('id')->on('companies')->restrictOnDelete();
        });

        $relations = $this->companyRelations();
        foreach ($relations as $i => $r) {
            Schema::table($r['table'], function (Blueprint $table) use ($i) {
                $table->dropForeign($this->fk($i));
                $table->dropIndex($this->fk($i));
            });
        }
        foreach (Tenant::tables() as $name) {
            $pk = config("mission_control.tables.{$name}.primaryKey");
            Schema::table($name, function (Blueprint $table) {
                $table->unsignedBigInteger('company_id')->default(1)->first();
            });
            Schema::table($name, function (Blueprint $table) use ($name, $pk) {
                $table->dropPrimary();
                $table->primary(['company_id', $pk]);
                $table->foreign('company_id', "fk_co_{$name}")->references('id')->on('companies')->restrictOnDelete();
            });
            Schema::table($name, function (Blueprint $table) {
                $table->unsignedBigInteger('company_id')->default(null)->change();
            });
        }
        foreach ($relations as $i => $r) {
            Schema::table($r['table'], function (Blueprint $table) use ($r, $i) {
                $table->foreign(['company_id', $r['column']], $this->fk($i))
                    ->references(['company_id', $r['refColumn']])->on($r['refTable'])
                    ->restrictOnDelete();
            });
        }
    }

    public function down(): void
    {
        $relations = $this->companyRelations();
        foreach ($relations as $i => $r) {
            Schema::table($r['table'], function (Blueprint $table) use ($i) {
                $table->dropForeign($this->fk($i));
                $table->dropIndex($this->fk($i));
            });
        }
        foreach (Tenant::tables() as $name) {
            DB::table($name)->where('company_id', '<>', 1)->delete();
            $pk = config("mission_control.tables.{$name}.primaryKey");
            Schema::table($name, function (Blueprint $table) use ($name, $pk) {
                $table->dropForeign("fk_co_{$name}");
                $table->dropPrimary();
                $table->primary($pk);
            });
            Schema::table($name, function (Blueprint $table) {
                $table->dropColumn('company_id');
            });
        }
        foreach ($relations as $i => $r) {
            Schema::table($r['table'], function (Blueprint $table) use ($r, $i) {
                $table->foreign($r['column'], $this->fk($i))->references($r['refColumn'])->on($r['refTable'])->restrictOnDelete();
            });
        }
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('company_id');
        });
        Schema::dropIfExists('companies');
    }

    /**
     * The enforced relationships between two company tables (links to the shared dim_date keep their foreign key or
     * index as they are), keyed by their position in config/mission_control.php, which names their foreign key.
     *
     * @return array<int, array{table: string, column: string, refTable: string, refColumn: string, activeInPowerBI: bool}>
     */
    private function companyRelations(): array
    {
        return array_filter(config('mission_control.relationships'), fn (array $r): bool => $r['refTable'] !== 'dim_date');
    }

    private function fk(int $i): string
    {
        return 'fk_mc_'.str_pad((string) $i, 2, '0', STR_PAD_LEFT);
    }
};
