<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportTransactionResource extends JsonResource
{
    /**
     * Transform a transaction record into a flat report row.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'transaction_date' => $this->transaction_date?->format('Y-m-d'),
            'type' => $this->type,
            'category_name' => $this->category?->name,
            'user_name' => $this->user?->name,
            'amount' => (string) $this->amount,
            'description' => $this->description,
            'has_proof' => ($this->proofs_count ?? 0) > 0,
        ];
    }
}
