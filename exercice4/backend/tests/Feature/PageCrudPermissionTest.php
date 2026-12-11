<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PageCrudPermissionTest extends TestCase
{
    use RefreshDatabase;

    private const COMMENT = ['comment_id' => 'COM9001', 'comment_date' => '2026-11-22', 'linked_item_type' => 'Projet',
        'linked_item_reference' => 'PR001', 'comment_text' => 'Premier avis', 'comment_type' => 'Commentaire'];

    private const PROJECT = ['project_id' => 'PR901', 'project_name' => 'Projet test', 'strategic_theme' => 'Finance', 'department_id' => 'D01',
        'project_owner_id' => 'E001', 'start_date' => '2026-11-01', 'planned_end_date' => '2026-12-01', 'project_status' => 'En cours',
        'approved_budget_tnd' => 1000, 'completion_percent' => 0.1];

    private const MISSION = ['mission_id' => 'MIS901', 'mission_title' => 'Mission test', 'mission_category' => 'Client', 'priority' => 'Moyenne',
        'mission_status' => 'Actif', 'department_id' => 'D01', 'target_value_tnd' => 1000, 'progress_pct' => 0.1,
        'completion_threshold_pct' => 0.9, 'start_date' => '2026-11-01', 'target_date' => '2026-12-01'];

    protected function setUp(): void
    {
        parent::setUp();
        Artisan::call('mc:import');
    }

    private function signIn(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($user->createToken('t')->plainTextToken);
    }

    public function test_only_a_manager_or_an_admin_writes_projects_and_missions(): void
    {
        foreach (['projects' => self::PROJECT, 'missions' => self::MISSION] as $table => $row) {
            $id = (string) reset($row);
            $analyst = $this->signIn(User::factory()->create());
            $analyst->postJson("/api/tables/{$table}", $row)->assertForbidden();

            foreach ([User::factory()->manager()->create(), User::factory()->admin()->create()] as $user) {
                $this->signIn($user)->postJson("/api/tables/{$table}", $row)->assertCreated();
                $this->signIn(User::factory()->create())->patchJson("/api/tables/{$table}/{$id}", ['department_id' => 'D02'])->assertForbidden();
                $this->signIn(User::factory()->create())->deleteJson("/api/tables/{$table}/{$id}")->assertForbidden();
                $this->signIn($user)->patchJson("/api/tables/{$table}/{$id}", ['department_id' => 'D02'])->assertOk()->assertJsonPath('row.department_id', 'D02');
                $this->signIn($user)->deleteJson("/api/tables/{$table}/{$id}")->assertOk();
            }
        }
    }

    public function test_a_project_that_still_has_tasks_cannot_be_deleted(): void
    {
        $project = DB::table('tasks')->whereNotNull('project_id')->value('project_id');

        $this->signIn(User::factory()->manager()->create())->deleteJson("/api/tables/projects/{$project}")->assertUnprocessable();
    }

    public function test_an_analyst_works_on_decisions_and_approvals_but_only_a_manager_deletes_them(): void
    {
        foreach (['decisions' => ['decision_id', 'decision_status', 'Approuvé', 'Décisions'], 'approval_requests' => ['approval_id', 'approval_status', 'Informations requises', "Demandes d'approbation"]] as $table => [$key, $status, $value, $label]) {
            $id = DB::table($table)->value($key);
            $this->signIn(User::factory()->create())->patchJson("/api/tables/{$table}/{$id}", [$status => $value])->assertOk();
            $this->signIn(User::factory()->create())->deleteJson("/api/tables/{$table}/{$id}")
                ->assertForbidden()->assertJsonPath('message', "Votre rôle ne permet pas de supprimer « {$label} » (rôle requis : Responsable).");
            $this->signIn(User::factory()->manager()->create())->deleteJson("/api/tables/{$table}/{$id}")->assertOk();
            $this->assertDatabaseMissing($table, [$key => $id]);
        }
    }

    public function test_a_comment_is_edited_and_deleted_by_its_author_or_an_admin_only(): void
    {
        // Two accounts with the same name: ownership must not depend on the name.
        $author = User::factory()->create(['name' => 'Sami']);
        $others = [User::factory()->create(['name' => 'Sami']), User::factory()->manager()->create()];

        $this->signIn($author)->postJson('/api/tables/collaboration_comments', [...self::COMMENT, 'author_user_id' => $others[0]->id])->assertCreated();
        $this->assertDatabaseHas('collaboration_comments', ['comment_id' => 'COM9001', 'author_user_id' => $author->id]);

        foreach ($others as $other) {
            $this->signIn($other)->patchJson('/api/tables/collaboration_comments/COM9001', ['comment_text' => 'Piraté', 'author_user_id' => $other->id])->assertForbidden();
            $this->signIn($other)->deleteJson('/api/tables/collaboration_comments/COM9001')->assertForbidden();
        }
        $this->signIn($author)->patchJson('/api/tables/collaboration_comments/COM9001', ['comment_text' => 'Avis corrigé'])->assertOk()->assertJsonPath('row.comment_text', 'Avis corrigé');
        $this->signIn($author)->deleteJson('/api/tables/collaboration_comments/COM9001')->assertOk();

        $imported = DB::table('collaboration_comments')->value('comment_id');
        $this->signIn($author)->deleteJson("/api/tables/collaboration_comments/{$imported}")->assertForbidden();
        $this->signIn(User::factory()->admin()->create())->deleteJson("/api/tables/collaboration_comments/{$imported}")->assertOk();
    }

    public function test_feeds_tell_which_comments_are_mine_without_changing_the_comment_feed(): void
    {
        $author = User::factory()->create(['name' => 'Amel']);
        $this->signIn($author)->postJson('/api/tables/collaboration_comments', self::COMMENT)->assertCreated();

        $this->signIn($author)->getJson('/api/feeds')->assertOk()->assertJsonPath('comment_authors.COM9001', ['name' => 'Amel', 'mine' => true]);
        $feeds = $this->signIn(User::factory()->create())->getJson('/api/feeds')->assertOk()->assertJsonPath('comment_authors.COM9001', ['name' => 'Amel', 'mine' => false]);
        $this->assertNotContains('author_user_id', $feeds->json('feeds.collaboration_comments.c'));
    }

    public function test_the_schema_describes_the_new_rights(): void
    {
        $this->signIn(User::factory()->create())->getJson('/api/schema')->assertOk()
            ->assertJsonPath('tables.decisions.can', ['create' => true, 'update' => true, 'delete' => false])
            ->assertJsonPath('tables.decisions.deleteRole', 'manager')
            ->assertJsonPath('tables.projects.can', ['create' => false, 'update' => false, 'delete' => false])
            ->assertJsonPath('tables.collaboration_comments.ownRowsOnly', true);
        $this->signIn(User::factory()->admin()->create())->getJson('/api/schema')->assertOk()
            ->assertJsonPath('tables.collaboration_comments.ownRowsOnly', false);
    }
}
