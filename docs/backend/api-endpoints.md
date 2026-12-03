# Daftar Endpoint REST API & Contoh Request/Response

**Base URL Lokal:** `http://localhost:8000/api`

**Header Wajib Endpoint Terproteksi:**
- `Accept: application/json`
- `Authorization: Bearer <token_sanctum>`
- `Content-Type: application/json` *(atau `multipart/form-data` khusus endpoint upload foto)*

---

## Ringkasan Daftar Endpoint

| Modul | Method | Endpoint | Hak Akses |
| :--- | :--- | :--- | :--- |
| Auth | `POST` | `/api/login` | Publik |
| Auth | `POST` | `/api/logout` | `admin`, `employee` |
| Auth | `GET` | `/api/user` | `admin`, `employee` |
| Users | `GET` | `/api/users` | `admin` |
| Users | `POST` | `/api/users` | `admin` |
| Users | `GET` | `/api/users/{user}` | `admin` |
| Users | `PUT` / `PATCH` | `/api/users/{user}` | `admin` |
| Users | `DELETE` | `/api/users/{user}` | `admin` |
| Categories | `GET` | `/api/categories` | `admin`, `employee` |
| Categories | `GET` | `/api/categories/{category}` | `admin`, `employee` |
| Categories | `POST` | `/api/categories` | `admin` |
| Categories | `PUT` / `PATCH` | `/api/categories/{category}` | `admin` |
| Categories | `DELETE` | `/api/categories/{category}` | `admin` |
| Transactions | `GET` | `/api/transactions` | `admin` (semua), `employee` (milik sendiri) |
| Transactions | `POST` | `/api/transactions` | `admin`, `employee` |
| Transactions | `GET` | `/api/transactions/{transaction}` | `admin` (semua), `employee` (milik sendiri) |
| Transactions | `PUT` / `PATCH` | `/api/transactions/{transaction}` | `admin` |
| Transactions | `DELETE` | `/api/transactions/{transaction}` | `admin` |
| Proof | `POST` | `/api/transactions/{transaction}/proof` | `admin` / `employee` pemilik transaksi |
| Proof | `GET` | `/api/transactions/{transaction}/proof` | `admin` / `employee` pemilik transaksi |
| Dashboard | `GET` | `/api/dashboard` | `admin` (perusahaan), `employee` (milik sendiri) |
| Reports | `GET` | `/api/reports` | `admin` |

---

## 1. Authentication

### `POST /api/login`
**Request:**
```json
{
  "email": "testuser@example.com",
  "password": "password123",
  "device_name": "android-karyawan"
}
```
**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Login berhasil.",
  "data": {
    "token": "1|abcdefghijklmnopqrstuvwxyz",
    "token_type": "Bearer",
    "user": {
      "id": 2,
      "name": "Budi Santoso",
      "email": "testuser@example.com",
      "role": "employee",
      "is_active": true,
      "created_at": "2026-12-02T05:00:00Z"
    }
  }
}
```

### `GET /api/user`
**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data pengguna aktif berhasil diambil.",
  "data": {
    "id": 2,
    "name": "Budi Santoso",
    "email": "testuser@example.com",
    "role": "employee",
    "is_active": true,
    "created_at": "2026-12-02T05:00:00Z"
  }
}
```

### `POST /api/logout`
**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Logout berhasil."
}
```

---

## 2. Users (Khusus Admin)

### `GET /api/users?role=employee&is_active=1`
**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar pengguna berhasil diambil.",
  "data": [
    {
      "id": 2,
      "name": "Budi Santoso",
      "email": "testuser@example.com",
      "role": "employee",
      "is_active": true,
      "created_at": "2026-12-02T05:00:00Z"
    }
  ]
}
```

### `POST /api/users`
**Request:**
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
**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Pengguna berhasil dibuat.",
  "data": {
    "id": 3,
    "name": "Siti Aminah",
    "email": "siti@digitalmahadata.co.id",
    "role": "employee",
    "is_active": true,
    "created_at": "2026-12-02T05:25:00Z"
  }
}
```

### `PATCH /api/users/{id}`
**Request:**
```json
{
  "is_active": false
}
```

### `DELETE /api/users/{id}`
Menolak penghapusan (`409 Conflict`) jika pengguna sudah memiliki transaksi atau bukti foto.

---

## 3. Categories

### `GET /api/categories?type=expense&is_active=1`
**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar kategori berhasil diambil.",
  "data": [
    {
      "id": 4,
      "name": "Operasional Kantor",
      "type": "expense",
      "description": "Biaya alat tulis, listrik, internet, dan kebutuhan kantor",
      "is_active": true
    }
  ]
}
```

