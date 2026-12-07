# KasFlow — Sistem Keuangan DMP

Aplikasi pencatatan keuangan berbasis Laravel 12 dengan antarmuka web responsif dan REST API.

## Fitur

- Login admin dan karyawan menggunakan Laravel Sanctum.
- Dashboard ringkasan pemasukan, pengeluaran, saldo, dan transaksi terbaru.
- Pencatatan transaksi pemasukan dan pengeluaran.
- Foto bukti transaksi melalui kamera atau galeri, disimpan secara privat.
- Pembacaan nominal nota menggunakan OCR Tesseract.js (memerlukan koneksi internet saat memuat library/bahasa).
- Input uang dibayarkan/diterima dan perhitungan kembalian otomatis.
- Pengelolaan kategori dan pengguna oleh admin.
- Filter, pencarian, pengurutan, dan ekspor laporan CSV.
- Mode gelap dan pembaruan data otomatis pada halaman aktif.
- Tampilan responsif untuk desktop dan ponsel.

## Persyaratan

- PHP 8.2 atau lebih baru.
- Composer 2.
- MySQL/MariaDB dan ekstensi `pdo_mysql` PHP.
- Node.js dan npm hanya diperlukan jika ingin membangun aset Vite. Antarmuka utama menggunakan berkas di `public/`.

## Instalasi lokal (Windows PowerShell)

Buka terminal pada folder project yang berisi `artisan`, lalu jalankan:

```powershell
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Buat database MySQL bernama `db_keuangan`, lalu sesuaikan bagian database di `.env`:

```dotenv
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=db_keuangan
DB_USERNAME=root
DB_PASSWORD=
```

Sesuaikan `DB_USERNAME` dan `DB_PASSWORD` dengan konfigurasi MySQL di komputer masing-masing. Kemudian jalankan:

```powershell
php artisan optimize:clear
php artisan migrate
php artisan storage:link
php artisan serve
```

Buka `http://127.0.0.1:8000`.

> Jika memakai database lama yang sudah memiliki tabel dan data, jangan menjalankan `migrate:fresh`. Gunakan `php artisan migrate` agar hanya migration yang belum dijalankan yang diproses.

## Akun awal (opsional)

Seeder akun tersedia di `database/seeders/UserSeeder.php`. Jika database masih kosong dan ingin membuat akun contoh, jalankan:

```powershell
php artisan db:seed --class=UserSeeder
```

Akun contoh yang dibuat:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `password123` |
| Karyawan | `testuser@example.com` | `password123` |

Ganti password akun contoh setelah login. Seeder memakai email yang sama untuk memperbarui akun contoh ketika dijalankan ulang.

## Pemeriksaan aplikasi

```powershell
php artisan about
php artisan route:list
php artisan migrate:status
```

`php artisan db:show` bukan pemeriksaan wajib. Pada beberapa instalasi MySQL/MariaDB, akses ke tabel `performance_schema` bisa tidak tersedia meskipun koneksi database aplikasi berfungsi.

## Struktur penting

- `app/Http/Controllers/Api/` — controller REST API.
- `app/Http/Requests/` — validasi request.
- `app/Services/FinancialSummaryService.php` — filter dan ringkasan keuangan.
- `database/migrations/` — struktur tabel.
- `public/js/webapp.js` — frontend dan integrasi API.
- `public/css/webapp.css` — tampilan aplikasi.
- `resources/views/` — Blade layout dan halaman.
- `storage/app/private/proofs/` — berkas bukti transaksi privat.

## Catatan keamanan

- Jangan membagikan file `.env`, token API, password database, atau bukti transaksi.
- Bukti foto disimpan pada disk privat dan diakses melalui endpoint API yang memeriksa hak akses.
- Jangan gunakan akun contoh dengan password bawaan untuk deployment publik.
