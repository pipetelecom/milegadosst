<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Autoevaluacion;
use App\Models\AutoevaluacionItem;
use App\Models\Empresa;
use App\Models\Estandar;
use App\Support\Plazo;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Evaluación inicial de Estándares Mínimos (Res. 0312 de 2019), entrega 1.
 * Diseño: claude/evaluacion-inicial-entrega1-diseno.md (proyecto).
 *
 * - Equipo de Mi legado: crea, califica, finaliza; la Administradora borra las en curso.
 * - Usuario de empresa (módulo "diagnostico" habilitado): ve solo las finalizadas y su informe.
 */
class EvaluacionController extends Controller
{
    /**
     * Acción según el nivel (Res. 0312, art. 28). Se reemplazan por los textos
     * de la hoja "Criterios de Evaluación" del Excel de Milena cuando lleguen.
     */
    public const ACCIONES = [
        'critico' => [
            'Realizar y tener a disposición del Ministerio del Trabajo un plan de mejoramiento de inmediato.',
            'Enviar a la ARL un reporte de avances en el término máximo de tres (3) meses después de realizada la autoevaluación.',
            'Seguimiento anual y plan de visita a la empresa por parte del Ministerio del Trabajo.',
        ],
        'moderadamente_aceptable' => [
            'Realizar y tener a disposición del Ministerio del Trabajo un plan de mejoramiento.',
            'Enviar a la ARL un reporte de avances en el término máximo de seis (6) meses después de realizada la autoevaluación.',
            'Plan de visita por parte del Ministerio del Trabajo.',
        ],
        'aceptable' => [
            'Mantener la calificación y evidencias a disposición del Ministerio del Trabajo.',
            'Incluir en el plan anual de trabajo las mejoras detectadas.',
        ],
    ];

    public function index(Request $request): Response
    {
        $esEquipo = $request->user()->esEquipoMilegado();
        $empresaId = $esEquipo ? ($request->integer('empresa') ?: null) : null;

        $evaluaciones = Autoevaluacion::query()
            ->with(['empresa:id,razon_social', 'realizador:id,nombres,apellidos'])
            ->when(! $esEquipo, fn ($q) => $q->where('estado', '<>', 'borrador'))
            ->when($empresaId, fn ($q) => $q->where('empresa_id', $empresaId))
            ->orderByDesc('fecha')->orderByDesc('id')
            ->paginate(25)->withQueryString()
            ->through(fn (Autoevaluacion $a) => $this->resumen($a));

        return Inertia::render('milegado/evaluaciones/index', [
            'evaluaciones' => $evaluaciones,
            'empresas' => $esEquipo ? Empresa::where('activa', true)->orderBy('razon_social')->get(['id', 'razon_social']) : [],
            'empresaId' => $empresaId,
            'puedeGestionar' => Gate::allows('gestionar-evaluaciones'),
        ]);
    }

    public function nueva(Request $request): Response|RedirectResponse
    {
        $empresa = Empresa::where('activa', true)->findOrFail($request->integer('empresa'));
        $enCurso = Autoevaluacion::where('empresa_id', $empresa->id)->where('estado', 'borrador')->first();
        if ($enCurso) {
            return redirect()->route('milegado.evaluaciones.ver', $enCurso)
                ->with('error', 'Esta empresa ya tiene una evaluación en curso. Termínela o bórrela antes de crear otra.');
        }

        $principal = $empresa->actividades()->wherePivot('principal', true)->first();
        $porClase = DB::table('trabajadores as t')
            ->join('actividades_riesgo as a', 'a.codigo', '=', 't.actividad_codigo')
            ->where('t.empresa_id', $empresa->id)->where('t.activo', true)->whereNull('t.deleted_at')
            ->groupBy('a.clase')->orderBy('a.clase')
            ->selectRaw('a.clase as clase, count(*) as n')->get()
            ->mapWithKeys(fn ($f) => [(int) $f->clase => (int) $f->n]);
        $usuario = $request->user();

        return Inertia::render('milegado/evaluaciones/nueva', [
            'empresa' => ['id' => $empresa->id, 'razon_social' => $empresa->razon_social],
            'sugerido' => [
                'fecha' => Carbon::now(Plazo::ZONA)->toDateString(),
                'lugar' => trim(implode(', ', array_filter([$empresa->ciudad, $empresa->departamento]))),
                'evaluador' => $usuario->nombreCompleto(),
                'numero_trabajadores' => $empresa->trabajadores()->where('activo', true)->count(),
                'clase_riesgo' => $empresa->clase_riesgo,
                'datos_generales' => $this->datosDeLaFicha($empresa, $principal),
            ],
            'colaboradoresPorClase' => $porClase,
        ]);
    }

