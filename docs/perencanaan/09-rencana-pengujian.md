# 09. Rencana Pengujian Sistem (Testing Plan)

**Perusahaan:** PT Digital Mahadata Prima  
**Alat Pengujian API yang Direncanakan:** Postman (dan Automated Feature Test Laravel sebagai pelengkap di sisi backend)  
**Tahap:** Analisis dan Perencanaan Sistem

---

## 9.1 Tujuan Pengujian

Pengujian bertujuan untuk memastikan seluruh endpoint REST API, validasi input, aturan otorisasi peran (`admin` dan `employee`), perhitungan nominal `DECIMAL`, penyimpanan bukti foto di Laravel Storage, serta konsistensi data di database berjalan sesuai spesifikasi sebelum dihubungkan dengan aplikasi Android dan Website Admin.

---

## 9.2 Persiapan Lingkungan Uji Postman

1. **Environment Variables di Postman:**
   - `base_url`: URL backend lokal (mis. `http://localhost:8000/api`)
   - `admin_token`: Diisi otomatis setelah skenario login Admin berhasil
   - `employee_token`: Diisi otomatis setelah skenario login Karyawan berhasil
   - `transaction_id`: ID transaksi hasil pengujian `POST /api/transactions`
2. **Akun Uji Awal (Seeder):**
   - **1 akun `admin` aktif** untuk pengujian Website Admin.
   - **1 akun `employee` aktif** untuk pengujian Aplikasi Android karyawan (sesuai keputusan sementara menggunakan 1 akun karyawan terlebih dahulu).
   - Catatan pengujian isolasi multi-akun: Pada pengujian otomatis/Postman, dapat dibuat akun uji `employee` kedua sementara atau setelah fitur multi-akun digunakan untuk memverifikasi `TC-TRX-06` (isolasi kepemilikan data).
   - Minimal kategori awal untuk `income` dan `expense`.

---

## 9.3 Daftar Skenario Pengujian (Test Cases)

### A. Pengujian Authentication & Users

| ID Uji | Modul | Skenario Pengujian | Input / Kondisi | Hasil yang Diharapkan |
| :--- | :--- | :--- | :--- | :--- |
| `TC-AUTH-01` | Auth | Login Admin valid | Email & password admin benar | Status `200`, token Sanctum diterima, `role = admin` |
| `TC-AUTH-02` | Auth | Login Karyawan valid | Email & password karyawan benar | Status `200`, token Sanctum diterima, `role = employee` |
| `TC-AUTH-03` | Auth | Login password salah | Email benar, password salah | Status `401`, pesan error, tidak ada token diberikan |
| `TC-AUTH-04` | Auth | Akses endpoint terproteksi tanpa token | `GET /api/user` tanpa header `Authorization` | Status `401 Unauthorized` |
| `TC-AUTH-05` | Auth | Logout dan pakai ulang token lama | `POST /api/logout` lalu `GET /api/user` dengan token yang sama | Logout `200`; akses ulang mengembalikan `401` |
| `TC-USER-01` | Users | Admin membuat akun karyawan baru | `POST /api/users` pakai token admin | Status `201`, password tersimpan ter-hash di DB |
| `TC-USER-02` | Users | Karyawan mencoba mengakses daftar users | `GET /api/users` pakai token karyawan | Status `403 Forbidden` |

### B. Pengujian Categories

| ID Uji | Modul | Skenario Pengujian | Input / Kondisi | Hasil yang Diharapkan |
| :--- | :--- | :--- | :--- | :--- |
| `TC-CAT-01` | Categories | Admin menambah kategori pemasukan | `POST /api/categories` (`type: income`) | Status `201`, data tersimpan di tabel `categories` |
| `TC-CAT-02` | Categories | Karyawan mencoba membuat kategori | `POST /api/categories` pakai token karyawan | Status `403 Forbidden` |
| `TC-CAT-03` | Categories | Karyawan melihat daftar kategori | `GET /api/categories?type=expense` | Status `200`, hanya kategori `expense` yang muncul |
| `TC-CAT-04` | Categories | Menghapus kategori yang sudah dipakai transaksi | `DELETE /api/categories/{id}` yang berelasi | Ditolak (`409` / `422`) agar data transaksi historis aman |

