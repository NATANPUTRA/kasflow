<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Transaction\UploadTransactionProofRequest;
use App\Http\Resources\TransactionProofResource;
use App\Models\Transaction;
use App\Models\TransactionProof;
use App\Traits\ApiResponse;
use Cloudinary\Cloudinary;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class TransactionProofController extends Controller
{
    use ApiResponse;

    public function store(
        UploadTransactionProofRequest $request,
        Transaction $transaction
    ): JsonResponse {
        $file = $request->file('proof');

        try {
            $cloudinary = app(Cloudinary::class);

            $publicId = 'proofs/' . now()->format('Y/m') . '/' . Str::uuid();

            $uploaded = $cloudinary->uploadApi()->upload(
                $file->getRealPath(),
                [
                    'public_id' => $publicId,
                    'resource_type' => 'image',
                    'type' => 'authenticated',
                    'overwrite' => false,
                ]
            );

            $storedPublicId = $uploaded['public_id'];
            $format = $uploaded['format'] ?? $file->extension() ?? 'jpg';

            $proof = TransactionProof::create([
                'transaction_id' => $transaction->id,
                'uploaded_by' => $request->user()->id,
                'file_path' => 'cloudinary:' . $storedPublicId . '.' . $format,
                'file_name' => basename($file->getClientOriginalName()),
                'mime_type' => $file->getMimeType()
                    ?? $file->getClientMimeType()
                    ?? 'application/octet-stream',
                'file_size' => (int) ($uploaded['bytes'] ?? $file->getSize()),
            ]);

            return $this->successResponse(
                data: new TransactionProofResource($proof),
                message: 'Bukti foto transaksi berhasil diunggah.',
                status: 201
            );
        } catch (\Throwable $e) {
            report($e);

            return $this->errorResponse(
                'Gagal mengunggah bukti foto transaksi.',
                500
            );
        }
    }

    public function show(
        Request $request,
        Transaction $transaction
    ): Response|JsonResponse {
        Gate::authorize('viewProof', $transaction);

        $proofQuery = $transaction->proofs();

        if ($request->filled('proof_id')) {
            $proof = $proofQuery
                ->where('id', (int) $request->query('proof_id'))
                ->first();
        } else {
            $proof = $proofQuery->latest('id')->first();
        }

        if (! $proof) {
            return $this->errorResponse(
                'Bukti foto untuk transaksi ini belum tersedia.',
                404
            );
        }

        // Bukti baru yang tersimpan di Cloudinary.
        if (Str::startsWith($proof->file_path, 'cloudinary:')) {
            try {
                $storedPath = substr($proof->file_path, strlen('cloudinary:'));

                $format = strtolower(pathinfo($storedPath, PATHINFO_EXTENSION));
                $publicId = substr(
                    $storedPath,
                    0,
                    -(strlen($format) + 1)
                );

                if ($publicId === '' || $format === '') {
                    return $this->errorResponse(
                        'Data lokasi bukti foto tidak valid.',
                        404
                    );
                }

                $cloudinary = app(Cloudinary::class);

                $downloadUrl = $cloudinary->uploadApi()->privateDownloadUrl(
                    $publicId,
                    $format,
                    [
                        'resource_type' => 'image',
                        'type' => 'authenticated',
                        'expires_at' => time() + 300,
                    ]
                );

                $download = Http::timeout(30)->get($downloadUrl);

                if (! $download->successful()) {
                    return $this->errorResponse(
                        'Bukti foto gagal diambil dari penyimpanan.',
                        404
                    );
                }

                return response($download->body(), 200, [
                    'Content-Type' => $proof->mime_type,
                    'Content-Length' => (string) strlen($download->body()),
                    'Cache-Control' => 'private, no-store',
                    'X-Content-Type-Options' => 'nosniff',
                ]);
            } catch (\Throwable $e) {
                report($e);

                return $this->errorResponse(
                    'Gagal menampilkan bukti foto transaksi.',
                    500
                );
            }
        }

        // Kompatibilitas bukti lama yang masih tersimpan secara lokal.
        if (! Storage::disk('local')->exists($proof->file_path)) {
            return $this->errorResponse(
                'Bukti foto untuk transaksi ini belum tersedia.',
                404
            );
        }

        return response()->file(
    Storage::disk('local')->path($proof->file_path),
    [
        'Content-Type' => $proof->mime_type,
        'Cache-Control' => 'private, no-store',
        'X-Content-Type-Options' => 'nosniff',
    ]
    );
    }
}