    public function guardar(Request $request): RedirectResponse
    {
        $datos = $request->validate($this->reglasDatos() + [
            'empresa_id' => ['required', 'integer', Rule::exists('empresas', 'id')->where('activa', true)->whereNull('deleted_at')],
        ], [], $this->nombres());
        $empresa = Empresa::findOrFail($datos['empresa_id']);
        $datos['numero_trabajadores'] = (int) $datos['numero_trabajadores'];
        $datos['clase_riesgo'] = (int) $datos['clase_riesgo'];

        $evaluacion = $this->ejecutar(function () use ($empresa, $datos, $request) {
            $a = Autoevaluacion::iniciar($empresa, $request->user(), $datos['fecha'], $datos['numero_trabajadores'], $datos['clase_riesgo']);
            $a->update(collect($datos)->only(['lugar', 'evaluador', 'datos_generales'])->all());

            return $a;
        }, 'empresa_id');

        return redirect()->route('milegado.evaluaciones.ver', $evaluacion)
            ->with('exito', "Evaluación creada: aplican {$evaluacion->grupo_estandares} estándares.");
    }

    public function ver(Request $request, Autoevaluacion $autoevaluacion): Response
    {
        $this->soloVisible($request, $autoevaluacion);
        $autoevaluacion->load(['empresa:id,razon_social,nit', 'realizador:id,nombres,apellidos', 'items.estandar']);

        return Inertia::render('milegado/evaluaciones/ver', [
            'evaluacion' => $this->detalle($autoevaluacion),
            'items' => $autoevaluacion->items->map(fn (AutoevaluacionItem $i) => $this->item($i)),
            'ciclos' => Estandar::CICLOS,
            'puedeGestionar' => Gate::allows('gestionar-evaluaciones') && $autoevaluacion->enCurso(),
            'puedeBorrar' => Gate::allows('borrar') && $autoevaluacion->enCurso(),
        ]);
    }

    public function actualizarDatos(Request $request, Autoevaluacion $autoevaluacion): RedirectResponse
    {
        abort_unless($autoevaluacion->enCurso(), 422, 'La evaluación ya está finalizada.');
        $datos = $request->validate($this->reglasDatos() + ['confirmar_descarte' => ['boolean']], [], $this->nombres());
        $datos['numero_trabajadores'] = (int) $datos['numero_trabajadores'];
        $datos['clase_riesgo'] = (int) $datos['clase_riesgo'];

        $cambiaGrupo = $datos['numero_trabajadores'] !== $autoevaluacion->numero_trabajadores
            || $datos['clase_riesgo'] !== $autoevaluacion->clase_riesgo;
        if ($cambiaGrupo && empty($datos['confirmar_descarte'])) {
            $n = $autoevaluacion->descartesSi($datos['numero_trabajadores'], $datos['clase_riesgo']);
            if ($n > 0) {
                throw ValidationException::withMessages(['confirmar_descarte' => (string) $n]);
            }
        }

        $descartadas = $this->ejecutar(function () use ($autoevaluacion, $datos, $cambiaGrupo) {
            $n = $cambiaGrupo ? $autoevaluacion->recalcular($datos['numero_trabajadores'], $datos['clase_riesgo']) : 0;
            $autoevaluacion->refresh()->update(collect($datos)->only(['fecha', 'lugar', 'evaluador', 'datos_generales'])
                ->put('anio', (int) substr($datos['fecha'], 0, 4))->all());

            return $n;
        }, 'numero_trabajadores');

        $autoevaluacion->refresh();

        return back()->with('exito', 'Datos guardados. Aplican '.$autoevaluacion->grupo_estandares.' estándares'
            .($descartadas ? "; se descartaron {$descartadas} calificaciones de estándares que ya no aplican." : '.'));
    }

