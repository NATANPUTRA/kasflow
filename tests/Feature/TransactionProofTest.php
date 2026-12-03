<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Transaction;
use App\Models\TransactionProof;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class TransactionProofTest extends TestCase
{
    use RefreshDatabase;

    private function makeTinyPng(string $filename = 'nota.png'): UploadedFile
    {
        $pngBytes = base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        );

        return UploadedFile::fake()->createWithContent($filename, $pngBytes);
    }

    public function test_employee_can_upload_valid_image_proof_for_own_transaction(): void
    {
        Storage::fake('local');

        $employee = User::factory()->create();
        $category = Category::create(['name' => 'Operasional', 'type' => Category::TYPE_EXPENSE]);
        $transaction = Transaction::create([
            'user_id' => $employee->id,
            'category_id' => $category->id,
            'type' => Transaction::TYPE_EXPENSE,
            'amount' => '120000.00',
            'description' => 'Beli tinta',
            'transaction_date' => '2026-12-02',
        ]);

        $token = $employee->createToken('android')->plainTextToken;

        $response = $this->withToken($token)->post('/api/transactions/'.$transaction->id.'/proof', [
            'proof' => $this->makeTinyPng('nota-tinta.png'),
        ], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.transaction_id', $transaction->id)
            ->assertJsonPath('data.file_name', 'nota-tinta.png')
            ->assertJsonPath('data.mime_type', 'image/png');

        $proof = TransactionProof::firstOrFail();
        Storage::disk('local')->assertExists($proof->file_path);
        $this->assertSame($employee->id, $proof->uploaded_by);
    }

    public function test_non_image_file_upload_is_rejected(): void
    {
        Storage::fake('local');

        $employee = User::factory()->create();
        $category = Category::create(['name' => 'Operasional', 'type' => Category::TYPE_EXPENSE]);
        $transaction = Transaction::create([
            'user_id' => $employee->id,
            'category_id' => $category->id,
            'type' => Transaction::TYPE_EXPENSE,
            'amount' => '50000.00',
            'description' => 'Test non image',
            'transaction_date' => '2026-12-02',
        ]);

        $token = $employee->createToken('android')->plainTextToken;

        $pdfFile = UploadedFile::fake()->create('dokumen.pdf', 100, 'application/pdf');

        $this->withToken($token)->post('/api/transactions/'.$transaction->id.'/proof', [
            'proof' => $pdfFile,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['proof']);

        $this->assertDatabaseCount('transaction_proofs', 0);
    }

    public function test_admin_and_owner_can_view_proof_while_other_employee_and_unauthenticated_are_blocked(): void
    {
        Storage::fake('local');

        $admin = User::factory()->admin()->create();
        $owner = User::factory()->create();
        $otherEmployee = User::factory()->create();
        $category = Category::create(['name' => 'Penjualan', 'type' => Category::TYPE_INCOME]);

        $transaction = Transaction::create([
            'user_id' => $owner->id,
            'category_id' => $category->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '500000.00',
            'description' => 'Transfer klien',
            'transaction_date' => '2026-12-02',
        ]);

        $ownerToken = $owner->createToken('android-owner')->plainTextToken;
        $this->withToken($ownerToken)->post('/api/transactions/'.$transaction->id.'/proof', [
            'proof' => $this->makeTinyPng('bukti-transfer.png'),
        ], ['Accept' => 'application/json'])->assertCreated();

        // Unauthenticated (TC-PRF-05)
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->getJson("/api/transactions/{$transaction->id}/proof")
            ->assertUnauthorized();

        // Other employee cannot upload or view
        $otherToken = $otherEmployee->createToken('android-other')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withToken($otherToken)->post('/api/transactions/'.$transaction->id.'/proof', [
            'proof' => $this->makeTinyPng('ilegal.png'),
        ], ['Accept' => 'application/json'])->assertForbidden();

        $this->withToken($otherToken)
            ->getJson("/api/transactions/{$transaction->id}/proof")
            ->assertForbidden();

        // Owner can view
        $this->app['auth']->forgetGuards();
        $this->withToken($ownerToken)
            ->get("/api/transactions/{$transaction->id}/proof")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');

        // Admin can view (TC-PRF-04)
        $adminToken = $admin->createToken('web-admin')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->get("/api/transactions/{$transaction->id}/proof")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');
    }

    public function test_missing_proof_or_cross_transaction_proof_id_returns_404(): void
    {
        Storage::fake('local');

        $admin = User::factory()->admin()->create();
        $category = Category::create(['name' => 'Penjualan', 'type' => Category::TYPE_INCOME]);

        $trx1 = Transaction::create([
            'user_id' => $admin->id,
            'category_id' => $category->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '100000.00',
            'description' => 'Trx 1',
            'transaction_date' => '2026-12-02',
        ]);

        $trx2 = Transaction::create([
            'user_id' => $admin->id,
            'category_id' => $category->id,
            'type' => Transaction::TYPE_INCOME,
            'amount' => '200000.00',
            'description' => 'Trx 2',
            'transaction_date' => '2026-12-02',
        ]);

        $token = $admin->createToken('web')->plainTextToken;

        // No proof yet
        $this->withToken($token)
            ->getJson("/api/transactions/{$trx1->id}/proof")
            ->assertNotFound();

        // Upload proof on trx2
        $uploadRes = $this->withToken($token)->post('/api/transactions/'.$trx2->id.'/proof', [
            'proof' => $this->makeTinyPng('trx2.png'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $trx2ProofId = $uploadRes->json('data.id');

        // Requesting trx2's proof_id via trx1 URL must return 404 (no IDOR)
        $this->withToken($token)
            ->getJson("/api/transactions/{$trx1->id}/proof?proof_id={$trx2ProofId}")
            ->assertNotFound();
    }
}
