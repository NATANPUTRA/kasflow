@extends('layouts.app')

@section('title', 'Masuk — KasFlow')

@section('content')
<div class="login-screen">
    <section class="login-art">
        <div class="brand">
            <div class="brand-mark"><i class="bi bi-wallet2"></i></div>
            <div class="brand-name">Kas<span>Flow</span></div>
        </div>
        <div>
            <h1>Kelola keuangan perusahaan dengan lebih teratur.</h1>
            <p>Catat pemasukan, pengeluaran, dan bukti transaksi dalam satu sistem yang mudah digunakan.</p>
        </div>
        <small>© {{ date('Y') }} KasFlow · Sistem Keuangan Internal</small>
    </section>
    <section class="login-form-side">
        <form class="login-box" id="login-form">
            <div class="brand" style="padding:0 0 28px">
                <div class="brand-mark"><i class="bi bi-wallet2"></i></div>
                <div class="brand-name">Kas<span>Flow</span></div>
            </div>
            <h2>Selamat datang</h2>
            <p>Masuk untuk melanjutkan ke dashboard.</p>
            <div class="form-group">
                <label for="email">Email</label>
                <input class="field" id="email" type="email" name="email" placeholder="nama@perusahaan.com" required autocomplete="username">
            </div>
            <div class="form-group">
                <label for="password">Password</label>
                <input class="field" id="password" type="password" name="password" placeholder="Masukkan password" required autocomplete="current-password">
            </div>
            <button class="btn btn-primary" type="submit"><i class="bi bi-box-arrow-in-right"></i> Masuk ke sistem</button>
            <div class="login-note">Gunakan akun yang telah dibuat oleh administrator.<br>Jika belum memiliki akun, hubungi admin perusahaan.</div>
        </form>
    </section>
</div>
@endsection