    public function calificar(Request $request, Autoevaluacion $autoevaluacion, AutoevaluacionItem $item): RedirectResponse
    {
        abort_unless($item->autoevaluacion_id === $autoevaluacion->id, 404);
        abort_unless($autoevaluacion->enCurso(), 422, 'La evaluación ya está finalizada.');
        abort_if($item->por_tamano, 422, 'Este estándar no aplica por el tamaño o la clase de riesgo de la empresa.');

        $datos = $request->validate([
            'calificacion' => ['required', Rule::in(['cumple', 'no_cumple', 'no_aplica'])],
            'observacion' => ['nullable', 'string', 'max:5000'],
            'justificacion_no_aplica' => ['nullable', 'required_if:calificacion,no_aplica', 'string', 'max:2000'],
            'plan_actividades' => ['nullable', 'string', 'max:5000'],
            'plan_responsable' => ['nullable', 'string', 'max:150'],
            'plan_fecha' => ['nullable', 'date'],
            'plan_recursos' => ['nullable', 'string', 'max:2000'],
            'plan_fundamentos' => ['nullable', 'string', 'max:2000'],
        ], ['justificacion_no_aplica.required_if' => 'Justifique por qué no aplica.'], [
            'calificacion' => 'calificación', 'observacion' => 'evidencias u observaciones',
            'plan_actividades' => 'actividades', 'plan_responsable' => 'responsable', 'plan_fecha' => 'fecha',
            'plan_recursos' => 'recursos', 'plan_fundamentos' => 'fundamentos y soportes',
        ]);
        if ($datos['calificacion'] !== 'no_aplica') {
            $datos['justificacion_no_aplica'] = null;
        }

        $this->ejecutar(fn () => $item->update($datos), 'calificacion');

        return back();
    }

    public function finalizar(Request $request, Autoevaluacion $autoevaluacion): RedirectResponse
    {
        abort_unless($autoevaluacion->enCurso(), 422, 'La evaluación ya está finalizada.');
        $autoevaluacion->load('items.estandar');

        $faltan = $autoevaluacion->items->filter(fn ($i) => ! $i->por_tamano && (
            $i->calificacion === 'sin_calificar'
            || ($i->calificacion === 'no_aplica' && trim((string) $i->justificacion_no_aplica) === '')
            || ($i->calificacion === 'no_cumple' && trim((string) $i->plan_actividades) === '')
        ))->map(fn ($i) => $i->estandar->numeral.' – '.match (true) {
            $i->calificacion === 'sin_calificar' => 'pendiente por calificar',
            $i->calificacion === 'no_aplica' => 'falta justificar el "No aplica"',
            default => 'falta el plan de acción (actividades)',
        })->values();

        if ($faltan->isNotEmpty()) {
            throw ValidationException::withMessages(['finalizar' => 'Falta completar: '.$faltan->implode(' · ')]);
        }

        $this->ejecutar(function () use ($autoevaluacion, $request) {
            DB::table('autoevaluaciones')->where('id', $autoevaluacion->id)
                ->update(['estado' => 'finalizada', 'finalizada_por' => $request->user()->id]);
        }, 'finalizar');

        return redirect()->route('milegado.evaluaciones.informe', $autoevaluacion)
            ->with('exito', 'Evaluación finalizada. La clase de riesgo quedó guardada en la ficha de la empresa.');
    }

