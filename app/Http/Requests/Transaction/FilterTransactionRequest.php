<?php

namespace App\Http\Requests\Transaction;

use App\Models\Transaction;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FilterTransactionRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * Get the validation rules that apply to the query filters.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'start_date' => ['nullable', 'date', 'date_format:Y-m-d'],
            'end_date' => ['nullable', 'date', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'type' => ['nullable', Rule::in([Transaction::TYPE_INCOME, Transaction::TYPE_EXPENSE])],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'q' => ['nullable', 'string', 'max:120'],
            'sort' => ['nullable', Rule::in(['newest', 'oldest', 'amount_high', 'amount_low'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'period' => ['nullable', Rule::in(['day', 'month', 'year'])],
        ];
    }

    /**
     * Get custom validation messages in Indonesian.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'start_date.date_format' => 'Format start_date harus YYYY-MM-DD.',
            'end_date.date_format' => 'Format end_date harus YYYY-MM-DD.',
            'end_date.after_or_equal' => 'Tanggal akhir (end_date) tidak boleh lebih kecil dari tanggal awal (start_date).',
            'category_id.exists' => 'Kategori filter tidak ditemukan.',
            'type.in' => 'Filter jenis transaksi harus income atau expense.',
        ];
    }
}
