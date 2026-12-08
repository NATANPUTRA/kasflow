<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Category\StoreCategoryRequest;
use App\Http\Requests\Category\UpdateCategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CategoryController extends Controller
{
    use ApiResponse;

    /**
     * Display a listing of categories with optional type and active status filters.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Category::query()->orderBy('id');

        if ($request->filled('type')) {
            $query->where('type', $request->string('type')->toString());
        }

        $isActive = $this->parseBooleanQuery($request, 'is_active');
        if ($isActive !== null) {
            $query->where('is_active', $isActive);
        }

        return $this->successResponse(
            data: CategoryResource::collection($query->get()),
            message: 'Daftar kategori berhasil diambil.'
        );
    }

    /**
     * Store a newly created category in storage.
     */
    public function store(StoreCategoryRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $category = Category::create([
            'name' => $validated['name'],
            'type' => $validated['type'],
            'description' => $validated['description'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        DB::table('audit_logs')->insert(['user_id' => $request->user()->id, 'action' => 'category.created', 'subject_type' => 'category', 'subject_id' => $category->id, 'description' => 'Membuat kategori ' . $category->name, 'new_values' => json_encode($category->only(['name', 'type', 'description', 'is_active'])), 'ip_address' => $request->ip(), 'created_at' => now(), 'updated_at' => now()]);

        return $this->successResponse(
            data: new CategoryResource($category),
            message: 'Kategori berhasil ditambahkan.',
            status: 201
        );
    }

    /**
     * Display the specified category.
     */
    public function show(Category $category): JsonResponse
    {
        return $this->successResponse(
            data: new CategoryResource($category),
            message: 'Detail kategori berhasil diambil.'
        );
    }

    /**
     * Update the specified category in storage.
     */
    public function update(UpdateCategoryRequest $request, Category $category): JsonResponse
    {
        $validated = $request->validated();
        $oldValues = $category->only(['name', 'type', 'description', 'is_active']);

        if (
            array_key_exists('type', $validated) &&
            $validated['type'] !== $category->type &&
            $category->transactions()->exists()
        ) {
            return $this->errorResponse(
                'Jenis kategori tidak dapat diubah karena sudah digunakan pada transaksi.',
                422
            );
        }

        $category->update(
            collect($validated)->only(['name', 'type', 'description', 'is_active'])->all()
        );

        DB::table('audit_logs')->insert(['user_id' => $request->user()->id, 'action' => 'category.updated', 'subject_type' => 'category', 'subject_id' => $category->id, 'description' => 'Memperbarui kategori ' . $category->name, 'old_values' => json_encode($oldValues), 'new_values' => json_encode($category->fresh()->only(['name', 'type', 'description', 'is_active'])), 'ip_address' => $request->ip(), 'created_at' => now(), 'updated_at' => now()]);

        return $this->successResponse(
            data: new CategoryResource($category->fresh()),
            message: 'Kategori berhasil diperbarui.'
        );
    }

    /**
     * Remove the specified category if it has no associated transactions.
     */
    public function destroy(Category $category): JsonResponse
    {
        if ($category->transactions()->exists()) {
            return $this->errorResponse(
                'Kategori sudah digunakan pada transaksi dan tidak dapat dihapus. Nonaktifkan kategori melalui status is_active.',
                409
            );
        }

        $oldValues = $category->only(['name', 'type', 'description', 'is_active']);
        $category->delete();
        DB::table('audit_logs')->insert(['user_id' => request()->user()->id, 'action' => 'category.deleted', 'subject_type' => 'category', 'subject_id' => $category->id, 'description' => 'Menghapus kategori ' . $category->name, 'old_values' => json_encode($oldValues), 'ip_address' => request()->ip(), 'created_at' => now(), 'updated_at' => now()]);

        return $this->successResponse(
            data: null,
            message: 'Kategori berhasil dihapus.'
        );
    }
}
