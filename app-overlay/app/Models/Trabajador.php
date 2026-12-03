<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Colaborador de una empresa: la misma persona en accidentes, capacitaciones e inducción. */
class Trabajador extends Model
{
    use PerteneceAEmpresa, SoftDeletes;

    protected $table = 'trabajadores';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'fecha_nacimiento' => 'date',
            'fecha_ingreso' => 'date',
            'fecha_retiro' => 'date',
            'activo' => 'boolean',
        ];
    }

    /** Actividad de la empresa con la que está afiliado a la ARL (define su clase de riesgo). */
    public function actividad(): BelongsTo
    {
        return $this->belongsTo(ActividadRiesgo::class, 'actividad_codigo');
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class);
    }
}
