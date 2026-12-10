<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_admin_can_create_edit_and_delete_users(): void
    {
        $admin = User::factory()->admin()->create();
        $api = $this->withToken($admin->createToken('t')->plainTextToken);

        $id = $api->postJson('/api/users', ['name' => 'Sana Ben Ali', 'email' => 'sana@example.com', 'role' => 'manager', 'password' => 'Secret123'])
            ->assertCreated()->assertJsonPath('user.role_label', 'Responsable')->json('user.id');
        $api->getJson('/api/users')->assertOk()->assertJsonCount(2, 'users');
        $api->patchJson("/api/users/{$id}", ['role' => 'analyst', 'name' => 'Sana B.'])->assertOk()->assertJsonPath('user.role', 'analyst')->assertJsonPath('user.name', 'Sana B.');
        $api->deleteJson("/api/users/{$id}")->assertOk();
        $this->assertDatabaseMissing('users', ['id' => $id]);
    }

    public function test_only_admins_manage_users(): void
    {
        $manager = User::factory()->manager()->create();
        $api = $this->withToken($manager->createToken('t')->plainTextToken);

        $api->getJson('/api/users')->assertForbidden();
        $api->postJson('/api/users', ['name' => 'X', 'email' => 'x@example.com', 'role' => 'admin', 'password' => 'Secret123'])->assertForbidden();
    }

    public function test_an_admin_cannot_delete_or_demote_themselves(): void
    {
        $admin = User::factory()->admin()->create();
        $api = $this->withToken($admin->createToken('t')->plainTextToken);

        $api->deleteJson("/api/users/{$admin->id}")->assertForbidden();
        $api->patchJson("/api/users/{$admin->id}", ['role' => 'analyst'])->assertUnprocessable()->assertJsonValidationErrors('role');
    }

    public function test_the_demo_account_cannot_be_changed_and_is_an_admin(): void
    {
        $this->artisan('mc:demo-user')->assertSuccessful();
        $demo = User::where('email', config('app.demo_email'))->firstOrFail();
        $this->assertSame('admin', $demo->role->value);

        $other = User::factory()->admin()->create();
        $api = $this->withToken($other->createToken('t')->plainTextToken);
        $api->patchJson("/api/users/{$demo->id}", ['role' => 'analyst'])->assertForbidden();
        $api->deleteJson("/api/users/{$demo->id}")->assertForbidden();
    }

    public function test_registration_cannot_choose_a_role(): void
    {
        $this->postJson('/api/auth/register', ['name' => 'Eve', 'email' => 'eve@example.com', 'password' => 'Secret123', 'password_confirmation' => 'Secret123', 'role' => 'admin'])
            ->assertCreated()->assertJsonPath('user.role', 'analyst');
    }
}
