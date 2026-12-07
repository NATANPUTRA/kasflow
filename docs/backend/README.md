# Dokumentasi Backend — Sistem Informasi Pencatatan Keuangan

**Perusahaan:** PT Digital Mahadata Prima  
**Stack Teknologi:** PHP 8.2.12 · Laravel 12.75.0 · Laravel Sanctum 4.5.0 · MariaDB 10.4.32 / MySQL · REST API JSON

Dokumen ini merupakan panduan teknis untuk instalasi, konfigurasi, struktur database, migrasi, pengujian, dan penggunaan REST API backend.

---

## 1. Persyaratan Sistem

- **PHP** >= 8.2 (teruji pada PHP `8.2.12` via XAMPP) dengan ekstensi aktif: `bcmath`, `ctype`, `curl`, `fileinfo`, `json`, `mbstring`, `openssl`, `pdo_mysql`, `tokenizer`, `xml`, `zip`
- **Composer** >= 2.x (teruji pada Composer `2.11.3`)
- **MySQL / MariaDB** (teruji pada MariaDB `10.4.32`)
- **Postman** (opsional, untuk pengujian endpoint API secara manual)

---

## 2. Cara Instalasi & Konfigurasi

Jika Anda baru mengkloning repository ini atau berpindah komputer:

1. **Pastikan layanan MySQL/MariaDB berjalan** (melalui XAMPP Control Panel → klik **Start** pada **MySQL**).
2. **Tambahkan PHP & Composer ke PATH** (jika belum terdaftar permanen di Environment Variables Windows):
   ```powershell
   $env:PATH = "C:\xampp\php;C:\ProgramData\ComposerSetup\bin;C:\xampp\mysql\bin;" + $env:PATH
   ```
3. **Instal dependensi PHP** (lewati jika folder `vendor/` sudah ada):
   ```powershell
   composer install
   ```
4. **Siapkan file environment (`.env`)**:
   ```powershell
   Copy-Item .env.example .env
   php artisan key:generate
   ```
   *(Jika file `.env` sudah ada dan memiliki `APP_KEY`, langkah ini tidak perlu diulang.)*

---

## 3. Konfigurasi Database

Buat database bernama `db_keuangan` di MySQL/MariaDB:

