<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\TransactionProof;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class EndToEndFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_complete_financial_recording_workflow_with_seeded_accounts(): void
    {
        Storage::fake('local');
        $this->seed(DatabaseSeeder::class);

        // 1. Login Admin and Employee using seeded accounts
        $adminLogin = $this->postJson('/api/login', [
            'email' => 'admin@example.com',
            'password' => 'password123',
            'device_name' => 'web-admin',
        ])->assertOk();
        $adminToken = $adminLogin->json('data.token');

        $employeeLogin = $this->postJson('/api/login', [
            'email' => 'testuser@example.com',
            'password' => 'password123',
            'device_name' => 'android-karyawan',
        ])->assertOk();
        $employeeToken = $employeeLogin->json('data.token');

        // 2. Employee fetches active categories for income & expense
        $incomeCategories = $this->withToken($employeeToken)
            ->getJson('/api/categories?type=income&is_active=1')
            ->assertOk()
            ->json('data');
        $expenseCategories = $this->withToken($employeeToken)
            ->getJson('/api/categories?type=expense&is_active=1')
            ->assertOk()
            ->json('data');

        $incomeCategoryId = $incomeCategories[0]['id'];
        $expenseCategoryId = $expenseCategories[0]['id'];

        // 3. Employee records income and expense
        $incomeRes = $this->withToken($employeeToken)->postJson('/api/transactions', [
            'category_id' => $incomeCategoryId,
            'type' => Category::TYPE_INCOME,
            'amount' => '5000000.00',
            'description' => 'Pembayaran termin proyek website',
            'transaction_date' => '2026-12-02',
        ])->assertCreated();
        $incomeId = $incomeRes->json('data.id');

        $expenseRes = $this->withToken($employeeToken)->postJson('/api/transactions', [
            'category_id' => $expenseCategoryId,
            'type' => Category::TYPE_EXPENSE,
            'amount' => '350000.50',
            'description' => 'Pembelian ATK kantor',
            'transaction_date' => '2026-12-02',
        ])->assertCreated();
        $expenseId = $expenseRes->json('data.id');

        // 4. Employee uploads proof image for expense
        $pngBytes = base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        );
        $proofFile = UploadedFile::fake()->createWithContent('nota-atk.png', $pngBytes);

        $this->withToken($employeeToken)->post('/api/transactions/'.$expenseId.'/proof', [
            'proof' => $proofFile,
        ], ['Accept' => 'application/json'])->assertCreated();

        $proof = TransactionProof::where('transaction_id', $expenseId)->firstOrFail();
        Storage::disk('local')->assertExists($proof->file_path);

        // 5. Admin inspects transaction detail, views proof, checks dashboard & reports
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->getJson("/api/transactions/{$expenseId}")
            ->assertOk()
            ->assertJsonCount(1, 'data.proofs');

        $this->withToken($adminToken)
            ->get("/api/transactions/{$expenseId}/proof")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');

        $this->withToken($adminToken)
            ->getJson('/api/dashboard?start_date=2026-12-01&end_date=2026-12-31')
            ->assertOk()
            ->assertJsonPath('data.total_income', '5000000.00')
            ->assertJsonPath('data.total_expense', '350000.50')
            ->assertJsonPath('data.balance', '4649999.50')
            ->assertJsonPath('data.total_transactions', 2);

        $this->withToken($adminToken)
            ->getJson('/api/reports?start_date=2026-12-01&end_date=2026-12-31')
            ->assertOk()
            ->assertJsonPath('data.summary.balance', '4649999.50')
            ->assertJsonCount(2, 'data.transactions');

        // 6. Deleting transaction as admin also deletes physical proof file
        $this->withToken($adminToken)
            ->deleteJson("/api/transactions/{$expenseId}")
            ->assertOk();

        Storage::disk('local')->assertMissing($proof->file_path);
        $this->assertDatabaseMissing('transaction_proofs', ['id' => $proof->id]);
        $this->assertDatabaseHas('transactions', ['id' => $incomeId]);
        $this->assertSame(2, User::count());
    }
}
