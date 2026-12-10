<?php

namespace App\Http\Requests\Transaction;

use App\Models\Transaction;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateTransactionRequest extends FormRequest
{
    use ValidatesTransactionCategory;

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $transaction = $this->route('transaction');

        return $transaction instanceof Transaction
            && ($this->user()?->can('update', $transaction) ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'category_id' => ['sometimes', 'required', 'integer', 'exists:categories,id'],
            'type' => ['sometimes', 'required', Rule::in([Transaction::TYPE_INCOME, Transaction::TYPE_EXPENSE])],
            'amount' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:9999999999999.99'],
            'cash_received' => ['nullable', 'numeric', 'min:0', 'max:9999999999999.99'],
            'description' => ['sometimes', 'required', 'string'],
            'transaction_date' => ['sometimes', 'required', 'date', 'date_format:Y-m-d'],
            'items' => ['sometimes', 'array', 'max:100'],
            'items.*.name' => ['required', 'string', 'max:180'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0', 'max:100000'],
            'items.*.unit_price' => ['nullable', 'numeric', 'min:0', 'max:9999999999999'],
            'items.*.subtotal' => ['nullable', 'numeric', 'min:0', 'max:9999999999999'],
        ];
    }

    /**
     * Configure the validator instance to verify resulting category and type consistency.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            /** @var Transaction $transaction */
            $transaction = $this->route('transaction');
            $categoryChanged = $this->has('category_id')
                && (int) $this->input('category_id') !== $transaction->category_id;

            $targetCategoryId = (int) $this->input('category_id', $transaction->category_id);
            $targetType = (string) $this->input('type', $transaction->type);

            $this->validateCategoryMatchesType(
                $validator,
                $targetCategoryId,
                $targetType,
                requireActive: $categoryChanged
            );
        });
    }

    /**
     * Get custom validation messages in Indonesian.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'category_id.required' => 'Kategori transaksi wajib dipilih.',
            'category_id.exists' => 'Kategori transaksi tidak ditemukan.',
            'type.required' => 'Jenis transaksi wajib dipilih.',
            'type.in' => 'Jenis transaksi harus income atau expense.',
            'amount.required' => 'Nominal transaksi wajib diisi.',
            'amount.numeric' => 'Nominal transaksi harus berupa angka.',
            'amount.gt' => 'Nominal transaksi harus lebih besar dari nol.',
            'amount.max' => 'Nominal transaksi melebihi batas maksimum.',
            'description.required' => 'Keterangan transaksi wajib diisi.',
            'transaction_date.required' => 'Tanggal transaksi wajib diisi.',
            'transaction_date.date' => 'Tanggal transaksi tidak valid.',
            'transaction_date.date_format' => 'Format tanggal transaksi harus YYYY-MM-DD.',
        ];
    }
}