### C. Pengujian Transactions

| ID Uji | Modul | Skenario Pengujian | Input / Kondisi | Hasil yang Diharapkan |
| :--- | :--- | :--- | :--- | :--- |
| `TC-TRX-01` | Transactions | Karyawan input pemasukan valid | `type: income`, kategori `income`, `amount: 1500000.50` | Status `201`, nominal tersimpan tepat sebagai `DECIMAL` |
| `TC-TRX-02` | Transactions | Karyawan input pengeluaran valid | `type: expense`, kategori `expense`, `amount: 75000.00` | Status `201`, transaksi tercatat dengan `user_id` penginput |
| `TC-TRX-03` | Transactions | Validasi mismatch jenis transaksi & kategori | `type: income` tetapi memakai `category_id` bertipe `expense` | Status `422`, ditolak dengan pesan validasi |
| `TC-TRX-04` | Transactions | Validasi nominal tidak valid | `amount: 0` atau `amount: -5000` | Status `422`, pesan kesalahan nominal |
| `TC-TRX-05` | Transactions | Admin memfilter transaksi | `GET /api/transactions?start_date=...&end_date=...&type=expense` | Status `200`, data sesuai kriteria filter |
| `TC-TRX-06` | Transactions | Karyawan A mencoba melihat transaksi Karyawan B | `GET /api/transactions/{id_milik_B}` pakai token A | Status `403 Forbidden` |

### D. Pengujian Proof Upload

| ID Uji | Modul | Skenario Pengujian | Input / Kondisi | Hasil yang Diharapkan |
| :--- | :--- | :--- | :--- | :--- |
| `TC-PRF-01` | Proof | Karyawan unggah bukti foto JPG/PNG valid | `POST /api/transactions/{id}/proof` dengan file `.jpg` | Status `201`, file ada di Laravel Storage, metadata di `transaction_proofs` |
| `TC-PRF-02` | Proof | Unggah file bukan gambar | File `.pdf` / `.exe` / `.txt` | Status `422`, file ditolak dan tidak disimpan |
| `TC-PRF-03` | Proof | Unggah melebihi batas ukuran | File gambar melebihi batas maksimal yang ditetapkan | Status `422`, pesan ukuran file terlalu besar |
| `TC-PRF-04` | Proof | Admin membuka bukti foto transaksi | `GET /api/transactions/{id}/proof` pakai token admin | Status `200`, gambar tampil dengan MIME type sesuai |
| `TC-PRF-05` | Proof | Akses foto tanpa token autentikasi | `GET /api/transactions/{id}/proof` tanpa token | Status `401 Unauthorized` |

### E. Pengujian Dashboard & Reports

| ID Uji | Modul | Skenario Pengujian | Input / Kondisi | Hasil yang Diharapkan |
| :--- | :--- | :--- | :--- | :--- |
| `TC-DSH-01` | Dashboard | Verifikasi akurasi perhitungan saldo | Beberapa transaksi pemasukan & pengeluaran sudah tercatat | `balance = total_income - total_expense` bernilai presisi |
| `TC-REP-01` | Reports | Admin menarik laporan periode tertentu | `GET /api/reports?start_date=2026-12-01&end_date=2026-12-31` | Status `200`, ringkasan dan daftar transaksi sesuai periode |
| `TC-REP-02` | Reports | Karyawan mencoba mengakses endpoint laporan admin | `GET /api/reports` pakai token karyawan | Status `403 Forbidden` |
| `TC-REP-03` | Reports | Rentang tanggal terbalik | `start_date` lebih besar daripada `end_date` | Status `422`, ditolak dengan pesan validasi tanggal |
