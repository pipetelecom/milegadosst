<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Alerta;
use App\Models\Autoevaluacion;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** Panel principal del equipo de Mi legado: cómo va cada empresa. */
class PanelController extends Controller
{
    public function index(): Response
    {
        $empresas = DB::table('v_cumplimiento_empresas')
            ->orderByRaw('puntaje_total asc nulls first')
            ->get()
            ->map(fn ($e) => [
                'id' => $e->empresa_id,
                'razonSocial' => $e->razon_social,
                'grupoEstandares' => (int) $e->grupo_estandares,
                'ultimaAutoevaluacion' => $e->ultima_autoevaluacion,
                'puntaje' => $e->puntaje_total !== null ? (float) $e->puntaje_total : null,
                'valoracion' => $e->valoracion,
                'valoracionLegible' => Autoevaluacion::VALORACIONES[$e->valoracion] ?? 'Sin autoevaluación',
                'eventosAbiertos' => (int) $e->eventos_abiertos,
                'accionesVencidas' => (int) $e->acciones_vencidas,
                'alertasAbiertas' => (int) $e->alertas_abiertas,
            ]);

        $alertas = Alerta::abiertas()
            ->with('empresa:id,razon_social')
            ->orderByRaw("case nivel when 'critica' then 0 when 'alta' then 1 when 'media' then 2 else 3 end")
            ->orderBy('vence_en')
            ->limit(10)
            ->get()
            ->map(fn (Alerta $a) => [
                'id' => $a->id,
                'nivel' => $a->nivel,
                'titulo' => $a->titulo,
                'mensaje' => $a->mensaje,
                'empresa' => $a->empresa?->razon_social,
                'venceEn' => $a->vence_en?->toDateString(),
            ]);

        return Inertia::render('milegado/panel', [
            'resumen' => [
                'empresas' => $empresas->count(),
                'criticas' => $empresas->where('valoracion', 'critico')->count(),
                'eventosAbiertos' => $empresas->sum('eventosAbiertos'),
                'alertasCriticas' => Alerta::abiertas()->where('nivel', 'critica')->count(),
            ],
            'empresas' => $empresas->values(),
            'alertas' => $alertas,
        ]);
    }
}
