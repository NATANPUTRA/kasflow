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
            'user_id' => isset($validated['user_id']) ? (int) $validated['user_id'] : null,
            'period' => $validated['period'] ?? 'month',
        ];

        $query = $this->summaryService->buildFilteredQuery($filters);
        $summary = $this->summaryService->calculateSummary($query);

        $periodFormat = match ($filters['period']) {
            'day' => '%Y-%m-%d',
            'year' => '%Y',
            default => '%Y-%m',
        };
        $series = (clone $query)->selectRaw("DATE_FORMAT(transaction_date, '{$periodFormat}') as period,
            SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
            SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense")
            ->groupBy('period')->orderBy('period')->get();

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
                'series' => $series,
                'transactions' => ReportTransactionResource::collection($transactions),
            ],
            message: 'Laporan transaksi berhasil dibuat.'
        );
    }
}
