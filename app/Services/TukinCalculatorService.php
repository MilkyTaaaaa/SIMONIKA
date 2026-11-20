<?php

namespace App\Services;

use App\Models\Feedback;
use App\Models\LaporanHarian;
use App\Models\LaporanIntervensi;
use App\Models\PengaturanSistem;
use App\Models\Presensi;
use App\Models\User;
use Carbon\Carbon;

class TukinCalculatorService
{
    public static function konversiTierTukin(float $skorAkhir): int
    {
        if ($skorAkhir >= 90.0) {
            return 100;
        }
        if ($skorAkhir > 80.0) {
            return 90;
        }
        if ($skorAkhir > 70.0) {
            return 80;
        }
        if ($skorAkhir > 60.0) {
            return 40;
        }

        return 10;
    }

    public static function hitungBulanan(string $bulan): array
    {
        $awal = Carbon::parse($bulan . '-01')->startOfMonth();
        $akhir = $awal->copy()->endOfMonth();

        // Hitung hari kerja efektif Senin-Jumat
        $hariKerja = 0;
        for ($d = $awal->copy(); $d->lte($akhir); $d->addDay()) {
            if ($d->isWeekday()) {
                $hariKerja++;
            }
        }

        $pengaturan = PengaturanSistem::first();
        $batasIzin = $pengaturan ? (int) $pengaturan->batas_izin_sakit_per_bulan : 5;
        $minFeedbackLurah = $pengaturan ? (int) $pengaturan->min_feedback_lurah_per_bulan : 5;

        // Ambil seluruh pegawai (pamong & lurah)
        $pegawai = User::with('jabatan')
            ->whereIn('role', ['pamong', 'lurah'])
            ->orderByRaw("FIELD(role, 'lurah', 'pamong')")
            ->orderBy('name')
            ->get();

        $pegawaiIds = $pegawai->pluck('id');

        $presensiBulan = Presensi::whereBetween('date', [$awal->toDateString(), $akhir->toDateString()])
            ->whereIn('user_id', $pegawaiIds)
            ->get()
            ->groupBy('user_id');

        $laporanCount = LaporanHarian::whereBetween('date', [$awal->toDateString(), $akhir->toDateString()])
            ->whereIn('user_id', $pegawaiIds)
            ->selectRaw('user_id, count(*) as total')
            ->groupBy('user_id')
            ->pluck('total', 'user_id');

        $totalFeedbackBulan = Feedback::where('bulan', $bulan)->count();
        $sudahIntervensi = LaporanIntervensi::where('bulan', $bulan)->exists();

        // 1. Hitung Pamong terlebih dahulu untuk mendapatkan rata-rata kinerja seluruh pamong
        $hasilPamong = [];
        foreach ($pegawai->where('role', 'pamong') as $u) {
            $records = $presensiBulan->get($u->id, collect());
            $hadir = $records->whereIn('type', ['datang', 'tugas_luar'])->count();
            $izin = $records->where('type', 'izin')->count();
            $izinDiakui = min($izin, $batasIzin);

            $hariEfektif = min($hariKerja, $hadir + $izinDiakui);
            $persenPresensi = $hariKerja > 0
                ? round(($hariEfektif / $hariKerja) * 100, 2)
                : 0.0;

            $targetKegiatan = (int) ($u->jabatan?->beban_kerja_minimal_bulanan ?? 0);
            $realisasiKegiatan = (int) ($laporanCount->get($u->id, 0));
            $persenKinerja = $targetKegiatan > 0
                ? min(100.0, round(($realisasiKegiatan / $targetKegiatan) * 100, 2))
                : 0.0;

            $skorAkhir = round(($persenPresensi * 0.30) + ($persenKinerja * 0.70), 2);
            $persenTukin = self::konversiTierTukin($skorAkhir);
            $pagu = (int) ($u->pagu_tukin ?? 0);
            $nominal = (int) round($pagu * ($persenTukin / 100));

            $hasilPamong[] = [
                'user_id' => $u->id,
                'nama' => $u->name,
                'role' => 'pamong',
                'jabatan' => $u->jabatan?->nama_lokal,
                'padukuhan' => $u->padukuhan,
                'hari_kerja' => $hariKerja,
                'jumlah_hadir' => $hadir,
                'jumlah_izin_diakui' => $izinDiakui,
                'persentase_presensi' => $persenPresensi,
                'target_kegiatan' => $targetKegiatan,
                'realisasi_kegiatan' => $realisasiKegiatan,
                'persentase_kinerja' => $persenKinerja,
                'jumlah_feedback_lurah' => null,
                'persentase_feedback_lurah' => null,
                'sudah_laporan_intervensi' => null,
                'skor_akhir' => $skorAkhir,
                'persentase_tukin' => $persenTukin,
                'pagu_tukin' => $pagu,
                'nominal_tukin' => $nominal,
            ];
        }

        $rataRataKinerjaPamong = count($hasilPamong) > 0
            ? round(collect($hasilPamong)->avg('persentase_kinerja'), 2)
            : 0.0;

        // 2. Hitung Lurah: 30% Presensi Lurah + 65% Rata-rata Kinerja Pamong + 5% Feedback Lurah
        $hasilLurah = [];
        foreach ($pegawai->where('role', 'lurah') as $u) {
            $records = $presensiBulan->get($u->id, collect());
            $hadir = $records->whereIn('type', ['datang', 'tugas_luar'])->count();
            $izin = $records->where('type', 'izin')->count();
            $izinDiakui = min($izin, $batasIzin);

            $hariEfektif = min($hariKerja, $hadir + $izinDiakui);
            $persenPresensi = $hariKerja > 0
                ? round(($hariEfektif / $hariKerja) * 100, 2)
                : 0.0;

            $persenFeedback = $minFeedbackLurah > 0
                ? min(100.0, round(($totalFeedbackBulan / $minFeedbackLurah) * 100, 2))
                : 100.0;

            $skorAkhir = round(
                ($persenPresensi * 0.30) +
                ($rataRataKinerjaPamong * 0.65) +
                ($persenFeedback * 0.05),
                2
            );

            $persenTukin = self::konversiTierTukin($skorAkhir);
            $pagu = (int) ($u->pagu_tukin ?? 0);
            $nominal = (int) round($pagu * ($persenTukin / 100));

            $hasilLurah[] = [
                'user_id' => $u->id,
                'nama' => $u->name,
                'role' => 'lurah',
                'jabatan' => 'Lurah',
                'padukuhan' => null,
                'hari_kerja' => $hariKerja,
                'jumlah_hadir' => $hadir,
                'jumlah_izin_diakui' => $izinDiakui,
                'persentase_presensi' => $persenPresensi,
                'target_kegiatan' => null,
                'realisasi_kegiatan' => (int) ($laporanCount->get($u->id, 0)),
                'persentase_kinerja' => $rataRataKinerjaPamong,
                'jumlah_feedback_lurah' => $totalFeedbackBulan,
                'target_feedback_lurah' => $minFeedbackLurah,
                'persentase_feedback_lurah' => $persenFeedback,
                'sudah_laporan_intervensi' => $sudahIntervensi,
                'skor_akhir' => $skorAkhir,
                'persentase_tukin' => $persenTukin,
                'pagu_tukin' => $pagu,
                'nominal_tukin' => $nominal,
            ];
        }

        return [
            'bulan' => $bulan,
            'hari_kerja_efektif' => $hariKerja,
            'target_minimal_feedback_lurah' => $minFeedbackLurah,
            'sudah_laporan_intervensi' => $sudahIntervensi,
            'data' => array_merge($hasilLurah, $hasilPamong),
        ];
    }
}