<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Alerta;
use App\Models\Evento;
use App\Support\Plazo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** Avisos de la campana. Cada usuario ve los de su empresa (filtro del modelo); el equipo ve todos. */
class AlertaController extends Controller
{
    /** Avisos que se pueden marcar como vistos a mano (los demás se resuelven solos). */
    private const MARCABLES = ['nuevo_incidente'];

    public function index(): JsonResponse
    {
        $verAccidentes = Gate::allows('ver-accidentes');

        $alertas = Alerta::abiertas()
            ->with('empresa:id,razon_social')
            ->when(! $verAccidentes, fn ($q) => $q->where(fn ($w) => $w->whereNull('referencia_type')->orWhere('referencia_type', '<>', 'evento')))
            ->orderByRaw("CASE nivel WHEN 'critica' THEN 0 WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END")
            ->orderByRaw('vence_en ASC NULLS LAST')
            ->orderByDesc('id')
            ->limit(30)
            ->get();

        return response()->json($alertas->map(fn (Alerta $a) => [
            'id' => $a->id,
            'nivel' => $a->nivel,
            'titulo' => $a->titulo,
            'mensaje' => $a->mensaje,
            'empresa' => $a->empresa?->razon_social,
            'vence' => $a->vence_en?->locale('es')->translatedFormat('j M Y'),
            'venceEstado' => Plazo::estado($a->vence_en, false),
            'url' => $a->referencia_type === 'evento' && $a->referencia_id ? route('milegado.accidentes.ver', $a->referencia_id, false) : null,
            'marcable' => in_array($a->tipo, self::MARCABLES, true),
        ]));
    }

    public function visto(Request $request, Alerta $alerta): RedirectResponse
    {
        abort_unless(in_array($alerta->tipo, self::MARCABLES, true) && $alerta->resuelta_en === null, 422, 'Este aviso se resuelve solo.');
        if ($alerta->referencia_type === 'evento') {
            abort_unless(Gate::allows('ver-accidentes') && Evento::whereKey($alerta->referencia_id)->exists(), 404);
        }

        $alerta->update(['resuelta_en' => now(), 'resuelta_por' => $request->user()->id]);

        return back()->with('exito', 'Aviso marcado como visto.');
    }
}
