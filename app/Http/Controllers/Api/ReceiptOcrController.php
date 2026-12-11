<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ReceiptOcrController extends Controller
{
    public function analyze(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:12288'],
        ]);

        $apiKey = config('services.gemini.key');
        $model = config('services.gemini.model', 'gemini-flash-latest');

        if (! $apiKey) {
            return response()->json([
                'success' => false,
                'message' => 'AI OCR belum dikonfigurasi. Tambahkan GEMINI_API_KEY pada file .env.',
            ], 503);
        }

        $file = $validated['image'];
        $mimeType = $file->getMimeType() ?: 'image/jpeg';
        $imageData = base64_encode(file_get_contents($file->getRealPath()));

        $prompt = <<<'PROMPT'
Kamu adalah sistem OCR nota belanja Indonesia yang harus mengekstrak data transaksi secara teliti.

TUGAS UTAMA:
1. Baca seluruh tulisan yang terlihat pada nota.
2. Salin teks nota ke raw_text selengkap mungkin.
3. Identifikasi nama toko dan tanggal transaksi jika terlihat.
4. Identifikasi TOTAL BELANJA / TOTAL BAYAR / GRAND TOTAL.
5. Baca SETIAP BARIS ITEM BARANG yang tercetak pada nota, bukan hanya totalnya.

EKSTRAKSI ITEM (WAJIB JIKA BARANG TERLIHAT):
- Untuk setiap baris barang, ambil nama barang, quantity/jumlah, harga satuan, dan subtotal baris.
- Jangan gabungkan beberapa barang menjadi satu item.
- Abaikan baris pembayaran, uang tunai, kembalian, nomor transaksi, nomor telepon, pajak, diskon, dan total sebagai item barang.
- Jika nama barang terbaca tetapi quantity atau harga tidak jelas, tetap kembalikan item tersebut; gunakan null untuk angka yang tidak terbaca.
- Jangan mengarang nama barang, jumlah, harga, atau subtotal.
- Jika quantity tidak dicetak tetapi item jelas berupa satu barang, quantity boleh 1.
- Angka rupiah dikembalikan sebagai angka bulat tanpa titik/koma.
- Quantity harus berupa angka JSON, bukan string berformat ribuan.
- Pada nota Indonesia, tulisan quantity "1.000" berarti 1 unit (atau 1,000 kg bila satuan berat dicetak), BUKAN 1000 unit. "2.000" berarti 2.
- Kembalikan quantity tersebut sebagai angka JSON 1 atau 2. Jangan keluarkan 1000 atau 2000 untuk notasi quantity dengan tiga angka desimal.
- Jika quantity memang benar-benar 1000 unit dan konteks nota jelas menunjukkan seribu unit, barulah kembalikan 1000.
- Jangan pernah memindahkan angka harga/subtotal ke quantity. Jika quantity tidak jelas, gunakan null.
- Pastikan subtotal sesuai yang tercetak. Jangan menghitung ulang atau mengubah nilai cetak hanya untuk membuat total cocok.
- Jika tidak ada baris barang yang terlihat, kembalikan items sebagai array kosong.

ATURAN NOMINAL TOTAL:
- Jangan mengambil nomor telepon, nomor transaksi, DPP/PPN, diskon, uang tunai, atau kembalian sebagai total.
- Utamakan TOTAL BELANJA, TOTAL BAYAR, atau GRAND TOTAL.
- Jika nominal total tidak terbaca, gunakan null. Jangan menebak.

FORMAT JSON WAJIB (tanpa markdown/code fence):
{
  "amount": 30200,
  "merchant": "Nama toko atau null",
  "date": "2026-12-07 atau null",
  "confidence": 0.95,
  "raw_text": "Seluruh teks nota yang berhasil dibaca",
  "items": [
    {
      "name": "Nama barang",
      "quantity": 2,
      "unit_price": 15000,
      "subtotal": 30000
    }
  ]
}

