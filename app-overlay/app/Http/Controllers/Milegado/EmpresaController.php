<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\ActividadRiesgo;
use App\Models\Empresa;
use App\Models\Modulo;
use App\Models\Trabajador;
use App\Models\Usuario;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EmpresaController extends Controller
{
    public function index(Request $request): Response
    {
        $busqueda = trim((string) $request->query('q', ''));

        $empresas = Empresa::query()
            ->when($busqueda !== '', fn ($q) => $q->where(fn ($w) => $w
                ->where('razon_social', 'ilike', "%{$busqueda}%")
                ->orWhere('nit', 'ilike', "%{$busqueda}%")))
            ->orderBy('razon_social')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Empresa $e) => [
                'id' => $e->id,
                'nit' => $e->nit,
                'razonSocial' => $e->razon_social,
                'ciudad' => $e->ciudad,
                'claseRiesgo' => $e->clase_riesgo,
                'numeroTrabajadores' => $e->numero_trabajadores,
                'grupoEstandares' => $e->grupoEstandares(),
                'activa' => $e->activa,
            ]);

        return Inertia::render('milegado/empresas/index', [
            'empresas' => $empresas,
            'busqueda' => $busqueda,
        ]);
    }

    public function ver(Empresa $empresa): Response
    {
        $habilitados = $empresa->modulos()->get()->keyBy('id');

        return Inertia::render('milegado/empresas/ver', [
            'empresa' => $this->datos($empresa) + [
                'grupoEstandares' => $empresa->grupoEstandares(),
                'activa' => $empresa->activa,
            ],
            'modulos' => Modulo::orderBy('orden')->get()->map(fn (Modulo $m) => [
                'id' => $m->id,
                'codigo' => $m->codigo,
                'nombre' => $m->nombre,
                'habilitado' => (bool) ($habilitados->get($m->id)?->pivot->habilitado ?? false),
                'permiteEdicion' => (bool) ($habilitados->get($m->id)?->pivot->permite_edicion ?? false),
            ]),
            'usuarios' => $empresa->usuarios()
                ->where('tipo', Usuario::EMPRESA)
                ->orderBy('nombres')
                ->get()
                ->map(fn (Usuario $u) => [
                    'id' => $u->id,
                    'nombreCompleto' => $u->nombreCompleto(),
                    'numeroDocumento' => $u->numero_documento,
                    'cargo' => $u->cargo,
                    'email' => $u->email,
                    'telefono' => $u->telefono,
                    'activo' => $u->activo,
                    'ultimoAcceso' => $u->ultimo_acceso_en?->timezone('America/Bogota')->format('Y-m-d H:i'),
                ]),
            'colaboradores' => [
                'activos' => Trabajador::withoutGlobalScopes()->where('empresa_id', $empresa->id)->whereNull('deleted_at')->where('activo', true)->count(),
                'conAcceso' => Trabajador::withoutGlobalScopes()->where('empresa_id', $empresa->id)->whereNull('deleted_at')->whereNotNull('usuario_id')->count(),
            ],
        ]);
    }

    public function crear(): Response
    {
        Gate::authorize('gestionar-empresas');

        return Inertia::render('milegado/empresas/crear', [
            'modulos' => Modulo::orderBy('orden')->get(['id', 'codigo', 'nombre']),
        ]);
    }

    public function guardar(Request $request): RedirectResponse
    {
        Gate::authorize('gestionar-empresas');

        $datos = $request->validate($this->reglas() + [
            'modulos' => ['array'],
            'modulos.*' => ['integer', 'exists:modulos,id'],
        ], $this->mensajes(), $this->nombres());

        $empresa = DB::transaction(function () use ($datos, $request) {
            $empresa = Empresa::create(collect($datos)->except(['modulos', 'actividades'])->all());
            $this->guardarActividades($empresa, $datos['actividades'] ?? []);

            // Procedimientos siempre habilitado, más los módulos elegidos.
            $procedimientos = Modulo::where('codigo', Modulo::PROCEDIMIENTOS)->value('id');
            $ids = collect($datos['modulos'] ?? [])->push($procedimientos)->filter()->unique();

            $empresa->modulos()->attach(
                $ids->mapWithKeys(fn ($id) => [$id => ['habilitado' => true, 'habilitado_por' => $request->user()->id]])->all()
            );

            return $empresa;
        });

        return redirect()->route('milegado.empresas.ver', $empresa)
            ->with('exito', "Empresa {$empresa->razon_social} creada.");
    }

    public function editar(Empresa $empresa): Response
    {
        Gate::authorize('gestionar-empresas');

        return Inertia::render('milegado/empresas/editar', [
            'empresa' => $this->datos($empresa) + ['activa' => $empresa->activa],
        ]);
    }

    public function actualizar(Request $request, Empresa $empresa): RedirectResponse
    {
        Gate::authorize('gestionar-empresas');

        $datos = $request->validate($this->reglas($empresa) + [
            'activa' => ['boolean'],
        ], $this->mensajes(), $this->nombres());

        $grupoAntes = $empresa->grupoEstandares();
        DB::transaction(function () use ($empresa, $datos) {
            $empresa->update(collect($datos)->except('actividades')->all());
            $this->guardarActividades($empresa, $datos['actividades'] ?? []);
        });
        $grupoDespues = $empresa->grupoEstandares();

        $mensaje = 'Datos de la empresa actualizados.';
        if ($grupoAntes !== $grupoDespues) {
            $mensaje .= " Ahora le aplican {$grupoDespues} estándares (antes {$grupoAntes}). La próxima autoevaluación usará el nuevo grupo.";
        }

        return redirect()->route('milegado.empresas.ver', $empresa)->with('exito', $mensaje);
    }

    /** Activa o desactiva módulos y el permiso de edición de la empresa en cada uno. */
    public function modulos(Request $request, Empresa $empresa): RedirectResponse
    {
        Gate::authorize('gestionar-empresas');

        $datos = $request->validate([
            'modulos' => ['present', 'array'],
            'modulos.*.id' => ['required', 'integer', 'exists:modulos,id'],
            'modulos.*.habilitado' => ['required', 'boolean'],
            'modulos.*.permiteEdicion' => ['required', 'boolean'],
        ]);

        $procedimientos = Modulo::where('codigo', Modulo::PROCEDIMIENTOS)->value('id');

        $sync = collect($datos['modulos'])
            ->filter(fn ($m) => $m['habilitado'] || (int) $m['id'] === (int) $procedimientos)
            ->mapWithKeys(fn ($m) => [$m['id'] => [
                'habilitado' => true,
                'permite_edicion' => $m['permiteEdicion'],
                'habilitado_por' => $request->user()->id,
            ]])
            ->all();

        $empresa->modulos()->sync($sync);

        return back()->with('exito', 'Módulos actualizados.');
    }

    /** @return array<string, mixed> */
    private function datos(Empresa $e): array
    {
        return [
            'id' => $e->id,
            'nit' => $e->nit,
            'razon_social' => $e->razon_social,
            'nombre_comercial' => $e->nombre_comercial,
            'actividades' => $e->actividades->map(fn ($a) => $a->resumen() + [
                'principal' => (bool) $a->pivot->principal,
            ])->values(),
            'clase_riesgo' => $e->clase_riesgo,
            'numero_trabajadores' => $e->numero_trabajadores,
            'arl' => $e->arl,
            'direccion' => $e->direccion,
            'ciudad' => $e->ciudad,
            'departamento' => $e->departamento,
            'telefono' => $e->telefono,
            'correo' => $e->correo,
            'representante_legal' => $e->representante_legal,
        ];
    }

    /** @return array<string, mixed> */
    private function reglas(?Empresa $empresa = null): array
    {
        return [
            'nit' => ['required', 'string', 'max:20', Rule::unique('empresas', 'nit')->ignore($empresa?->id)],
            'razon_social' => ['required', 'string', 'max:200'],
            'nombre_comercial' => ['nullable', 'string', 'max:200'],
            'actividades' => ['array', 'max:15'],
            'actividades.*.codigo' => ['required', 'string', 'size:7', 'distinct', 'exists:actividades_riesgo,codigo'],
            'actividades.*.principal' => ['boolean'],
            'clase_riesgo' => ['required', 'integer', 'between:1,5'],
            'numero_trabajadores' => ['required', 'integer', 'min:0'],
            'arl' => ['nullable', 'string', 'max:100'],
            'direccion' => ['nullable', 'string', 'max:200'],
            'ciudad' => ['nullable', 'string', 'max:100'],
            'departamento' => ['nullable', 'string', 'max:100'],
            'telefono' => ['nullable', 'string', 'max:30'],
            'correo' => ['nullable', 'email', 'max:150'],
            'representante_legal' => ['nullable', 'string', 'max:150'],
        ];
    }

    /**
     * Guarda las actividades de la empresa (códigos ARL del Decreto 768). Si
     * ninguna viene marcada como principal, la primera lo es. No borra las que
     * siguen (los colaboradores apuntan a ellas) y no deja quitar una que tenga
     * colaboradores asignados. Deja un resumen de los códigos en
     * empresas.actividad_economica ("3311001, 3312001").
     *
     * @param  list<array{codigo: string, principal?: bool}>  $actividades
     */
    private function guardarActividades(Empresa $empresa, array $actividades): void
    {
        $lista = collect($actividades)->values();
        $principal = $lista->search(fn ($a) => ! empty($a['principal']));
        $principal = $principal === false ? 0 : $principal;
        $codigos = $lista->pluck('codigo')->all();

        $quitadas = DB::table('empresa_actividades')
            ->where('empresa_id', $empresa->id)
            ->whereNotIn('codigo', $codigos)
            ->pluck('codigo');

        if ($quitadas->isNotEmpty()) {
            $asignados = Trabajador::withoutGlobalScopes()
                ->where('empresa_id', $empresa->id)
                ->whereIn('actividad_codigo', $quitadas)
                ->orderBy('apellidos')->orderBy('nombres')
                ->get(['nombres', 'apellidos', 'actividad_codigo']);

            if ($asignados->isNotEmpty()) {
                $codigo = $asignados->first()->actividad_codigo;
                $personas = $asignados->where('actividad_codigo', $codigo);
                $descripcion = Str::limit((string) ActividadRiesgo::whereKey($codigo)->value('descripcion'), 50);
                $nombres = $personas->take(5)->map(fn ($t) => trim("{$t->nombres} {$t->apellidos}"))->implode(', ');
                if ($personas->count() > 5) {
                    $nombres .= ' y '.($personas->count() - 5).' más';
                }

                throw ValidationException::withMessages([
                    'actividades' => "No se puede quitar {$codigo} – {$descripcion}: la tienen asignada {$nombres}. Cámbieles la actividad primero.",
                ]);
            }
        }

        // Primero ninguna es principal (solo puede haber una), luego se quitan las
        // que salieron y se crean o actualizan las demás.
        DB::table('empresa_actividades')->where('empresa_id', $empresa->id)->update(['principal' => false]);
        DB::table('empresa_actividades')->where('empresa_id', $empresa->id)->whereIn('codigo', $quitadas)->delete();
        DB::table('empresa_actividades')->upsert(
            $lista->map(fn ($a, $i) => [
                'empresa_id' => $empresa->id,
                'codigo' => $a['codigo'],
                'principal' => $i === $principal,
                'orden' => $i,
            ])->all(),
            ['empresa_id', 'codigo'],
            ['principal', 'orden'],
        );

        $empresa->forceFill([
            'actividad_economica' => $lista->isEmpty()
                ? null
                : $lista->sortBy(fn ($a, $i) => $i === $principal ? -1 : $i)->pluck('codigo')->implode(', '),
        ])->saveQuietly();
    }

    /** @return array<string, string> */
    private function mensajes(): array
    {
        return [
            'actividades.*.codigo.exists' => 'El código :input no está en la tabla del Decreto 768.',
            'actividades.*.codigo.size' => 'El código :input no está en la tabla del Decreto 768.',
            'actividades.*.codigo.distinct' => 'Hay una actividad repetida.',
            'actividades.max' => 'Puede registrar hasta 15 actividades.',
            'nit.unique' => 'Ya existe una empresa con ese NIT.',
        ];
    }

    /** @return array<string, string> */
    private function nombres(): array
    {
        return [
            'nit' => 'NIT',
            'razon_social' => 'razón social',
            'clase_riesgo' => 'clase de riesgo',
            'numero_trabajadores' => 'número de trabajadores',
            'actividades' => 'actividades económicas',
            'actividades.*.codigo' => 'actividad económica',
        ];
    }
}
