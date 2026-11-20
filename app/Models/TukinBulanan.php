<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TukinBulanan extends Model
{
    protected $table = 'tukin_bulanan';

    protected $fillable = [
        'user_id',
        'bulan',
        'role_saat_hitung',
        'jabatan_nama',
        'hari_kerja',
        'jumlah_hadir',
        'jumlah_izin_diakui',
        'persentase_presensi',
        'target_kegiatan',
        'realisasi_kegiatan',
        'persentase_kinerja',
        'jumlah_feedback_lurah',
        'persentase_feedback_lurah',
        'sudah_laporan_intervensi',
        'skor_akhir',
        'persentase_tukin',
        'pagu_tukin',
        'nominal_tukin',
        'locked_by',
        'locked_at',
    ];

    protected $casts = [
        'persentase_presensi' => 'float',
        'persentase_kinerja' => 'float',
        'persentase_feedback_lurah' => 'float',
        'skor_akhir' => 'float',
        'sudah_laporan_intervensi' => 'boolean',
        'locked_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function locker()
    {
        return $this->belongsTo(User::class, 'locked_by');
    }
}