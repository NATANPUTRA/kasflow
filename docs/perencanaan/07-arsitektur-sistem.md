# 07. Perancangan Arsitektur Sistem

**Perusahaan:** PT Digital Mahadata Prima  
**Tahap:** Analisis dan Perencanaan Sistem

---

## 7.1 Gambaran Arsitektur Terpusat

Sistem menggunakan arsitektur **Client–Server Terpusat** berbasis **REST API**. Baik aplikasi Android (untuk Karyawan) maupun Website (untuk Admin) berperan sebagai *client* yang berkomunikasi dengan satu **Backend Laravel** dan satu **Database MySQL/MariaDB** yang sama.

### Diagram Teks Hubungan Sistem

```text
+-------------------------------+        +-------------------------------+
| Aplikasi Android Karyawan     |        | Website Admin                 |
| (Input transaksi & bukti foto)|        | (Monitor, kelola, & laporan)  |
+---------------+---------------+        +---------------+---------------+
                |                                        |
                | HTTP / HTTPS (JSON & Multipart)        | HTTP / HTTPS (JSON)
                +-------------------+--------------------+
                                    |
                                    v
                       +-------------------------+
                       |        REST API         |
                       | (Auth Sanctum & Routes) |
                       +------------+------------+
                                    |
                                    v
                       +-------------------------+
                       |     Backend Laravel     |
                       | (Controller, Validasi,  |
                       |  Policy, Service Logic) |
                       +-----+-------------+-----+
                             |             |
             Query Data      |             | Simpan & Baca File Fisik
                             v             v
                +----------------+   +--------------------+
                |    Database    |   |  Laravel Storage   |
                | MySQL/MariaDB  |   | (File Bukti Foto)  |
                +----------------+   +--------------------+
```

### Diagram Arsitektur (Mermaid)

```mermaid
flowchart TB
    AND["Aplikasi Android Karyawan"]
    WEB["Website Admin"]
    API["REST API Gateway Laravel - Sanctum & Middleware"]
    BE["Backend Laravel - Controller, Form Request, Policy, Resource"]
    DB[("Database MySQL / MariaDB")]
    STG[("Laravel Storage - Bukti Foto")]

    AND -->|"HTTPS JSON / Multipart + Bearer Token"| API
    WEB -->|"HTTPS JSON + Bearer Token"| API
    API --> BE
    BE -->|"Query SQL / Eloquent ORM"| DB
    BE -->|"Simpan & Streaming File Gambar"| STG
```

---

## 7.2 Proses Pertukaran Data

1. **Autentikasi Berbasis Token (Laravel Sanctum):**
   - Klien (Android atau Website) mengirim kredensial (`email` dan `password`) ke `POST /api/login`.
   - Backend memverifikasi kredensial terhadap tabel `users` (dengan verifikasi hash password).
   - Jika valid, backend menerbitkan *Personal Access Token* Sanctum dan mengembalikannya dalam format JSON.
   - Pada setiap permintaan berikutnya, klien wajib menyertakan header:
     - `Authorization: Bearer <token>`
     - `Accept: application/json`

2. **Pertukaran Data Teks dan Angka (JSON):**
   - Permintaan dan respons untuk data pengguna, kategori, transaksi, dashboard, serta laporan menggunakan format **JSON** melalui protokol HTTP/HTTPS.
   - Nominal uang dikirim dan dikembalikan secara konsisten sesuai tipe `DECIMAL(15, 2)` untuk menjaga ketepatan nilai.
   - Backend melakukan validasi input dan pengecekan otorisasi (*role* & kepemilikan data) sebelum membaca atau mengubah data di MySQL/MariaDB.

3. **Pertukaran Data Unggah Foto (`multipart/form-data`):**
   - Ketika karyawan mengunggah bukti foto dari kamera atau galeri Android, aplikasi mengirim request HTTP `POST` menggunakan tipe konten `multipart/form-data` ke `/api/transactions/{id}/proof`.
   - Backend memvalidasi format file (hanya gambar yang diizinkan) dan batas ukuran file.

---

## 7.3 Mekanisme Penyimpanan dan Keamanan Bukti Foto

Sesuai standar pengerjaan, **database tidak menyimpan file biner gambar (BLOB)**, melainkan memisahkan penyimpanan file fisik dan metadatanya:

1. **Penyimpanan Fisik (Laravel Storage):**
   - File gambar disimpan di disk penyimpanan Laravel (direkomendasikan disk lokal privat seperti `storage/app/private/proofs/YYYY/MM/` atau `storage/app/proofs/...`).
   - Nama file diubah menjadi nama acak unik (misalnya UUID/hash) agar tidak terjadi bentrok nama file dan mencegah *path traversal* atau eksekusi nama file berbahaya.

2. **Penyimpanan Metadata (Database `transaction_proofs`):**
   - Tabel `transaction_proofs` hanya menyimpan lokasi relatif file (`file_path`), nama file asli (`file_name`), tipe MIME (`mime_type`), ukuran file (`file_size`), relasi `transaction_id`, dan `uploaded_by`.

3. **Pengaksesan Bukti Foto oleh Admin & Karyawan:**
   - Karena bukti transaksi keuangan perusahaan bersifat sensitif, **disarankan file tidak ditaruh secara bebas di folder publik tanpa proteksi**.
   - Untuk melihat atau mengunduh foto bukti, Website Admin (maupun aplikasi Android untuk transaksi miliknya) mengakses endpoint terproteksi `GET /api/transactions/{id}/proof` dengan menyertakan *Bearer Token*.
   - Backend memeriksa hak akses pengguna terlebih dahulu, lalu membaca file dari Laravel Storage dan mengirimkannya sebagai *file response* gambar ke klien.
