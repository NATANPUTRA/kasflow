# KasFlow — Struktur Blade

## File tampilan yang bisa diedit

- `resources/views/layouts/app.blade.php` — kerangka HTML, font, CSS, dan area scripts.
- `resources/views/auth/login.blade.php` — bentuk halaman login.
- `resources/views/pages/dashboard.blade.php` — struktur halaman dashboard.
- `resources/views/pages/transactions.blade.php` — struktur halaman transaksi.
- `resources/views/pages/categories.blade.php` — struktur halaman kategori.
- `resources/views/pages/users.blade.php` — struktur halaman pengguna.
- `resources/views/pages/reports.blade.php` — struktur halaman laporan.
- `resources/views/app.blade.php` — halaman utama aplikasi yang tetap kompatibel dengan frontend lama.

## Penting: status pemindahan

Paket ini menambahkan kerangka/layout dan file Blade terpisah untuk setiap halaman tanpa menghapus backend/API lama. Route `/` tetap menjalankan aplikasi lama supaya login API, upload bukti, tabel dinamis, dan interaksi yang sudah ada tidak tiba-tiba rusak.

Saat ini `public/js/webapp.js` masih menjadi renderer untuk halaman aplikasi utama dan mengisi data dari API. File Blade pada `pages/` adalah kerangka tampilan/preview, belum menjadi renderer aktif untuk seluruh halaman utama. Jadi jangan menghapus `webapp.js` dulu. Tahap berikutnya adalah memindahkan renderer tiap halaman ke Blade secara bertahap sambil menghubungkan data API ke elemen-elemen di Blade.

## Preview kerangka Blade

Jalankan Laravel seperti biasa, lalu buka:
- `/blade-preview/login`
- `/blade-preview/dashboard`
- `/blade-preview/transactions`
- `/blade-preview/categories`
- `/blade-preview/users`
- `/blade-preview/reports`

Preview tersebut untuk melihat dan mengedit struktur tampilan. Halaman preview bukan pengganti autentikasi/halaman aplikasi utama.

## Cara mengubah tampilan

Edit file Blade yang sesuai di `resources/views/pages/`. CSS tetap di `public/css/webapp.css`. Jangan mengubah route API di `routes/api.php` untuk sekadar mengubah bentuk halaman.

## Catatan keamanan

Periksa `.env` sebelum membagikan project. Jangan mengunggah file `.env` yang berisi password database, APP_KEY, atau token rahasia ke GitHub/pihak lain.
