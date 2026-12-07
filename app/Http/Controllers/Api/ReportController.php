<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Transaction\FilterTransactionRequest;
use App\Http\Resources\ReportTransactionResource;
use App\Services\FinancialSummaryService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class ReportController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly FinancialSummaryService $summaryService
    ) {}

    /**
     * Generate a structured financial report for administrators.
     */
    public function index(FilterTransactionRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $filters = [
            'start_date' => $validated['start_date'] ?? null,
            'end_date' => $validated['end_date'] ?? null,
            'type' => $validated['type'] ?? null,
            'category_id' => isset($validated['category_id']) ? (int) $validated['category_id'] : null,
        ];

        $query = $this->summaryService->buildFilteredQuery($filters);
        $summary = $this->summaryService->calculateSummary($query);

        $transactions = (clone $query)
            ->with(['category:id,name', 'user:id,name'])
            ->withCount('proofs')
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->get();

        return $this->successResponse(
            data: [
                'filters' => $filters,
                'summary' => $summary,
                'transactions' => ReportTransactionResource::collection($transactions),
            ],
            message: 'Laporan transaksi berhasil dibuat.'
        );
    }
}
