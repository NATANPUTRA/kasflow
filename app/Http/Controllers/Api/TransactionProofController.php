<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Transaction\UploadTransactionProofRequest;
use App\Http\Resources\TransactionProofResource;
use App\Models\Transaction;
use App\Models\TransactionProof;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TransactionProofController extends Controller
{
    use ApiResponse;

    /**
     * Upload a proof image for the given transaction and store metadata.
     */
    public function store(UploadTransactionProofRequest $request, Transaction $transaction): JsonResponse
    {
        $file = $request->file('proof');
        $extension = strtolower($file->extension() ?: $file->getClientOriginalExtension() ?: 'jpg');
        $directory = 'proofs/'.now()->format('Y/m');
        $storedName = Str::uuid()->toString().'.'.$extension;

        $filePath = $file->storeAs($directory, $storedName, 'local');

        $proof = TransactionProof::create([
            'transaction_id' => $transaction->id,
            'uploaded_by' => $request->user()->id,
            'file_path' => $filePath,
            'file_name' => basename($file->getClientOriginalName()),
            'mime_type' => $file->getMimeType() ?? $file->getClientMimeType() ?? 'application/octet-stream',
            'file_size' => (int) $file->getSize(),
        ]);

        return $this->successResponse(
            data: new TransactionProofResource($proof),
            message: 'Bukti foto transaksi berhasil diunggah.',
            status: 201
        );
    }

    /**
     * Stream a transaction proof image securely after checking ownership/role.
     */
    public function show(Request $request, Transaction $transaction): StreamedResponse|JsonResponse
    {
        Gate::authorize('viewProof', $transaction);

        $proofQuery = $transaction->proofs();

        if ($request->filled('proof_id')) {
            $proof = $proofQuery->where('id', (int) $request->query('proof_id'))->first();
        } else {
            $proof = $proofQuery->latest('id')->first();
        }

        if (! $proof || ! Storage::disk('local')->exists($proof->file_path)) {
            return $this->errorResponse('Bukti foto untuk transaksi ini belum tersedia.', 404);
        }

        return Storage::disk('local')->response(
            $proof->file_path,
            $proof->file_name,
            [
                'Content-Type' => $proof->mime_type,
                'Cache-Control' => 'private, max-age=3600',
            ]
        );
    }
}
