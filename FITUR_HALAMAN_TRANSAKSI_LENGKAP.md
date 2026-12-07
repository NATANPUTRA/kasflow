# Pembaruan Halaman Transaksi KasFlow

## Fitur
- Ringkasan total pemasukan, total pengeluaran, selisih, dan jumlah transaksi berdasarkan filter aktif.
- Pencarian berdasarkan ID transaksi, keterangan, nama kategori, atau nama pengguna.
- Filter tanggal, jenis transaksi, kategori, dan pengguna (admin).
- Pengurutan terbaru, terlama, nominal terbesar, dan nominal terkecil.
- Pilihan pagination 10, 15, 25, 50, atau 100 data.
- Tabel transaksi menampilkan kode TRX, tanggal, jenis, keterangan, penginput, kategori, nominal, uang diterima/dibayarkan, kembalian, bukti, detail, serta aksi admin.
- Modal detail transaksi dan akses ke bukti transaksi.
- Ekspor CSV untuk seluruh data yang sesuai filter, bukan hanya halaman yang sedang dibuka.
- Filter dan ringkasan diterapkan di API agar angka ringkasan sesuai seluruh hasil pencarian, bukan hanya data di halaman aktif.

## API yang diperbarui
Endpoint `GET /api/transactions` menerima:
- `q`: pencarian teks / ID
- `start_date`, `end_date`
- `type`: `income` atau `expense`
- `category_id`
- `user_id` (efektif untuk admin; user biasa tetap dibatasi ke transaksi miliknya)
- `sort`: `newest`, `oldest`, `amount_high`, `amount_low`
- `per_page`: 1 sampai 100
- `page`

Metadata response menambahkan `summary` berisi `total_income`, `total_expense`, `balance`, dan `transaction_count`.

## Catatan database
Tidak ada kolom baru yang ditambahkan. Fitur menggunakan struktur transaksi yang sudah ada, termasuk `cash_received` dan `change_amount`. Metode pembayaran tunai/transfer belum disimpan oleh struktur database versi ini, sehingga tidak ditampilkan sebagai informasi transaksi.

## Instalasi
Tidak ada migration baru. Timpa file project dengan versi terbaru, lalu jalankan:

```bash
php artisan optimize:clear
php artisan serve
```

Jika folder `vendor` belum ada:

```bash
composer install
```
