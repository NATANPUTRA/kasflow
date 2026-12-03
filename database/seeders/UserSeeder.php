<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Seed initial test accounts for admin and employee roles.
     */
    public function run(): void
    {
        $users = [
            [
                'name' => 'Admin Keuangan',
                'email' => 'admin@example.com',
                'password' => Hash::make('password123'),
                'role' => User::ROLE_ADMIN,
                'is_active' => true,
            ],
            [
                'name' => 'Budi Santoso',
                'email' => 'testuser@example.com',
                'password' => Hash::make('password123'),
                'role' => User::ROLE_EMPLOYEE,
                'is_active' => true,
            ],
        ];

        foreach ($users as $user) {
            User::updateOrCreate(
                ['email' => $user['email']],
                [
                    'name' => $user['name'],
                    'password' => $user['password'],
                    'role' => $user['role'],
                    'is_active' => $user['is_active'],
                ]
            );
        }
    }
}
