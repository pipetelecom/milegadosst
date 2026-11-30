<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Empresa;
use App\Models\Modulo;
use App\Models\Trabajador;
use App\Models\Usuario;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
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
            'actividades' => $e->actividades->map(fn ($a) => [
                'codigo' => $a->codigo,
                'descripcion' => $a->descripcion,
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
            'actividades.*.codigo' => ['required', 'distinct', 'exists:ciiu_actividades,codigo'],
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
     * Guarda las actividades CIIU de la empresa. Si ninguna viene marcada
     * como principal, la primera lo es. También deja un resumen de los
     * códigos en empresas.actividad_economica ("3110, 3120").
     *
     * @param  list<array{codigo: string, principal?: bool}>  $actividades
     */
    private function guardarActividades(Empresa $empresa, array $actividades): void
    {
        $lista = collect($actividades)->values();
        $principal = $lista->search(fn ($a) => ! empty($a['principal']));
        $principal = $principal === false ? 0 : $principal;

        // Se borran y se vuelven a crear: así nunca hay dos principales a la vez.
        $empresa->actividades()->detach();
        $empresa->actividades()->attach(
            $lista->mapWithKeys(fn ($a, $i) => [$a['codigo'] => ['principal' => $i === $principal, 'orden' => $i]])->all()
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
            'actividades.*.codigo.exists' => 'El código :input no está en el catálogo CIIU.',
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
