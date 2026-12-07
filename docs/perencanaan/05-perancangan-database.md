# 05. Perancangan Database

**Perusahaan:** PT Digital Mahadata Prima  
**DBMS yang Direncanakan:** MySQL / MariaDB  
**Tahap:** Analisis dan Perencanaan Sistem

---

## 5.1 Daftar Tabel Utama

Sesuai rancangan awal sistem, database terdiri atas **4 tabel inti**:

1. `users` — Menyimpan data akun pengguna (Admin dan Karyawan) beserta perannya.
2. `categories` — Menyimpan daftar kategori transaksi pemasukan dan pengeluaran.
3. `transactions` — Menyimpan seluruh catatan transaksi pemasukan dan pengeluaran.
4. `transaction_proofs` — Menyimpan lokasi file dan metadata bukti foto transaksi (bukan menyimpan file biner gambar di database).

> **Catatan Teknis Laravel Sanctum:** Saat implementasi nanti, package `laravel/sanctum` menggunakan satu tabel bawaan framework bernama `personal_access_tokens` untuk menyimpan token autentikasi API. Tabel tersebut merupakan tabel standar bawaan Sanctum, bukan tabel entitas bisnis tambahan.

---

## 5.2 Spesifikasi Detail Setiap Tabel

### 1. Tabel `users`
**Fungsi:** Menyimpan data identitas akun pengguna yang dapat mengakses aplikasi Android (karyawan) maupun website (admin), termasuk peran (`role`) dan status aktif akun.

| Nama Kolom | Tipe Data Disarankan | Keterangan / Constraint | Fungsi |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY`, `AUTO_INCREMENT` | Identitas unik pengguna |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nama lengkap pengguna |
| `email` | `VARCHAR(150)` | `NOT NULL`, `UNIQUE` | Email unik untuk login |
| `password` | `VARCHAR(255)` | `NOT NULL` | Password terenkripsi (*hash*), bukan teks biasa |
| `role` | `ENUM('admin', 'employee')` | `NOT NULL`, `DEFAULT 'employee'` | Penentu hak akses pengguna |
| `is_active` | `BOOLEAN` (`TINYINT(1)`) | `NOT NULL`, `DEFAULT 1` | Menandai akun aktif/nonaktif tanpa menghapus riwayat transaksi |
| `created_at` | `TIMESTAMP` | `NULLABLE` | Waktu pembuatan akun |
| `updated_at` | `TIMESTAMP` | `NULLABLE` | Waktu pembaruan data akun |

---

### 2. Tabel `categories`
**Fungsi:** Menyimpan daftar kategori transaksi yang dipisahkan menurut jenis transaksi (`income` atau `expense`) agar pencatatan dan pelaporan terkelompok dengan rapi.

| Nama Kolom | Tipe Data Disarankan | Keterangan / Constraint | Fungsi |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY`, `AUTO_INCREMENT` | Identitas unik kategori |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nama kategori (mis. Penjualan, Operasional, Transportasi) |
| `type` | `ENUM('income', 'expense')` | `NOT NULL` | Jenis kategori: pemasukan atau pengeluaran |
| `description` | `TEXT` | `NULLABLE` | Penjelasan opsional mengenai penggunaan kategori |
| `is_active` | `BOOLEAN` (`TINYINT(1)`) | `NOT NULL`, `DEFAULT 1` | Menandai apakah kategori masih aktif dipilih pada form |
| `created_at` | `TIMESTAMP` | `NULLABLE` | Waktu pembuatan kategori |
| `updated_at` | `TIMESTAMP` | `NULLABLE` | Waktu pembaruan kategori |

> **Saran Index:** Kombinasi `(name, type)` dapat diberi `UNIQUE` index agar tidak ada nama kategori ganda pada jenis yang sama.

---

### 3. Tabel `transactions`
**Fungsi:** Menyimpan seluruh data pencatatan transaksi pemasukan dan pengeluaran perusahaan.

