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

        if (! empty($filters['user_id']) && $scopedUserId === null) {
            $query->where('user_id', (int) $filters['user_id']);
        }

        if (! empty($filters['q'])) {
            $term = trim((string) $filters['q']);
            $idTerm = preg_replace('/^TRX-0*/i', '', $term);

            $query->where(function (Builder $builder) use ($term, $idTerm): void {
                $builder->where('description', 'like', '%' . $term . '%')
                    ->orWhere('id', ctype_digit((string) $idTerm) && $idTerm !== '' ? (int) $idTerm : -1)
                    ->orWhereHas('user', fn (Builder $userQuery) => $userQuery->where('name', 'like', '%' . $term . '%'))
                    ->orWhereHas('category', fn (Builder $categoryQuery) => $categoryQuery->where('name', 'like', '%' . $term . '%'));
            });
        }

        return $query;
    }

    /**
     * Compute summary totals using integer cents, without requiring PHP BCMath.
     *
     * @return array{total_income: string, total_expense: string, balance: string, transaction_count: int}
     */
    public function calculateSummary(Builder $query): array
    {
        $aggregate = (clone $query)
            ->selectRaw("\n                COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,\n                COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expense,\n                COUNT(*) as transaction_count\n            ")
            ->first();

        $incomeCents = $this->toCents($aggregate->total_income ?? '0');
        $expenseCents = $this->toCents($aggregate->total_expense ?? '0');

        return [
            'total_income' => $this->fromCents($incomeCents),
            'total_expense' => $this->fromCents($expenseCents),
            'balance' => $this->fromCents($incomeCents - $expenseCents),
            'transaction_count' => (int) ($aggregate->transaction_count ?? 0),
        ];
    }

    /** Calculate non-negative cash change with exact two-decimal precision. */
    public function calculateChangeAmount(string|int|float $amount, string|int|float|null $cashReceived): ?string
    {
        if ($cashReceived === null || $cashReceived === '') {
            return null;
        }

        return $this->fromCents(max(0, $this->toCents($cashReceived) - $this->toCents($amount)));
    }

    private function toCents(string|int|float $value): int
    {
        $value = trim((string) $value);
        if (! preg_match('/^(-?)(\d+)(?:\.(\d{1,}))?$/', $value, $matches)) {
            return 0;
        }

        $whole = (int) $matches[2];
        $fraction = str_pad(substr($matches[3] ?? '', 0, 2), 2, '0');
        $cents = ($whole * 100) + (int) $fraction;

        return ($matches[1] ?? '') === '-' ? -$cents : $cents;
    }

    private function fromCents(int $cents): string
    {
        $negative = $cents < 0;
        $absolute = abs($cents);
        $formatted = intdiv($absolute, 100) . '.' . str_pad((string) ($absolute % 100), 2, '0', STR_PAD_LEFT);

        return $negative ? '-' . $formatted : $formatted;
    }
}
