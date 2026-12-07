# 08. Rancangan Endpoint REST API

**Perusahaan:** PT Digital Mahadata Prima  
**Tahap:** Analisis dan Perencanaan Sistem (Dokumentasi Rancangan — Belum Diimplementasikan)

---

## 8.1 Konvensi Umum API

1. **Base URL (Asumsi Pengembangan Lokal):** `http://localhost:8000/api`
2. **Header Wajib (Endpoint Terproteksi):**
   - `Accept: application/json`
   - `Authorization: Bearer <token_sanctum>`
   - `Content-Type: application/json` (atau `multipart/form-data` khusus upload bukti foto)
3. **Format JSON Konsisten:**
   - Sukses:
     ```json
     {
       "success": true,
       "message": "Pesan keberhasilan.",
       "data": {}
     }
     ```
   - Gagal Validasi (`422 Unprocessable Entity`):
     ```json
     {
       "success": false,
       "message": "Data yang dikirim tidak valid.",
       "errors": {
         "field": ["Pesan kesalahan validasi."]
       }
     }
     ```
   - Tidak Terautentikasi (`401 Unauthorized`) / Dilarang (`403 Forbidden`):
     ```json
     {
       "success": false,
       "message": "Akses ditolak atau token tidak valid."
     }
     ```

---

## 8.2 Modul Authentication

### 1. Login Pengguna
- **HTTP Method:** `POST`
- **URL:** `/api/login`
- **Fungsi:** Memverifikasi email dan password pengguna serta menerbitkan token autentikasi Laravel Sanctum.
- **Hak Akses:** Publik (tanpa token).
- **Contoh Request:**
  ```json
  {
    "email": "karyawan@digitalmahadata.co.id",
    "password": "password123",
    "device_name": "android-karyawan"
  }
  ```
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Login berhasil.",
    "data": {
      "token": "1|xYzAbCdEfGhIjKlMnOpQrStUvWxYz",
      "token_type": "Bearer",
      "user": {
        "id": 2,
        "name": "Budi Santoso",
        "email": "karyawan@digitalmahadata.co.id",
        "role": "employee",
        "is_active": true
      }
    }
  }
  ```

### 2. Logout Pengguna
- **HTTP Method:** `POST`
- **URL:** `/api/logout`
- **Fungsi:** Mencabut/menghapus token akses yang sedang digunakan.
- **Hak Akses:** Terautentikasi (`admin`, `employee`).
- **Contoh Request:** Header `Authorization: Bearer <token>` (body kosong).
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Logout berhasil."
  }
  ```

### 3. Informasi Pengguna Aktif
- **HTTP Method:** `GET`
- **URL:** `/api/user`
- **Fungsi:** Mengambil profil pengguna yang sedang login berdasarkan token.
- **Hak Akses:** Terautentikasi (`admin`, `employee`).
- **Contoh Request:** Header `Authorization: Bearer <token>`.
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Data pengguna aktif berhasil diambil.",
    "data": {
      "id": 2,
      "name": "Budi Santoso",
      "email": "karyawan@digitalmahadata.co.id",
      "role": "employee",
      "is_active": true
    }
  }
  ```

---

## 8.3 Modul Users (Pengelolaan Pengguna & Role)

> **Catatan:** Modul ini diperlukan agar Admin dapat mengelola akun uji maupun menambah akun karyawan/admin di masa depan.

### 1. Daftar Pengguna
- **HTTP Method:** `GET`
- **URL:** `/api/users`
- **Fungsi:** Menampilkan daftar pengguna (mendukung filter `?role=employee` atau `?is_active=1`).
- **Hak Akses:** Khusus `admin`.
- **Contoh Request:** `GET /api/users?role=employee` dengan `Authorization: Bearer <token_admin>`.
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Daftar pengguna berhasil diambil.",
    "data": [
      {
        "id": 1,
        "name": "Admin Keuangan",
        "email": "admin@digitalmahadata.co.id",
        "role": "admin",
        "is_active": true,
        "created_at": "2026-12-01T09:00:00Z"
      },
      {
        "id": 2,
        "name": "Budi Santoso",
        "email": "karyawan@digitalmahadata.co.id",
        "role": "employee",
        "is_active": true,
        "created_at": "2026-12-01T09:05:00Z"
      }
    ]
  }
  ```

