<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Transaction;
use App\Models\TransactionProof;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardAndReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_dashboard_calculates_company_wide_totals_with_decimal_precision(): void
    {
        $admin = User::factory()->admin()->create();
        $emp1 = User::factory()->create();
        $emp2 = User::factory()->create();

        $incomeCat = Category::create(['name' => 'Penjualan', 'type' => Category::TYPE_INCOME]);
        $expenseCat = Category::create(['name' => 'Operasional', 'type' => Category::TYPE_EXPENSE]);

        Transaction::create([
            'user_id' => $emp1->id,
            'category_id' => $incomeCat->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '15000000.75',
            'description' => 'Pembayaran proyek 1',
            'transaction_date' => '2026-12-05',
        ]);

        Transaction::create([
            'user_id' => $emp2->id,
            'category_id' => $expenseCat->id,
            'type' => Transaction::TYPE_EXPENSE,
            'amount' => '4250000.25',
            'description' => 'Biaya operasional',
            'transaction_date' => '2026-12-10',
        ]);

        // Out of December range
        Transaction::create([
            'user_id' => $emp1->id,
            'category_id' => $incomeCat->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '1000000.00',
            'description' => 'Bulan November',
            'transaction_date' => '2026-11-20',
        ]);

        $token = $admin->createToken('web-admin')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/dashboard?start_date=2026-12-01&end_date=2026-12-31')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.period.start_date', '2026-12-01')
            ->assertJsonPath('data.period.end_date', '2026-12-31')
            ->assertJsonPath('data.total_income', '15000000.75')
            ->assertJsonPath('data.total_expense', '4250000.25')
            ->assertJsonPath('data.balance', '10750000.50')
            ->assertJsonPath('data.total_transactions', 2);
    }

    public function test_employee_dashboard_only_counts_own_transactions(): void
    {
        $empA = User::factory()->create();
        $empB = User::factory()->create();
        $incomeCat = Category::create(['name' => 'Penjualan', 'type' => Category::TYPE_INCOME]);

        Transaction::create([
            'user_id' => $empA->id,
            'category_id' => $incomeCat->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '500000.00',
            'description' => 'Milik A',
            'transaction_date' => '2026-12-02',
        ]);

        Transaction::create([
            'user_id' => $empB->id,
            'category_id' => $incomeCat->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '9900000.00',
            'description' => 'Milik B',
            'transaction_date' => '2026-12-02',
        ]);

        $tokenA = $empA->createToken('android-a')->plainTextToken;

        $this->withToken($tokenA)
            ->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.total_income', '500000.00')
            ->assertJsonPath('data.total_expense', '0.00')
            ->assertJsonPath('data.balance', '500000.00')
            ->assertJsonPath('data.total_transactions', 1);
    }

    public function test_admin_can_generate_filtered_financial_report(): void
    {
        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create(['name' => 'Budi Santoso']);

        $incomeCat = Category::create(['name' => 'Penjualan', 'type' => Category::TYPE_INCOME]);
        $expenseCat = Category::create(['name' => 'Operasional Kantor', 'type' => Category::TYPE_EXPENSE]);

        Transaction::create([
            'user_id' => $employee->id,
            'category_id' => $incomeCat->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '2000000.00',
            'description' => 'Penjualan jasa',
            'transaction_date' => '2026-12-01',
        ]);

        $expenseTrx = Transaction::create([
            'user_id' => $employee->id,
            'category_id' => $expenseCat->id,
            'type' => Transaction::TYPE_EXPENSE,
            'amount' => '250000.00',
            'description' => 'Pembelian kertas A4 dan tinta printer',
            'transaction_date' => '2026-12-02',
        ]);

        TransactionProof::create([
            'transaction_id' => $expenseTrx->id,
            'uploaded_by' => $employee->id,
            'file_path' => 'proofs/2026/12/sample.jpg',
            'file_name' => 'sample.jpg',
            'mime_type' => 'image/jpeg',
            'file_size' => 1024,
        ]);

        $token = $admin->createToken('web-admin')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/reports?start_date=2026-12-01&end_date=2026-12-31&type=expense')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.summary.total_income', '0.00')
            ->assertJsonPath('data.summary.total_expense', '250000.00')
            ->assertJsonPath('data.summary.balance', '-250000.00')
            ->assertJsonPath('data.summary.transaction_count', 1)
            ->assertJsonPath('data.transactions.0.category_name', 'Operasional Kantor')
            ->assertJsonPath('data.transactions.0.user_name', 'Budi Santoso')
            ->assertJsonPath('data.transactions.0.has_proof', true);
    }

    public function test_employee_cannot_access_reports_and_invalid_date_range_is_rejected(): void
    {
        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create();

        // Employee forbidden (TC-REP-02)
        $empToken = $employee->createToken('android')->plainTextToken;
        $this->withToken($empToken)
            ->getJson('/api/reports')
            ->assertForbidden();

        // Reversed date range (TC-REP-03)
        $this->app['auth']->forgetGuards();
        $adminToken = $admin->createToken('web')->plainTextToken;
        $this->withToken($adminToken)
            ->getJson('/api/reports?start_date=2026-12-31&end_date=2026-12-01')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['end_date']);
    }
}
