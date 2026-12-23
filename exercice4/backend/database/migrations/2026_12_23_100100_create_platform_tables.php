<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The Mission Control back office and self-service sign-up:
 * - platform_admins: the Mission Control team, kept apart from the companies' users;
 * - subscription_payments: one row per sign-up from the pricing page (free trial or paid), which creates the company once paid;
 * - platform_audit: an append-only log of what the team and the sign-ups did;
 * - companies.subscription_ends_at: end of the trial or of the paid month.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('platform_admins', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->string('email', 190)->unique();
            $table->string('password');
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::table('companies', function (Blueprint $table) {
            $table->date('subscription_ends_at')->nullable()->after('status');
        });

        Schema::create('subscription_payments', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 40)->unique();
            $table->foreignId('company_id')->nullable()->constrained('companies')->nullOnDelete();
            $table->string('company_name', 120);
            $table->string('email', 190)->index();
            $table->string('plan', 20);
            $table->decimal('amount', 10, 2);
            $table->string('currency', 3);
            $table->string('provider', 20);
            $table->string('provider_ref', 120)->nullable();
            $table->string('status', 20)->default('en_attente')->index();
            $table->string('card_last4', 4)->nullable();
            $table->string('failure', 255)->nullable();
            $table->text('signup')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });

        Schema::create('platform_audit', function (Blueprint $table) {
            $table->id();
            $table->foreignId('platform_admin_id')->nullable()->constrained('platform_admins')->nullOnDelete();
            $table->string('action', 60);
            $table->string('target', 160);
            $table->string('details', 500)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_audit');
        Schema::dropIfExists('subscription_payments');
        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn('subscription_ends_at');
        });
        Schema::dropIfExists('platform_admins');
    }
};
