# 02. Analisis Kebutuhan Sistem

**Perusahaan:** PT Digital Mahadata Prima  
**Tahap:** Analisis dan Perencanaan Sistem

---

## 2.1 Pemisahan Kebutuhan Diketahui, Asumsi, dan Hal yang Belum Diputuskan

Agar perencanaan transparan dan tidak mengarang kebutuhan perusahaan, setiap poin kebutuhan dibedakan ke dalam tiga kategori berikut:

1. **Kebutuhan yang Sudah Diketahui:** Berasal langsung dari arahan proyek PT Digital Mahadata Prima.
2. **Asumsi Perancangan:** Praktik standar sistem informasi akuntansi/keuangan dasar yang diasumsikan sementara agar rancangan teknis (database & API) konsisten, dan tetap dapat disesuaikan.
3. **Hal yang Belum Diputuskan:** Memerlukan konfirmasi resmi dari pembimbing perusahaan (dirangkum lengkap pada dokumen `10-pertanyaan-untuk-pembimbing.md`).

---

## 2.2 Kebutuhan Fungsional

### A. Modul Authentication & Users
- **[Diketahui]** Sistem menyediakan proses login untuk Karyawan (via aplikasi Android) dan Admin (via website) menggunakan kredensial yang terverifikasi oleh backend Laravel Sanctum.
- **[Diketahui]** Sistem menyediakan proses logout untuk mencabut token akses yang sedang aktif.
- **[Diketahui]** Sistem menyediakan informasi pengguna aktif (`/api/user`) beserta perannya (`role`).
- **[Diketahui]** Sistem harus menyiapkan akun uji terlebih dahulu untuk tahap pengujian awal, dan struktur database harus memungkinkan penambahan banyak akun nantinya (pengelolaan pengguna oleh Admin).
- **[Keputusan Sementara]** Untuk tahap awal, penggunaan aplikasi Android karyawan memakai **1 akun karyawan terlebih dahulu** (namun tabel `users` dan modul `Users` tetap dirancang siap menampung banyak akun karyawan di masa depan).

### B. Modul Categories
- **[Diketahui]** Admin dapat mengelola kategori pemasukan dan pengeluaran (membuat, melihat, mengubah, dan menghapus kategori).
- **[Diketahui]** Karyawan dapat memilih kategori transaksi yang sesuai saat menginput pemasukan atau pengeluaran.
- **[Asumsi]** Kategori dikelompokkan berdasarkan jenisnya (`income` untuk pemasukan dan `expense` untuk pengeluaran) agar pilihan kategori pada formulir input sesuai dengan jenis transaksi.
- **[Asumsi]** Kategori yang sudah memiliki transaksi historis sebaiknya dinonaktifkan (`is_active = false`) daripada dihapus permanen agar integritas riwayat transaksi tetap terjaga.

### C. Modul Transactions
- **[Diketahui]** Karyawan dapat menginput transaksi pemasukan dan pengeluaran melalui aplikasi Android dengan mengisi:
  - Nominal transaksi
  - Kategori transaksi
  - Keterangan transaksi
  - Tanggal transaksi
- **[Diketahui]** Karyawan dapat melihat riwayat transaksi.
- **[Diketahui]** Admin dapat melihat seluruh transaksi yang tercatat di sistem beserta detail setiap transaksi.
- **[Diketahui]** Admin dapat mengelola data transaksi dan memfilter transaksi berdasarkan tanggal, kategori, dan jenis transaksi.
- **[Diketahui]** Tidak ada alur persetujuan (approval) atau penolakan (rejection) transaksi.
- **[Belum Diputuskan]** Apakah karyawan diperbolehkan mengedit atau menghapus transaksi yang sudah diinputnya.

### D. Modul Proof Upload (Bukti Foto Transaksi)
- **[Diketahui]** Karyawan dapat mengunggah bukti foto transaksi melalui kamera atau galeri di aplikasi Android.
- **[Diketahui]** Admin dapat melihat dan membuka bukti foto transaksi melalui website.
- **[Diketahui]** File foto fisik disimpan pada storage Laravel, sedangkan database (`transaction_proofs`) hanya menyimpan lokasi file (`file_path`) dan metadata file.
- **[Belum Diputuskan]** Apakah satu transaksi boleh memiliki lebih dari satu foto bukti atau dibatasi hanya satu foto bukti.

