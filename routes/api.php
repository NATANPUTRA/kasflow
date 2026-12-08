<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ActivityController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\ReceiptOcrController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Controllers\Api\TransactionProofController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

// Public authentication route
Route::post('/login', [AuthController::class, 'login']);

// Protected API routes (requires valid Sanctum token and active user account)
Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);

    // AI receipt OCR (authenticated users only)
    Route::post('/ocr/receipt', [ReceiptOcrController::class, 'analyze']);
    Route::get('/ocr/history', [ActivityController::class, 'receiptHistory']);
    Route::get('/notifications', [ActivityController::class, 'notifications']);
    Route::post('/notifications/read-all', [ActivityController::class, 'readAll']);
    Route::post('/notifications/{id}/read', [ActivityController::class, 'readNotification']);

    // Dashboard (scoped by role)
    Route::get('/dashboard', [DashboardController::class, 'index']);

    // Categories (read-only for employee and admin)
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/categories/{category}', [CategoryController::class, 'show']);

    // Transactions (create & view scoped by role/ownership)
    Route::get('/transactions', [TransactionController::class, 'index']);
    Route::post('/transactions', [TransactionController::class, 'store']);
    Route::get('/transactions/{transaction}', [TransactionController::class, 'show']);

    // Transaction Proofs (upload & secure stream scoped by role/ownership)
    Route::post('/transactions/{transaction}/proof', [TransactionProofController::class, 'store']);
    Route::get('/transactions/{transaction}/proof', [TransactionProofController::class, 'show']);

    // Admin-only routes
    Route::middleware('role:admin')->group(function () {
        Route::apiResource('users', UserController::class);

        Route::post('/categories', [CategoryController::class, 'store']);
        Route::match(['put', 'patch'], '/categories/{category}', [CategoryController::class, 'update']);
        Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);

        Route::delete('/transactions/bulk', [TransactionController::class, 'bulkDestroy']);
        Route::match(['put', 'patch'], '/transactions/{transaction}', [TransactionController::class, 'update']);
        Route::delete('/transactions/{transaction}', [TransactionController::class, 'destroy']);

        Route::get('/reports', [ReportController::class, 'index']);
        Route::get('/user-performance', [DashboardController::class, 'userPerformance']);
        Route::get('/audit-logs', [ActivityController::class, 'auditLogs']);
    });
});