### 2. Tambah Pengguna Baru
- **HTTP Method:** `POST`
- **URL:** `/api/users`
- **Fungsi:** Membuat akun pengguna baru (password di-hash oleh backend).
- **Hak Akses:** Khusus `admin`.
- **Contoh Request:**
  ```json
  {
    "name": "Siti Aminah",
    "email": "siti@digitalmahadata.co.id",
    "password": "PasswordKuat123",
    "password_confirmation": "PasswordKuat123",
    "role": "employee",
    "is_active": true
  }
  ```
- **Contoh Response JSON (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Pengguna berhasil dibuat.",
    "data": {
      "id": 3,
      "name": "Siti Aminah",
      "email": "siti@digitalmahadata.co.id",
      "role": "employee",
      "is_active": true
    }
  }
  ```

### 3. Detail & Pembaruan Pengguna
- **HTTP Method:** `GET` `/api/users/{id}` dan `PUT`/`PATCH` `/api/users/{id}`
- **Fungsi:** Melihat detail akun atau mengubah nama, role, password, maupun status aktif (`is_active`).
- **Hak Akses:** Khusus `admin`.
- **Contoh Request (`PATCH /api/users/3`):**
  ```json
  {
    "name": "Siti Aminah",
    "role": "employee",
    "is_active": false
  }
  ```
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Data pengguna berhasil diperbarui.",
    "data": {
      "id": 3,
      "name": "Siti Aminah",
      "email": "siti@digitalmahadata.co.id",
      "role": "employee",
      "is_active": false
    }
  }
  ```

### 4. Hapus Pengguna
- **HTTP Method:** `DELETE`
- **URL:** `/api/users/{id}`
- **Fungsi:** Menghapus akun pengguna yang belum memiliki transaksi (jika sudah memiliki transaksi, disarankan ditolak dan diarahkan menonaktifkan `is_active = false`).
- **Hak Akses:** Khusus `admin`.
- **Contoh Request:** Header `Authorization: Bearer <token_admin>`.
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Pengguna berhasil dihapus."
  }
  ```

---

## 8.4 Modul Categories

### 1. Daftar Kategori
- **HTTP Method:** `GET`
- **URL:** `/api/categories`
- **Fungsi:** Mengambil daftar kategori pemasukan/pengeluaran (mendukung filter `?type=income` atau `?type=expense` serta `?is_active=1`).
- **Hak Akses:** Terautentikasi (`admin`, `employee`).
- **Contoh Request:** `GET /api/categories?type=expense`.
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Daftar kategori berhasil diambil.",
    "data": [
      {
        "id": 3,
        "name": "Operasional Kantor",
        "type": "expense",
        "description": "Biaya alat tulis, listrik, dan kebutuhan kantor",
        "is_active": true
      },
      {
        "id": 4,
        "name": "Transportasi",
        "type": "expense",
        "description": "Biaya BBM, tol, dan perjalanan dinas",
        "is_active": true
      }
    ]
  }
  ```

