# 01. Gambaran Umum Sistem Pencatatan Keuangan

**Perusahaan:** PT Digital Mahadata Prima  
**Tahap:** Analisis dan Perencanaan Sistem  
**Status Dokumen:** Draf Perencanaan (Menunggu Reviu Pembimbing)

---

## 1.1 Latar Belakang

PT Digital Mahadata Prima membutuhkan sebuah sistem informasi yang mampu mencatat arus pemasukan dan pengeluaran perusahaan secara digital, rapi, dan terpusat. Pada kondisi operasional saat ini, karyawan di lapangan perlu melaporkan transaksi pemasukan maupun pengeluaran beserta bukti fisiknya kepada admin. Jika pencatatan masih dilakukan secara manual atau tidak terpusat, proses pelaporan menjadi kurang efisien karena karyawan harus bolak-balik menyerahkan bukti transaksi kepada admin, dan admin membutuhkan waktu lebih lama untuk merekapitulasi data serta membuat laporan keuangan.

Oleh karena itu, dirancang sebuah **Sistem Informasi Pencatatan Keuangan** berbasis REST API terpusat yang menghubungkan aplikasi Android untuk karyawan dan website untuk admin ke dalam satu backend dan satu database yang sama.

---

## 1.2 Gambaran Umum Proyek

Sistem ini merupakan sistem pencatatan transaksi keuangan (pemasukan dan pengeluaran) perusahaan dengan dua antarmuka pengguna yang saling terhubung melalui satu pusat data:

1. **Aplikasi Android (Untuk Karyawan)**  
   Digunakan oleh karyawan untuk masuk ke sistem, melihat ringkasan dashboard sederhana, mencatat transaksi pemasukan dan pengeluaran, mengunggah foto bukti transaksi langsung melalui kamera atau galeri ponsel, serta melihat riwayat transaksi.
2. **Website (Untuk Admin)**  
   Digunakan oleh admin untuk memantau ringkasan keuangan pada dashboard, melihat seluruh transaksi yang masuk, memeriksa detail dan foto bukti transaksi, mengelola kategori pemasukan/pengeluaran, mengelola data transaksi dan akun pengguna, serta melihat laporan keuangan berdasarkan filter periode, kategori, dan jenis transaksi.

Kedua platform berkomunikasi melalui **REST API** ke satu **Backend Laravel** yang terhubung ke satu **Database MySQL/MariaDB** terpusat.

> **Catatan Batasan Alur:** Sistem ini berfokus pada pencatatan dan pemeriksaan transaksi. **Tidak terdapat alur persetujuan (approval) atau penolakan (rejection) transaksi** dalam cakupan sistem ini.

---

## 1.3 Tujuan Sistem

Berdasarkan kebutuhan perusahaan yang telah diidentifikasi, tujuan dibangunnya sistem ini adalah:

1. Mempermudah pencatatan transaksi pemasukan dan pengeluaran perusahaan secara digital.
2. Mempermudah karyawan mengirimkan data transaksi beserta bukti foto secara langsung tanpa harus bolak-balik ke admin.
3. Mempermudah admin dalam memeriksa data transaksi dan bukti foto yang diunggah karyawan.
4. Mengurangi ketergantungan pada pencatatan manual yang rawan hilang atau salah rekap.
5. Menyediakan penyimpanan data transaksi dan metadata bukti transaksi secara terpusat.
6. Mempermudah penyusunan dan pembacaan laporan pemasukan, pengeluaran, serta saldo perusahaan berdasarkan periode tertentu.

---

## 1.4 Rencana Teknologi

Teknologi inti pada sisi backend, database, autentikasi, dan pengujian API telah direncanakan sebagai berikut:

