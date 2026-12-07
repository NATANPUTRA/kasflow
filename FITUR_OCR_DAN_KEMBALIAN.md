# Fitur OCR Nota dan Hitung Kembalian KasFlow

## Fitur baru
- Panel OCR dengan tombol **Foto / Pilih Nota**, status proses, indikator progres, dan teks hasil pembacaan yang bisa diperiksa.
- OCR membaca foto nota menggunakan Tesseract.js (bahasa Indonesia dan Inggris) di browser. Ukuran gambar dibatasi maksimal 12 MB.
- Nominal hasil OCR mengisi kolom nominal secara otomatis, tetapi tetap harus diperiksa sebelum disimpan. Teks mentah hasil OCR dapat dibuka untuk membantu verifikasi.
- Foto hasil scan juga dipakai sebagai foto bukti transaksi.
- Label pembayaran menyesuaikan jenis transaksi: pengeluaran memakai **Uang dibayarkan**, pemasukan memakai **Uang diterima**. Sistem menghitung **Uang kembalian** secara otomatis.
- Nilai uang diterima dan kembalian disimpan pada transaksi. Perhitungan kembalian juga dihitung ulang oleh backend.

## Cara menerapkan
1. Cadangkan project dan database KasFlow terlebih dahulu.
2. Salin/replace file project dari ZIP ini ke project lokal. Jangan menghapus file `.env` milikmu.
3. Buka terminal pada folder utama project.
4. Jalankan migrasi database:

   ```bash
   php artisan migrate
   ```

5. Bersihkan cache Laravel:

   ```bash
   php artisan optimize:clear
   ```

6. Buka KasFlow dan masuk ke form **Catat transaksi**.
7. Klik **Scan Nota & Baca Nominal**, pilih/foto nota, tunggu OCR selesai, lalu periksa nominal yang terdeteksi.
8. Isi **Uang diterima** untuk melihat hitungan kembalian otomatis.

## Catatan
- OCR memerlukan koneksi internet saat pertama kali memuat library dan model bahasa Tesseract.
- Hasil OCR dapat keliru jika foto buram, miring, gelap, atau cetakannya kurang jelas. Periksa nominal sebelum menyimpan.
- OCR berjalan di browser; foto nota tidak dikirim ke layanan OCR eksternal oleh fitur ini. Foto tetap diunggah ke KasFlow sebagai bukti transaksi ketika transaksi disimpan.
- Transaksi lama akan memiliki nilai `cash_received` dan `change_amount` kosong (NULL), karena sebelumnya belum mencatat kedua nilai tersebut.

## Penyegaran tampilan
- Tata letak dashboard, kartu ringkasan, navigasi, tabel, modal, dan formulir diperbarui melalui `public/css/webapp.css`.
- Panel OCR dibuat lebih menonjol dan responsif untuk desktop maupun ponsel.
- Label role pada tampilan pengguna memakai istilah **User**; nilai role database tetap `employee` agar autentikasi dan hak akses lama tidak rusak.
- Versi cache asset dinaikkan pada layout agar browser mengambil CSS dan JavaScript terbaru.
