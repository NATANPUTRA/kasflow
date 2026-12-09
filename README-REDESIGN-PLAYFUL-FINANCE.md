# KasFlow — Playful Finance Refresh

Pembaruan visual pada dashboard KasFlow dengan konsep Playful Finance + Premium SaaS.

## Perubahan
- Hero dashboard dengan ilustrasi dompet, kartu, dan koin berbasis CSS.
- Animasi angka ringkasan keuangan saat dashboard dimuat.
- Animasi grafik batang, transisi konten, dan micro-interaction pada kartu/tombol/menu.
- Penyesuaian palet light mode navy + ice blue dan dark mode dark teal + mint.
- Animasi menghormati preferensi `prefers-reduced-motion`.
- Cache-busting asset CSS/JS diperbarui.

## Catatan
Perubahan ini berfokus pada frontend. API, autentikasi, OCR Gemini, database, dan alur transaksi tidak diubah.

Arsip distribusi sengaja tidak menyertakan `.env`, `.git`, `vendor`, `node_modules`, dan log. Pertahankan `.env` milik project yang sudah ada. Jika memasang sebagai salinan project baru, jalankan `composer install` dan siapkan `.env` sendiri.
