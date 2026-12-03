<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Alerta;
use App\Models\CiiuActividad;
use App\Models\Empresa;
use App\Models\Evento;
use App\Models\Trabajador;
use App\Support\Archivos;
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
 * Accidentes e incidentes laborales como tickets (entrega 1).
 * Ver docs/superpowers/specs/2026-11-30-accidentes-entrega1-design.md.
 *
 * - Equipo de Mi legado: todas las empresas.
 * - Usuario de empresa: solo su empresa (filtro del modelo) y solo si el
 *   módulo "accidentes" está habilitado (Gate ver-accidentes en las rutas).
 *   Editar datos y registrar reportes: con "Puede editar" (editar-accidentes).
 */
class AccidenteController extends Controller
{
    private const FORMATO_FECHA_HORA = 'Y-m-d\TH:i';

    public function index(Request $request): Response
    {
        $usuario = $request->user();
        $empresaId = $usuario->esEquipoMilegado() ? ($request->integer('empresa') ?: null) : null;
        $estado = $request->query('estado', 'abiertos');
        $tipo = $request->query('tipo');
        $soloVencidos = $request->boolean('vencidos');
        $busqueda = trim((string) $request->query('q', ''));
        $hoy = Plazo::hoy()->toDateString();

        $proximo = "LEAST(
            CASE WHEN tipo <> 'incidente' AND (reportado_arl_en IS NULL OR reportado_eps_en IS NULL) THEN vence_reporte_arl_eps END,
            CASE WHEN reportado_mintrabajo_en IS NULL THEN vence_reporte_mintrabajo END,
            CASE WHEN estado IN ('reportado', 'reportado_arl_eps') THEN vence_investigacion END)";

