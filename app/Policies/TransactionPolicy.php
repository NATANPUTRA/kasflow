<?php

namespace App\Policies;

use App\Models\Transaction;
use App\Models\User;

class TransactionPolicy
{
    /**
     * Determine whether the user can view the transaction.
     */
    public function view(User $user, Transaction $transaction): bool
    {
        return $user->isAdmin() || $transaction->user_id === $user->id;
    }

    /**
     * Determine whether the user can create transactions.
     */
    public function create(User $user): bool
    {
        return $user->is_active && ($user->isAdmin() || $user->isEmployee());
    }

    /**
     * Determine whether the user can update the transaction.
     * Admins can update all transactions; employees can update their own.
     */
    public function update(User $user, Transaction $transaction): bool
    {
        return $user->isAdmin() || (int) $transaction->user_id === (int) $user->id;
    }

    /**
     * Determine whether the user can delete the transaction.
     * Only admin is allowed to delete transactions.
     */
    public function delete(User $user, Transaction $transaction): bool
    {
        return $user->isAdmin();
    }

    /**
     * Determine whether the user can upload proof for the transaction.
     */
    public function uploadProof(User $user, Transaction $transaction): bool
    {
        return $user->isAdmin() || $transaction->user_id === $user->id;
    }

    /**
     * Determine whether the user can view proof files for the transaction.
     */
    public function viewProof(User $user, Transaction $transaction): bool
    {
        return $this->view($user, $transaction);
    }
}
