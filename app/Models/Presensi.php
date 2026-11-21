<?php

namespace App\Models;

use Database\Factories\PresensiFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'user_id', 'tanggal', 'jenis', 'status_masuk',
    'jam_masuk', 'latitude_masuk', 'longitude_masuk', 'jarak_masuk_meter', 'foto_masuk',
    'jam_pulang', 'latitude_pulang', 'longitude_pulang', 'jarak_pulang_meter', 'foto_pulang',
    'pulang_awal', 'alasan_pulang_awal',
    'lokasi_tugas', 'keterangan', 'lampiran', 'lampiran_nama', 'verifikasi',
])]
class Presensi extends Model
{
    /** @use HasFactory<PresensiFactory> */
    use HasFactory;

    protected $table = 'presensi';

    public const JENIS_LABEL = [
        'hadir' => 'Hadir',
        'tugas_luar' => 'Tugas Luar',
        'izin' => 'Izin',
        'sakit' => 'Sakit',
        'cuti' => 'Cuti',
    ];

    protected function casts(): array
    {
        return [
            'tanggal' => 'date:Y-m-d',
            'pulang_awal' => 'boolean',
            'latitude_masuk' => 'float',
            'longitude_masuk' => 'float',
            'latitude_pulang' => 'float',
            'longitude_pulang' => 'float',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Label status gabungan untuk tampilan (Tepat Waktu, Terlambat, Tugas Luar, Izin, ...).
     */
    public function statusLabel(): string
    {
        if ($this->jenis === 'hadir') {
            return $this->status_masuk === 'terlambat' ? 'Terlambat' : 'Tepat Waktu';
        }

        return self::JENIS_LABEL[$this->jenis] ?? $this->jenis;
    }

    /**
     * Kode status gabungan: tepat_waktu | terlambat | tugas_luar | izin | sakit | cuti.
     */
    public function statusKode(): string
    {
        return $this->jenis === 'hadir' ? ($this->status_masuk ?? 'tepat_waktu') : $this->jenis;
    }
}