| Nama Kolom | Tipe Data Disarankan | Keterangan / Constraint | Fungsi |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY`, `AUTO_INCREMENT` | Identitas unik transaksi |
| `user_id` | `BIGINT UNSIGNED` | `NOT NULL`, `FOREIGN KEY` -> `users(id)` (`ON DELETE RESTRICT`) | Pencatat / pemilik transaksi |
| `category_id` | `BIGINT UNSIGNED` | `NOT NULL`, `FOREIGN KEY` -> `categories(id)` (`ON DELETE RESTRICT`) | Kategori transaksi terkait |
| `type` | `ENUM('income', 'expense')` | `NOT NULL` | Jenis transaksi (`income` / `expense`) |
| `amount` | `DECIMAL(15, 2)` | `NOT NULL` | Nominal uang transaksi (presisi hingga triliunan dengan 2 desimal) |
| `description` | `TEXT` | `NOT NULL` | Keterangan atau uraian transaksi |
| `transaction_date` | `DATE` | `NOT NULL` | Tanggal terjadinya transaksi |
| `created_at` | `TIMESTAMP` | `NULLABLE` | Waktu data dicatat ke server |
| `updated_at` | `TIMESTAMP` | `NULLABLE` | Waktu pembaruan data transaksi |

> **Alasan Pemilihan `DECIMAL(15, 2)`:** Tipe data `DECIMAL` menyimpan nilai uang secara eksak tanpa kesalahan pembulatan seperti pada `FLOAT` atau `DOUBLE`. Ukuran `(15, 2)` mendukung nominal hingga `9.999.999.999.999,99`, yang sangat memadai untuk transaksi Rupiah perusahaan.  
> **Saran Index:** Tambahkan index pada `transaction_date`, `type`, `category_id`, dan `user_id` untuk mempercepat proses filter dan pembuatan laporan.

---

### 4. Tabel `transaction_proofs`
**Fungsi:** Menyimpan lokasi file (*path*) dan metadata bukti foto transaksi yang file fisiknya disimpan di Laravel Storage.

| Nama Kolom | Tipe Data Disarankan | Keterangan / Constraint | Fungsi |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PRIMARY KEY`, `AUTO_INCREMENT` | Identitas unik bukti foto |
| `transaction_id` | `BIGINT UNSIGNED` | `NOT NULL`, `FOREIGN KEY` -> `transactions(id)` (`ON DELETE CASCADE`) | Transaksi yang memiliki bukti foto |
| `uploaded_by` | `BIGINT UNSIGNED` | `NOT NULL`, `FOREIGN KEY` -> `users(id)` (`ON DELETE RESTRICT`) | Pengguna yang mengunggah bukti foto |
| `file_path` | `VARCHAR(255)` | `NOT NULL` | Lokasi relatif file pada Laravel Storage (mis. `proofs/2026/12/abc123.jpg`) |
| `file_name` | `VARCHAR(255)` | `NOT NULL` | Nama file asli atau nama file tampilan |
| `mime_type` | `VARCHAR(100)` | `NOT NULL` | Tipe MIME file (mis. `image/jpeg`, `image/png`) |
| `file_size` | `BIGINT UNSIGNED` | `NOT NULL` | Ukuran file dalam satuan *byte* |
| `created_at` | `TIMESTAMP` | `NULLABLE` | Waktu foto diunggah |
| `updated_at` | `TIMESTAMP` | `NULLABLE` | Waktu pembaruan metadata bukti |

> **Catatan Konfirmasi Pembimbing:** Secara struktur, relasi `transactions` ke `transaction_proofs` bersifat **One-to-Many** (1 transaksi bisa memiliki 1 atau lebih foto bukti). Apabila pembimbing memutuskan bahwa **1 transaksi hanya boleh memiliki maksimal 1 bukti foto**, aturan tersebut dapat diterapkan dengan menambahkan constraint `UNIQUE` pada kolom `transaction_id` dan validasi di backend.

---

## 5.3 Ringkasan Relasi Antartabel

1. **`users` ke `transactions` (One-to-Many / `1:N`):**  
   Satu pengguna dapat mencatat banyak transaksi, sedangkan setiap transaksi dicatat oleh satu pengguna (`transactions.user_id`).
2. **`categories` ke `transactions` (One-to-Many / `1:N`):**  
   Satu kategori dapat digunakan pada banyak transaksi, sedangkan setiap transaksi hanya merujuk pada satu kategori (`transactions.category_id`).
3. **`transactions` ke `transaction_proofs` (One-to-Many / `1:N`, atau `1:1` jika dibatasi):**  
   Satu transaksi dapat memiliki satu atau beberapa catatan metadata bukti foto (`transaction_proofs.transaction_id`).
4. **`users` ke `transaction_proofs` (One-to-Many / `1:N`):**  
   Satu pengguna dapat mengunggah banyak bukti foto (`transaction_proofs.uploaded_by`), yang berfungsi sebagai jejak audit pengunggah bukti.