### E. Modul Dashboard
- **[Diketahui]** Karyawan dapat melihat dashboard sederhana pada aplikasi Android.
- **[Diketahui]** Admin dapat melihat dashboard pada website yang menampilkan informasi total pemasukan, total pengeluaran, dan saldo.
- **[Asumsi]** Dashboard menampilkan total pemasukan, total pengeluaran, dan selisihnya (saldo = total pemasukan - total pengeluaran). Untuk karyawan, perlu dikonfirmasi apakah angka pada dashboard menampilkan seluruh transaksi perusahaan atau hanya transaksi milik karyawan tersebut.

### F. Modul Reports
- **[Diketahui]** Admin dapat melihat laporan pemasukan dan pengeluaran berdasarkan periode tanggal tertentu, serta memfilter berdasarkan kategori dan jenis transaksi.

---

## 2.3 Kebutuhan Nonfungsional

| Aspek | Kebutuhan yang Direncanakan |
| :--- | :--- |
| **Keamanan Autentikasi** | Menggunakan token autentikasi Laravel Sanctum (`Bearer Token`). Password wajib di-hash (bcrypt/argon2) dan tidak boleh disimpan dalam bentuk teks biasa (*plain text*). Seluruh endpoint selain login wajib dilindungi middleware autentikasi. |
| **Validasi Data** | Setiap input dari Android maupun Website wajib divalidasi di sisi backend (mis. nominal > 0, format tanggal valid, kategori harus ada dan cocok dengan jenis transaksi, tipe file gambar valid). |
| **Keamanan Upload Foto** | File upload dibatasi hanya untuk tipe gambar yang diizinkan (asumsi awal: `jpg`, `jpeg`, `png` dengan batas ukuran tertentu, mis. maksimal 2 MB atau 5 MB sesuai konfirmasi), nama file diacak/di-hash di server agar tidak menimpa file lain, dan akses file dilakukan secara aman melalui sistem. |
| **Kemudahan Penggunaan** | Antarmuka API dirancang konsisten (struktur JSON seragam) agar aplikasi Android karyawan mudah digunakan dengan langkah input sesedikit mungkin dan website admin informatif saat memfilter data. |
| **Performa Aplikasi** | Daftar transaksi dan laporan menggunakan paginasi (*pagination*) serta *indexing* database pada kolom yang sering difilter (`transaction_date`, `type`, `category_id`, `user_id`) agar respons API tetap cepat saat data bertambah. |
| **Konsistensi Database** | Menggunakan relasi *foreign key* yang jelas, tipe data `DECIMAL` untuk nominal uang guna menghindari galat pembulatan *floating-point*, serta transaksi database (*DB transaction*) bila diperlukan saat menyimpan data beserta file. |
| **Backup Data** | Direkomendasikan penjadwalan backup berkala terhadap database MySQL/MariaDB dan folder storage bukti transaksi (`storage/app/...`) setelah sistem berjalan di server produksi. |
| **Ketersediaan Sistem** | Sistem backend terpusat harus dapat diakses secara konsisten oleh aplikasi Android dan website admin selama jam operasional perusahaan, dengan penanganan error API yang jelas saat terjadi gangguan koneksi. |

---

## 2.4 Batasan Sistem (Ruang Lingkup)

### Termasuk dalam Ruang Lingkup Sistem
1. Backend REST API berbasis Laravel dan Laravel Sanctum.
2. Manajemen autentikasi (login, logout, profil pengguna aktif).
3. Manajemen akun pengguna dasar (persiapan akun uji dan dukungan penambahan akun oleh Admin).
4. Manajemen kategori pemasukan dan pengeluaran (CRUD).
5. Pencatatan dan pengelolaan transaksi pemasukan dan pengeluaran (tanpa alur approval/rejection).
6. Unggah dan tampilan bukti foto transaksi.
7. Ringkasan dashboard (total pemasukan, pengeluaran, saldo).
8. Laporan transaksi berdasarkan periode dan filter (tanggal, kategori, jenis).

### Tidak Termasuk dalam Ruang Lingkup Sistem (Saat Ini)
1. Alur persetujuan (*approval*) atau penolakan (*rejection*) transaksi oleh admin/atasan.
2. Integrasi langsung dengan rekening bank (*payment gateway* / mutasi otomatis) atau sistem akuntansi/pajak eksternal (jurnal umum otomatis, neraca, laba rugi lengkap).
3. Fitur penggajian (*payroll*), kasbon berjangka, atau penagihan (*invoicing*) pelanggan.
4. Fitur persetujuan bertingkat (*multi-level approval*).
5. Fitur *offline-first synchronization* di Android (diasumsikan perangkat memiliki koneksi internet saat mengirim transaksi dan bukti foto ke API).
6. Fitur ekspor laporan ke PDF/Excel (belum diminta secara eksplisit; dimasukkan ke daftar konfirmasi pembimbing apabila dibutuhkan di fase berikutnya).
