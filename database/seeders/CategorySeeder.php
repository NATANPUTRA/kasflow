<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Seed initial income and expense categories.
     */
    public function run(): void
    {
        $categories = [
            [
                'name' => 'Penjualan',
                'type' => Category::TYPE_INCOME,
                'description' => 'Pemasukan dari penjualan produk atau jasa perusahaan',
                'is_active' => true,
            ],
            [
                'name' => 'Pembayaran Proyek',
                'type' => Category::TYPE_INCOME,
                'description' => 'Pemasukan dari termin atau pelunasan proyek klien',
                'is_active' => true,
            ],
            [
                'name' => 'Pendapatan Lainnya',
                'type' => Category::TYPE_INCOME,
                'description' => 'Pemasukan lain-lain perusahaan',
                'is_active' => true,
            ],
            [
                'name' => 'Operasional Kantor',
                'type' => Category::TYPE_EXPENSE,
                'description' => 'Biaya alat tulis, listrik, internet, dan kebutuhan kantor',
                'is_active' => true,
            ],
            [
                'name' => 'Transportasi',
                'type' => Category::TYPE_EXPENSE,
                'description' => 'Biaya BBM, tol, parkir, dan perjalanan dinas',
                'is_active' => true,
            ],
            [
                'name' => 'Konsumsi & Akomodasi',
                'type' => Category::TYPE_EXPENSE,
                'description' => 'Biaya konsumsi rapat dan akomodasi tugas lapangan',
                'is_active' => true,
            ],
            [
                'name' => 'Pemeliharaan',
                'type' => Category::TYPE_EXPENSE,
                'description' => 'Biaya perawatan dan perbaikan perangkat atau aset kantor',
                'is_active' => true,
            ],
        ];

        foreach ($categories as $category) {
            Category::updateOrCreate(
                [
                    'name' => $category['name'],
                    'type' => $category['type'],
                ],
                [
                    'description' => $category['description'],
                    'is_active' => $category['is_active'],
                ]
            );
        }
    }
}
