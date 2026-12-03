# 04. Flowchart Alur Sistem

**Perusahaan:** PT Digital Mahadata Prima  
**Tahap:** Analisis dan Perencanaan Sistem

Dokumen ini menggambarkan enam alur utama sistem menggunakan diagram alir (*flowchart*).

---

## 4.1 Alur Login Karyawan (Aplikasi Android)

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Karyawan membuka Aplikasi Android"]
    B --> C["Karyawan memasukkan email dan password"]
    C --> D["Aplikasi mengirim POST /api/login ke Backend Laravel"]
    D --> E{"Validasi input dan kredensial benar?"}
    E -- "Tidak" --> F["Backend mengembalikan respons 401/422 beserta pesan error"]
    F --> G["Aplikasi menampilkan pesan kesalahan login"]
    G --> C
    E -- "Ya" --> H{"Status akun aktif?"}
    H -- "Tidak" --> I["Backend menolak login: akun nonaktif"]
    I --> G
    H -- "Ya" --> J["Backend membuat token Sanctum dan mengirim data user + token"]
    J --> K["Aplikasi menyimpan token secara aman dan mengarahkan ke Dashboard"]
    K --> L(["Selesai"])
```

---

## 4.2 Alur Input Pemasukan (Aplikasi Android)

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Karyawan memilih menu Input Pemasukan"]
    B --> C["Aplikasi mengambil daftar kategori bertipe income via GET /api/categories?type=income"]
    C --> D["Karyawan mengisi nominal, memilih kategori, mengisi keterangan, dan tanggal transaksi"]
    D --> E["Karyawan menekan tombol Simpan"]
    E --> F["Aplikasi mengirim POST /api/transactions dengan type = income dan Bearer Token"]
    F --> G{"Backend memvalidasi token, nominal > 0, kategori valid & bertipe income, tanggal valid?"}
    G -- "Tidak" --> H["Backend mengembalikan respons 422 Validasi Gagal"]
    H --> I["Aplikasi menampilkan pesan error pada form"]
    I --> D
    G -- "Ya" --> J["Backend menyimpan data ke tabel transactions"]
    J --> K["Backend mengembalikan respons 201 Created beserta ID transaksi"]
    K --> L{"Karyawan ingin langsung unggah bukti foto?"}
    L -- "Ya" --> M["Lanjut ke Alur Upload Bukti Foto (Sub-alur 4.4)"]
    L -- "Tidak" --> N["Aplikasi menampilkan notifikasi sukses dan memperbarui riwayat"]
    M --> N
    N --> O(["Selesai"])
```

---

## 4.3 Alur Input Pengeluaran (Aplikasi Android)

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Karyawan memilih menu Input Pengeluaran"]
    B --> C["Aplikasi mengambil daftar kategori bertipe expense via GET /api/categories?type=expense"]
    C --> D["Karyawan mengisi nominal, memilih kategori, mengisi keterangan, dan tanggal transaksi"]
    D --> E["Karyawan menekan tombol Simpan"]
    E --> F["Aplikasi mengirim POST /api/transactions dengan type = expense dan Bearer Token"]
    F --> G{"Backend memvalidasi token, nominal > 0, kategori valid & bertipe expense, tanggal valid?"}
    G -- "Tidak" --> H["Backend mengembalikan respons 422 Validasi Gagal"]
    H --> I["Aplikasi menampilkan pesan error pada form"]
    I --> D
    G -- "Ya" --> J["Backend menyimpan data ke tabel transactions"]
    J --> K["Backend mengembalikan respons 201 Created beserta ID transaksi"]
    K --> L{"Karyawan ingin langsung unggah bukti foto?"}
    L -- "Ya" --> M["Lanjut ke Alur Upload Bukti Foto (Sub-alur 4.4)"]
    L -- "Tidak" --> N["Aplikasi menampilkan notifikasi sukses dan memperbarui riwayat"]
    M --> N
    N --> O(["Selesai"])
```

---

## 4.4 Alur Upload Bukti Foto Transaksi (Aplikasi Android)

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Karyawan memilih sumber foto: Kamera atau Galeri"]
    B --> C["Karyawan mengambil / memilih foto bukti transaksi"]
    C --> D["Aplikasi menyiapkan request multipart/form-data dengan Bearer Token"]
    D --> E["Aplikasi mengirim POST /api/transactions/{id}/proof ke Backend Laravel"]
    E --> F{"Backend cek kepemilikan transaksi & validasi file gambar (format & ukuran)?"}
    F -- "Tidak" --> G["Backend mengembalikan error 403/404/422"]
    G --> H["Aplikasi menampilkan pesan gagal upload"]
    H --> B
    F -- "Ya" --> I["Backend menyimpan file fisik ke Laravel Storage"]
    I --> J["Backend mencatat file_path dan metadata ke tabel transaction_proofs"]
    J --> K["Backend mengembalikan respons 201 Created beserta info bukti foto"]
    K --> L["Aplikasi menampilkan konfirmasi bukti foto berhasil diunggah"]
    L --> M(["Selesai"])
```

---

## 4.5 Alur Admin Memeriksa Transaksi (Website)

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Admin login melalui Website"]
    B --> C["Admin masuk ke halaman Daftar Transaksi"]
    C --> D["Website meminta data ke GET /api/transactions (opsional dengan filter tanggal, kategori, jenis)"]
    D --> E["Backend memeriksa token dan role admin, lalu mengembalikan daftar transaksi"]
    E --> F["Website menampilkan tabel seluruh transaksi"]
    F --> G["Admin memilih salah satu transaksi untuk melihat detail"]
    G --> H["Website memanggil GET /api/transactions/{id}"]
    H --> I["Website menampilkan nominal, kategori, tanggal, keterangan, penginput, dan info bukti"]
    I --> J{"Apakah transaksi memiliki bukti foto?"}
    J -- "Tidak" --> K["Website menampilkan keterangan Belum ada bukti foto"]
    J -- "Ya" --> L["Admin klik Lihat Bukti Foto"]
    L --> M["Website meminta file/URL bukti via GET /api/transactions/{id}/proof"]
    M --> N["Backend memverifikasi hak akses admin dan mengirim file gambar dari Storage"]
    N --> O["Admin memeriksa kejelasan bukti foto pada Website"]
    K --> P(["Selesai"])
    O --> P
```

---

## 4.6 Alur Admin Melihat Laporan (Website)

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Admin membuka menu Laporan Keuangan di Website"]
    B --> C["Admin menentukan periode tanggal (start_date dan end_date), serta filter opsional kategori atau jenis transaksi"]
    C --> D["Admin menekan tombol Tampilkan Laporan"]
    D --> E["Website mengirim GET /api/reports?start_date=...&end_date=... dengan Bearer Token"]
    E --> F{"Backend memverifikasi role admin dan validasi rentang tanggal?"}
    F -- "Tidak" --> G["Backend mengembalikan pesan error validasi / akses ditolak"]
    G --> C
    F -- "Ya" --> H["Backend menghitung total pemasukan, total pengeluaran, saldo periode, dan daftar transaksi"]
    H --> I["Backend mengembalikan JSON laporan terstruktur"]
    I --> J["Website menampilkan ringkasan angka dan rincian daftar transaksi periode tersebut"]
    J --> K(["Selesai"])
```
