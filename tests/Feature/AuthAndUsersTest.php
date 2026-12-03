<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthAndUsersTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_login_with_valid_credentials(): void
    {
        $admin = User::factory()->admin()->create([
            'email' => 'admin@digitalmahadata.co.id',
            'password' => 'password123',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'admin@digitalmahadata.co.id',
            'password' => 'password123',
            'device_name' => 'web-admin',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonPath('data.user.id', $admin->id)
            ->assertJsonPath('data.user.role', User::ROLE_ADMIN)
            ->assertJsonStructure([
                'success',
                'message',
                'data' => [
                    'token',
                    'token_type',
                    'user' => ['id', 'name', 'email', 'role', 'is_active'],
                ],
            ]);
    }

    public function test_employee_can_login_with_valid_credentials(): void
    {
        $employee = User::factory()->create([
            'email' => 'karyawan@digitalmahadata.co.id',
            'password' => 'password123',
            'role' => User::ROLE_EMPLOYEE,
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'karyawan@digitalmahadata.co.id',
            'password' => 'password123',
            'device_name' => 'android-karyawan',
        ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.id', $employee->id)
            ->assertJsonPath('data.user.role', User::ROLE_EMPLOYEE);
    }

    public function test_login_fails_with_wrong_password(): void
    {
        User::factory()->create([
            'email' => 'karyawan@digitalmahadata.co.id',
            'password' => 'password123',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'karyawan@digitalmahadata.co.id',
            'password' => 'salah123',
        ]);

        $response->assertUnauthorized()
            ->assertJsonPath('success', false)
            ->assertJsonMissingPath('data.token');
    }

    public function test_inactive_user_cannot_login(): void
    {
        User::factory()->inactive()->create([
            'email' => 'nonaktif@digitalmahadata.co.id',
            'password' => 'password123',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'nonaktif@digitalmahadata.co.id',
            'password' => 'password123',
        ]);

        $response->assertForbidden()
            ->assertJsonPath('success', false);
    }

    public function test_protected_endpoint_requires_authentication_token(): void
    {
        $response = $this->getJson('/api/user');

        $response->assertUnauthorized()
            ->assertJsonPath('success', false);
    }

    public function test_logout_revokes_current_token_and_blocks_reuse(): void
    {
        $user = User::factory()->create([
            'password' => 'password123',
        ]);

        $loginResponse = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'password123',
        ]);

        $token = $loginResponse->json('data.token');

        $this->withToken($token)
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id);

        $this->withToken($token)
            ->postJson('/api/logout')
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->app['auth']->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/user')
            ->assertUnauthorized();
    }

    public function test_admin_can_list_create_update_and_delete_users(): void
    {
        $admin = User::factory()->admin()->create();
        $token = $admin->createToken('test-admin')->plainTextToken;

        $createResponse = $this->withToken($token)->postJson('/api/users', [
            'name' => 'Siti Aminah',
            'email' => 'siti@digitalmahadata.co.id',
            'password' => 'PasswordKuat123',
            'password_confirmation' => 'PasswordKuat123',
            'role' => 'employee',
            'is_active' => true,
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.email', 'siti@digitalmahadata.co.id');

        $createdUser = User::where('email', 'siti@digitalmahadata.co.id')->firstOrFail();
        $this->assertTrue(Hash::check('PasswordKuat123', $createdUser->password));
        $this->assertNotEquals('PasswordKuat123', $createdUser->password);

        $this->withToken($token)
            ->getJson('/api/users?role=employee')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'siti@digitalmahadata.co.id');

        $this->withToken($token)
            ->patchJson("/api/users/{$createdUser->id}", [
                'is_active' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->withToken($token)
            ->deleteJson("/api/users/{$createdUser->id}")
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseMissing('users', ['id' => $createdUser->id]);
    }

    public function test_employee_cannot_access_users_management(): void
    {
        $employee = User::factory()->create();
        $token = $employee->createToken('test-employee')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/users')
            ->assertForbidden()
            ->assertJsonPath('success', false);

        $this->withToken($token)
            ->postJson('/api/users', [
                'name' => 'User Ilegal',
                'email' => 'ilegal@digitalmahadata.co.id',
                'password' => 'Password123',
                'password_confirmation' => 'Password123',
                'role' => 'admin',
            ])
            ->assertForbidden();
    }

    public function test_user_with_transactions_cannot_be_deleted(): void
    {
        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create();

        $category = Category::create([
            'name' => 'Penjualan',
            'type' => Category::TYPE_INCOME,
            'is_active' => true,
        ]);

        Transaction::create([
            'user_id' => $employee->id,
            'category_id' => $category->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '100000.00',
            'description' => 'Pembayaran klien',
            'transaction_date' => '2026-12-02',
        ]);

        $token = $admin->createToken('test-admin')->plainTextToken;

        $this->withToken($token)
            ->deleteJson("/api/users/{$employee->id}")
            ->assertStatus(409)
            ->assertJsonPath('success', false);

        $this->assertDatabaseHas('users', ['id' => $employee->id]);
    }
}
