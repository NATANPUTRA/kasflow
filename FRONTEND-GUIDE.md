# KasFlow Web App — Panduan Frontend

Frontend dibuat langsung di project Laravel yang sudah ada. Backend API tidak diubah.

## Fitur
- Login menggunakan endpoint `POST /api/login` dan token Laravel Sanctum.
- Dashboard ringkasan pemasukan, pengeluaran, saldo, jumlah transaksi.
- Transaksi: daftar, filter tanggal/jenis, input transaksi, upload bukti foto.
- Admin: CRUD kategori, pengelolaan pengguna, edit/hapus transaksi, laporan dan ekspor CSV.
- Karyawan: dashboard dan pencatatan transaksi milik sendiri (mengikuti pembatasan API).
- Layout responsif untuk browser desktop dan Android.

## File yang ditambahkan/diubah
- `routes/web.php` — route halaman web.
- `resources/views/app.blade.php` — shell halaman.
- `public/css/webapp.css` — styling responsif.
- `public/js/webapp.js` — interaksi dan integrasi REST API.

## Menjalankan
1. Pastikan konfigurasi `.env` dan database project sudah benar.
2. Jalankan migrasi sesuai petunjuk Backend yang sudah ada: `php artisan migrate` (jangan jalankan jika database produksi belum dicadangkan).
3. Jalankan server: `php artisan serve --host=0.0.0.0`.
4. Buka `http://127.0.0.1:8000` di komputer.
5. Untuk uji dari HP pada Wi-Fi yang sama, buka `http://IP-KOMPUTER:8000` dan pastikan firewall mengizinkan port 8000.

## Catatan integrasi
- Frontend menggunakan `window.APP_CONFIG.apiBase` yang diisi otomatis dari URL Laravel.
- Token login disimpan di `localStorage` browser.
- Tidak ada akun demo atau password bawaan. Login dengan akun yang sudah tersedia di database.
- Endpoint bukti menggunakan stream privat yang dilindungi token; tampilan mengambilnya melalui fetch.
- API yang belum tersedia/tidak diizinkan oleh Backend akan menampilkan pesan dari API, bukan membuat data dummy.
- Upload bukti yang dipilih saat membuat transaksi dilakukan setelah transaksi tersimpan.
- Jangan mengunggah `.env`, kredensial database, atau token ke repositori publik.

## Keterbatasan tahap awal
- Ini adalah web app responsif berbasis browser, belum PWA dan belum APK Android.
- Grafik dashboard merangkum data transaksi terbaru yang dikembalikan API; laporan lengkap tetap menggunakan endpoint laporan.
- Backend saat ini hanya menyediakan endpoint laporan untuk admin dan edit/hapus transaksi untuk admin. Frontend mengikuti batasan tersebut.
