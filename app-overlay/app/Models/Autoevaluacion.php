<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class Autoevaluacion extends Model
{
    use PerteneceAEmpresa;

    public const VALORACIONES = [
        'critico' => 'Crítico',
        'moderadamente_aceptable' => 'Moderadamente aceptable',
        'aceptable' => 'Aceptable',
    ];

    protected $table = 'autoevaluaciones';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'fecha' => 'date',
            'puntaje_total' => 'decimal:2',
            'reportada_mintrabajo_en' => 'datetime',
        ];
    }

    /** Crea la autoevaluación con los 60 ítems (la base marca los que no aplican). */
    public static function iniciar(Empresa $empresa, Usuario $usuario, string $fecha): self
    {
        $id = DB::selectOne('select fn_iniciar_autoevaluacion(?, ?, ?) as id', [$empresa->id, $usuario->id, $fecha])->id;

        return static::withoutGlobalScopes()->findOrFail($id);
    }
}
