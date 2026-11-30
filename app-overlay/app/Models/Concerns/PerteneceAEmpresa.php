<?php

namespace App\Models\Concerns;

use App\Models\Empresa;
use App\Models\Usuario;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Auth;

/**
 * Filtro automático por empresa.
 *
 * - Administrador y Gestor (equipo de Mi legado): ven todas las empresas.
 * - Usuario de empresa y colaborador: solo ven los registros de su empresa,
 *   y lo que crean queda asignado a su empresa sin poder elegir otra.
 */
trait PerteneceAEmpresa
{
    public static function bootPerteneceAEmpresa(): void
    {
        static::addGlobalScope('empresa', function (Builder $query) {
            $usuario = Auth::user();

            if ($usuario instanceof Usuario && ! $usuario->esEquipoMilegado()) {
                $query->where($query->getModel()->qualifyColumn('empresa_id'), $usuario->empresa_id);
            }
        });

        static::creating(function ($modelo) {
            $usuario = Auth::user();

            if ($usuario instanceof Usuario && ! $usuario->esEquipoMilegado()) {
                $modelo->empresa_id = $usuario->empresa_id;
            }
        });
    }

    public function empresa(): BelongsTo
    {
        return $this->belongsTo(Empresa::class);
    }
}
