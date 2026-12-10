<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TransactionTest extends TestCase
{
    use RefreshDatabase;

    public function test_employee_can_record_income_and_expense_with_decimal_precision(): void
    {
        $employee = User::factory()->create();
        $incomeCategory = Category::create(['name' => 'Penjualan', 'type' => Category::TYPE_INCOME]);
        $expenseCategory = Category::create(['name' => 'Operasional', 'type' => Category::TYPE_EXPENSE]);

        $token = $employee->createToken('android')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/transactions', [
                'category_id' => $incomeCategory->id,
                'type' => Transaction::TYPE_INCOME,
                'amount' => '1500000.50',
                'description' => 'Pembayaran proyek klien',
                'transaction_date' => '2026-12-02',
            ])
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user_id', $employee->id)
            ->assertJsonPath('data.amount', '1500000.50');

        $this->withToken($token)
            ->postJson('/api/transactions', [
                'category_id' => $expenseCategory->id,
                'type' => Transaction::TYPE_EXPENSE,
                'amount' => '75000.00',
                'description' => 'Beli alat tulis',
                'transaction_date' => '2026-12-02',
            ])
            ->assertCreated()
            ->assertJsonPath('data.user_id', $employee->id)
            ->assertJsonPath('data.amount', '75000.00');
    }

    public function test_user_cannot_spoof_user_id_when_creating_transaction(): void
    {
        $employee = User::factory()->create();
        $otherUser = User::factory()->create();
        $category = Category::create(['name' => 'Penjualan', 'type' => Category::TYPE_INCOME]);
        $token = $employee->createToken('android')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/transactions', [
                'user_id' => $otherUser->id,
                'category_id' => $category->id,
                'type' => Transaction::TYPE_INCOME,
                'amount' => '50000.00',
                'description' => 'Uji keamanan user_id',
                'transaction_date' => '2026-12-02',
            ])
            ->assertCreated()
            ->assertJsonPath('data.user_id', $employee->id);
    }

    public function test_transaction_rejects_mismatched_category_type_inactive_category_and_non_positive_amount(): void
    {
        $employee = User::factory()->create();
        $expenseCategory = Category::create(['name' => 'Operasional', 'type' => Category::TYPE_EXPENSE]);
        $inactiveCategory = Category::create([
            'name' => 'Lama',
            'type' => Category::TYPE_INCOME,
            'is_active' => false,
        ]);
        $token = $employee->createToken('android')->plainTextToken;

        // Mismatched type (TC-TRX-03)
        $this->withToken($token)
            ->postJson('/api/transactions', [
                'category_id' => $expenseCategory->id,
                'type' => Transaction::TYPE_INCOME,
                'amount' => '100000',
                'description' => 'Mismatch',
                'transaction_date' => '2026-12-02',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['category_id']);

        // Inactive category
        $this->withToken($token)
            ->postJson('/api/transactions', [
                'category_id' => $inactiveCategory->id,
                'type' => Transaction::TYPE_INCOME,
                'amount' => '100000',
                'description' => 'Nonaktif',
                'transaction_date' => '2026-12-02',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['category_id']);

        // Zero or negative amount (TC-TRX-04)
        $this->withToken($token)
            ->postJson('/api/transactions', [
                'category_id' => $expenseCategory->id,
                'type' => Transaction::TYPE_EXPENSE,
                'amount' => 0,
                'description' => 'Nol',
                'transaction_date' => '2026-12-02',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['amount']);

        $this->withToken($token)
            ->postJson('/api/transactions', [
                'category_id' => $expenseCategory->id,
                'type' => Transaction::TYPE_EXPENSE,
                'amount' => -5000,
                'description' => 'Negatif',
                'transaction_date' => '2026-12-02',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['amount']);
    }

    public function test_employee_can_edit_own_transactions_but_not_others_or_delete(): void
    {
        $employeeA = User::factory()->create();
        $employeeB = User::factory()->create();
        $category = Category::create(['name' => 'Transportasi', 'type' => Category::TYPE_EXPENSE]);

        $trxA = Transaction::create([
            'user_id' => $employeeA->id,
            'category_id' => $category->id,
            'type' => Transaction::TYPE_EXPENSE,
            'amount' => '25000.00',
            'description' => 'Milik A',
            'transaction_date' => '2026-12-02',
        ]);

        $trxB = Transaction::create([
            'user_id' => $employeeB->id,
            'category_id' => $category->id,
            'type' => Transaction::TYPE_EXPENSE,
            'amount' => '35000.00',
            'description' => 'Milik B',
            'transaction_date' => '2026-12-02',
        ]);

        $tokenA = $employeeA->createToken('android-a')->plainTextToken;

        // List only shows A's transaction
        $this->withToken($tokenA)
            ->getJson('/api/transactions')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $trxA->id);

        // Detail for B's transaction is forbidden (TC-TRX-06)
        $this->withToken($tokenA)
            ->getJson("/api/transactions/{$trxB->id}")
            ->assertForbidden();

        // Employee can correct their own saved transaction.
        $this->withToken($tokenA)
            ->patchJson("/api/transactions/{$trxA->id}", [
                'amount' => '26000.00',
                'description' => 'Milik A - dikoreksi',
            ])
            ->assertOk()
            ->assertJsonPath('data.amount', '26000.00')
            ->assertJsonPath('data.description', 'Milik A - dikoreksi');

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $employeeA->id,
            'action' => 'transaction.updated',
            'subject_id' => $trxA->id,
        ]);

        // Employee cannot edit another employee's transaction.
        $this->withToken($tokenA)
            ->patchJson("/api/transactions/{$trxB->id}", ['amount' => '99999.00'])
            ->assertForbidden();

        // Employee still cannot delete transactions.
        $this->withToken($tokenA)
            ->deleteJson("/api/transactions/{$trxA->id}")
            ->assertForbidden();
    }

    public function test_admin_can_filter_paginate_update_and_delete_all_transactions(): void
    {
        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create();
        $incomeCat = Category::create(['name' => 'Penjualan', 'type' => Category::TYPE_INCOME]);
        $expenseCat = Category::create(['name' => 'Operasional', 'type' => Category::TYPE_EXPENSE]);

        Transaction::create([
            'user_id' => $employee->id,
            'category_id' => $incomeCat->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '500000.00',
            'description' => 'Nov income',
            'transaction_date' => '2026-11-25',
        ]);

        $targetTrx = Transaction::create([
            'user_id' => $employee->id,
            'category_id' => $expenseCat->id,
            'type' => Transaction::TYPE_EXPENSE,
            'amount' => '250000.00',
            'description' => 'Kertas A4',
            'transaction_date' => '2026-12-02',
        ]);

        $token = $admin->createToken('web-admin')->plainTextToken;

        // Filter (TC-TRX-05)
        $this->withToken($token)
            ->getJson("/api/transactions?start_date=2026-12-01&end_date=2026-12-31&type=expense&category_id={$expenseCat->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $targetTrx->id)
            ->assertJsonPath('meta.total', 1);

        // Update
        $this->withToken($token)
            ->patchJson("/api/transactions/{$targetTrx->id}", [
                'amount' => '275000.00',
                'description' => 'Kertas A4 dan tinta',
            ])
            ->assertOk()
            ->assertJsonPath('data.amount', '275000.00');

        // Delete
        $this->withToken($token)
            ->deleteJson("/api/transactions/{$targetTrx->id}")
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseMissing('transactions', ['id' => $targetTrx->id]);
    }
}