```powershell
mysql -u root -e "CREATE DATABASE IF NOT EXISTS db_keuangan CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

Pastikan bagian database di file `.env` sesuai:

```env
APP_NAME="Sistem Keuangan DMP"
APP_ENV=local
APP_DEBUG=true
APP_URL=http://localhost:8000

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=db_keuangan
DB_USERNAME=root
DB_PASSWORD=
```

---

## 4. Cara Menjalankan Migration dan Seeder

Jalankan perintah berikut untuk membuat seluruh tabel dan mengisi data awal (akun uji + kategori dasar):

```powershell
php artisan migrate --seed
```

Jika ingin mengulang database dari awal (menghapus seluruh isi tabel dan mengisi ulang seeder):

```powershell
php artisan migrate:fresh --seed
```

---

## 5. Struktur Database (`db_keuangan`)

Database memiliki **4 tabel inti** dan tabel pendukung framework (`personal_access_tokens` bawaan Sanctum, `cache`, `jobs`, `sessions`):

### A. `users`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | ID unik pengguna |
| `name` | `VARCHAR(100)` | Nama lengkap |
| `email` | `VARCHAR(150)` UNIQUE | Email login |
| `password` | `VARCHAR(255)` | Password ter-hash (Bcrypt) |
| `role` | `ENUM('admin','employee')` | Default `'employee'` |
| `is_active` | `TINYINT(1)` | Default `1` (aktif) |
| `created_at`, `updated_at` | `TIMESTAMP` | Waktu buat & ubah |

### B. `categories`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | ID unik kategori |
| `name` | `VARCHAR(100)` | Nama kategori |
| `type` | `ENUM('income','expense')` | Jenis kategori |
| `description` | `TEXT` NULL | Deskripsi opsional |
| `is_active` | `TINYINT(1)` | Default `1` (aktif) |
| Index Unik | `UNIQUE(name, type)` | Mencegah duplikasi nama pada jenis yang sama |

### C. `transactions`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | ID unik transaksi |
| `user_id` | `BIGINT UNSIGNED` FK | Merujuk ke `users(id)` (`ON DELETE RESTRICT`) |
| `category_id` | `BIGINT UNSIGNED` FK | Merujuk ke `categories(id)` (`ON DELETE RESTRICT`) |
| `type` | `ENUM('income','expense')` | Jenis transaksi (`index`) |
| `amount` | `DECIMAL(15,2)` | Nominal uang eksak (bukan `FLOAT`) |
| `description` | `TEXT` | Keterangan transaksi |
| `transaction_date` | `DATE` | Tanggal transaksi (`index`) |

### D. `transaction_proofs`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | ID unik bukti foto |
| `transaction_id` | `BIGINT UNSIGNED` FK | Merujuk ke `transactions(id)` (`ON DELETE CASCADE`) |
| `uploaded_by` | `BIGINT UNSIGNED` FK | Merujuk ke `users(id)` (`ON DELETE RESTRICT`) |
| `file_path` | `VARCHAR(255)` | Path relatif di `storage/app/private/proofs/YYYY/MM/` |
| `file_name` | `VARCHAR(255)` | Nama asli file |
| `mime_type` | `VARCHAR(100)` | MIME type (`image/jpeg` atau `image/png`) |
| `file_size` | `BIGINT UNSIGNED` | Ukuran file dalam byte |

> **Catatan Penyimpanan File:** File foto fisik disimpan secara privat pada disk `local` (`storage/app/private/`) dan hanya dapat diakses melalui endpoint terotorisasi `GET /api/transactions/{id}/proof`. Batas ukuran upload pada validasi aplikasi tidak dibatasi secara khusus (mengikuti batas konfigurasi PHP `upload_max_filesize` dan `post_max_size`).

---

## 6. Daftar Akun Uji (Non-Produksi)

Akun berikut dibuat otomatis oleh `UserSeeder` **hanya untuk pengembangan dan pengujian lokal** (jangan gunakan kredensial ini di server produksi):

| Role | Nama | Email | Password Uji |
| :--- | :--- | :--- | :--- |
| `admin` | Admin Keuangan | `admin@example.com` | `password123` |
| `employee` | Budi Santoso | `testuser@example.com` | `password123` |

---

## 7. Cara Menjalankan Server Laravel

Jalankan server pengembangan lokal Laravel di port `8000`:

```powershell
php artisan serve
```

API dapat diakses melalui base URL:

`http://localhost:8000/api`

---

## 8. Cara Menjalankan Testing

### A. Automated Feature Tests (PHPUnit)

Pengujian otomatis menggunakan database in-memory SQLite (`phpunit.xml`) agar tidak merusak data di `db_keuangan`:

```powershell
php artisan test
```

File pengujian yang tersedia:
- `tests/Feature/AuthAndUsersTest.php` — Login, logout, token, akun nonaktif, CRUD users, otorisasi role.
- `tests/Feature/CategoryTest.php` — CRUD kategori, filter, duplikasi, proteksi hapus kategori terpakai.
- `tests/Feature/TransactionTest.php` — Input pemasukan/pengeluaran, presisi `DECIMAL`, anti-manipulasi `user_id`, isolasi data karyawan, edit/hapus admin.
- `tests/Feature/TransactionProofTest.php` — Upload gambar JPG/PNG, penolakan non-gambar, akses file terotorisasi, proteksi IDOR `proof_id`.
- `tests/Feature/DashboardAndReportTest.php` — Perhitungan `bcmath` saldo, cakupan dashboard admin vs employee, laporan & filter tanggal.
- `tests/Feature/EndToEndFlowTest.php` — Alur lengkap dari login hingga penghapusan transaksi beserta file fisiknya.

### B. Pengujian Manual via Postman

1. Impor file [postman_collection.json](file:///c:/PROJECT/docs/backend/postman_collection.json) ke Postman.
2. Pastikan server Laravel (`php artisan serve`) dan MySQL XAMPP aktif.
3. Jalankan request **Auth → Login Admin** dan **Auth → Login Employee** untuk mengisi variabel koleksi `admin_token` dan `employee_token` secara otomatis (atau salin token dari response).
4. Daftar lengkap endpoint dan contoh payload dapat dilihat di [api-endpoints.md](file:///c:/PROJECT/docs/backend/api-endpoints.md).