### 2. Detail Kategori
- **HTTP Method:** `GET`
- **URL:** `/api/categories/{id}`
- **Fungsi:** Mengambil detail satu kategori.
- **Hak Akses:** Terautentikasi (`admin`, `employee`).
- **Contoh Request:** `GET /api/categories/3`.
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Detail kategori berhasil diambil.",
    "data": {
      "id": 3,
      "name": "Operasional Kantor",
      "type": "expense",
      "description": "Biaya alat tulis, listrik, dan kebutuhan kantor",
      "is_active": true
    }
  }
  ```

### 3. Tambah Kategori
- **HTTP Method:** `POST`
- **URL:** `/api/categories`
- **Fungsi:** Menambahkan kategori pemasukan atau pengeluaran baru.
- **Hak Akses:** Khusus `admin`.
- **Contoh Request:**
  ```json
  {
    "name": "Pembayaran Proyek",
    "type": "income",
    "description": "Pemasukan dari pelunasan proyek klien",
    "is_active": true
  }
  ```
- **Contoh Response JSON (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Kategori berhasil ditambahkan.",
    "data": {
      "id": 5,
      "name": "Pembayaran Proyek",
      "type": "income",
      "description": "Pemasukan dari pelunasan proyek klien",
      "is_active": true
    }
  }
  ```

### 4. Ubah Kategori
- **HTTP Method:** `PUT` / `PATCH`
- **URL:** `/api/categories/{id}`
- **Fungsi:** Memperbarui nama, jenis, deskripsi, atau status aktif kategori.
- **Hak Akses:** Khusus `admin`.
- **Contoh Request:**
  ```json
  {
    "name": "Pembayaran Proyek IT",
    "type": "income",
    "description": "Pemasukan termin atau pelunasan proyek IT",
    "is_active": true
  }
  ```
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Kategori berhasil diperbarui.",
    "data": {
      "id": 5,
      "name": "Pembayaran Proyek IT",
      "type": "income",
      "description": "Pemasukan termin atau pelunasan proyek IT",
      "is_active": true
    }
  }
  ```

### 5. Hapus Kategori
- **HTTP Method:** `DELETE`
- **URL:** `/api/categories/{id}`
- **Fungsi:** Menghapus kategori (ditolak dengan pesan jelas jika sudah digunakan pada transaksi).
- **Hak Akses:** Khusus `admin`.
- **Contoh Request:** `DELETE /api/categories/5`.
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Kategori berhasil dihapus."
  }
  ```

---

## 8.5 Modul Transactions

### 1. Daftar Transaksi (dengan Filter & Paginasi)
- **HTTP Method:** `GET`
- **URL:** `/api/transactions`
- **Fungsi:** Menampilkan daftar transaksi dengan dukungan filter tanggal (`start_date`, `end_date`), kategori (`category_id`), dan jenis transaksi (`type`: `income`/`expense`), serta paginasi.
- **Hak Akses:**
  - `admin`: Melihat seluruh transaksi dari semua pengguna.
  - `employee`: Melihat riwayat transaksi milik akunnya sendiri (pada tahap awal 1 akun karyawan, menampilkan transaksi dari akun tersebut; saat multi-akun aktif nanti, otomatis terisolasi per akun).
- **Contoh Request:** `GET /api/transactions?start_date=2026-12-01&end_date=2026-12-31&type=expense&category_id=3`
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Daftar transaksi berhasil diambil.",
    "data": [
      {
        "id": 10,
        "type": "expense",
        "amount": "250000.00",
        "description": "Pembelian kertas A4 dan tinta printer",
        "transaction_date": "2026-12-02",
        "category": {
          "id": 3,
          "name": "Operasional Kantor",
          "type": "expense"
        },
        "user": {
          "id": 2,
          "name": "Budi Santoso"
        },
        "proofs_count": 1,
        "created_at": "2026-12-02T10:20:00Z"
      }
    ],
    "meta": {
      "current_page": 1,
      "per_page": 15,
      "total": 1
    }
  }
  ```

### 2. Tambah Transaksi (Pemasukan / Pengeluaran)
- **HTTP Method:** `POST`
- **URL:** `/api/transactions`
- **Fungsi:** Mencatat transaksi pemasukan (`income`) atau pengeluaran (`expense`) baru.
- **Hak Akses:** Terautentikasi (`employee`, `admin`).
- **Contoh Request:**
  ```json
  {
    "category_id": 3,
    "type": "expense",
    "amount": "250000.00",
    "description": "Pembelian kertas A4 dan tinta printer",
    "transaction_date": "2026-12-02"
  }
  ```
- **Contoh Response JSON (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Transaksi berhasil dicatat.",
    "data": {
      "id": 10,
      "user_id": 2,
      "category_id": 3,
      "type": "expense",
      "amount": "250000.00",
      "description": "Pembelian kertas A4 dan tinta printer",
      "transaction_date": "2026-12-02",
      "created_at": "2026-12-02T10:20:00Z"
    }
  }
  ```

