<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TransactionResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'category_id' => $this->category_id,
            'type' => $this->type,
            'amount' => (string) $this->amount,
            'cash_received' => $this->cash_received !== null ? (string) $this->cash_received : null,
            'change_amount' => $this->change_amount !== null ? (string) $this->change_amount : null,
            'description' => $this->description,
            'transaction_date' => $this->transaction_date?->format('Y-m-d'),
            'category' => $this->whenLoaded('category', fn () => [
                'id' => $this->category->id,
                'name' => $this->category->name,
                'type' => $this->category->type,
            ]),
            'user' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
            ]),
            'proofs_count' => $this->whenCounted('proofs'),
            'proofs' => TransactionProofResource::collection($this->whenLoaded('proofs')),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'name' => $item->name,
                'quantity' => (string) $item->quantity,
                'unit_price' => $item->unit_price !== null ? (string) $item->unit_price : null,
                'subtotal' => $item->subtotal !== null ? (string) $item->subtotal : null,
            ])),
            'created_at' => $this->created_at?->toIso8601ZuluString(),
            'updated_at' => $this->updated_at?->toIso8601ZuluString(),
        ];
    }
}
