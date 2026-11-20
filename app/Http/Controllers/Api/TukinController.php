<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TukinBulanan;
use App\Services\TukinCalculatorService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TukinController extends Controller
{
    public function preview(Request $request)
    {
        $request->validate([
            'bulan' => 'sometimes|date_format:Y-m',
        ]);

        $bulan = $request->input('bulan', now()->format('Y-m'));
        $isLocked = TukinBulanan::where('bulan', $bulan)->exists();
        $hasil = TukinCalculatorService::hitungBulanan($bulan);

        return response()->json([
            'bulan' => $bulan,
            'is_locked' => $isLocked,
            'hari_kerja_efektif' => $hasil['hari_kerja_efektif'],
            'target_minimal_feedback_lurah' => $hasil['target_minimal_feedback_lurah'],
            'sudah_laporan_intervensi' => $hasil['sudah_laporan_intervensi'],
            'total_pagu_bulan_ini' => collect($hasil['data'])->sum('pagu_tukin'),
            'total_nominal_cair' => collect($hasil['data'])->sum('nominal_tukin'),
            'data' => $hasil['data'],
        ]);
    }

    public function lock(Request $request)
    {
        $validated = $request->validate([
            'bulan' => 'required|date_format:Y-m',
        ]);

        $bulan = $validated['bulan'];

        if (TukinBulanan::where('bulan', $bulan)->exists()) {
            return response()->json([
                'message' => "TUKIN untuk bulan {$bulan} sudah dikunci sebelumnya",
            ], 409);
        }

        $hasil = TukinCalculatorService::hitungBulanan($bulan);
        if (empty($hasil['data'])) {
            return response()->json([
                'message' => 'Tidak ada data pegawai untuk dihitung',
            ], 422);
        }

        $adminId = $request->user()->id;
        $now = now();

        DB::transaction(function () use ($hasil, $bulan, $adminId, $now) {
            foreach ($hasil['data'] as $row) {
                TukinBulanan::create([
                    'user_id' => $row['user_id'],
                    'bulan' => $bulan,
                    'role_saat_hitung' => $row['role'],
                    'jabatan_nama' => $row['jabatan'],
                    'hari_kerja' => $row['hari_kerja'],
                    'jumlah_hadir' => $row['jumlah_hadir'],
                    'jumlah_izin_diakui' => $row['jumlah_izin_diakui'],
                    'persentase_presensi' => $row['persentase_presensi'],
                    'target_kegiatan' => $row['target_kegiatan'],
                    'realisasi_kegiatan' => $row['realisasi_kegiatan'],
                    'persentase_kinerja' => $row['persentase_kinerja'],
                    'jumlah_feedback_lurah' => $row['jumlah_feedback_lurah'],
                    'persentase_feedback_lurah' => $row['persentase_feedback_lurah'],
                    'sudah_laporan_intervensi' => $row['sudah_laporan_intervensi'],
                    'skor_akhir' => $row['skor_akhir'],
                    'persentase_tukin' => $row['persentase_tukin'],
                    'pagu_tukin' => $row['pagu_tukin'],
                    'nominal_tukin' => $row['nominal_tukin'],
                    'locked_by' => $adminId,
                    'locked_at' => $now,
                ]);
            }
        });

        return response()->json([
            'message' => "Perhitungan TUKIN bulan {$bulan} berhasil dikunci",
            'bulan' => $bulan,
            'jumlah_pegawai' => count($hasil['data']),
            'total_nominal_cair' => collect($hasil['data'])->sum('nominal_tukin'),
        ], 201);
    }

    public function unlock(Request $request)
    {
        $request->validate([
            'bulan' => 'required|date_format:Y-m',
        ]);

        $bulan = $request->bulan;
        $deleted = TukinBulanan::where('bulan', $bulan)->delete();

        if ($deleted === 0) {
            return response()->json([
                'message' => "Data TUKIN bulan {$bulan} belum dikunci",
            ], 404);
        }

        return response()->json([
            'message' => "Kunci TUKIN bulan {$bulan} berhasil dibuka kembali",
        ]);
    }

    public function index(Request $request)
    {
        $request->validate([
            'bulan' => 'sometimes|date_format:Y-m',
            'user_id' => 'sometimes|integer|exists:users,id',
        ]);

        $user = $request->user();
        $bulan = $request->input('bulan', now()->format('Y-m'));

        $query = TukinBulanan::with('user:id,name,padukuhan')
            ->where('bulan', $bulan)
            ->orderByRaw("FIELD(role_saat_hitung, 'lurah', 'pamong')");

        // Pamong hanya bisa melihat rincian TUKIN miliknya sendiri
        if ($user->role === 'pamong') {
            $query->where('user_id', $user->id);
        } elseif ($request->filled('user_id')) {
            $query->where('user_id', $request->user_id);
        }

        $records = $query->get();

        // Jika belum dikunci, berikan estimasi berjalan agar user tetap mendapat transparansi
        if ($records->isEmpty()) {
            $estimasi = TukinCalculatorService::hitungBulanan($bulan);
            $dataEstimasi = collect($estimasi['data']);

            if ($user->role === 'pamong') {
                $dataEstimasi = $dataEstimasi->where('user_id', $user->id)->values();
            } elseif ($request->filled('user_id')) {
                $dataEstimasi = $dataEstimasi->where('user_id', $request->integer('user_id'))->values();
            }

            return response()->json([
                'bulan' => $bulan,
                'status' => 'estimasi_belum_dikunci',
                'data' => $dataEstimasi,
            ]);
        }

        $data = $records->map(fn ($t) => [
            'id' => $t->id,
            'user_id' => $t->user_id,
            'nama' => $t->user?->name,
            'role' => $t->role_saat_hitung,
            'jabatan' => $t->jabatan_nama,
            'padukuhan' => $t->user?->padukuhan,
            'hari_kerja' => $t->hari_kerja,
            'jumlah_hadir' => $t->jumlah_hadir,
            'jumlah_izin_diakui' => $t->jumlah_izin_diakui,
            'persentase_presensi' => $t->persentase_presensi,
            'target_kegiatan' => $t->target_kegiatan,
            'realisasi_kegiatan' => $t->realisasi_kegiatan,
            'persentase_kinerja' => $t->persentase_kinerja,
            'jumlah_feedback_lurah' => $t->jumlah_feedback_lurah,
            'persentase_feedback_lurah' => $t->persentase_feedback_lurah,
            'sudah_laporan_intervensi' => $t->sudah_laporan_intervensi,
            'skor_akhir' => $t->skor_akhir,
            'persentase_tukin' => $t->persentase_tukin,
            'pagu_tukin' => $t->pagu_tukin,
            'nominal_tukin' => $t->nominal_tukin,
            'locked_at' => $t->locked_at?->toIso8601String(),
        ]);

        return response()->json([
            'bulan' => $bulan,
            'status' => 'final_terkunci',
            'data' => $data,
        ]);
    }
}