# Panduan menjalankan KasFlow hasil perapian

1. Cadangkan folder project lama terlebih dahulu. Jangan menimpa folder lama sebelum yakin salinan baru berjalan.
2. Ekstrak ZIP ini ke folder baru, misalnya `C:\KASFLOW-BARU`.
3. Buka PowerShell pada folder yang berisi file `artisan`.
4. Jalankan `composer install`.
5. Salin `.env.example` menjadi `.env`, lalu sesuaikan koneksi database.
6. Jalankan `php artisan key:generate`.
7. Jalankan `php artisan migrate` (bukan `migrate:fresh`).
8. Jalankan `php artisan serve`, lalu buka `http://127.0.0.1:8000`.

Jika menggunakan database MySQL lama, tetap gunakan database tersebut dan jangan menghapus tabel atau data. Migration Laravel akan melewati migration yang sudah tercatat sebagai `Ran`.

Perapian ini tidak menyertakan `.env` atau folder `vendor`; keduanya dibuat/dipasang di komputer lokal. Folder bukti foto yang memang ada di arsip sumber tetap dipertahankan.
