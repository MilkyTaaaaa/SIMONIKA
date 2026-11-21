<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Feedback;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class FeedbackController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Feedback::with(['lurah.jabatan', 'penerima.jabatan'])->orderByDesc('created_at');

        if (! $user->isRole('lurah', 'admin')) {
            $query->whereHas('penerima', fn ($q) => $q->where('users.id', $user->id));
        }

        $items = $query->get()->map(function (Feedback $f) {
            $first = $f->penerima->first();
            $penerimaList = $f->penerima->map(fn (User $u) => [
                'id' => $u->id,
                'nama' => $u->name,
                'jabatan' => $u->jabatan?->nama_lokal ?? ucfirst($u->role),
            ])->values();

            $periodeLabel = $f->periode;
            try {
                $periodeLabel = Carbon::createFromFormat('Y-m', $f->periode)->locale('id')->translatedFormat('F Y');
            } catch (\Throwable) {
                // gunakan nilai mentah jika bukan format Y-m
            }

            return [
                'id' => $f->id,
                'nama' => $f->jenis === 'kolektif'
                    ? ($penerimaList->count() > 1 ? "Kolektif ({$penerimaList->count()} Pamong)" : ($first?->name ?? 'Semua Pamong'))
                    : ($first?->name ?? '—'),
                'jabatan' => $f->jenis === 'kolektif'
                    ? 'Pamong Kalurahan'
                    : ($first?->jabatan?->nama_lokal ?? ($first?->role ? ucfirst($first->role) : '—')),
                'penerima' => $penerimaList,
                'tanggal' => $f->created_at?->locale('id')->translatedFormat('d M Y') ?? '—',
                'periode' => $f->periode,
                'periodeLabel' => $periodeLabel,
                'jenis' => ucfirst($f->jenis),
                'catatan' => $f->catatan,
                'author' => ($f->lurah?->name ?? 'Lurah').' — '.($f->lurah?->jabatan?->nama_lokal ?? 'Lurah Hargomulyo'),
            ];
        })->values();

        return response()->json(['data' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'periode' => 'required|string|max:30',
            'jenis' => 'required|in:individu,kolektif',
            'catatan' => 'required|string|max:2000',
            'penerima_ids' => 'required|array|min:1',
            'penerima_ids.*' => 'integer|exists:users,id',
        ]);

        $feedback = Feedback::create([
            'lurah_id' => $request->user()->id,
            'periode' => $validated['periode'],
            'jenis' => $validated['jenis'],
            'catatan' => $validated['catatan'],
        ]);

        $feedback->penerima()->sync($validated['penerima_ids']);

        return response()->json([
            'message' => 'Feedback berhasil dikirim dan tersimpan ke database.',
            'data' => $feedback->load(['lurah', 'penerima.jabatan']),
        ], 201);
    }

    public function markRead(Request $request, Feedback $feedback): JsonResponse
    {
        $feedback->penerima()->updateExistingPivot($request->user()->id, [
            'dibaca_at' => now(),
        ]);

        return response()->json(['message' => 'Feedback ditandai sudah dibaca.']);
    }
}
