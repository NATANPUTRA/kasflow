# 06. Entity Relationship Diagram (ERD)

**Perusahaan:** PT Digital Mahadata Prima  
**Tahap:** Analisis dan Perencanaan Sistem

---

## 6.1 Diagram ERD (Mermaid)

```mermaid
erDiagram
    USERS {
        bigint id PK
        varchar name
        varchar email UK
        varchar password
        enum role
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    CATEGORIES {
        bigint id PK
        varchar name
        enum type
        text description
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    TRANSACTIONS {
        bigint id PK
        bigint user_id FK
        bigint category_id FK
        enum type
        decimal amount
        text description
        date transaction_date
        timestamp created_at
        timestamp updated_at
    }

    TRANSACTION_PROOFS {
        bigint id PK
        bigint transaction_id FK
        bigint uploaded_by FK
        varchar file_path
        varchar file_name
        varchar mime_type
        bigint file_size
        timestamp created_at
        timestamp updated_at
    }

    USERS ||--o{ TRANSACTIONS : "mencatat"
    CATEGORIES ||--o{ TRANSACTIONS : "mengelompokkan"
    TRANSACTIONS ||--o{ TRANSACTION_PROOFS : "memiliki bukti"
    USERS ||--o{ TRANSACTION_PROOFS : "mengunggah"
```

---

## 6.2 Penjelasan Kardinalitas dan Relasi

1. **`USERS` -> `TRANSACTIONS` (One-to-Many / `1:N`)**
   - Satu akun pengguna (`users`) dapat mencatat nol, satu, atau banyak transaksi (`transactions`).
   - Setiap baris pada `transactions` wajib terhubung ke tepat satu akun pengguna melalui `user_id`.
   - Aturan hapus (`ON DELETE RESTRICT`): Akun yang sudah memiliki transaksi tidak boleh langsung dihapus permanen agar histori keuangan tetap valid; cukup dinonaktifkan melalui `is_active = false`.

2. **`CATEGORIES` -> `TRANSACTIONS` (One-to-Many / `1:N`)**
   - Satu kategori (`categories`) dapat digunakan oleh nol, satu, atau banyak transaksi (`transactions`).
   - Setiap transaksi wajib memilih satu kategori melalui `category_id`.
   - Aturan hapus (`ON DELETE RESTRICT`): Kategori yang masih digunakan transaksi tidak boleh dihapus permanen agar laporan historis tidak kehilangan kategori.

3. **`TRANSACTIONS` -> `TRANSACTION_PROOFS` (One-to-Many / `1:N`, atau `1:1` sesuai konfirmasi)**
   - Satu transaksi dapat memiliki nol, satu, atau beberapa bukti foto (`transaction_proofs`) melalui `transaction_id`.
   - Catatan penting: Apabila pembimbing memutuskan bahwa satu transaksi hanya boleh memiliki maksimal 1 foto bukti, maka kardinalitasnya menjadi **One-to-Zero-or-One (`1:0..1`)** dengan menambahkan constraint `UNIQUE` pada `transaction_id`.
   - Aturan hapus (`ON DELETE CASCADE`): Jika suatu transaksi dihapus, catatan metadata buktinya ikut terhapus (dan file fisik di storage dibersihkan oleh backend).

4. **`USERS` -> `TRANSACTION_PROOFS` (One-to-Many / `1:N`)**
   - Mencatat siapa pengguna yang mengunggah file bukti foto pada kolom `uploaded_by`.
   - Berguna untuk pelacakan audit apabila di kemudian hari Admin ikut mengunggah atau mengganti bukti foto untuk suatu transaksi.
