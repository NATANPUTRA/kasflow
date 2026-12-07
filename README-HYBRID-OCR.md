# KasFlow Hybrid OCR

## Perubahan
- Tesseract.js tetap tersedia sebagai OCR lokal di browser.
- Mode Otomatis menjalankan Tesseract lalu meminta AI memeriksa nominal dari foto yang sama.
- Mode Tesseract saja tidak mengirim foto ke layanan AI.
- Mode AI saja mengirim foto ke endpoint Laravel yang terproteksi `auth:sanctum`.
- API key Gemini hanya dibaca oleh backend Laravel dari `.env`.

## Konfigurasi lokal
Tambahkan ke file `.env` lokal (jangan commit atau bagikan file `.env`):

```env
GEMINI_API_KEY=ISI_API_KEY_MILIKMU
GEMINI_MODEL=gemini-flash-latest
```

Kemudian jalankan:

```powershell
php artisan config:clear
php artisan route:clear
php artisan optimize:clear
```

Restart server Laravel. Browser akan mengambil JavaScript baru karena cache version sudah dinaikkan ke `v=5`.

## Catatan
- Fitur AI membutuhkan API key Gemini yang valid dan akses internet dari server.
- Penggunaan Gemini API dapat memiliki batas kuota atau biaya sesuai akun dan model. Periksa ketentuan yang berlaku sebelum mengaktifkannya.
- Dalam mode Otomatis, foto nota dikirim ke Gemini untuk verifikasi. Hindari memindai nota yang memuat informasi pribadi yang tidak diperlukan.
- Hasil AI/OCR bisa keliru. Selalu periksa nominal, tanggal, dan detail transaksi sebelum menyimpan.
- Jika AI gagal di mode Otomatis, hasil Tesseract tetap digunakan bila tersedia.
