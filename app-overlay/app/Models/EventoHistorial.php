<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Historial del ticket. Solo se agregan filas: la base impide editar o borrar. */
class EventoHistorial extends Model
{
    protected $table = 'evento_historial';

    public const UPDATED_AT = null;

    /** Con zona horaria, para que PostgreSQL guarde la hora exacta. */
    protected $dateFormat = 'Y-m-d H:i:sP';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['detalle' => 'array'];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class);
    }
}
