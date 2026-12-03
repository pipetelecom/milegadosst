<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Actividad económica de la tabla del Sistema General de Riesgos Laborales
 * (Decreto 768 de 2022). El código ARL de 7 dígitos es clase + CIIU + código
 * adicional. Catálogo de solo lectura.
 */
class ActividadRiesgo extends Model
{
    protected $table = 'actividades_riesgo';

    protected $primaryKey = 'codigo';

    protected $keyType = 'string';

    public $incrementing = false;

    public $timestamps = false;

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return ['clase' => 'integer'];
    }

    /** @return array{codigo: string, clase: int, ciiu: string, codigo_adicional: string, descripcion: string} */
    public function resumen(): array
    {
        return [
            'codigo' => $this->codigo,
            'clase' => $this->clase,
            'ciiu' => $this->ciiu,
            'codigo_adicional' => $this->codigo_adicional,
            'descripcion' => $this->descripcion,
        ];
    }
}
