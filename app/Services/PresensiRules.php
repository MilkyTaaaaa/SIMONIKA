<?php

namespace App\Services;

use App\Models\PengaturanSistem;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Aturan presensi yang bersumber dari tabel pengaturan_sistem.
 */
class PresensiRules
{
    public function __construct(public PengaturanSistem $pengaturan) {}

    /**
     * Ambil aturan dari pengaturan aktif; gagal bila admin belum mengatur sistem.
     */
    public static function fromDatabase(): self
    {
        $pengaturan = PengaturanSistem::aktif();

        if (! $pengaturan) {
            throw new HttpException(422, 'Pengaturan sistem belum dikonfigurasi oleh Admin.');
        }

        return new self($pengaturan);
    }

    public function isHariKerja(CarbonInterface $tanggal): bool
    {
        return $tanggal->isWeekday();
    }

    /**
     * @return array{masuk: string, pulang: string}
     */
    public function jadwal(CarbonInterface $tanggal): array
    {
        $isJumat = $tanggal->isFriday();

        return [
            'masuk' => substr((string) ($isJumat ? $this->pengaturan->jam_masuk_jumat : $this->pengaturan->jam_masuk_senin_kamis), 0, 5),
            'pulang' => substr((string) ($isJumat ? $this->pengaturan->jam_pulang_jumat : $this->pengaturan->jam_pulang_senin_kamis), 0, 5),
        ];
    }

    /**
     * Status kedatangan berdasarkan jam masuk + toleransi.
     */
    public function statusMasuk(CarbonInterface $waktu): string
    {
        $batas = Carbon::parse($waktu->toDateString().' '.$this->jadwal($waktu)['masuk'], $waktu->getTimezone())
            ->addMinutes((int) $this->pengaturan->toleransi_terlambat_menit);

        return $waktu->lessThanOrEqualTo($batas) ? 'tepat_waktu' : 'terlambat';
    }

    public function isPulangAwal(CarbonInterface $waktu): bool
    {
        $jamPulang = Carbon::parse($waktu->toDateString().' '.$this->jadwal($waktu)['pulang'], $waktu->getTimezone());

        return $waktu->lessThan($jamPulang);
    }

    /**
     * Jarak (meter) dari koordinat ke Balai Kalurahan, rumus haversine.
     */
    public function jarakKeKantor(float $latitude, float $longitude): int
    {
        $earthRadius = 6371000;
        $lat1 = deg2rad((float) $this->pengaturan->latitude_kantor);
        $lat2 = deg2rad($latitude);
        $deltaLat = $lat2 - $lat1;
        $deltaLng = deg2rad($longitude - (float) $this->pengaturan->longitude_kantor);

        $a = sin($deltaLat / 2) ** 2 + cos($lat1) * cos($lat2) * sin($deltaLng / 2) ** 2;

        return (int) round($earthRadius * 2 * atan2(sqrt($a), sqrt(1 - $a)));
    }

    public function dalamRadius(int $jarakMeter): bool
    {
        return $jarakMeter <= (int) $this->pengaturan->radius_meter;
    }

    /**
     * Jumlah hari kerja (Senin–Jumat) dalam satu bulan.
     */
    public static function jumlahHariKerja(CarbonInterface $bulan): int
    {
        $tanggal = $bulan->copy()->startOfMonth();
        $akhir = $bulan->copy()->endOfMonth();
        $jumlah = 0;

        while ($tanggal->lessThanOrEqualTo($akhir)) {
            if ($tanggal->isWeekday()) {
                $jumlah++;
            }
            $tanggal = $tanggal->addDay();
        }

        return $jumlah;
    }
}
