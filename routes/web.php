<?php

use Illuminate\Support\Facades\Route;

Route::view('/', 'app')->name('app');

// Halaman Blade terpisah untuk memudahkan pengembangan dan penyesuaian tampilan.
// Route aplikasi utama tetap memakai app agar autentikasi API yang sudah ada tidak berubah.
Route::view('/blade-preview/login', 'auth.login')->name('blade.login');
Route::view('/blade-preview/dashboard', 'pages.dashboard')->name('blade.dashboard');
Route::view('/blade-preview/transactions', 'pages.transactions')->name('blade.transactions');
Route::view('/blade-preview/categories', 'pages.categories')->name('blade.categories');
Route::view('/blade-preview/users', 'pages.users')->name('blade.users');
Route::view('/blade-preview/reports', 'pages.reports')->name('blade.reports');
