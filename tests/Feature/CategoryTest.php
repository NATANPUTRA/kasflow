<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CategoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_income_and_expense_categories(): void
    {
        $admin = User::factory()->admin()->create();
        $token = $admin->createToken('test-admin')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/categories', [
                'name' => 'Pembayaran Proyek',
                'type' => Category::TYPE_INCOME,
                'description' => 'Pemasukan dari pelunasan proyek klien',
                'is_active' => true,
            ])
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.type', Category::TYPE_INCOME);

        $this->withToken($token)
            ->postJson('/api/categories', [
                'name' => 'Operasional Kantor',
                'type' => Category::TYPE_EXPENSE,
                'description' => 'Biaya alat tulis dan listrik',
            ])
            ->assertCreated()
            ->assertJsonPath('data.type', Category::TYPE_EXPENSE)
            ->assertJsonPath('data.is_active', true);

        $this->assertDatabaseHas('categories', [
            'name' => 'Pembayaran Proyek',
            'type' => Category::TYPE_INCOME,
        ]);
    }

    public function test_employee_cannot_create_update_or_delete_categories(): void
    {
        $employee = User::factory()->create();
        $category = Category::create([
            'name' => 'Transportasi',
            'type' => Category::TYPE_EXPENSE,
        ]);
        $token = $employee->createToken('test-employee')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/categories', [
                'name' => 'Kategori Ilegal',
                'type' => Category::TYPE_INCOME,
            ])
            ->assertForbidden();

        $this->withToken($token)
            ->patchJson("/api/categories/{$category->id}", [
                'name' => 'Diubah Karyawan',
            ])
            ->assertForbidden();

        $this->withToken($token)
            ->deleteJson("/api/categories/{$category->id}")
            ->assertForbidden();
    }

    public function test_authenticated_users_can_filter_categories_by_type_and_status(): void
    {
        $employee = User::factory()->create();
        Category::create(['name' => 'Penjualan', 'type' => Category::TYPE_INCOME, 'is_active' => true]);
        Category::create(['name' => 'Operasional', 'type' => Category::TYPE_EXPENSE, 'is_active' => true]);
        Category::create(['name' => 'Lama', 'type' => Category::TYPE_EXPENSE, 'is_active' => false]);

        $token = $employee->createToken('test-employee')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/categories?type=expense&is_active=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Operasional');
    }

    public function test_admin_can_update_and_delete_unused_category(): void
    {
        $admin = User::factory()->admin()->create();
        $category = Category::create([
            'name' => 'Pembayaran Proyek',
            'type' => Category::TYPE_INCOME,
        ]);
        $token = $admin->createToken('test-admin')->plainTextToken;

        $this->withToken($token)
            ->patchJson("/api/categories/{$category->id}", [
                'name' => 'Pembayaran Proyek IT',
                'is_active' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Pembayaran Proyek IT')
            ->assertJsonPath('data.is_active', false);

        $this->withToken($token)
            ->deleteJson("/api/categories/{$category->id}")
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseMissing('categories', ['id' => $category->id]);
    }

    public function test_category_used_by_transaction_cannot_be_deleted_or_change_type(): void
    {
        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create();
        $category = Category::create([
            'name' => 'Operasional Kantor',
            'type' => Category::TYPE_EXPENSE,
        ]);

        Transaction::create([
            'user_id' => $employee->id,
            'category_id' => $category->id,
            'type' => Transaction::TYPE_EXPENSE,
            'amount' => '150000.00',
            'description' => 'Beli kertas',
            'transaction_date' => '2026-12-02',
        ]);

        $token = $admin->createToken('test-admin')->plainTextToken;

        $this->withToken($token)
            ->deleteJson("/api/categories/{$category->id}")
            ->assertStatus(409)
            ->assertJsonPath('success', false);

        $this->withToken($token)
            ->patchJson("/api/categories/{$category->id}", [
                'type' => Category::TYPE_INCOME,
            ])
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        $this->assertDatabaseHas('categories', ['id' => $category->id]);
    }

    public function test_duplicate_category_name_for_same_type_is_rejected(): void
    {
        $admin = User::factory()->admin()->create();
        Category::create(['name' => 'Bonus', 'type' => Category::TYPE_INCOME]);
        $token = $admin->createToken('test-admin')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/categories', [
                'name' => 'Bonus',
                'type' => Category::TYPE_INCOME,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name']);

        // Same name for different type is allowed
        $this->withToken($token)
            ->postJson('/api/categories', [
                'name' => 'Bonus',
                'type' => Category::TYPE_EXPENSE,
            ])
            ->assertCreated();
    }
}
