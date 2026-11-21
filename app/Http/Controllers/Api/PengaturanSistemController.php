<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PengaturanSistem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PengaturanSistemController extends Controller
{
    public function show(): JsonResponse
    {
        $pengaturan = PengaturanSistem::first();

        if (! $pengaturan) {
            return response()->json(null);
        }

        $data = $pengaturan->toArray();
        $data['tukin_tiers'] = $pengaturan->tiers();

        return response()->json($data);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'jam_masuk_senin_kamis' => 'sometimes|date_format:H:i',
            'jam_pulang_senin_kamis' => 'sometimes|date_format:H:i',
            'jam_masuk_jumat' => 'sometimes|date_format:H:i',
            'jam_pulang_jumat' => 'sometimes|date_format:H:i',
            'toleransi_terlambat_menit' => 'sometimes|integer|min:0',
            'radius_meter' => 'sometimes|integer|min:1',
            'latitude_kantor' => 'sometimes|numeric',
            'longitude_kantor' => 'sometimes|numeric',
            'batas_izin_sakit_per_bulan' => 'sometimes|integer|min:0',
            'deadline_laporan_malam' => 'sometimes|date_format:H:i',
            'max_ukuran_file_mb' => 'sometimes|integer|min:1',
            'bobot_presensi' => 'sometimes|integer|min:0|max:100',
            'bobot_kinerja' => 'sometimes|integer|min:0|max:100',
            'tukin_tiers' => 'sometimes|array',
            'tukin_tiers.*.min' => 'required_with:tukin_tiers|integer|min:0|max:100',
            'tukin_tiers.*.max' => 'required_with:tukin_tiers|integer|min:0|max:100',
            'tukin_tiers.*.persen' => 'required_with:tukin_tiers|integer|min:0|max:100',
            'tukin_tiers.*.kategori' => 'required_with:tukin_tiers|string|max:50',
        ]);

        $pengaturan = PengaturanSistem::firstOrFail();

        $bobotPresensi = $validated['bobot_presensi'] ?? $pengaturan->bobot_presensi;
        $bobotKinerja = $validated['bobot_kinerja'] ?? $pengaturan->bobot_kinerja;
        if ($bobotPresensi + $bobotKinerja !== 100) {
            return response()->json([
                'message' => 'Total bobot presensi dan bobot kinerja harus tepat 100%.',
                'errors' => ['bobot_presensi' => ['Total bobot komponen harus 100%.']],
            ], 422);
        }

        $pengaturan->update($validated);
        $data = $pengaturan->fresh()->toArray();
        $data['tukin_tiers'] = $pengaturan->tiers();

        return response()->json(['message' => 'Pengaturan berhasil diperbarui', 'data' => $data]);
    }
}