amount, unit_price, dan subtotal harus angka Rupiah tanpa pemisah ribuan atau null jika tidak terbaca. Items harus memuat semua baris barang yang terbaca. Raw_text jangan dikosongkan jika ada tulisan pada gambar.
PROMPT;

        try {
            // Maksimal 3 percobaan jika layanan Gemini sedang sibuk.
            $maxAttempts = 2;
            $response = null;

            for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
                $response = Http::timeout(20)
                    ->connectTimeout(10)
                    ->withHeaders([
                        'x-goog-api-key' => $apiKey,
                    ])
                    ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                        'contents' => [[
                            'parts' => [
                                ['text' => $prompt],
                                ['inline_data' => [
                                    'mime_type' => $mimeType,
                                    'data' => $imageData,
                                ]],
                            ],
                        ]],
                        'generationConfig' => [
                            'temperature' => 0,
                            'maxOutputTokens' => 4096,
                            'responseMimeType' => 'application/json',
                        ],
                    ]);

                if ($response->successful()) {
                    break;
                }

                $status = $response->status();

                // Hanya ulangi untuk error sementara dari server.
                $retryable = in_array($status, [429, 500, 502, 503, 504], true);

                if (! $retryable || $attempt === $maxAttempts) {
                    break;
                }

               $delay = 2;

                Log::warning('Gemini OCR retry', [
                    'status' => $status,
                    'attempt' => $attempt,
                    'next_attempt' => $attempt + 1,
                    'delay_seconds' => $delay,
                ]);

                sleep($delay);
            }

            if (! $response || ! $response->successful()) {
                $status = $response?->status();

                Log::warning('Gemini OCR request failed', [
                    'status' => $status,
                    'response' => Str::limit($response?->body() ?? '', 1200),
                ]);

                $message = match ($status) {
                    503 => 'Layanan Gemini sedang sibuk. Silakan coba beberapa saat lagi.',
                    429 => 'Batas permintaan AI tercapai. Silakan coba lagi nanti.',
                    400 => 'API Gemini menolak permintaan. Periksa API key dan konfigurasi.',
                    default => 'AI OCR gagal memproses nota. Silakan coba lagi.',
                };

                return response()->json([
                    'success' => false,
                    'message' => $message,
                ], 502);
            }

            $parts = data_get($response->json(), 'candidates.0.content.parts', []);

            $text = collect($parts)
                ->pluck('text')
                ->filter()
                ->implode("\n");

            $text = trim(preg_replace('/^```(?:json)?\s*|\s*```$/i', '', trim($text)));

            $parsed = json_decode($text, true);

            Log::info('GEMINI OCR RAW RESPONSE', [
                'text' => $text,
                'parsed' => $parsed,
            ]);

            if (! is_array($parsed)) {
                return response()->json([
                    'success' => false,
                    'message' => 'AI OCR memberi hasil yang tidak bisa dibaca. Coba foto ulang.',
                ], 422);
            }

            $rawAmount = $parsed['amount'] ?? null;

            $amount = is_scalar($rawAmount) && $rawAmount !== ''
                ? (int) preg_replace('/\D/', '', (string) $rawAmount)
                : null;

            if (! $amount || $amount < 100 || $amount > 1000000000) {
                $amount = null;
            }

            $confidence = is_numeric($parsed['confidence'] ?? null)
                ? max(0, min(1, (float) $parsed['confidence']))
                : 0;

            // Harga memakai format rupiah Indonesia (15.000 => 15000),
            // sedangkan quantity diperlakukan sebagai angka desimal (1.000 => 1).
            $parseReceiptMoney = static function ($value) {
                if ($value === null || $value === '' || ! is_scalar($value)) return null;
                if (is_numeric($value)) return (float) $value;
                $value = preg_replace('/[^0-9-]/', '', trim((string) $value));
                return $value !== '' && is_numeric($value) ? (float) $value : null;
            };

            $parseReceiptQuantity = static function ($value) {
                if ($value === null || $value === '' || ! is_scalar($value)) return null;
                if (is_numeric($value)) {
                    $quantity = (float) $value;

                    // Koreksi salah baca OCR yang mengubah notasi quantity 1.000
                    // menjadi 1000. Berlaku untuk kelipatan 1.000 yang masih wajar
                    // sebagai hasil salah baca nota, bukan untuk harga barang.
                    if (floor($quantity) === $quantity
                        && $quantity >= 1000
                        && $quantity <= 100000
                        && fmod($quantity, 1000) === 0.0) {
                        $quantity /= 1000;
                    }

                    return $quantity;
                }

                $value = trim((string) $value);
                $value = preg_replace('/[^0-9,.-]/', '', $value);
                if ($value === '') return null;

                // Quantity adalah angka desimal; jangan menghapus titik pada "1.000"
                // karena itu akan mengubah satu unit menjadi seribu unit.
                if (str_contains($value, ',') && str_contains($value, '.')) {
                    $lastComma = strrpos($value, ',');
                    $lastDot = strrpos($value, '.');
                    $decimalSeparator = $lastComma > $lastDot ? ',' : '.';
                    $thousandsSeparator = $decimalSeparator === ',' ? '.' : ',';
                    $value = str_replace($thousandsSeparator, '', $value);
                    $value = str_replace($decimalSeparator, '.', $value);
                } else {
                    $value = str_replace(',', '.', $value);
                }

                return is_numeric($value) ? (float) $value : null;
            };

            $items = collect(is_array($parsed['items'] ?? null) ? $parsed['items'] : [])
                ->take(100)
                ->map(function ($item) use ($parseReceiptMoney, $parseReceiptQuantity) {
                    if (! is_array($item)) return null;

                    $name = trim((string) ($item['name'] ?? ''));
                    if ($name === '') return null;

                    $quantity = $parseReceiptQuantity($item['quantity'] ?? null) ?? 1;
                    $unitPrice = $parseReceiptMoney($item['unit_price'] ?? null);
                    $subtotal = $parseReceiptMoney($item['subtotal'] ?? null);

                    if ($quantity <= 0 || $quantity > 100000) $quantity = 1;
                    if ($unitPrice !== null && ($unitPrice < 0 || $unitPrice > 9999999999999)) $unitPrice = null;
                    if ($subtotal !== null && ($subtotal < 0 || $subtotal > 9999999999999)) $subtotal = null;

                    return [
                        'name' => Str::limit($name, 180, ''),
                        'quantity' => $quantity,
                        'unit_price' => $unitPrice,
                        'subtotal' => $subtotal,
                    ];
                })
                ->filter()
                ->values()
                ->all();

            DB::table('receipt_scans')->insert([
                'user_id' => $request->user()->id,
                'amount' => $amount,
                'merchant' => is_string($parsed['merchant'] ?? null) ? Str::limit($parsed['merchant'], 255, '') : null,
                'receipt_date' => is_string($parsed['date'] ?? null) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $parsed['date'], $dateParts) && checkdate((int) $dateParts[2], (int) $dateParts[3], (int) $dateParts[1]) ? $parsed['date'] : null,
                'confidence' => $confidence,
                'provider' => 'gemini',
                'created_at' => now(), 'updated_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'AI OCR selesai.',
                'data' => [
                    'amount' => $amount,
                    'merchant' => is_string($parsed['merchant'] ?? null) ? $parsed['merchant'] : null,
                    'date' => is_string($parsed['date'] ?? null) ? $parsed['date'] : null,
                    'confidence' => $confidence,
                    'items' => $items,
                    'raw_text' => is_string($parsed['raw_text'] ?? null) ? $parsed['raw_text'] : '',
                ],
            ]);

        } catch (\Throwable $exception) {
            Log::error('AI OCR exception', [
                'message' => $exception->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'AI OCR tidak dapat dihubungi. Periksa koneksi server dan coba lagi.',
            ], 502);
        }
    }
}
