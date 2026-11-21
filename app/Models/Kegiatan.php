<?php

namespace App\Models;

use Database\Factories\KegiatanFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'user_id', 'tanggal', 'nama', 'lokasi', 'kategori', 'deskripsi', 'output', 'kendala',
    'bukti', 'bukti_nama', 'bukti_ukuran', 'is_malam', 'status', 'dikirim_at',
    'verifikasi', 'catatan_verifikasi', 'diverifikasi_oleh',
])]
class Kegiatan extends Model
{
    /** @use HasFactory<KegiatanFactory> */
    use HasFactory;

    protected $table = 'kegiatan';

    protected function casts(): array
    {
        return [
            'tanggal' => 'date:Y-m-d',
            'is_malam' => 'boolean',
            'dikirim_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function verifikator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'diverifikasi_oleh');
    }
}
