<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserController extends Controller
{
    use ApiResponse;

    /**
     * Display a listing of users with optional role and active status filters.
     */
    public function index(Request $request): JsonResponse
    {
        $query = User::query()->orderBy('id');

        if ($request->filled('role')) {
            $query->where('role', $request->string('role')->toString());
        }

        $isActive = $this->parseBooleanQuery($request, 'is_active');
        if ($isActive !== null) {
            $query->where('is_active', $isActive);
        }

        $users = $query->get();

        return $this->successResponse(
            data: UserResource::collection($users),
            message: 'Daftar pengguna berhasil diambil.'
        );
    }

    /**
     * Store a newly created user in storage.
     */
    public function store(StoreUserRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => $validated['password'],
            'role' => $validated['role'],
            'is_active' => $validated['is_active'] ?? true,
        ]);

        DB::table('audit_logs')->insert(['user_id' => $request->user()->id, 'action' => 'user.created', 'subject_type' => 'user', 'subject_id' => $user->id, 'description' => 'Membuat pengguna ' . $user->name, 'new_values' => json_encode($user->only(['name', 'email', 'role', 'is_active'])), 'ip_address' => $request->ip(), 'created_at' => now(), 'updated_at' => now()]);

        return $this->successResponse(
            data: new UserResource($user),
            message: 'Pengguna berhasil dibuat.',
            status: 201
        );
    }

    /**
     * Display the specified user.
     */
    public function show(User $user): JsonResponse
    {
        return $this->successResponse(
            data: new UserResource($user),
            message: 'Detail pengguna berhasil diambil.'
        );
    }

    /**
     * Update the specified user in storage.
     */
    public function update(UpdateUserRequest $request, User $user): JsonResponse
    {
        $validated = $request->validated();
        $oldValues = $user->only(['name', 'email', 'role', 'is_active']);
        $actingUser = $request->user();

        if ($actingUser && $actingUser->id === $user->id) {
            if (array_key_exists('role', $validated) && $validated['role'] !== User::ROLE_ADMIN) {
                return $this->errorResponse('Anda tidak dapat menurunkan role akun Anda sendiri.', 422);
            }

            if (array_key_exists('is_active', $validated) && ! $validated['is_active']) {
                return $this->errorResponse('Anda tidak dapat menonaktifkan akun Anda sendiri.', 422);
            }
        }

        $attributes = collect($validated)
            ->only(['name', 'email', 'role', 'is_active'])
            ->all();

        if (! empty($validated['password'])) {
            $attributes['password'] = $validated['password'];
        }

        $user->update($attributes);

        if (array_key_exists('is_active', $attributes) && ! $user->is_active) {
            $user->tokens()->delete();
        }

        DB::table('audit_logs')->insert(['user_id' => $request->user()->id, 'action' => 'user.updated', 'subject_type' => 'user', 'subject_id' => $user->id, 'description' => 'Memperbarui pengguna ' . $user->name, 'old_values' => json_encode($oldValues), 'new_values' => json_encode($user->fresh()->only(['name', 'email', 'role', 'is_active'])), 'ip_address' => $request->ip(), 'created_at' => now(), 'updated_at' => now()]);

        return $this->successResponse(
            data: new UserResource($user->fresh()),
            message: 'Data pengguna berhasil diperbarui.'
        );
    }

    /**
     * Remove the specified user from storage if they have no transaction history.
     */
    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($request->user()?->id === $user->id) {
            return $this->errorResponse('Anda tidak dapat menghapus akun Anda sendiri.', 422);
        }

        if ($user->role === User::ROLE_ADMIN && User::where('role', User::ROLE_ADMIN)->where('is_active', true)->count() <= 1) {
            return $this->errorResponse('Akun admin aktif terakhir tidak dapat dihapus. Tambahkan admin pengganti terlebih dahulu.', 409);
        }

        if ($user->transactions()->exists() || $user->uploadedProofs()->exists()) {
            return $this->errorResponse(
                'Pengguna sudah memiliki riwayat transaksi dan tidak dapat dihapus. Nonaktifkan akun melalui status is_active.',
                409
            );
        }

        $userValues = $user->only(['name', 'email', 'role', 'is_active']);
        $user->tokens()->delete();
        $user->delete();
        DB::table('audit_logs')->insert(['user_id' => $request->user()->id, 'action' => 'user.deleted', 'subject_type' => 'user', 'subject_id' => $user->id, 'description' => 'Menghapus pengguna ' . $user->name, 'old_values' => json_encode($userValues), 'ip_address' => $request->ip(), 'created_at' => now(), 'updated_at' => now()]);

        return $this->successResponse(
            data: null,
            message: 'Pengguna berhasil dihapus.'
        );
    }
}
