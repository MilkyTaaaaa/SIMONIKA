<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['lurah_id', 'periode', 'ringkasan', 'kendala', 'output', 'outcome'])]
class LaporanIntervensi extends Model
{
    protected $table = 'laporan_intervensi';

    public function lurah(): BelongsTo
    {
        return $this->belongsTo(User::class, 'lurah_id');
    }
}
