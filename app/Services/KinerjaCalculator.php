<?php

namespace App\Services;

use App\Models\Kegiatan;
use App\Models\PengaturanSistem;
use App\Models\Presensi;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * Menghitung rekap presensi, capaian kinerja, dan estimasi TUKIN dari data presensi & kegiatan.
 *
 * Aturan:
 * - Hari kerja = Senin–Jumat dalam bulan tersebut.
 * - Kehadiran = presensi berjenis hadir + tugas_luar.
 * - Realisasi kegiatan = kegiatan berstatus terkirim yang tidak ditolak.
 * - Target = beban_kerja_minimal_bulanan pada jabatan.
 * - Skor = bobot_presensi% × persen kehadiran + bobot_kinerja% × persen capaian.
 */
class KinerjaCalculator
{
    public function __construct(public ?PengaturanSistem $pengaturan = null)
    {
        $this->pengaturan ??= PengaturanSistem::aktif();
    }

    /**
     * @return array<string, mixed>
     */
    public function hitung(User $user, CarbonInterface $bulan): array
    {
        return $this->hitungBanyak(collect([$user]), $bulan)->first();
    }

    /**
     * @param  Collection<int, User>  $users
     * @return Collection<int, array<string, mixed>>
     */
    public function hitungBanyak(Collection $users, CarbonInterface $bulan): Collection
    {
        if ($users->isEmpty()) {
            return collect();
        }
        if ($users instanceof \Illuminate\Database\Eloquent\Collection) {
            $users->loadMissing('jabatan');
        } else {
            $users->each(fn (User $u) => $u->loadMissing('jabatan'));
        }
        $ids = $users->pluck('id');
        $awal = $bulan->copy()->startOfMonth()->toDateString();
        $akhir = $bulan->copy()->endOfMonth()->toDateString();

        $presensi = Presensi::query()
            ->whereIn('user_id', $ids)
            ->whereBetween('tanggal', [$awal, $akhir])
            ->selectRaw("user_id,
                SUM(CASE WHEN jenis = 'hadir' THEN 1 ELSE 0 END) as hadir,
                SUM(CASE WHEN jenis = 'hadir' AND status_masuk = 'terlambat' THEN 1 ELSE 0 END) as terlambat,
                SUM(CASE WHEN jenis = 'tugas_luar' THEN 1 ELSE 0 END) as tugas_luar,
                SUM(CASE WHEN jenis IN ('izin', 'sakit', 'cuti') THEN 1 ELSE 0 END) as izin")
            ->groupBy('user_id')
            ->get()
            ->keyBy('user_id');

        $kegiatan = Kegiatan::query()
            ->whereIn('user_id', $ids)
            ->whereBetween('tanggal', [$awal, $akhir])
            ->where('status', 'terkirim')
            ->selectRaw("user_id,
                SUM(CASE WHEN verifikasi <> 'ditolak' THEN 1 ELSE 0 END) as realisasi,
                SUM(CASE WHEN verifikasi = 'disetujui' THEN 1 ELSE 0 END) as disetujui")
            ->groupBy('user_id')
            ->get()
            ->keyBy('user_id');

        $hariKerja = PresensiRules::jumlahHariKerja($bulan);

        return $users->map(function (User $user) use ($presensi, $kegiatan, $hariKerja, $bulan) {
            $p = $presensi->get($user->id);
            $k = $kegiatan->get($user->id);

            $hadir = (int) ($p->hadir ?? 0);
            $terlambat = (int) ($p->terlambat ?? 0);
            $tugasLuar = (int) ($p->tugas_luar ?? 0);
            $izin = (int) ($p->izin ?? 0);
            $totalHadir = $hadir + $tugasLuar;
            $presensiPersen = $hariKerja > 0 ? min(100, round($totalHadir / $hariKerja * 100, 2)) : 0;

            $target = (int) ($user->jabatan?->beban_kerja_minimal_bulanan ?? 0);
            $realisasi = (int) ($k->realisasi ?? 0);
            $kinerjaPersen = $target > 0 ? min(100, round($realisasi / $target * 100, 2)) : 0;

            $skor = null;
            $tier = null;
            if ($this->pengaturan) {
                $skor = round(
                    $this->pengaturan->bobot_presensi * $presensiPersen / 100
                    + $this->pengaturan->bobot_kinerja * $kinerjaPersen / 100,
                    2
                );
                $tier = $this->tierUntuk($skor);
            }

            $pagu = $user->pagu_tukin;
            $tukinPersen = $tier['persen'] ?? null;

            return [
                'userId' => $user->id,
                'nama' => $user->name,
                'nip' => $user->nip,
                'role' => $user->role,
                'jabatanId' => $user->jabatan_id,
                'jabatan' => $user->jabatan?->nama_lokal,
                'padukuhan' => $user->padukuhan,
                'periode' => $bulan->format('Y-m'),
                'periodeLabel' => $bulan->copy()->locale('id')->translatedFormat('F Y'),
                'hariKerja' => $hariKerja,
                'hadir' => $hadir,
                'tepatWaktu' => $hadir - $terlambat,
                'terlambat' => $terlambat,
                'tugasLuar' => $tugasLuar,
                'izin' => $izin,
                'totalHadir' => $totalHadir,
                'presensiPersen' => $presensiPersen,
                'target' => $target,
                'realisasi' => $realisasi,
                'disetujui' => (int) ($k->disetujui ?? 0),
                'kinerjaPersen' => $kinerjaPersen,
                'bobotPresensi' => $this->pengaturan?->bobot_presensi,
                'bobotKinerja' => $this->pengaturan?->bobot_kinerja,
                'kontribusiPresensi' => $this->pengaturan ? round($this->pengaturan->bobot_presensi * $presensiPersen / 100, 2) : null,
                'kontribusiKinerja' => $this->pengaturan ? round($this->pengaturan->bobot_kinerja * $kinerjaPersen / 100, 2) : null,
                'skor' => $skor,
                'kategori' => $tier['kategori'] ?? null,
                'tukinPersen' => $tukinPersen,
                'paguTukin' => $pagu,
                'tukinNominal' => ($pagu !== null && $tukinPersen !== null) ? (int) round($pagu * $tukinPersen / 100) : null,
            ];
        })->values();
    }

    /**
     * @return array{min: int, max: int, persen: int, kategori: string}|null
     */
    public function tierUntuk(float $skor): ?array
    {
        $nilai = (int) floor($skor);

        foreach ($this->pengaturan?->tiers() ?? [] as $tier) {
            if ($nilai >= $tier['min'] && $nilai <= $tier['max']) {
                return $tier;
            }
        }

        return null;
    }
}
