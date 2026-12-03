<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Transaction\FilterTransactionRequest;
use App\Services\FinancialSummaryService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly FinancialSummaryService $summaryService
    ) {}

    /**
     * Return financial summary metrics scoped by user role and optional date range.
     */
    public function index(FilterTransactionRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user();

        $filters = [
            'start_date' => $validated['start_date'] ?? null,
            'end_date' => $validated['end_date'] ?? null,
        ];

        $scopedUserId = $user->isAdmin() ? null : $user->id;
        $query = $this->summaryService->buildFilteredQuery($filters, $scopedUserId);
        $summary = $this->summaryService->calculateSummary($query);

        return $this->successResponse(
            data: [
                'period' => [
                    'start_date' => $filters['start_date'],
                    'end_date' => $filters['end_date'],
                ],
                'total_income' => $summary['total_income'],
                'total_expense' => $summary['total_expense'],
                'balance' => $summary['balance'],
                'total_transactions' => $summary['transaction_count'],
            ],
            message: 'Ringkasan dashboard berhasil diambil.'
        );
    }
}
