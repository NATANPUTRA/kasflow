<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Transaction\FilterTransactionRequest;
use App\Http\Requests\Transaction\StoreTransactionRequest;
use App\Http\Requests\Transaction\UpdateTransactionRequest;
use App\Http\Resources\TransactionResource;
use App\Models\Transaction;
use App\Services\FinancialSummaryService;
use App\Traits\ApiResponse;
use Cloudinary\Cloudinary;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TransactionController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly FinancialSummaryService $summaryService
    ) {}

    /**
     * Display a paginated listing of transactions scoped by user role.
     */
    public function index(FilterTransactionRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user();

        $baseQuery = $this->summaryService
            ->buildFilteredQuery($validated, $user->isAdmin() ? null : $user->id);

        $summary = $this->summaryService->calculateSummary(clone $baseQuery);

        $query = (clone $baseQuery)
            ->with(['category:id,name,type', 'user:id,name'])
            ->withCount('proofs');

        match ($validated['sort'] ?? 'newest') {
            'oldest' => $query->orderBy('transaction_date')->orderBy('id'),
            'amount_high' => $query->orderByDesc('amount')->orderByDesc('id'),
            'amount_low' => $query->orderBy('amount')->orderBy('id'),
            default => $query->orderByDesc('transaction_date')->orderByDesc('id'),
        };

        $perPage = (int) ($validated['per_page'] ?? 15);
        $paginator = $query->paginate($perPage);

        return $this->successResponse(
            data: TransactionResource::collection($paginator->items()),
            message: 'Daftar transaksi berhasil diambil.',
            meta: [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'summary' => $summary,
            ]
        );
    }

    /**
     * Store a newly created transaction owned by the authenticated user.
     */
    public function store(StoreTransactionRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $transaction = DB::transaction(function () use ($request, $validated) {
            $transaction = Transaction::create([
                'user_id' => $request->user()->id,
                'category_id' => $validated['category_id'],
                'type' => $validated['type'],
                'amount' => $validated['amount'],
                'cash_received' => $validated['cash_received'] ?? null,
                'change_amount' => $this->summaryService->calculateChangeAmount(
                    $validated['amount'],
                    $validated['cash_received'] ?? null
                ),
                'description' => $validated['description'],
                'transaction_date' => $validated['transaction_date'],
            ]);

            if (! empty($validated['items'])) {
                $transaction->items()->createMany($validated['items']);
            }

            return $transaction;
        });

        DB::table('audit_logs')->insert([
            'user_id' => $request->user()->id,
            'action' => 'transaction.created',
            'subject_type' => 'transaction',
            'subject_id' => $transaction->id,
            'description' => 'Membuat transaksi ' . $transaction->type . ' sebesar Rp' . number_format((float) $transaction->amount, 0, ',', '.'),
            'new_values' => json_encode($transaction->only([
                'type',
                'amount',
                'description',
                'transaction_date',
                'category_id',
            ])),
            'ip_address' => $request->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('users')
            ->where('role', 'admin')
            ->where('is_active', true)
            ->pluck('id')
            ->each(function ($adminId) use ($transaction, $request) {
                if ($adminId === $request->user()->id) {
                    return;
                }

                DB::table('app_notifications')->insert([
                    'user_id' => $adminId,
                    'title' => (
                        $transaction->type === 'expense'
                        && (float) $transaction->amount >= 5000000
                    )
                        ? 'Peringatan pengeluaran besar'
                        : 'Transaksi baru dicatat',
                    'message' => $request->user()->name
                        . ' mencatat transaksi sebesar Rp'
                        . number_format((float) $transaction->amount, 0, ',', '.'),
                    'kind' => $transaction->type,
                    'target_url' => '#transactions',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            });

        return $this->successResponse(
            data: new TransactionResource($transaction->load('items')),
            message: 'Transaksi berhasil dicatat.',
            status: 201
        );
    }

    /**
     * Display the specified transaction.
     */
    public function show(Transaction $transaction): JsonResponse
    {
        Gate::authorize('view', $transaction);

        $transaction->load([
            'category:id,name,type',
            'user:id,name',
            'proofs',
            'items',
        ]);

        return $this->successResponse(
            data: new TransactionResource($transaction),
            message: 'Detail transaksi berhasil diambil.'
        );
    }

    /**
     * Update the specified transaction.
     */
    public function update(
        UpdateTransactionRequest $request,
        Transaction $transaction
    ): JsonResponse {
        Gate::authorize('update', $transaction);

        $validated = $request->validated();

        $transaction->loadMissing('items');

        $oldValues = $transaction->only([
            'category_id',
            'type',
            'amount',
            'description',
            'transaction_date',
            'cash_received',
        ]);

        $oldValues['items'] = $transaction->items
            ->map(fn ($item) => $item->only([
                'name',
                'quantity',
                'unit_price',
                'subtotal',
            ]))
            ->values()
            ->all();

        $updates = collect($validated)
            ->only([
                'category_id',
                'type',
                'amount',
                'description',
                'transaction_date',
                'cash_received',
            ])
            ->all();

        if (
            array_key_exists('cash_received', $updates)
            || array_key_exists('amount', $updates)
        ) {
            $cashReceived = array_key_exists('cash_received', $updates)
                ? $updates['cash_received']
                : $transaction->cash_received;

            $amount = $updates['amount'] ?? $transaction->amount;

            $updates['change_amount'] = $this->summaryService
                ->calculateChangeAmount($amount, $cashReceived);
        }

        DB::transaction(function () use ($transaction, $updates, $validated) {
            $transaction->update($updates);

            if (array_key_exists('items', $validated)) {
                $transaction->items()->delete();

                if (! empty($validated['items'])) {
                    $transaction->items()->createMany($validated['items']);
                }
            }
        });

        DB::table('audit_logs')->insert([
            'user_id' => $request->user()->id,
            'action' => 'transaction.updated',
            'subject_type' => 'transaction',
            'subject_id' => $transaction->id,
            'description' => 'Memperbarui transaksi #' . $transaction->id,
            'old_values' => json_encode($oldValues),
            'new_values' => json_encode(array_merge(
                $transaction->fresh()->only([
                    'category_id',
                    'type',
                    'amount',
                    'description',
                    'transaction_date',
                    'cash_received',
                ]),
                [
                    'items' => $transaction->fresh()->items
                        ->map(fn ($item) => $item->only([
                            'name',
                            'quantity',
                            'unit_price',
                            'subtotal',
                        ]))
                        ->values()
                        ->all(),
                ]
            )),
            'ip_address' => $request->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $this->successResponse(
            data: new TransactionResource($transaction->fresh()->load('items')),
            message: 'Transaksi berhasil diperbarui.'
        );
    }

    /**
     * Delete multiple transactions and their proof files.
     */
    public function bulkDestroy(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:500'],
            'ids.*' => [
                'required',
                'integer',
                'distinct',
                'exists:transactions,id',
            ],
        ]);

        $actor = $request->user();

        $transactions = Transaction::with('proofs')
            ->whereIn('id', $validated['ids'])
            ->get();

        $proofPaths = [];

        DB::transaction(function () use (
            $transactions,
            $actor,
            $request,
            &$proofPaths
        ) {
            foreach ($transactions as $transaction) {
                $proofPaths = array_merge(
                    $proofPaths,
                    $transaction->proofs->pluck('file_path')->all()
                );

                DB::table('audit_logs')->insert([
                    'user_id' => $actor->id,
                    'action' => 'transaction.deleted',
                    'subject_type' => 'transaction',
                    'subject_id' => $transaction->id,
                    'description' => 'Menghapus transaksi #'
                        . $transaction->id
                        . ' melalui hapus massal',
                    'old_values' => json_encode($transaction->only([
                        'user_id',
                        'category_id',
                        'type',
                        'amount',
                        'description',
                        'transaction_date',
                    ])),
                    'ip_address' => $request->ip(),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                $transaction->delete();
            }
        });

        $this->deleteProofFiles($proofPaths);

        return $this->successResponse(
            data: ['deleted_count' => $transactions->count()],
            message: $transactions->count() . ' transaksi berhasil dihapus.'
        );
    }

    /**
     * Delete a transaction and its proof files.
     */
    public function destroy(Transaction $transaction): JsonResponse
    {
        Gate::authorize('delete', $transaction);

        $actor = request()->user();

        $oldValues = $transaction->only([
            'category_id',
            'type',
            'amount',
            'description',
            'transaction_date',
        ]);

        $proofPaths = $transaction->proofs()
            ->pluck('file_path')
            ->all();

        $transaction->delete();

        DB::table('audit_logs')->insert([
            'user_id' => $actor?->id,
            'action' => 'transaction.deleted',
            'subject_type' => 'transaction',
            'subject_id' => $transaction->id,
            'description' => 'Menghapus transaksi #' . $transaction->id,
            'old_values' => json_encode($oldValues),
            'ip_address' => request()->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->deleteProofFiles($proofPaths);

        return $this->successResponse(
            data: null,
            message: 'Transaksi berhasil dihapus.'
        );
    }

    /**
     * Delete local and Cloudinary proof files.
     */
    private function deleteProofFiles(array $proofPaths): void
    {
        if ($proofPaths === []) {
            return;
        }

        $localPaths = [];
        $cloudinaryPaths = [];

        foreach ($proofPaths as $path) {
            if (Str::startsWith($path, 'cloudinary:')) {
                $cloudinaryPaths[] = substr($path, strlen('cloudinary:'));
            } else {
                $localPaths[] = $path;
            }
        }

        // Delete old proof files from local storage.
        if ($localPaths !== []) {
            Storage::disk('local')->delete($localPaths);
        }

        // Delete new proof files from Cloudinary.
        if ($cloudinaryPaths !== []) {
            try {
                $cloudinary = app(Cloudinary::class);

                foreach ($cloudinaryPaths as $storedPath) {
                    $format = strtolower(
                        pathinfo($storedPath, PATHINFO_EXTENSION)
                    );

                    if ($format === '') {
                        continue;
                    }

                    $publicId = substr(
                        $storedPath,
                        0,
                        -(strlen($format) + 1)
                    );

                    if ($publicId === '') {
                        continue;
                    }

                    $result = $cloudinary->uploadApi()->destroy(
                        $publicId,
                        [
                            'resource_type' => 'image',
                            'type' => 'authenticated',
                            'invalidate' => true,
                        ]
                    );

                    if (($result['result'] ?? null) !== 'ok') {
                        report(new \RuntimeException(
                            'Cloudinary gagal menghapus bukti: ' . $publicId
                        ));
                    }
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }
    }
}
