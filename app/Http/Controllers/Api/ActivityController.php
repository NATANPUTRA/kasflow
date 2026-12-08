<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ActivityController extends Controller
{
    public function notifications(Request $request): JsonResponse
    {
        $items = DB::table('app_notifications')->where('user_id', $request->user()->id)
            ->latest()->limit(80)->get();
        $unread = DB::table('app_notifications')->where('user_id', $request->user()->id)->whereNull('read_at')->count();
        return response()->json(['success' => true, 'data' => $items, 'meta' => ['unread' => $unread]]);
    }

    public function readNotification(Request $request, int $id): JsonResponse
    {
        DB::table('app_notifications')->where('id', $id)->where('user_id', $request->user()->id)
            ->whereNull('read_at')->update(['read_at' => now(), 'updated_at' => now()]);
        return response()->json(['success' => true, 'message' => 'Notifikasi ditandai dibaca.']);
    }

    public function readAll(Request $request): JsonResponse
    {
        DB::table('app_notifications')->where('user_id', $request->user()->id)->whereNull('read_at')
            ->update(['read_at' => now(), 'updated_at' => now()]);
        return response()->json(['success' => true, 'message' => 'Semua notifikasi ditandai dibaca.']);
    }

    public function receiptHistory(Request $request): JsonResponse
    {
        $items = DB::table('receipt_scans')->where('user_id', $request->user()->id)
            ->latest()->limit(30)->get();
        return response()->json(['success' => true, 'data' => $items]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403);
        $query = DB::table('audit_logs')->leftJoin('users', 'users.id', '=', 'audit_logs.user_id')
            ->select('audit_logs.*', 'users.name as user_name')->latest('audit_logs.created_at');
        if ($request->filled('user_id')) $query->where('audit_logs.user_id', $request->integer('user_id'));
        if ($request->filled('from')) $query->whereDate('audit_logs.created_at', '>=', $request->date('from'));
        if ($request->filled('to')) $query->whereDate('audit_logs.created_at', '<=', $request->date('to'));
        return response()->json(['success' => true, 'data' => $query->paginate(30)]);
    }
}
