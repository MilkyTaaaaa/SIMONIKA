<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PengaturanSistem;
use Illuminate\Http\Request;

class PengaturanSistemController extends Controller
{
    public function show()
    {
        $pengaturan = PengaturanSistem::first() ?? PengaturanSistem::create([
            'jam_masuk_senin_kamis' => '07:30',
            'jam_pulang_senin_kamis' => '15:45',
            'jam_masuk_jumat' => '07:30',
            'jam_pulang_jumat' => '15:30',
            'toleransi_terlambat_menit' => 15,
            'radius_meter' => 100,
            'latitude_kantor' => -7.8685125,
            'longitude_kantor' => 110.0612656,
            'min_feedback_lurah_per_bulan' => 5,
            'bobot_presensi' => 30,
            'bobot_kinerja' => 70,
            'tukin_tiers' => PengaturanSistem::defaultTukinTiers(),
            'batas_izin_sakit_per_bulan' => 5,
            'deadline_laporan_malam' => '07:30',
            'max_ukuran_file_mb' => 5,
        ]);

        if (empty($pengaturan->tukin_tiers)) {
            $pengaturan->tukin_tiers = PengaturanSistem::defaultTukinTiers();
        }

        return response()->json($pengaturan);
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'jam_masuk_senin_kamis' => 'sometimes|date_format:H:i',
            'jam_pulang_senin_kamis' => 'sometimes|date_format:H:i',
            'jam_masuk_jumat' => 'sometimes|date_format:H:i',
            'jam_pulang_jumat' => 'sometimes|date_format:H:i',
            'toleransi_terlambat_menit' => 'sometimes|integer|min:0|max:180',
            'radius_meter' => 'sometimes|integer|min:10|max:50000',
            'latitude_kantor' => 'sometimes|numeric|between:-90,90',
            'longitude_kantor' => 'sometimes|numeric|between:-180,180',
            'min_feedback_lurah_per_bulan' => 'sometimes|integer|min:1|max:100',
            'bobot_presensi' => 'sometimes|integer|min:0|max:100',
            'bobot_kinerja' => 'sometimes|integer|min:0|max:100',
            'tukin_tiers' => 'sometimes|array|min:1',
            'tukin_tiers.*.min' => 'required|numeric|min:0|max:100',
            'tukin_tiers.*.max' => 'required|numeric|min:0|max:100',
            'tukin_tiers.*.persen' => 'required|integer|min:0|max:100',
            'tukin_tiers.*.kategori' => 'required|string|max:100',
            'batas_izin_sakit_per_bulan' => 'sometimes|integer|min:0|max:31',
            'deadline_laporan_malam' => 'sometimes|date_format:H:i',
            'max_ukuran_file_mb' => 'sometimes|integer|min:1|max:20',
        ]);

        $pengaturan = PengaturanSistem::firstOrFail();

        $masukSeninKamis = substr($validated['jam_masuk_senin_kamis'] ?? $pengaturan->jam_masuk_senin_kamis, 0, 5);
        $pulangSeninKamis = substr($validated['jam_pulang_senin_kamis'] ?? $pengaturan->jam_pulang_senin_kamis, 0, 5);
        if ($pulangSeninKamis <= $masukSeninKamis) {
            return response()->json([
                'message' => 'Jam pulang Senin-Kamis harus lebih besar dari jam masuk Senin-Kamis',
            ], 422);
        }

        $masukJumat = substr($validated['jam_masuk_jumat'] ?? $pengaturan->jam_masuk_jumat, 0, 5);
        $pulangJumat = substr($validated['jam_pulang_jumat'] ?? $pengaturan->jam_pulang_jumat, 0, 5);
        if ($pulangJumat <= $masukJumat) {
            return response()->json([
                'message' => 'Jam pulang Jumat harus lebih besar dari jam masuk Jumat',
            ], 422);
        }

        $bobotPresensi = $validated['bobot_presensi'] ?? $pengaturan->bobot_presensi ?? 30;
        $bobotKinerja = $validated['bobot_kinerja'] ?? $pengaturan->bobot_kinerja ?? 70;
        if (($bobotPresensi + $bobotKinerja) !== 100) {
            return response()->json([
                'message' => 'Total bobot_presensi dan bobot_kinerja harus berjumlah 100',
            ], 422);
        }

        $pengaturan->update($validated);
        $pengaturan->refresh();

        if (empty($pengaturan->tukin_tiers)) {
            $pengaturan->tukin_tiers = PengaturanSistem::defaultTukinTiers();
        }

        return response()->json([
            'message' => 'Pengaturan berhasil diperbarui',
            'data' => $pengaturan,
        ]);
    }
}