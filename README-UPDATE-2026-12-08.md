# KasFlow — UI Refresh & Feature Update

Pembaruan ini mencakup:

- Refresh UI responsif untuk dashboard, navigasi, tabel, form, modal, dan dark mode.
- Pusat notifikasi untuk transaksi baru, termasuk peringatan pengeluaran besar (>= Rp5.000.000) kepada admin.
- Riwayat hasil AI Receipt OCR per pengguna.
- Audit log untuk aktivitas tambah/ubah/hapus transaksi, kategori, dan pengguna.
- Laporan dengan filter tanggal, kategori, pengguna, dan jenis transaksi; tren harian/bulanan/tahunan.
- Ekspor CSV yang kompatibel dengan Excel dan cetak laporan ke PDF melalui dialog Print browser.

## Cara menerapkan

1. Backup database dan folder proyek terlebih dahulu.
2. Salin/merge isi folder proyek ini ke proyek KasFlow yang sekarang. Jangan mengganti file `.env` milikmu.
3. Pastikan konfigurasi database dan `GEMINI_API_KEY` tetap ada di `.env` lokal.
4. Jalankan:

```bash
php artisan migrate --force
php artisan optimize:clear
```

5. Hard refresh browser (Ctrl + F5), lalu uji login admin dan karyawan, tambah transaksi, upload bukti, OCR, laporan, notifikasi, dan audit log.

## Catatan

- Migration baru membuat tabel `app_notifications`, `audit_logs`, dan `receipt_scans`.
- Audit log saat ini mencatat aktivitas CRUD transaksi, kategori, dan pengguna. Tidak menyimpan password atau kredensial.
- Notifikasi transaksi baru dikirim ke akun admin aktif ketika transaksi dibuat oleh pengguna lain. Pengeluaran >= Rp5 juta diberi label peringatan.
- Ekspor laporan CSV dapat dibuka di Excel. Tombol Cetak PDF memakai fitur Print/Save as PDF dari browser.
- Paket ini tidak menyertakan `.env`, `.git`, `vendor`, `node_modules`, database SQLite lokal, atau file cache. Pertahankan folder `vendor` dan konfigurasi lokal dari proyek yang sudah ada.
- Pemeriksaan yang dilakukan pada paket: `php -l` untuk seluruh file PHP aplikasi/route/migration dan `node --check` untuk JavaScript. Pengujian integrasi dengan database dan pengujian browser belum dijalankan di lingkungan ini.
