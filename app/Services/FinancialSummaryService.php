<?php

namespace App\Services;

use App\Models\Transaction;
use Illuminate\Database\Eloquent\Builder;

class FinancialSummaryService
{
    /**
     * Build a filtered transaction query based on role scope and optional filters.
     *
     * @param  array<string, mixed>  $filters
     */
    public function buildFilteredQuery(array $filters, ?int $scopedUserId = null): Builder
    {
        $query = Transaction::query();

        if ($scopedUserId !== null) {
            $query->where('user_id', $scopedUserId);
        }

        if (! empty($filters['start_date'])) {
            $query->whereDate('transaction_date', '>=', $filters['start_date']);
        }

        if (! empty($filters['end_date'])) {
            $query->whereDate('transaction_date', '<=', $filters['end_date']);
        }

        if (! empty($filters['category_id'])) {
            $query->where('category_id', (int) $filters['category_id']);
        }

        if (! empty($filters['type'])) {
            $query->where('type', $filters['type']);
        }

<<<<<<< HEAD
        if (! empty($filters['user_id']) && $scopedUserId === null) {
            $query->where('user_id', (int) $filters['user_id']);
        }

        if (! empty($filters['q'])) {
            $term = trim((string) $filters['q']);
            $idTerm = preg_replace('/^TRX-0*/i', '', $term);
            $query->where(function (Builder $builder) use ($term, $idTerm) {
                $builder->where('description', 'like', '%' . $term . '%')
                    ->orWhere('id', ctype_digit((string) $idTerm) && $idTerm !== '' ? (int) $idTerm : -1)
                    ->orWhereHas('user', fn (Builder $userQuery) => $userQuery->where('name', 'like', '%' . $term . '%'))
                    ->orWhereHas('category', fn (Builder $categoryQuery) => $categoryQuery->where('name', 'like', '%' . $term . '%'));
            });
        }

=======
>>>>>>> 48345696cbaf71692aab120189ea998a622b5b50
        return $query;
    }

    /**
     * Compute exact decimal totals and transaction count from the given query.
     *
     * @return array{total_income: string, total_expense: string, balance: string, transaction_count: int}
     */
    public function calculateSummary(Builder $query): array
    {
        $aggregate = (clone $query)
            ->selectRaw("
                COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
                COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expense,
                COUNT(*) as transaction_count
            ")
            ->first();

        $totalIncome = bcadd((string) ($aggregate->total_income ?? '0'), '0', 2);
        $totalExpense = bcadd((string) ($aggregate->total_expense ?? '0'), '0', 2);
        $balance = bcsub($totalIncome, $totalExpense, 2);

        return [
            'total_income' => $totalIncome,
            'total_expense' => $totalExpense,
            'balance' => $balance,
            'transaction_count' => (int) ($aggregate->transaction_count ?? 0),
        ];
    }
}
