<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** Acción de mejora: viene de un ítem incumplido, un accidente o (fase 2) una auditoría. */
class Accion extends Model
{
    use PerteneceAEmpresa;

    protected $table = 'acciones';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'fecha_limite' => 'date',
            'ejecutada_en' => 'date',
            'verificada_en' => 'datetime',
        ];
    }

    public function origen(): MorphTo
    {
        return $this->morphTo();
    }

    public function responsable(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'responsable_id');
    }
}
