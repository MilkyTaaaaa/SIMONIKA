<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LaporanIntervensi;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class LaporanIntervensiController extends Controller
{
    public function index(): JsonResponse
    {
        $items = LaporanIntervensi::with('lurah')
            ->orderByDesc('created_at')
            ->get()
            ->map(function (LaporanIntervensi $l) {
                $periodeLabel = $l->periode;
                try {
                    $periodeLabel = Carbon::createFromFormat('Y-m', $l->periode)->locale('id')->translatedFormat('F Y');
                } catch (\Throwable) {
                }

                return [
                    'id' => $l->id,
                    'periode' => $periodeLabel,
                    'periodeKode' => $l->periode,
                    'tanggal' => $l->created_at?->locale('id')->translatedFormat('d F Y') ?? '—',
                    'ringkasan' => $l->ringkasan,
                    'kendala' => $l->kendala ?? '—',
                    'output' => $l->output ?? '—',
                    'outcome' => $l->outcome ?? '—',
                    'penulis' => $l->lurah?->name ?? 'Lurah',
                    'status' => 'Terkirim',
                ];
            })
            ->values();

        return response()->json(['data' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'periode' => 'required|string|max:30',
            'ringkasan' => 'required|string|max:2000',
            'kendala' => 'nullable|string|max:2000',
            'output' => 'nullable|string|max:2000',
            'outcome' => 'nullable|string|max:2000',
        ]);

        $laporan = LaporanIntervensi::create([
            'lurah_id' => $request->user()->id,
            'periode' => $validated['periode'],
            'ringkasan' => $validated['ringkasan'],
            'kendala' => $validated['kendala'] ?? null,
            'output' => $validated['output'] ?? null,
            'outcome' => $validated['outcome'] ?? null,
        ]);

        return response()->json([
            'message' => 'Laporan intervensi berhasil disimpan.',
            'data' => $laporan,
        ], 201);
    }
}