### `POST /api/categories` (Admin)
**Request:**
```json
{
  "name": "Konsultan IT",
  "type": "income",
  "description": "Pemasukan jasa konsultasi sistem",
  "is_active": true
}
```
**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Kategori berhasil ditambahkan.",
  "data": {
    "id": 8,
    "name": "Konsultan IT",
    "type": "income",
    "description": "Pemasukan jasa konsultasi sistem",
    "is_active": true
  }
}
```

### `DELETE /api/categories/{id}` (Admin)
Menolak penghapusan (`409 Conflict`) jika kategori sudah dipakai oleh transaksi.

---

## 4. Transactions

### `POST /api/transactions`
**Request:**
```json
{
  "category_id": 4,
  "type": "expense",
  "amount": "250000.00",
  "description": "Pembelian kertas A4 dan tinta printer",
  "transaction_date": "2026-12-02"
}
```
**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Transaksi berhasil dicatat.",
  "data": {
    "id": 1,
    "user_id": 2,
    "category_id": 4,
    "type": "expense",
    "amount": "250000.00",
    "description": "Pembelian kertas A4 dan tinta printer",
    "transaction_date": "2026-12-02",
    "created_at": "2026-12-02T05:30:00Z",
    "updated_at": "2026-12-02T05:30:00Z"
  }
}
```

### `GET /api/transactions?start_date=2026-12-01&end_date=2026-12-31&type=expense&per_page=15`
**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar transaksi berhasil diambil.",
  "data": [
    {
      "id": 1,
      "user_id": 2,
      "category_id": 4,
      "type": "expense",
      "amount": "250000.00",
      "description": "Pembelian kertas A4 dan tinta printer",
      "transaction_date": "2026-12-02",
      "category": {
        "id": 4,
        "name": "Operasional Kantor",
        "type": "expense"
      },
      "user": {
        "id": 2,
        "name": "Budi Santoso"
      },
      "proofs_count": 1,
      "created_at": "2026-12-02T05:30:00Z",
      "updated_at": "2026-12-02T05:30:00Z"
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 15,
    "total": 1,
    "last_page": 1
  }
}
```

### `GET /api/transactions/{id}`
Menyertakan array `proofs` dengan URL pengaksesan bukti foto (`/api/transactions/{id}/proof?proof_id={proofId}`).

---

## 5. Proof Upload

### `POST /api/transactions/{id}/proof`
- **Content-Type:** `multipart/form-data`
- **Field:** `proof` (file gambar `.jpg`, `.jpeg`, atau `.png`)

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Bukti foto transaksi berhasil diunggah.",
  "data": {
    "id": 1,
    "transaction_id": 1,
    "file_name": "nota-atk.jpg",
    "mime_type": "image/jpeg",
    "file_size": 345120,
    "proof_url": "/api/transactions/1/proof?proof_id=1",
    "created_at": "2026-12-02T05:31:00Z"
  }
}
```

### `GET /api/transactions/{id}/proof` (opsional `?proof_id={proofId}`)
- **Response `200 OK`:** Stream biner file gambar dengan `Content-Type` sesuai gambar.
- **Response `404 Not Found`:** `{"success": false, "message": "Bukti foto untuk transaksi ini belum tersedia."}`

---

## 6. Dashboard

### `GET /api/dashboard?start_date=2026-12-01&end_date=2026-12-31`
- `admin`: menghitung seluruh transaksi perusahaan.
- `employee`: menghitung hanya transaksi milik akunnya sendiri.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Ringkasan dashboard berhasil diambil.",
  "data": {
    "period": {
      "start_date": "2026-12-01",
      "end_date": "2026-12-31"
    },
    "total_income": "5000000.00",
    "total_expense": "250000.00",
    "balance": "4750000.00",
    "total_transactions": 2
  }
}
```

---

## 7. Reports (Khusus Admin)

### `GET /api/reports?start_date=2026-12-01&end_date=2026-12-31&type=expense`
**Response `200 OK`:**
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
      "total_expense": "250000.00",
      "balance": "-250000.00",
      "transaction_count": 1
    },
    "transactions": [
      {
        "id": 1,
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

---

## 8. Format Error Standar

- **`401 Unauthorized`:** `{"success": false, "message": "Akses ditolak atau token tidak valid."}`
- **`403 Forbidden`:** `{"success": false, "message": "Anda tidak memiliki hak akses untuk fitur ini."}`
- **`404 Not Found`:** `{"success": false, "message": "Data tidak ditemukan."}`
- **`422 Unprocessable Entity`:**
  ```json
  {
    "success": false,
    "message": "Data yang dikirim tidak valid.",
    "errors": {
      "amount": ["Nominal transaksi harus lebih besar dari nol."]
    }
  }
  ```