| Komponen | Teknologi yang Direncanakan | Status Penentuan |
| :--- | :--- | :--- |
| Bahasa Pemrograman Backend | PHP | Sudah ditentukan |
| Framework Backend | Laravel | Sudah ditentukan |
| Database | MySQL atau MariaDB | Sudah ditentukan |
| Arsitektur Komunikasi | REST API (JSON) | Sudah ditentukan |
| Autentikasi API | Laravel Sanctum | Sudah ditentukan |
| Pengujian API | Postman | Sudah ditentukan |
| Editor / Lingkungan Kerja | Antigravity | Sudah ditentukan |
| Frontend Website (Admin) | *Belum ditentukan* | Menunggu keputusan pembimbing |
| Frontend Aplikasi Android (Karyawan) | *Belum ditentukan* | Menunggu keputusan pembimbing |
| Server / Hosting | *Belum ditentukan* | Menunggu keputusan pembimbing |

### Rekomendasi Teknologi yang Belum Ditentukan (Untuk Diskusi Pembimbing)

Pemilihan teknologi frontend dan hosting tidak diputuskan secara sepihak karena perlu disesuaikan dengan standar tim, kemampuan pemeliharaan, dan anggaran perusahaan. Berikut opsi yang dapat dipertimbangkan bersama pembimbing:

1. **Frontend Website Admin:**
   - **Opsi A — Laravel Blade + Tailwind CSS / Bootstrap:** Ringkas karena berada dalam satu ekosistem Laravel, cocok jika ingin cepat dan mudah dipelajari siswa SMK.
   - **Opsi B — React / Vue.js (SPA Terpisah):** Memisahkan frontend dan backend secara penuh melalui REST API yang sama dengan Android, cocok jika tim ingin arsitektur modern yang terpisah total.
2. **Frontend Aplikasi Android Karyawan:**
   - **Opsi A — Kotlin (Native Android):** Performa optimal, dukungan penuh fitur kamera dan galeri Android, serta standar resmi pengembangan Android modern.
   - **Opsi B — Flutter:** Kode terstruktur rapi dengan UI modern dan berpeluang dikembangkan ke platform lain di masa depan jika dibutuhkan.
   - **Opsi C — Java (Native Android):** Opsi klasik jika kurikulum atau referensi tim lebih terbiasa dengan Java.
3. **Server / Hosting:**
   - **Tahap Pengembangan & Uji Awal:** Server lokal (mis. XAMPP / Laragon) pada jaringan lokal.
   - **Tahap Produksi:** VPS (Virtual Private Server) berbasis Linux atau Cloud Hosting yang mendukung PHP, Composer, MySQL/MariaDB, dan penyimpanan file Laravel.

---

## 1.5 Peta Dokumen Perencanaan

Seluruh hasil analisis dan perencanaan disusun ke dalam 10 dokumen terstruktur pada folder `docs/perencanaan/`:

1. `01-gambaran-umum.md` — Latar belakang, tujuan, ruang lingkup umum, dan rencana teknologi.
2. `02-analisis-kebutuhan.md` — Kebutuhan fungsional, nonfungsional, batasan sistem, dan pemisahan fakta vs asumsi.
3. `03-hak-akses-pengguna.md` — Matriks peran, hak akses Karyawan dan Admin, serta aturan kepemilikan data.
4. `04-flowchart-sistem.md` — Diagram alur proses utama sistem menggunakan Mermaid.
5. `05-perancangan-database.md` — Spesifikasi struktur tabel, tipe data, primary key, foreign key, dan relasi.
6. `06-erd.md` — Entity Relationship Diagram (ERD) dan penjelasan kardinalitas antartabel.
7. `07-arsitektur-sistem.md` — Arsitektur terpusat Android, Website, REST API, Laravel, Storage, dan Database.
8. `08-rancangan-rest-api.md` — Rancangan endpoint REST API lengkap dengan request dan response JSON.
9. `09-rencana-pengujian.md` — Strategi dan skenario pengujian API menggunakan Postman.
10. `10-pertanyaan-untuk-pembimbing.md` — Daftar keputusan teknis dan bisnis yang menunggu konfirmasi pembimbing.
