# Pembaruan KasFlow — Export Excel & Performa Pengguna

## Fitur baru

1. **Export laporan Excel** pada halaman Laporan menghasilkan workbook Excel SpreadsheetML `.xls` dengan dua sheet: Ringkasan dan Rincian Transaksi. Filter tanggal, jenis transaksi, kategori, dan pengguna mengikuti filter laporan yang sedang aktif.
2. **Performa Pengguna** pada dashboard admin menampilkan jumlah transaksi, total pemasukan, total pengeluaran, tanggal transaksi terakhir, dan status akun. Pegawai tidak menerima endpoint atau tampilan statistik seluruh pengguna.

## Penerapan

1. Backup project dan database terlebih dahulu.
2. Ekstrak project pembaruan dan pertahankan file `.env` lama.
3. Jalankan `php artisan optimize:clear`.
4. Login sebagai admin untuk melihat panel Performa Pengguna.
5. Buka Laporan lalu pilih **Unduh Excel (.xls)**.

Tidak ada migrasi database baru. Export memakai format SpreadsheetML yang dapat dibuka oleh Microsoft Excel dan aplikasi spreadsheet kompatibel.
