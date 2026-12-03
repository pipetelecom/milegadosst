<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AutoevaluacionItem extends Model
{
    protected $table = 'autoevaluacion_items';

    public $timestamps = false;

    protected $guarded = ['id', 'puntaje'];

    public function autoevaluacion(): BelongsTo
    {
        return $this->belongsTo(Autoevaluacion::class);
    }
}
