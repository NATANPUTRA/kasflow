# KasFlow Animated Loading

Pembaruan ini menambahkan animasi loading bertema aktivitas keuangan:
- Loading awal: dompet dan uang.
- Transaksi masuk: uang bergerak masuk ke dompet.
- Transaksi keluar: uang bergerak keluar dari dompet.
- OCR/nota: struk bergerak seperti sedang dipindai.
- Laporan: grafik batang bertumbuh.

Animasi dibuat dengan CSS dan elemen HTML, tanpa GIF/video atau library tambahan. Loader mengikuti tema light/dark yang sudah tersedia.

## Penerapan
Ganti folder project dengan isi ZIP ini (atau salin file yang berubah), lalu jalankan:

```bash
php artisan optimize:clear
```

Jika browser masih menampilkan tampilan lama, lakukan hard refresh (`Ctrl + F5`). Tidak ada migrasi database untuk pembaruan ini.
