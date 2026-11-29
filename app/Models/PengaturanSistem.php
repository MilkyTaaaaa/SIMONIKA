<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PengaturanSistem extends Model
{
    protected $table = 'pengaturan_sistem';

    protected $fillable = [
        'jam_masuk_senin_kamis', 'jam_pulang_senin_kamis',
        'jam_masuk_jumat', 'jam_pulang_jumat',
        'toleransi_terlambat_menit', 'radius_meter',
        'latitude_kantor', 'longitude_kantor',
        'batas_izin_sakit_per_bulan', 'min_feedback_lurah_per_bulan',
        'bobot_presensi', 'bobot_kinerja', 'tukin_tiers',
        'deadline_laporan_malam',
        'max_ukuran_file_mb',
    ];

    protected $casts = [
        'bobot_presensi' => 'integer',
        'bobot_kinerja' => 'integer',
        'tukin_tiers' => 'array',
    ];

    public static function defaultTukinTiers(): array
    {
        return [
            ['min' => 90, 'max' => 100, 'persen' => 100, 'kategori' => 'Maksimal'],
            ['min' => 81, 'max' => 89,  'persen' => 90,  'kategori' => 'Baik Sekali'],
            ['min' => 70, 'max' => 80,  'persen' => 80,  'kategori' => 'Standar'],
            ['min' => 61, 'max' => 69,  'persen' => 40,  'kategori' => 'Cukup'],
            ['min' => 0,  'max' => 60,  'persen' => 10,  'kategori' => 'Evaluasi'],
        ];
    }
}