<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PengaturanSistem extends Model
{
    protected $table = 'pengaturan_sistem';

    /**
     * Aturan konversi skor TUKIN bawaan (dipakai bila kolom tukin_tiers masih kosong).
     *
     * @var array<int, array{min: int, max: int, persen: int, kategori: string}>
     */
    public const DEFAULT_TIERS = [
        ['min' => 90, 'max' => 100, 'persen' => 100, 'kategori' => 'Maksimal'],
        ['min' => 81, 'max' => 89, 'persen' => 90, 'kategori' => 'Baik Sekali'],
        ['min' => 70, 'max' => 80, 'persen' => 80, 'kategori' => 'Standar'],
        ['min' => 61, 'max' => 69, 'persen' => 40, 'kategori' => 'Cukup'],
        ['min' => 0, 'max' => 60, 'persen' => 10, 'kategori' => 'Evaluasi'],
    ];

    protected $fillable = [
        'jam_masuk_senin_kamis', 'jam_pulang_senin_kamis',
        'jam_masuk_jumat', 'jam_pulang_jumat',
        'toleransi_terlambat_menit', 'radius_meter',
        'latitude_kantor', 'longitude_kantor',
        'batas_izin_sakit_per_bulan', 'deadline_laporan_malam',
        'max_ukuran_file_mb',
        'bobot_presensi', 'bobot_kinerja', 'tukin_tiers',
    ];

    protected function casts(): array
    {
        return [
            'latitude_kantor' => 'float',
            'longitude_kantor' => 'float',
            'tukin_tiers' => 'array',
            'bobot_presensi' => 'integer',
            'bobot_kinerja' => 'integer',
        ];
    }

    /**
     * Pengaturan aktif. Mengembalikan null bila admin belum pernah menyimpan pengaturan.
     */
    public static function aktif(): ?self
    {
        return self::query()->first();
    }

    /**
     * @return array<int, array{min: int, max: int, persen: int, kategori: string}>
     */
    public function tiers(): array
    {
        return $this->tukin_tiers ?: self::DEFAULT_TIERS;
    }
}
