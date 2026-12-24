<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * People behind the accounts (web only, not in the feeds):
 *  - `users.employee_id`: the employee this account belongs to (same company), so tasks and approvals reach a person;
 *  - `users.department_only`: the account sees and changes only its employee's department (admins always see all);
 *  - `users.email_reminders`: the person receives reminder e-mails and the Monday summary;
 *  - `sent_reminders`: every reminder sent, so the same one is never sent twice.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'employee_id')) {
                $table->string('employee_id', 20)->nullable()->after('role');
                $table->boolean('department_only')->default(false)->after('employee_id');
                $table->boolean('email_reminders')->default(true)->after('department_only');
            }
        });
        if (! Schema::hasTable('sent_reminders')) {
            Schema::create('sent_reminders', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('company_id');
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('kind', 30);
                $table->string('ref', 60);
                $table->date('sent_on');
                $table->unique(['user_id', 'kind', 'ref']);
                $table->index(['company_id', 'sent_on']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('sent_reminders');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['employee_id', 'department_only', 'email_reminders']);
        });
    }
};
