<?php

namespace App\Http\Requests\Transaction;

use App\Models\Category;
use Illuminate\Validation\Validator;

trait ValidatesTransactionCategory
{
    /**
     * Validate that the selected category is active (when required) and matches the transaction type.
     */
    protected function validateCategoryMatchesType(
        Validator $validator,
        ?int $categoryId,
        ?string $type,
        bool $requireActive = true
    ): void {
        if (! $categoryId || ! $type) {
            return;
        }

        $category = Category::find($categoryId);

        if (! $category) {
            return;
        }

        if ($requireActive && ! $category->is_active) {
            $validator->errors()->add(
                'category_id',
                'Kategori yang dipilih sudah tidak aktif.'
            );
        }

        if ($category->type !== $type) {
            $validator->errors()->add(
                'category_id',
                'Jenis kategori tidak sesuai dengan jenis transaksi (income/expense).'
            );
        }
    }
}
