<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Who wrote a comment in the web application, so that only its author (or an administrator) can edit or delete it.
 * Web only: the column is not part of config/mission_control.php, so the feeds stay identical to Power BI.
 *
 * Comments written before this migration are matched through activity_log ("<id> : Créé par <name> (application web)"),
 * only when exactly one account has that name.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('collaboration_comments', function (Blueprint $table) {
            $table->foreignId('author_user_id')->nullable()->constrained('users')->nullOnDelete();
        });

        $idsByName = DB::table('users')->get(['id', 'name'])->groupBy('name');
        $entries = DB::table('activity_log')
            ->where('module_name', 'collaboration_comments')
            ->where('action_type', 'Créé')
            ->where('activity_id', 'like', 'WEB%')
            ->orderBy('activity_id')
            ->pluck('event_details');
        foreach ($entries as $details) {
            if (preg_match('/^(\S+) : Créé par (.+) \(application web\)$/u', (string) $details, $m) !== 1) {
                continue;
            }
            $users = $idsByName->get($m[2]);
            if ($users !== null && $users->count() === 1) {
                DB::table('collaboration_comments')->where('comment_id', $m[1])->update(['author_user_id' => $users->first()->id]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('collaboration_comments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('author_user_id');
        });
    }
};
