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

    /**
     * Return transaction performance grouped by user for administrators.
     */
    public function userPerformance(\Illuminate\Http\Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => ['nullable', 'date', 'date_format:Y-m-d'],
            'end_date' => ['nullable', 'date', 'date_format:Y-m-d', 'after_or_equal:start_date'],
        ]);

        $users = \App\Models\User::query()
            ->leftJoin('transactions', function ($join) use ($validated): void {
                $join->on('transactions.user_id', '=', 'users.id');
                if (! empty($validated['start_date'])) {
                    $join->whereDate('transactions.transaction_date', '>=', $validated['start_date']);
                }
                if (! empty($validated['end_date'])) {
                    $join->whereDate('transactions.transaction_date', '<=', $validated['end_date']);
                }
            })
            ->select([
                'users.id', 'users.name', 'users.email', 'users.role', 'users.is_active',
            ])
            ->selectRaw('COUNT(transactions.id) as total_transactions')
            ->selectRaw("COALESCE(SUM(CASE WHEN transactions.type = 'income' THEN transactions.amount ELSE 0 END), 0) as total_income")
            ->selectRaw("COALESCE(SUM(CASE WHEN transactions.type = 'expense' THEN transactions.amount ELSE 0 END), 0) as total_expense")
            ->selectRaw('MAX(transactions.transaction_date) as last_transaction_date')
            ->groupBy('users.id', 'users.name', 'users.email', 'users.role', 'users.is_active')
            ->orderByDesc('total_transactions')
            ->orderBy('users.name')
            ->get()
            ->map(fn ($user) => [
                'id' => (int) $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'is_active' => (bool) $user->is_active,
                'total_transactions' => (int) $user->total_transactions,
                'total_income' => (string) $user->total_income,
                'total_expense' => (string) $user->total_expense,
                'last_transaction_date' => $user->last_transaction_date,
            ]);

        return $this->successResponse(
            data: [
                'users' => $users,
                'total_users' => $users->count(),
                'active_users' => $users->where('is_active', true)->count(),
                'total_transactions' => $users->sum('total_transactions'),
                'period' => [
                    'start_date' => $validated['start_date'] ?? null,
                    'end_date' => $validated['end_date'] ?? null,
                ],
            ],
            message: 'Performa pengguna berhasil diambil.'
        );
    }

}