    public function borrar(Autoevaluacion $autoevaluacion): RedirectResponse
    {
        abort_unless($autoevaluacion->enCurso(), 422, 'Una evaluación finalizada no se borra; queda como registro.');
        $autoevaluacion->delete();

        return redirect()->route('milegado.evaluaciones.index')->with('exito', 'Evaluación en curso borrada.');
    }

    public function informe(Request $request, Autoevaluacion $autoevaluacion): Response
    {
        $this->soloVisible($request, $autoevaluacion);
        $autoevaluacion->load(['empresa:id,razon_social,nit', 'realizador:id,nombres,apellidos', 'items.estandar']);
        $items = $autoevaluacion->items;

        $agrupar = fn (string $campo, ?array $nombres = null) => $items->groupBy(fn ($i) => $i->estandar->{$campo})
            ->map(function ($grupo, $clave) use ($nombres) {
                $maximo = round($grupo->sum(fn ($i) => $i->estandar->valor), 2);
                $obtenido = round($grupo->sum('puntaje'), 2);

                return ['nombre' => $nombres[$clave] ?? $clave, 'maximo' => $maximo, 'obtenido' => $obtenido,
                    'porcentaje' => $maximo > 0 ? round($obtenido * 100 / $maximo, 1) : 0];
            })->values();

        return Inertia::render('milegado/evaluaciones/informe', [
            'evaluacion' => $this->detalle($autoevaluacion),
            'items' => $items->map(fn (AutoevaluacionItem $i) => $this->item($i)),
            'porCiclo' => $agrupar('ciclo_phva', Estandar::CICLOS),
            'porEstandar' => $agrupar('grupo'),
            'acciones' => self::ACCIONES[$autoevaluacion->valoracion] ?? [],
        ]);
    }

    // ------------------------------------------------------------------

    /** El usuario de empresa solo ve evaluaciones finalizadas. */
    private function soloVisible(Request $request, Autoevaluacion $a): void
    {
        abort_if(! $request->user()->esEquipoMilegado() && $a->enCurso(), 404);
    }

    private function reglasDatos(): array
    {
        return [
            'fecha' => ['required', 'date', 'before_or_equal:today'],
            'lugar' => ['nullable', 'string', 'max:200'],
            'evaluador' => ['required', 'string', 'max:150'],
            'numero_trabajadores' => ['required', 'integer', 'min:1', 'max:100000'],
            'clase_riesgo' => ['required', 'integer', 'between:1,5'],
            'datos_generales' => ['array'],
            'datos_generales.razon_social' => ['required', 'string', 'max:200'],
            'datos_generales.nit' => ['required', 'string', 'max:20'],
            'datos_generales.direccion' => ['nullable', 'string', 'max:200'],
            'datos_generales.telefono' => ['nullable', 'string', 'max:30'],
            'datos_generales.representante_legal' => ['nullable', 'string', 'max:150'],
            'datos_generales.cargo_representante' => ['nullable', 'string', 'max:100'],
            'datos_generales.correo' => ['nullable', 'email', 'max:150'],
            'datos_generales.actividad_codigo' => ['nullable', 'string', 'max:7'],
            'datos_generales.ciiu' => ['nullable', 'string', 'max:4'],
            'datos_generales.actividad_descripcion' => ['nullable', 'string', 'max:500'],
        ];
    }

    private function nombres(): array
    {
        return [
            'empresa_id' => 'empresa', 'fecha' => 'fecha', 'lugar' => 'lugar', 'evaluador' => 'quién realiza la evaluación',
            'numero_trabajadores' => 'número de trabajadores', 'clase_riesgo' => 'clase de riesgo',
            'datos_generales.razon_social' => 'razón social', 'datos_generales.nit' => 'NIT',
            'datos_generales.correo' => 'correo',
        ];
    }