### 3. Detail Transaksi
- **HTTP Method:** `GET`
- **URL:** `/api/transactions/{id}`
- **Fungsi:** Menampilkan detail lengkap transaksi beserta info kategori, penginput, dan daftar metadata bukti foto.
- **Hak Akses:** `admin` (semua transaksi) dan `employee` (hanya transaksi miliknya sendiri).
- **Contoh Request:** `GET /api/transactions/10`.
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Detail transaksi berhasil diambil.",
    "data": {
      "id": 10,
      "type": "expense",
      "amount": "250000.00",
      "description": "Pembelian kertas A4 dan tinta printer",
      "transaction_date": "2026-12-02",
      "category": {
        "id": 3,
        "name": "Operasional Kantor",
        "type": "expense"
      },
      "user": {
        "id": 2,
        "name": "Budi Santoso"
      },
      "proofs": [
        {
          "id": 5,
          "file_name": "nota-atk.jpg",
          "mime_type": "image/jpeg",
          "file_size": 345120,
          "proof_url": "/api/transactions/10/proof?proof_id=5",
          "created_at": "2026-12-02T10:21:00Z"
        }
      ],
      "created_at": "2026-12-02T10:20:00Z",
      "updated_at": "2026-12-02T10:20:00Z"
    }
  }
  ```

### 4. Ubah Transaksi
- **HTTP Method:** `PUT` / `PATCH`
- **URL:** `/api/transactions/{id}`
- **Fungsi:** Memperbarui data transaksi.
- **Hak Akses:** `admin` (semua transaksi). Untuk `employee` **menunggu konfirmasi pembimbing** apakah diizinkan mengubah transaksinya sendiri atau tidak.
- **Contoh Request:**
  ```json
  {
    "category_id": 3,
    "type": "expense",
    "amount": "275000.00",
    "description": "Pembelian kertas A4, tinta printer, dan map",
    "transaction_date": "2026-12-02"
  }
  ```
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Transaksi berhasil diperbarui.",
    "data": {
      "id": 10,
      "type": "expense",
      "amount": "275000.00",
      "description": "Pembelian kertas A4, tinta printer, dan map",
      "transaction_date": "2026-12-02"
    }
  }
  ```

### 5. Hapus Transaksi
- **HTTP Method:** `DELETE`
- **URL:** `/api/transactions/{id}`
- **Fungsi:** Menghapus transaksi beserta file bukti foto terkait di storage.
- **Hak Akses:** `admin` (semua transaksi). Untuk `employee` **menunggu konfirmasi pembimbing**.
- **Contoh Request:** `DELETE /api/transactions/10`.
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Transaksi berhasil dihapus."
  }
  ```

---

## 8.6 Modul Proof Upload (Bukti Foto Transaksi)

### 1. Unggah Bukti Foto Transaksi
- **HTTP Method:** `POST`
- **URL:** `/api/transactions/{id}/proof`
- **Fungsi:** Mengunggah file gambar bukti transaksi ke Laravel Storage dan menyimpan metadata ke `transaction_proofs`.
- **Hak Akses:** `employee` (pemilik transaksi) dan `admin`.
- **Catatan Desain:** Aturan apakah endpoint ini mengizinkan banyak foto per transaksi atau hanya 1 foto akan mengikuti keputusan pembimbing.
- **Contoh Request (`multipart/form-data`):**
  - Header: `Authorization: Bearer <token>`, `Accept: application/json`
  - Form-data field: `proof` = `<file gambar .jpg/.jpeg/.png>`
- **Contoh Response JSON (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Bukti foto transaksi berhasil diunggah.",
    "data": {
      "id": 5,
      "transaction_id": 10,
      "file_name": "nota-atk.jpg",
      "mime_type": "image/jpeg",
      "file_size": 345120,
      "proof_url": "/api/transactions/10/proof?proof_id=5",
      "created_at": "2026-12-02T10:21:00Z"
    }
  }
  ```