        $eventos = Evento::query()
            ->with(['trabajador:id,nombres,apellidos,cargo', 'empresa:id,razon_social'])
            ->when($empresaId, fn ($q) => $q->where('empresa_id', $empresaId))
            ->when($estado === 'abiertos', fn ($q) => $q->where('estado', '<>', 'cerrado'))
            ->when(array_key_exists((string) $estado, Evento::ESTADOS), fn ($q) => $q->where('estado', $estado))
            ->when(array_key_exists((string) $tipo, Evento::TIPOS), fn ($q) => $q->where('tipo', $tipo))
            ->when($soloVencidos, fn ($q) => $q->whereRaw("{$proximo} < ?::date", [$hoy]))
            ->when($busqueda !== '', function ($q) use ($busqueda) {
                foreach (preg_split('/\s+/u', CiiuActividad::normalizar($busqueda)) as $palabra) {
                    $palabra = '%'.addcslashes($palabra, '%_\\').'%';
                    $q->where(fn ($w) => $w
                        ->whereRaw('lower(consecutivo) like ?', [$palabra])
                        ->orWhereHas('trabajador', fn ($t) => $t->whereRaw(
                            "translate(lower(nombres || ' ' || apellidos || ' ' || numero_documento), 'áéíóúüñ', 'aeiouun') like ?",
                            [$palabra])));
                }
            })
            ->orderByRaw("{$proximo} ASC NULLS LAST")
            ->orderByDesc('ocurrido_en')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Evento $e) => [
                'id' => $e->id,
                'consecutivo' => $e->consecutivo,
                'tipo' => $e->tipo,
                'tipoLegible' => Evento::TIPOS[$e->tipo],
                'estado' => $e->estado,
                'estadoLegible' => Evento::ESTADOS[$e->estado],
                'colaborador' => $e->trabajador ? "{$e->trabajador->nombres} {$e->trabajador->apellidos}" : '—',
                'empresa' => $e->empresa?->razon_social,
                'ocurrido' => $this->fechaHora($e->ocurrido_en),
                'proximo' => $e->proximoPlazo(),
            ]);

        return Inertia::render('milegado/accidentes/index', [
            'eventos' => $eventos,
            'filtros' => ['empresa' => $empresaId, 'estado' => $estado, 'tipo' => $tipo, 'vencidos' => $soloVencidos, 'q' => $busqueda],
            'empresas' => $usuario->esEquipoMilegado() ? Empresa::orderBy('razon_social')->get(['id', 'razon_social']) : [],
            'estados' => Evento::ESTADOS,
            'tipos' => Evento::TIPOS,
        ]);
    }

    public function crear(Request $request): Response
    {
        $usuario = $request->user();

        return Inertia::render('milegado/accidentes/registrar', [
            'empresas' => $usuario->esEquipoMilegado()
                ? Empresa::where('activa', true)->orderBy('razon_social')->get(['id', 'razon_social'])
                : [],
            'colaboradores' => Trabajador::where('activo', true)
                ->orderBy('apellidos')->orderBy('nombres')
                ->get(['id', 'empresa_id', 'nombres', 'apellidos', 'cargo', 'tipo_documento', 'numero_documento']),
            'tipos' => Evento::TIPOS,
            'categorias' => Evento::CATEGORIAS_ARCHIVO,
            'empresaInicial' => $usuario->esEquipoMilegado() ? ($request->integer('empresa') ?: null) : $usuario->empresa_id,
            'colaboradorInicial' => $request->integer('colaborador') ?: null,
            'ahora' => Carbon::now(Plazo::ZONA)->format(self::FORMATO_FECHA_HORA),
        ]);
    }

    public function guardar(Request $request): RedirectResponse
    {
        $usuario = $request->user();
        $empresaId = $usuario->esEquipoMilegado() ? $request->integer('empresa_id') : $usuario->empresa_id;

        $datos = $request->validate($this->reglasEvento($empresaId) + [
            'empresa_id' => [$usuario->esEquipoMilegado() ? 'required' : 'nullable', 'integer',
                Rule::exists('empresas', 'id')->whereNull('deleted_at')],
            'archivos' => ['array', 'max:10'],
            'archivos.*' => Archivos::regla(),
        ], $this->mensajes(), $this->nombres());

        $ocurrido = $this->fechaPasada($datos['ocurrido_en'], 'ocurrido_en');

        $evento = DB::transaction(function () use ($datos, $empresaId, $ocurrido, $usuario) {
            $evento = new Evento(collect($datos)->except(['empresa_id', 'archivos', 'ocurrido_en'])->all());
            $evento->empresa_id = $empresaId;
            $evento->ocurrido_en = $ocurrido;
            $evento->testigos = $this->testigos($datos['testigos'] ?? []);
            $evento->creado_por = $usuario->id;
            $evento->save();

            return $evento->refresh();
        });

        foreach ($request->file('archivos', []) as $archivo) {
            Archivos::guardarEnEvento($evento, $archivo, 'foto');
        }

        return redirect()->route('milegado.accidentes.ver', $evento)
            ->with('exito', Evento::TIPOS[$evento->tipo]." {$evento->consecutivo} registrado.");
    }

    public function ver(Request $request, Evento $evento): Response
    {
        $evento->load(['trabajador', 'empresa:id,razon_social,arl', 'creador:id,nombres,apellidos',
            'archivos' => fn ($q) => $q->with('subidoPor:id,nombres,apellidos')->latest('created_at'),
            'historial.usuario:id,nombres,apellidos']);
        $t = $evento->trabajador;

        return Inertia::render('milegado/accidentes/ver', [
            'evento' => [
                'id' => $evento->id,
                'consecutivo' => $evento->consecutivo,
                'tipo' => $evento->tipo,
                'tipoLegible' => Evento::TIPOS[$evento->tipo],
                'estado' => $evento->estado,
                'estadoLegible' => Evento::ESTADOS[$evento->estado],
                'esIncidente' => $evento->esIncidente(),
                'esGrave' => $evento->esGrave(),
                'empresa' => $evento->empresa?->razon_social,
                'arlEmpresa' => $evento->empresa?->arl,
                'colaborador' => $t ? [
                    'id' => $t->id,
                    'nombre' => "{$t->nombres} {$t->apellidos}",
                    'documento' => "{$t->tipo_documento} {$t->numero_documento}",
                    'cargo' => $t->cargo,
                    'telefono' => $t->telefono,
                    'eps' => $t->eps,
                    'arl' => $t->arl,
                ] : null,
                'trabajador_id' => $evento->trabajador_id,
                'ocurrido' => $this->fechaHora($evento->ocurrido_en),
                'ocurrido_en' => $evento->ocurrido_en->setTimezone(Plazo::ZONA)->format(self::FORMATO_FECHA_HORA),
                'lugar' => $evento->lugar,
                'descripcion' => $evento->descripcion,
                'jefe_inmediato_nombre' => $evento->jefe_inmediato_nombre,
                'jefe_inmediato_telefono' => $evento->jefe_inmediato_telefono,
                'parte_cuerpo' => $evento->parte_cuerpo,
                'tipo_lesion' => $evento->tipo_lesion,
                'agente' => $evento->agente,
                'mecanismo' => $evento->mecanismo,
                'dias_incapacidad' => $evento->dias_incapacidad,
                'testigos' => $evento->testigos ?? [],
                'reportes' => [
                    'arl' => ['fecha' => $this->fechaHora($evento->reportado_arl_en), 'radicado' => $evento->furat_numero],
                    'eps' => ['fecha' => $this->fechaHora($evento->reportado_eps_en), 'radicado' => $evento->radicado_eps],
                    'mintrabajo' => ['fecha' => $this->fechaHora($evento->reportado_mintrabajo_en), 'radicado' => $evento->radicado_mintrabajo],
                ],
                'plazos' => $evento->plazos(),
                'registradoPor' => $evento->creador?->nombreCompleto(),
                'registrado' => $this->fechaHora($evento->created_at),
            ],
            'archivos' => $evento->archivos->map(fn ($a) => [
                'id' => $a->id,
                'nombre' => $a->nombre_original,
                'categoria' => Evento::CATEGORIAS_ARCHIVO[$a->categoria] ?? $a->categoria,
                'tamano' => $a->tamano_bytes,
                'subidoPor' => $a->subidoPor?->nombreCompleto(),
                'fecha' => $this->fechaHora($a->created_at),
            ]),
            'historial' => $evento->historial->map(fn ($h) => [
                'id' => $h->id,
                'accion' => $h->accion,
                'usuario' => $h->usuario?->nombreCompleto() ?? 'Sistema',
                'fecha' => $this->fechaHora($h->created_at),
                'estadoAnterior' => $h->estado_anterior ? (Evento::ESTADOS[$h->estado_anterior] ?? $h->estado_anterior) : null,
                'estadoNuevo' => $h->estado_nuevo ? (Evento::ESTADOS[$h->estado_nuevo] ?? $h->estado_nuevo) : null,
                'detalle' => $h->detalle,
            ]),
            'colaboradores' => Gate::allows('editar-accidentes')
                ? Trabajador::where('empresa_id', $evento->empresa_id)
                    ->where(fn ($q) => $q->where('activo', true)->orWhere('id', $evento->trabajador_id))
                    ->orderBy('apellidos')->get(['id', 'nombres', 'apellidos', 'cargo'])
                : [],
            'tipos' => $evento->esIncidente()
                ? ['incidente' => Evento::TIPOS['incidente']]
                : collect(Evento::TIPOS)->except('incidente')->all(),
            'categorias' => Evento::CATEGORIAS_ARCHIVO,
            'puedeEditar' => Gate::allows('editar-accidentes'),
            'puedeBorrar' => Gate::allows('borrar'),
            'ahora' => Carbon::now(Plazo::ZONA)->format(self::FORMATO_FECHA_HORA),
        ]);
    }

    public function actualizar(Request $request, Evento $evento): RedirectResponse
    {
        $datos = $request->validate($this->reglasEvento($evento->empresa_id, $evento), $this->mensajes(), $this->nombres());
        $ocurrido = $this->fechaPasada($datos['ocurrido_en'], 'ocurrido_en');
        // Se compara el instante, no el texto: la base devuelve la hora en otra zona.
        if ($ocurrido->equalTo($evento->ocurrido_en->copy()->startOfMinute())) {
            unset($datos['ocurrido_en']);
        } else {
            $datos['ocurrido_en'] = $ocurrido;
        }
        $datos['testigos'] = $this->testigos($datos['testigos'] ?? []);
        // PostgreSQL (jsonb) reordena las claves: se comparan los testigos ya normalizados.
        if ($this->testigos($evento->testigos ?? []) === $datos['testigos']) {
            unset($datos['testigos']);
        }

        $antes = $evento->only(array_keys($datos));
        $evento->fill($datos);
        $cambios = [];
        foreach ($evento->getDirty() as $campo => $valor) {
            $cambios[$campo] = $campo === 'ocurrido_en'
                ? [$this->fechaHora($evento->getOriginal('ocurrido_en')), $this->fechaHora($evento->ocurrido_en)]
                : ($campo === 'testigos' ? [count($antes['testigos'] ?? []).' testigos', count($evento->testigos ?? []).' testigos'] : [$antes[$campo] ?? null, $valor]);
        }

        if ($cambios === []) {
            return back()->with('exito', 'No había cambios para guardar.');
        }

        $this->ejecutar(function () use ($evento, $cambios) {
            $evento->save();
            $evento->registrarHistorial('dato_editado', ['campos' => $cambios]);
        }, 'tipo');

        return back()->with('exito', 'Datos del evento actualizados.');
    }

    /** Reporte a ARL y EPS (y al Ministerio si es grave o mortal y ya se hizo). Pasa el ticket a "Reportado a ARL y EPS". */
    public function reporte(Request $request, Evento $evento): RedirectResponse
    {
        if ($evento->esIncidente()) {
            return back()->with('error', 'Los incidentes no se reportan a la ARL.');
        }

        $datos = $request->validate([
            'reportado_arl_en' => ['required', 'date_format:'.self::FORMATO_FECHA_HORA],
            'furat_numero' => ['required', 'string', 'max:50'],
            'reportado_eps_en' => ['required', 'date_format:'.self::FORMATO_FECHA_HORA],
            'radicado_eps' => ['nullable', 'string', 'max:50'],
            'reportado_mintrabajo_en' => ['nullable', 'date_format:'.self::FORMATO_FECHA_HORA],
            'radicado_mintrabajo' => ['nullable', 'string', 'max:50'],
            'archivo_arl' => ['nullable', ...Archivos::regla()],
            'archivo_eps' => ['nullable', ...Archivos::regla()],
            'archivo_mintrabajo' => ['nullable', ...Archivos::regla()],
        ], $this->mensajes(), $this->nombres());

        foreach (['reportado_arl_en', 'reportado_eps_en', 'reportado_mintrabajo_en'] as $campo) {
            if (! empty($datos[$campo])) {
                $datos[$campo] = $this->fechaPasada($datos[$campo], $campo, $evento);
            }
        }

        $this->ejecutar(function () use ($evento, $datos) {
            $evento->reportado_arl_en = $datos['reportado_arl_en'];
            $evento->furat_numero = trim($datos['furat_numero']);
            $evento->reportado_eps_en = $datos['reportado_eps_en'];
            $evento->radicado_eps = $datos['radicado_eps'] ?? null;
            if ($evento->esGrave() && ! empty($datos['reportado_mintrabajo_en'])) {
                $evento->reportado_mintrabajo_en = $datos['reportado_mintrabajo_en'];
                $evento->radicado_mintrabajo = $datos['radicado_mintrabajo'] ?? null;
            }
            if ($evento->estado === 'reportado') {
                $evento->estado = 'reportado_arl_eps';
            }
            $evento->save();
            $evento->registrarHistorial('reporte_registrado', array_filter([
                'radicado_arl' => $evento->furat_numero,
                'radicado_eps' => $evento->radicado_eps,
                'radicado_mintrabajo' => $evento->radicado_mintrabajo,
            ]));
        }, 'furat_numero');

        $this->adjuntar($request, $evento, ['archivo_arl' => 'reporte_arl', 'archivo_eps' => 'reporte_eps', 'archivo_mintrabajo' => 'reporte_mintrabajo']);

        return back()->with('exito', "Reporte de {$evento->consecutivo} registrado.");
    }

    /** Reporte al Ministerio de Trabajo (accidente grave o mortal) registrado aparte. */
    public function reporteMinisterio(Request $request, Evento $evento): RedirectResponse
    {
        if (! $evento->esGrave()) {
            return back()->with('error', 'Solo los accidentes graves o mortales se reportan al Ministerio de Trabajo.');
        }

        $datos = $request->validate([
            'reportado_mintrabajo_en' => ['required', 'date_format:'.self::FORMATO_FECHA_HORA],
            'radicado_mintrabajo' => ['nullable', 'string', 'max:50'],
            'archivo_mintrabajo' => ['nullable', ...Archivos::regla()],
        ], $this->mensajes(), $this->nombres());

        $this->ejecutar(function () use ($evento, $datos) {
            $evento->reportado_mintrabajo_en = $this->fechaPasada($datos['reportado_mintrabajo_en'], 'reportado_mintrabajo_en', $evento);
            $evento->radicado_mintrabajo = $datos['radicado_mintrabajo'] ?? null;
            $evento->save();
            $evento->registrarHistorial('reporte_mintrabajo', array_filter(['radicado_mintrabajo' => $evento->radicado_mintrabajo]));
        }, 'reportado_mintrabajo_en');

        $this->adjuntar($request, $evento, ['archivo_mintrabajo' => 'reporte_mintrabajo']);

        return back()->with('exito', "Reporte al Ministerio de {$evento->consecutivo} registrado.");
    }

    public function comentar(Request $request, Evento $evento): RedirectResponse
    {
        $datos = $request->validate(['texto' => ['required', 'string', 'max:2000']], [], ['texto' => 'comentario']);
        $evento->registrarHistorial('comentario', ['texto' => trim($datos['texto'])]);

        return back();
    }

    public function borrar(Request $request, Evento $evento): RedirectResponse
    {
        $datos = $request->validate(['motivo' => ['required', 'string', 'max:500']], [], ['motivo' => 'motivo']);

        DB::transaction(function () use ($evento, $datos, $request) {
            $evento->registrarHistorial('borrado', ['motivo' => $datos['motivo']]);
            $evento->motivo_borrado = $datos['motivo'];
            $evento->deleted_by = $request->user()->id;
            $evento->save();
            $evento->delete();
            Alerta::where('referencia_type', 'evento')->where('referencia_id', $evento->id)->whereNull('resuelta_en')
                ->update(['resuelta_en' => now(), 'resuelta_por' => $request->user()->id]);
        });

        return redirect()->route('milegado.accidentes.index')
            ->with('exito', "Ticket {$evento->consecutivo} borrado.");
    }

    // ------------------------------------------------------------------

    private function reglasEvento(?int $empresaId, ?Evento $actual = null): array
    {
        $tipos = $actual === null
            ? array_keys(Evento::TIPOS)
            : ($actual->esIncidente() ? ['incidente'] : ['accidente_leve', 'accidente_grave', 'accidente_mortal']);

        return [
            'trabajador_id' => ['required', 'integer', Rule::exists('trabajadores', 'id')
                ->where('empresa_id', $empresaId)->whereNull('deleted_at')
                ->where(fn ($q) => $q->where('activo', true)->when($actual, fn ($w) => $w->orWhere('id', $actual->trabajador_id)))],
            'tipo' => ['required', Rule::in($tipos)],
            'ocurrido_en' => ['required', 'date_format:'.self::FORMATO_FECHA_HORA],
            'lugar' => ['required', 'string', 'max:250'],
            'descripcion' => ['required', 'string', 'max:5000'],
            'jefe_inmediato_nombre' => ['required', 'string', 'max:150'],
            'jefe_inmediato_telefono' => ['nullable', 'string', 'max:30'],
            'parte_cuerpo' => ['nullable', 'string', 'max:100'],
            'tipo_lesion' => ['nullable', 'string', 'max:100'],
            'agente' => ['nullable', 'string', 'max:150'],
            'mecanismo' => ['nullable', 'string', 'max:150'],
            'dias_incapacidad' => ['nullable', 'integer', 'min:0', 'max:999'],
            'testigos' => ['nullable', 'array', 'max:10'],
            'testigos.*.nombre' => ['required', 'string', 'max:150'],
            'testigos.*.documento' => ['nullable', 'string', 'max:20'],
            'testigos.*.telefono' => ['nullable', 'string', 'max:30'],
            'testigos.*.version' => ['nullable', 'string', 'max:2000'],
        ];
    }

    private function mensajes(): array
    {
        return [
            'trabajador_id.exists' => 'Elija un colaborador activo de la empresa.',
            'tipo.in' => 'Un incidente no se puede convertir en accidente (ni al revés). Bórrelo y regístrelo de nuevo.',
            '*.date_format' => 'Escriba la fecha y la hora completas.',
            'testigos.*.nombre.required' => 'Escriba el nombre de cada testigo o quite la fila vacía.',
            'archivos.*.max' => 'Cada archivo puede pesar máximo 10 MB.',
            'archivo_arl.max' => 'El archivo puede pesar máximo 10 MB.',
            'archivo_eps.max' => 'El archivo puede pesar máximo 10 MB.',
            'archivo_mintrabajo.max' => 'El archivo puede pesar máximo 10 MB.',
            'archivos.*.mimes' => 'Formato no permitido. Use PDF, imagen, Word o Excel.',
        ];
    }

    private function nombres(): array
    {
        return [
            'trabajador_id' => 'colaborador',
            'tipo' => 'tipo de evento',
            'ocurrido_en' => 'fecha y hora del evento',
            'lugar' => 'lugar',
            'descripcion' => 'descripción',
            'jefe_inmediato_nombre' => 'jefe inmediato',
            'jefe_inmediato_telefono' => 'teléfono del jefe inmediato',
            'parte_cuerpo' => 'parte del cuerpo',
            'tipo_lesion' => 'tipo de lesión',
            'dias_incapacidad' => 'días de incapacidad',
            'reportado_arl_en' => 'fecha del reporte a la ARL',
            'furat_numero' => 'radicado de la ARL',
            'reportado_eps_en' => 'fecha del reporte a la EPS',
            'radicado_eps' => 'radicado de la EPS',
            'reportado_mintrabajo_en' => 'fecha del reporte al Ministerio',
            'radicado_mintrabajo' => 'radicado del Ministerio',
            'archivo_arl' => 'archivo del reporte ARL',
            'archivo_eps' => 'archivo del reporte EPS',
            'archivo_mintrabajo' => 'archivo del reporte al Ministerio',
        ];
    }

    /** Convierte "AAAA-MM-DDTHH:mm" (hora de Colombia) y verifica que no sea futura ni anterior al evento. */
    private function fechaPasada(string $valor, string $campo, ?Evento $evento = null): Carbon
    {
        // "!" deja los segundos en cero (sin "!" Carbon toma los segundos del reloj).
        $fecha = Carbon::createFromFormat('!'.self::FORMATO_FECHA_HORA, $valor, Plazo::ZONA);

        if ($fecha->greaterThan(Carbon::now(Plazo::ZONA)->addMinutes(5))) {
            throw ValidationException::withMessages([$campo => 'La fecha y hora no pueden ser futuras.']);
        }
        if ($evento && $fecha->lessThan($evento->ocurrido_en->copy()->startOfMinute())) {
            throw ValidationException::withMessages([$campo => 'El reporte no puede ser anterior al evento.']);
        }

        return $fecha;
    }

    /** @return list<array{nombre: string, documento: ?string, telefono: ?string, version: ?string}> */
    private function testigos(array $testigos): array
    {
        $valor = fn ($v) => ($v === null || trim((string) $v) === '') ? null : trim((string) $v);

        return collect($testigos)->map(fn ($t) => [
            'nombre' => trim((string) ($t['nombre'] ?? '')),
            'documento' => $valor($t['documento'] ?? null),
            'telefono' => $valor($t['telefono'] ?? null),
            'version' => $valor($t['version'] ?? null),
        ])->values()->all();
    }

    /** Ejecuta en transacción y convierte los errores de las reglas de la base en un error del formulario. */
    private function ejecutar(callable $accion, string $campo): void
    {
        try {
            DB::transaction($accion);
        } catch (QueryException $e) {
            if (preg_match('/ERROR:\s+(.+?)(?:\n|\(Connection|$)/u', $e->getMessage(), $m) && ($e->errorInfo[0] ?? '') === 'P0001') {
                throw ValidationException::withMessages([$campo => trim($m[1])]);
            }
            throw $e;
        }
    }

    /** @param array<string, string> $campos campo del formulario => categoría */
    private function adjuntar(Request $request, Evento $evento, array $campos): void
    {
        foreach ($campos as $campo => $categoria) {
            if ($request->hasFile($campo)) {
                Archivos::guardarEnEvento($evento, $request->file($campo), $categoria);
            }
        }
    }

    private function fechaHora($fecha): ?string
    {
        return $fecha?->copy()->setTimezone(Plazo::ZONA)->locale('es')->translatedFormat('j M Y, g:i a');
    }
}
