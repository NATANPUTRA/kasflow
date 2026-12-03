<?php

namespace App\Http\Requests\Transaction;

use App\Models\Transaction;
use Illuminate\Foundation\Http\FormRequest;

class UploadTransactionProofRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to upload proof for this transaction.
     */
    public function authorize(): bool
    {
        $transaction = $this->route('transaction');

        return $transaction instanceof Transaction
            && ($this->user()?->can('uploadProof', $transaction) ?? false);
    }

    /**
     * Get the validation rules that apply to the uploaded proof file.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'proof' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png',
                'mimetypes:image/jpeg,image/png',
            ],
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
            'proof.required' => 'File bukti foto wajib diunggah.',
            'proof.file' => 'Bukti transaksi harus berupa file yang valid.',
            'proof.image' => 'Bukti transaksi harus berupa file gambar.',
            'proof.mimes' => 'Format bukti foto harus JPG, JPEG, atau PNG.',
            'proof.mimetypes' => 'Tipe MIME file harus image/jpeg atau image/png.',
        ];
    }
}
