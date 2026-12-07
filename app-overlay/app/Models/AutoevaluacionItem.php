<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Calificación de un estándar dentro de una evaluación. La base calcula el
 * puntaje, impide calificar los que no aplican por tamaño (por_tamano) y
 * bloquea los cambios cuando la evaluación está finalizada.
 */
class AutoevaluacionItem extends Model
{
    public const CALIFICACIONES = [
        'sin_calificar' => 'Pendiente',
        'cumple' => 'Cumple totalmente',
        'no_cumple' => 'No cumple',
        'no_aplica' => 'No aplica',
    ];

    protected $table = 'autoevaluacion_items';

    public $timestamps = false;

    protected $guarded = ['id', 'puntaje', 'por_tamano', 'autoevaluacion_id', 'estandar_id'];

    protected function casts(): array
    {
        return ['por_tamano' => 'boolean', 'puntaje' => 'float', 'plan_fecha' => 'date'];
    }

    public function autoevaluacion(): BelongsTo
    {
        return $this->belongsTo(Autoevaluacion::class);
    }

    public function estandar(): BelongsTo
    {
        return $this->belongsTo(Estandar::class);
    }
}
