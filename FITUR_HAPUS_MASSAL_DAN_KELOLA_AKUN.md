# Pembaruan KasFlow: Hapus Massal dan Kelola Akun

## Fitur
- Admin dapat memilih beberapa transaksi pada halaman yang sedang dibuka, atau mencentang semua transaksi di halaman tersebut.
- Tombol **Hapus terpilih** menampilkan konfirmasi sebelum penghapusan.
- Penghapusan massal dibatasi maksimal 500 ID per permintaan, divalidasi di server, menghapus bukti transaksi terkait, dan mencatat setiap transaksi pada audit log.
- Admin dapat menghapus akun dari halaman Pengguna.
- Akun yang sedang digunakan tidak dapat dihapus.
- Admin aktif terakhir tidak dapat dihapus.
- Akun yang memiliki riwayat transaksi atau pernah mengunggah bukti transaksi tidak dapat dihapus; gunakan status **Nonaktif** untuk mencabut akses tanpa menghilangkan jejak keuangan.

## Penerapan
1. Cadangkan project dan database terlebih dahulu.
2. Salin file pembaruan ke project lokal dengan mempertahankan `.env` milik sendiri.
3. Jalankan `php artisan optimize:clear`.
4. Refresh browser dengan `Ctrl + F5`.

Tidak ada migrasi database baru pada pembaruan ini.