    private function datosDeLaFicha(Empresa $empresa, $principal): array
    {
        return [
            'razon_social' => $empresa->razon_social,
            'nit' => $empresa->nit,
            'direccion' => $empresa->direccion,
            'telefono' => $empresa->telefono,
            'representante_legal' => $empresa->representante_legal,
            'cargo_representante' => 'Representante legal',
            'correo' => $empresa->correo,
            'actividad_codigo' => $principal?->codigo,
            'ciiu' => $principal?->ciiu,
            'actividad_descripcion' => $principal?->descripcion,
        ];
    }

    private function resumen(Autoevaluacion $a): array
    {
        return [
            'id' => $a->id,
            'empresa' => $a->empresa?->razon_social,
            'fecha' => $a->fecha->locale('es')->translatedFormat('j M Y'),
            'evaluador' => $a->evaluador ?: $a->realizador?->nombreCompleto(),
            'grupo' => $a->grupo_estandares,
            'puntaje' => $a->puntaje_total,
            'valoracion' => $a->valoracion,
            'valoracionLegible' => Autoevaluacion::VALORACIONES[$a->valoracion] ?? null,
            'estado' => $a->estado,
            'estadoLegible' => Autoevaluacion::ESTADOS[$a->estado] ?? $a->estado,
        ];
    }

    private function detalle(Autoevaluacion $a): array
    {
        $items = $a->items;

        return $this->resumen($a) + [
            'empresaId' => $a->empresa_id,
            'nit' => $a->empresa?->nit,
            'fechaIso' => $a->fecha->toDateString(),
            'lugar' => $a->lugar,
            'evaluadorTexto' => $a->evaluador,
            'numero_trabajadores' => $a->numero_trabajadores,
            'clase_riesgo' => $a->clase_riesgo,
            'articulo' => Autoevaluacion::ARTICULOS[$a->grupo_estandares] ?? null,
            'datos_generales' => $a->datos_generales ?: [],
            'finalizada' => $a->finalizada_en?->setTimezone(Plazo::ZONA)->locale('es')->translatedFormat('j M Y, g:i a'),
            'pendientes' => $items->where('por_tamano', false)->where('calificacion', 'sin_calificar')->count(),
            'sinPlan' => $items->where('calificacion', 'no_cumple')->filter(fn ($i) => trim((string) $i->plan_actividades) === '')->count(),
            'aplican' => $items->where('por_tamano', false)->count(),
        ];
    }

    private function item(AutoevaluacionItem $i): array
    {
        $e = $i->estandar;

        return [
            'id' => $i->id,
            'numeral' => $e->numeral,
            'ciclo' => $e->ciclo_phva,
            'grupo' => $e->grupo,
            'subgrupo' => $e->subgrupo,
            'descripcion' => $e->descripcion,
            'criterio' => $e->criterio,
            'modo_verificacion' => $e->modo_verificacion,
            'valor' => $e->valor,
            'calificacion' => $i->calificacion,
            'por_tamano' => $i->por_tamano,
            'puntaje' => $i->puntaje,
            'observacion' => $i->observacion,
            'justificacion_no_aplica' => $i->por_tamano ? null : $i->justificacion_no_aplica,
            'plan_actividades' => $i->plan_actividades,
            'plan_responsable' => $i->plan_responsable,
            'plan_fecha' => $i->plan_fecha?->toDateString(),
            'plan_recursos' => $i->plan_recursos,
            'plan_fundamentos' => $i->plan_fundamentos,
        ];
    }

    /** Ejecuta en transacción y convierte los errores de las reglas de la base en error de formulario. */
    private function ejecutar(callable $accion, string $campo): mixed
    {
        try {
            return DB::transaction($accion);
        } catch (QueryException $e) {
            if (($e->errorInfo[0] ?? '') === 'P0001' && preg_match('/ERROR:\s+(.+?)(?:\n|\(Connection|$)/u', $e->getMessage(), $m)) {
                throw ValidationException::withMessages([$campo => trim($m[1])]);
            }
            throw $e;
        }
    }
}
