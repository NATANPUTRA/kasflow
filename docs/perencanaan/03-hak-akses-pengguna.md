# 03. Analisis Pengguna dan Hak Akses (Role-Based Access Control)

**Perusahaan:** PT Digital Mahadata Prima  
**Tahap:** Analisis dan Perencanaan Sistem

---

## 3.1 Daftar Peran Pengguna (Roles)

Sistem membagi pengguna menjadi dua peran utama yang tersimpan pada kolom `role` di tabel `users`:

| Kode Role | Nama Peran | Platform Utama | Deskripsi Singkat |
| :--- | :--- | :--- | :--- |
| `admin` | Admin | Website | Memeriksa seluruh transaksi dan bukti foto, mengelola kategori, transaksi, pengguna, serta melihat laporan keuangan. |
| `employee` | Karyawan | Aplikasi Android | Mencatat pemasukan dan pengeluaran, mengunggah foto bukti transaksi, melihat dashboard sederhana, dan melihat riwayat transaksi. |

> **Catatan Skema Akun Awal:** Untuk tahap awal dan pengujian, disiapkan **1 akun uji `admin`** dan **1 akun uji `employee`** terlebih dahulu (sementara 1 akun karyawan). Namun demikian, struktur tabel `users` dan modul pengelolaan pengguna tetap dirancang agar dapat menampung banyak akun di kemudian hari sesuai perkembangan kebutuhan perusahaan.

---

## 3.2 Matriks Hak Akses Fitur

Berikut pemetaan hak akses antara **Karyawan** dan **Admin** pada setiap modul sistem:

| Modul | Fitur / Aktivitas | Karyawan (`employee`) | Admin (`admin`) | Keterangan / Status |
| :--- | :--- | :---: | :---: | :--- |
| **Authentication** | Login ke sistem | Ya | Ya | Menggunakan email & password -> token Sanctum |
| **Authentication** | Logout dari sistem | Ya | Ya | Menghapus/mencabut token aktif |
| **Authentication** | Melihat data pengguna aktif (`/api/user`) | Ya | Ya | Hanya profil akun sendiri |
| **Users** | Melihat daftar akun pengguna | Tidak | Ya | Khusus pengelolaan Admin |
| **Users** | Menambah / mengubah / menonaktifkan akun | Tidak | Ya | Agar struktur siap untuk banyak akun |
| **Dashboard** | Melihat ringkasan pemasukan, pengeluaran, saldo | Ya (Sederhana) | Ya (Lengkap) | Cakupan data dashboard karyawan menunggu konfirmasi |
| **Categories** | Melihat daftar kategori pemasukan/pengeluaran | Ya | Ya | Karyawan butuh daftar kategori saat input transaksi |
| **Categories** | Menambah, mengubah, menghapus kategori | Tidak | Ya | Pengelolaan master kategori hanya oleh Admin |
| **Transactions** | Menginput transaksi pemasukan | Ya | Ya (Opsional) | Utama oleh Karyawan di Android; Admin juga dapat mengelola |
| **Transactions** | Menginput transaksi pengeluaran | Ya | Ya (Opsional) | Utama oleh Karyawan di Android; Admin juga dapat mengelola |
| **Transactions** | Melihat riwayat / daftar transaksi | Ya (Milik Akunnya) | Ya (Semua) | Pada tahap awal 1 akun karyawan, seluruh input dari akun tersebut tampil di riwayatnya |
| **Transactions** | Melihat detail transaksi | Ya (Miliknya) | Ya (Semua) | Dilindungi pengecekan kepemilikan data |
| **Transactions** | Mengubah / menghapus transaksi | *Menunggu Konfirmasi* | Ya | Perlu kepastian apakah karyawan boleh edit/hapus |
| **Transactions** | Filter transaksi (tanggal, kategori, jenis) | Opsional (Riwayat) | Ya | Fitur wajib di Website Admin |
| **Proof Upload** | Mengunggah bukti foto (kamera/galeri) | Ya | Ya (Jika kelola) | Terkait transaksi yang dibuat |
| **Proof Upload** | Melihat & membuka bukti foto | Ya (Miliknya) | Ya (Semua) | File dikirim dari storage backend |
| **Reports** | Melihat laporan pemasukan & pengeluaran per periode | Tidak | Ya | Fitur pelaporan khusus Website Admin |

---

## 3.3 Aturan Kepemilikan Data (Authorization & Data Ownership)

Untuk menjaga keamanan data pada REST API, setiap permintaan (*request*) yang masuk harus melewati dua lapisan pemeriksaan di backend Laravel:

1. **Pemeriksaan Autentikasi (`auth:sanctum`):**  
   Memastikan pengguna memiliki token akses yang valid dan status akunnya aktif.
2. **Pemeriksaan Peran & Kepemilikan Data (Policy / Middleware):**
   - **Role `admin`:** Memiliki akses penuh untuk melihat seluruh data transaksi, membuka semua bukti foto, mengelola kategori, mengelola pengguna, mengelola data transaksi, serta mengakses laporan keuangan.
   - **Role `employee`:**
     - Hanya dapat melihat dan mengakses detail transaksi serta bukti foto yang dicatat oleh akunnya sendiri (`transaction.user_id === current_user.id`) — *catatan: jika perusahaan memutuskan menggunakan satu akun bersama, maka seluruh karyawan pada akun tersebut berbagi `user_id` yang sama*.
     - Tidak diizinkan mengakses endpoint pengelolaan `users`, pengelolaan CRUD `categories` (selain membaca daftar kategori), maupun endpoint `reports` admin.
     - Tidak dapat melihat atau memanipulasi transaksi milik karyawan lain (jika masing-masing karyawan memiliki akun sendiri).

---

## 3.4 Catatan Pengaruh Keputusan Pembimbing terhadap Hak Akses

Terdapat dua keputusan yang akan langsung memengaruhi implementasi aturan otorisasi di backend:

1. **Akun Individu vs Akun Bersama (Sudah Ditetapkan Sementara):**  
   Untuk tahap awal diputuskan menggunakan **1 akun karyawan terlebih dahulu**, sehingga seluruh transaksi dari aplikasi Android tercatat pada `user_id` akun tersebut. Meski demikian, logika *ownership* (`transaction.user_id === current_user.id`) tetap disiapkan pada level backend agar ketika nanti ditambah akun karyawan baru, data antarkaryawan otomatis terisolasi.
2. **Edit & Hapus Transaksi oleh Karyawan (Menunggu Konfirmasi):**  
   Jika diizinkan, perlu ditentukan batasannya (misal: hanya transaksi miliknya sendiri, atau kapan saja tanpa batas waktu). Jika dilarang, hanya Admin yang dapat mengubah/menghapus transaksi yang salah input.
