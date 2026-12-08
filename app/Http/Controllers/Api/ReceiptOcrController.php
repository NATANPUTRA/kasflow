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
Kamu adalah sistem OCR khusus untuk membaca nota belanja Indonesia.

TUGAS:
1. Baca seluruh tulisan yang terlihat pada gambar.
2. Salin teks nota ke raw_text selengkap mungkin.
3. Identifikasi nama toko.
4. Identifikasi tanggal transaksi.
5. Cari nominal TOTAL BELANJA atau TOTAL BAYAR.

ATURAN NOMINAL:
- Jangan mengambil nomor telepon.
- Jangan mengambil nomor transaksi.
- Jangan mengambil DPP atau PPN.
- Jangan mengambil diskon.
- Jangan mengambil uang tunai atau kembalian.
- Utamakan TOTAL BELANJA, TOTAL BAYAR, atau GRAND TOTAL.
- Jika nominal tidak terbaca, gunakan null.
- Jangan menebak nominal.

KEMBALIKAN JSON:
{
  "amount": 30200,
  "merchant": "Nama toko",
  "date": "2026-12-07",
  "confidence": 0.95,
  "raw_text": "Seluruh teks nota yang berhasil dibaca"
}

amount harus berupa angka Rupiah tanpa titik atau koma.
raw_text wajib berisi teks hasil pembacaan, bukan string kosong jika tulisan terlihat.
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
                            'maxOutputTokens' => 700,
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
