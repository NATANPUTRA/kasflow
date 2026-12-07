<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Transaction extends Model
{
    use HasFactory;

    public const TYPE_INCOME = 'income';
    public const TYPE_EXPENSE = 'expense';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'category_id',
        'type',
        'amount',
<<<<<<< HEAD
        'cash_received',
        'change_amount',
=======
>>>>>>> 48345696cbaf71692aab120189ea998a622b5b50
        'description',
        'transaction_date',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
<<<<<<< HEAD
            'cash_received' => 'decimal:2',
            'change_amount' => 'decimal:2',
=======
>>>>>>> 48345696cbaf71692aab120189ea998a622b5b50
            'transaction_date' => 'date',
        ];
    }

    /**
     * Get the user who recorded this transaction.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the category associated with this transaction.
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * Get all proof files attached to this transaction.
     */
    public function proofs(): HasMany
    {
        return $this->hasMany(TransactionProof::class);
    }
}
