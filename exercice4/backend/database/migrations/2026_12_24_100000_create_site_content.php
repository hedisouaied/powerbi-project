<?php

use App\Support\SiteSamples;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The public website's content, managed from the back office: images (kept in the database, because the server's disk
 * is not persistent), blog articles, partners, client references and contact messages. Also: the free trial is gone,
 * so the plan "Essai" becomes "Essentiel".
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('companies')->where('plan', 'Essai')->update(['plan' => 'Essentiel']);
        DB::table('subscription_payments')->where('plan', 'Essai')->update(['plan' => 'Essentiel']);
        Schema::table('companies', function (Blueprint $table) {
            $table->string('plan', 20)->default('Essentiel')->change();
        });

        Schema::create('site_media', function (Blueprint $table) {
            $table->id();
            $table->string('name', 160);
            $table->string('mime', 40);
            $table->unsignedInteger('size');
            $table->binary('data');
            $table->timestamps();
        });
        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE site_media MODIFY data MEDIUMBLOB NOT NULL');
        }

        Schema::create('site_posts', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 160)->unique();
            $table->string('title', 200);
            $table->string('category', 60);
            $table->string('excerpt', 400);
            $table->mediumText('body');
            $table->string('author', 80);
            $table->foreignId('cover_id')->nullable()->constrained('site_media')->nullOnDelete();
            $table->string('status', 20)->default('brouillon')->index();
            $table->timestamp('published_at')->nullable()->index();
            $table->timestamps();
        });

        Schema::create('site_partners', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('kind', 60);
            $table->string('description', 500);
            $table->string('url', 255)->nullable();
            $table->foreignId('logo_id')->nullable()->constrained('site_media')->nullOnDelete();
            $table->boolean('is_sample')->default(false);
            $table->boolean('visible')->default(true);
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('site_clients', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('sector', 80);
            $table->string('city', 80)->nullable();
            $table->string('story', 600);
            $table->string('modules', 255)->nullable();
            $table->string('url', 255)->nullable();
            $table->foreignId('logo_id')->nullable()->constrained('site_media')->nullOnDelete();
            $table->boolean('is_sample')->default(false);
            $table->boolean('visible')->default(true);
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('site_messages', function (Blueprint $table) {
            $table->id();
            $table->string('first_name', 80);
            $table->string('last_name', 80);
            $table->string('email', 190);
            $table->string('phone', 30)->nullable();
            $table->string('company', 120)->nullable();
            $table->string('size', 20)->nullable();
            $table->string('topic', 40);
            $table->text('message');
            $table->string('ip', 45)->nullable();
            $table->timestamp('read_at')->nullable()->index();
            $table->timestamps();
        });

        SiteSamples::seed();
    }

    public function down(): void
    {
        Schema::dropIfExists('site_messages');
        Schema::dropIfExists('site_clients');
        Schema::dropIfExists('site_partners');
        Schema::dropIfExists('site_posts');
        Schema::dropIfExists('site_media');
        Schema::table('companies', function (Blueprint $table) {
            $table->string('plan', 20)->default('Essai')->change();
        });
        DB::table('companies')->where('plan', 'Essentiel')->update(['plan' => 'Essai']);
    }
};
