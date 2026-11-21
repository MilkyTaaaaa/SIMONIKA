<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable(['lurah_id', 'periode', 'jenis', 'catatan'])]
class Feedback extends Model
{
    protected $table = 'feedback';

    public function lurah(): BelongsTo
    {
        return $this->belongsTo(User::class, 'lurah_id');
    }

    public function penerima(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'feedback_penerima')->withPivot('dibaca_at');
    }
}
