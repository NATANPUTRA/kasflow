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
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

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

<<<<<<< HEAD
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
=======
        $query = $this->summaryService
            ->buildFilteredQuery($validated, $user->isAdmin() ? null : $user->id)
            ->with(['category:id,name,type', 'user:id,name'])
            ->withCount('proofs')
            ->orderByDesc('transaction_date')
            ->orderByDesc('id');
>>>>>>> 48345696cbaf71692aab120189ea998a622b5b50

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
<<<<<<< HEAD
                'summary' => $summary,
=======
>>>>>>> 48345696cbaf71692aab120189ea998a622b5b50
            ]
        );
    }

    /**
     * Store a newly created transaction owned by the authenticated user.
     */
    public function store(StoreTransactionRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $transaction = Transaction::create([
            'user_id' => $request->user()->id,
            'category_id' => $validated['category_id'],
            'type' => $validated['type'],
            'amount' => $validated['amount'],
<<<<<<< HEAD
            'cash_received' => $validated['cash_received'] ?? null,
            'change_amount' => isset($validated['cash_received'])
                ? max((float) $validated['cash_received'] - (float) $validated['amount'], 0)
                : null,
=======
>>>>>>> 48345696cbaf71692aab120189ea998a622b5b50
            'description' => $validated['description'],
            'transaction_date' => $validated['transaction_date'],
        ]);

        return $this->successResponse(
            data: new TransactionResource($transaction),
            message: 'Transaksi berhasil dicatat.',
            status: 201
        );
    }

    /**
     * Display the specified transaction with its category, creator, and proof metadata.
     */
    public function show(Transaction $transaction): JsonResponse
    {
        Gate::authorize('view', $transaction);

        $transaction->load(['category:id,name,type', 'user:id,name', 'proofs']);

        return $this->successResponse(
            data: new TransactionResource($transaction),
            message: 'Detail transaksi berhasil diambil.'
        );
    }

    /**
     * Update the specified transaction (admin only).
     */
    public function update(UpdateTransactionRequest $request, Transaction $transaction): JsonResponse
    {
        Gate::authorize('update', $transaction);

        $validated = $request->validated();

<<<<<<< HEAD
        $updates = collect($validated)
            ->only(['category_id', 'type', 'amount', 'description', 'transaction_date', 'cash_received'])
            ->all();

        if (array_key_exists('cash_received', $updates) || array_key_exists('amount', $updates)) {
            $cashReceived = array_key_exists('cash_received', $updates)
                ? $updates['cash_received']
                : $transaction->cash_received;
            $amount = $updates['amount'] ?? $transaction->amount;

            $updates['change_amount'] = $cashReceived !== null
                ? max((float) $cashReceived - (float) $amount, 0)
                : null;
        }

        $transaction->update($updates);
=======
        $transaction->update(
            collect($validated)
                ->only(['category_id', 'type', 'amount', 'description', 'transaction_date'])
                ->all()
        );
>>>>>>> 48345696cbaf71692aab120189ea998a622b5b50

        return $this->successResponse(
            data: new TransactionResource($transaction->fresh()),
            message: 'Transaksi berhasil diperbarui.'
        );
    }

    /**
     * Remove the specified transaction and clean up its physical proof files (admin only).
     */
    public function destroy(Transaction $transaction): JsonResponse
    {
        Gate::authorize('delete', $transaction);

        $proofPaths = $transaction->proofs()->pluck('file_path')->all();

        $transaction->delete();

        if ($proofPaths !== []) {
            Storage::disk('local')->delete($proofPaths);
        }

        return $this->successResponse(
            data: null,
            message: 'Transaksi berhasil dihapus.'
        );
    }
}
