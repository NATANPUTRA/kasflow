# KasFlow — Penyegaran Tampilan dan OCR

## Perubahan
1. Penyegaran tampilan dashboard, sidebar, kartu ringkasan, tabel, modal, formulir, dan tampilan mobile.
2. Panel OCR lebih jelas dengan progres pembacaan dan tampilan teks hasil OCR.
3. OCR membatasi ukuran foto sampai 12 MB dan menampilkan status jika nominal belum terbaca.
4. Nominal hasil scan mengisi kolom transaksi, tetapi tetap dapat dikoreksi manual.
5. Foto yang dipakai untuk OCR sekaligus menjadi foto bukti transaksi yang akan diunggah ketika transaksi disimpan.
6. Label uang tunai berubah mengikuti jenis transaksi: Uang dibayarkan untuk pengeluaran dan Uang diterima untuk pemasukan.
7. Perhitungan kembalian tetap dihitung ulang oleh backend.
8. Label role pada UI memakai User, sedangkan nilai role `employee` di database tidak diubah.
9. Pemanggilan JavaScript ganda dari view utama dihapus; layout sudah memuat `webapp.js`.

## Cara memasang
1. Backup folder project dan database.
2. Ekstrak ZIP dan salin isi folder `PROJECT` ke folder project lokal. Pertahankan `.env` lokal.
3. Jalankan `php artisan migrate` jika migrasi kolom uang diterima/kembalian belum pernah dijalankan. Laravel akan melewati migrasi yang sudah tercatat.
4. Jalankan `php artisan optimize:clear`.
5. Buka ulang browser dengan `Ctrl + Shift + R`.
6. Buka Transaksi → Catat transaksi → Foto / Pilih Nota.

## Catatan
- OCR memakai Tesseract.js dari CDN dan membutuhkan koneksi internet saat library/model bahasa dimuat.
- Hasil OCR tidak dijamin selalu tepat; periksa nominal sebelum menyimpan.
- Foto nota tetap disimpan sebagai bukti transaksi melalui endpoint bukti transaksi yang sudah ada.
- Fitur Dana Operasional terpisah (pencairan dana oleh admin, pertanggungjawaban pemakaian, dan pengembalian sisa) belum ditambahkan pada versi ini karena memerlukan alur dan pencatatan akuntansi tersendiri.
- Dependensi Composer tidak disertakan di ZIP. Jalankan `composer install` bila folder `vendor` belum tersedia.
