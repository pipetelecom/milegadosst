<?php

namespace App\Http\Middleware;

use App\Models\Alerta;
use App\Models\Evento;
use App\Models\Usuario;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * 1. Le dice a PostgreSQL quién es el usuario (app.usuario_id), para que el
 *    historial de los tickets registre quién hizo cada cambio.
 * 2. Comparte con todas las pantallas el usuario, su rol y las alertas abiertas.
 */
class MilegadoContexto
{
    public function handle(Request $request, Closure $next): Response
    {
        $usuario = $request->user();

        if ($usuario instanceof Usuario) {
            DB::select("select set_config('app.usuario_id', ?, false)", [(string) $usuario->id]);
        }

        Inertia::share('milegado', fn () => [
            'usuario' => $usuario instanceof Usuario ? [
                'id' => $usuario->id,
                'nombres' => $usuario->nombres,
                'nombreCompleto' => $usuario->nombreCompleto(),
                'tipo' => $usuario->tipo,
                'rol' => $usuario->rolLegible(),
                'empresa' => $usuario->empresa?->only(['id', 'razon_social']),
                'puedeBorrar' => $usuario->can('borrar'),
                'puedeGestionarEmpresas' => $usuario->can('gestionar-empresas'),
                // Módulos que ve la empresa del usuario (el equipo de Mi legado ve todos: null).
                'modulos' => $usuario->esEquipoMilegado() ? null : $this->modulosDe($usuario),
            ] : null,
            'alertasAbiertas' => $usuario instanceof Usuario ? $this->alertasAbiertas($usuario) : 0,
            'accidentesAbiertos' => $usuario instanceof Usuario && $usuario->can('ver-accidentes')
                ? Evento::where('estado', '<>', 'cerrado')->count()
                : 0,
            'flash' => [
                'exito' => $request->session()->get('exito'),
                'error' => $request->session()->get('error'),
            ],
            'soporteWhatsapp' => config('milegado.soporte_whatsapp'),
        ]);

        return $next($request);
    }

    /** Avisos abiertos visibles: sin los de accidentes si la empresa no tiene ese módulo. */
    private function alertasAbiertas(Usuario $usuario): int
    {
        return Alerta::abiertas()
            ->when(! $usuario->can('ver-accidentes'), fn ($q) => $q->where(fn ($w) => $w->whereNull('referencia_type')->orWhere('referencia_type', '<>', 'evento')))
            ->count();
    }

    /** @return list<string> */
    private function modulosDe(Usuario $usuario): array
    {
        if (! $usuario->empresa_id) {
            return [];
        }

        return DB::table('empresa_modulos')
            ->join('modulos', 'modulos.id', '=', 'empresa_modulos.modulo_id')
            ->where('empresa_modulos.empresa_id', $usuario->empresa_id)
            ->where('empresa_modulos.habilitado', true)
            ->pluck('modulos.codigo')
            ->all();
    }
}
