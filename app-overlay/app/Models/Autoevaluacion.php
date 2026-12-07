<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

/**
 * Evaluación de Estándares Mínimos (Res. 0312 de 2019). La base calcula el
 * puntaje y el nivel, marca los ítems que no aplican por tamaño, permite una
 * sola evaluación en curso por empresa y no deja cambiar ni borrar una finalizada.
 */
class Autoevaluacion extends Model
{
    use PerteneceAEmpresa;

    public const VALORACIONES = [
        'critico' => 'Crítico',
        'moderadamente_aceptable' => 'Moderadamente aceptable',
        'aceptable' => 'Aceptable',
    ];

    public const ESTADOS = [
        'borrador' => 'En curso',
        'finalizada' => 'Finalizada',
        'reportada' => 'Reportada al Ministerio',
    ];

    /** Artículo de la Res. 0312 según el grupo de estándares. */
    public const ARTICULOS = [7 => 'Artículo 3', 21 => 'Artículo 9', 60 => 'Artículo 16'];

    protected $table = 'autoevaluaciones';

    protected $dateFormat = 'Y-m-d H:i:sP';

    protected $guarded = ['id', 'empresa_id', 'estado', 'puntaje_total', 'valoracion', 'grupo_estandares', 'finalizada_en'];

    protected function casts(): array
    {
        return [
            'fecha' => 'date',
            'puntaje_total' => 'float',
            'grupo_estandares' => 'integer',
            'numero_trabajadores' => 'integer',
            'clase_riesgo' => 'integer',
            'datos_generales' => 'array',
            'reportada_mintrabajo_en' => 'datetime',
            'finalizada_en' => 'datetime',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(AutoevaluacionItem::class)->orderBy('estandar_id');
    }

    public function realizador(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'realizada_por')->withTrashed();
    }

    public function enCurso(): bool
    {
        return $this->estado === 'borrador';
    }

    /** Crea la evaluación con los 60 ítems para los trabajadores y la clase dados. */
    public static function iniciar(Empresa $empresa, Usuario $usuario, string $fecha, int $trabajadores, int $clase): self
    {
        $id = DB::selectOne('select fn_iniciar_autoevaluacion(?, ?, ?::date, ?, ?::smallint) as id',
            [$empresa->id, $usuario->id, $fecha, $trabajadores, $clase])->id;

        return static::withoutGlobalScopes()->findOrFail($id);
    }

    /** Cambia trabajadores/clase y recalcula qué aplica. Devuelve las calificaciones descartadas. */
    public function recalcular(int $trabajadores, int $clase): int
    {
        return (int) DB::selectOne('select fn_evaluacion_recalcular(?, ?, ?::smallint) as n', [$this->id, $trabajadores, $clase])->n;
    }

    /** Cuántas calificaciones se perderían con esos trabajadores y clase (sin cambiar nada). */
    public function descartesSi(int $trabajadores, int $clase): int
    {
        return (int) DB::selectOne(
            "select count(*) as n from autoevaluacion_items i join estandares e on e.id = i.estandar_id
             where i.autoevaluacion_id = ? and not i.por_tamano and i.calificacion <> 'sin_calificar'
               and not fn_estandar_aplica(e, fn_grupo_estandares(?, ?::smallint))",
            [$this->id, $trabajadores, $clase])->n;
    }
}