### 2. Tampilkan / Unduh Bukti Foto Transaksi
- **HTTP Method:** `GET`
- **URL:** `/api/transactions/{id}/proof` (mendukung parameter opsional `?proof_id={proofId}` jika bukti lebih dari satu)
- **Fungsi:** Mengambil dan menampilkan file foto bukti transaksi secara aman dari Laravel Storage.
- **Hak Akses:** `admin` (semua transaksi) dan `employee` (hanya transaksi miliknya).
- **Contoh Request:** `GET /api/transactions/10/proof` dengan `Authorization: Bearer <token>`.
- **Contoh Response:**
  - Jika berhasil (`200 OK`): Mengembalikan stream file gambar dengan header `Content-Type: image/jpeg` (atau `image/png`) untuk ditampilkan langsung di Website Admin / Aplikasi Android.
  - Jika transaksi belum memiliki bukti (`404 Not Found`):
    ```json
    {
      "success": false,
      "message": "Bukti foto untuk transaksi ini belum tersedia."
    }
    ```

---

## 8.7 Modul Dashboard

### 1. Ringkasan Dashboard
- **HTTP Method:** `GET`
- **URL:** `/api/dashboard`
- **Fungsi:** Mengembalikan ringkasan total pemasukan, total pengeluaran, saldo (`total_income - total_expense`), serta jumlah transaksi. Mendukung filter periode opsional `?start_date=...&end_date=...`.
- **Hak Akses:** Terautentikasi (`admin`, `employee`).
  - `admin`: Menghitung seluruh transaksi perusahaan.
  - `employee`: Menampilkan ringkasan sederhana (cakupan milik pribadi vs keseluruhan menunggu konfirmasi pembimbing).
- **Contoh Request:** `GET /api/dashboard?start_date=2026-12-01&end_date=2026-12-31`.
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Ringkasan dashboard berhasil diambil.",
    "data": {
      "period": {
        "start_date": "2026-12-01",
        "end_date": "2026-12-31"
      },
      "total_income": "15000000.00",
      "total_expense": "4250000.00",
      "balance": "10750000.00",
      "total_transactions": 18
    }
  }
  ```

---

## 8.8 Modul Reports (Laporan Keuangan)

### 1. Laporan Transaksi Berdasarkan Periode
- **HTTP Method:** `GET`
- **URL:** `/api/reports`
- **Fungsi:** Menghasilkan laporan keuangan terstruktur untuk Admin berdasarkan rentang tanggal (`start_date`, `end_date`) serta filter opsional `category_id` dan `type`.
- **Hak Akses:** Khusus `admin`.
- **Contoh Request:** `GET /api/reports?start_date=2026-12-01&end_date=2026-12-31&type=expense`
- **Contoh Response JSON (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Laporan transaksi berhasil dibuat.",
    "data": {
      "filters": {
        "start_date": "2026-12-01",
        "end_date": "2026-12-31",
        "type": "expense",
        "category_id": null
      },
      "summary": {
        "total_income": "0.00",
        "total_expense": "4250000.00",
        "balance": "-4250000.00",
        "transaction_count": 7
      },
      "transactions": [
        {
          "id": 10,
          "transaction_date": "2026-12-02",
          "type": "expense",
          "category_name": "Operasional Kantor",
          "user_name": "Budi Santoso",
          "amount": "250000.00",
          "description": "Pembelian kertas A4 dan tinta printer",
          "has_proof": true
        }
      ]
    }
  }
  ```
