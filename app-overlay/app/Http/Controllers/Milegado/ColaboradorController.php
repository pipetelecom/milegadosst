<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Empresa;
use App\Models\CiiuActividad;
use App\Models\Trabajador;
use App\Models\Usuario;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Colaboradores (trabajadores) de cada empresa.
 * - Equipo de Mi legado: ve y gestiona los de cualquier empresa.
 * - Usuario de empresa: solo los de su empresa (filtro automático del modelo).
 * Un colaborador puede tener acceso propio a la plataforma (usuario tipo colaborador).
 */
class ColaboradorController extends Controller
{
    public function index(Request $request): Response
    {
        $usuario = $request->user();
        $empresaId = $usuario->esEquipoMilegado() ? $request->integer('empresa') ?: null : $usuario->empresa_id;
        $busqueda = trim((string) $request->query('q', ''));
        $estado = $request->query('estado', 'activos');
        $riesgo = in_array((int) $request->query('riesgo'), [1, 2, 3, 4, 5], true) ? (int) $request->query('riesgo') : null;

        $colaboradores = Trabajador::query()
            ->with(['empresa:id,razon_social', 'usuario:id,activo,ultimo_acceso_en', 'actividad:codigo,clase'])
            ->when($empresaId, fn ($q) => $q->where('empresa_id', $empresaId))
            ->when($estado === 'activos', fn ($q) => $q->where('activo', true))
            ->when($estado === 'retirados', fn ($q) => $q->where('activo', false))
            ->when($riesgo, fn ($q) => $q->whereHas('actividad', fn ($a) => $a->where('clase', $riesgo)))
            ->when($busqueda !== '', function ($q) use ($busqueda) {
                // Cada palabra debe aparecer en nombre, apellidos, documento, cargo o área,
                // sin importar mayúsculas ni tildes ("laura gomez" encuentra "Laura Gómez").
                $texto = "translate(lower(nombres || ' ' || apellidos || ' ' || numero_documento || ' ' || coalesce(cargo, '') || ' ' || coalesce(area, '')), 'áéíóúüñ', 'aeiouun')";
                foreach (preg_split('/\s+/u', CiiuActividad::normalizar($busqueda)) as $palabra) {
                    $palabra = addcslashes($palabra, '%_\\');
                    $q->whereRaw("{$texto} like ?", ["%{$palabra}%"]);
                }
            })
            ->orderBy('apellidos')->orderBy('nombres')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Trabajador $t) => [
                'id' => $t->id,
                'nombreCompleto' => trim("{$t->nombres} {$t->apellidos}"),
                'documento' => "{$t->tipo_documento} {$t->numero_documento}",
                'cargo' => $t->cargo,
                'area' => $t->area,
                'clase' => $t->actividad?->clase,
                'actividadCodigo' => $t->actividad_codigo,
                'empresa' => $t->empresa?->razon_social,
                'activo' => $t->activo,
                'acceso' => $t->usuario ? ($t->usuario->activo ? 'activo' : 'bloqueado') : 'sin_acceso',
            ]);

        return Inertia::render('milegado/colaboradores/index', [
            'colaboradores' => $colaboradores,
            'filtros' => ['q' => $busqueda, 'estado' => $estado, 'empresa' => $empresaId, 'riesgo' => $riesgo],
            'empresas' => $usuario->esEquipoMilegado()
                ? Empresa::orderBy('razon_social')->get(['id', 'razon_social'])
                : [],
        ]);
    }

    public function crear(Request $request): Response
    {
        $usuario = $request->user();
        $empresas = $usuario->esEquipoMilegado()
            ? Empresa::where('activa', true)->orderBy('razon_social')->get(['id', 'razon_social'])
            : collect();

        return Inertia::render('milegado/colaboradores/formulario', [
            'colaborador' => null,
            'empresas' => $empresas,
            'empresaInicial' => $request->integer('empresa') ?: null,
            'actividadesPorEmpresa' => $this->actividadesPorEmpresa(
                $usuario->esEquipoMilegado() ? $empresas->pluck('id')->all() : [$usuario->empresa_id]
            ),
        ]);
    }

    public function guardar(Request $request): RedirectResponse
    {
        $actual = $request->user();
        $empresaId = $actual->esEquipoMilegado() ? $request->integer('empresa_id') : $actual->empresa_id;

        $datos = $request->validate($this->reglas($empresaId) + [
            'empresa_id' => [$actual->esEquipoMilegado() ? 'required' : 'nullable', 'integer', 'exists:empresas,id'],
            'dar_acceso' => ['boolean'],
            'password' => ['required_if:dar_acceso,true', 'nullable', 'confirmed', Password::min(8)],
        ], $this->mensajes(), $this->nombres());

        $colaborador = DB::transaction(function () use ($datos, $empresaId, $request) {
            $colaborador = new Trabajador(collect($datos)->except(['empresa_id', 'dar_acceso', 'password', 'password_confirmation'])->all());
            $colaborador->empresa_id = $empresaId;
            $colaborador->save();

            if ($request->boolean('dar_acceso')) {
                $this->crearAcceso($colaborador, $datos['password']);
            }

            return $colaborador;
        });

        return redirect()->route('milegado.colaboradores.index', $actual->esEquipoMilegado() ? ['empresa' => $empresaId] : [])
            ->with('exito', "Colaborador {$colaborador->nombres} {$colaborador->apellidos} registrado.");
    }

    public function editar(Trabajador $colaborador): Response
    {
        $colaborador->load('usuario:id,activo');

        return Inertia::render('milegado/colaboradores/formulario', [
            'colaborador' => $colaborador->only([
                'id', 'empresa_id', 'tipo_documento', 'numero_documento', 'nombres', 'apellidos', 'sexo',
                'cargo', 'area', 'actividad_codigo', 'eps', 'afp', 'arl', 'telefono', 'email', 'activo',
            ]) + [
                'fecha_nacimiento' => $colaborador->fecha_nacimiento?->toDateString(),
                'fecha_ingreso' => $colaborador->fecha_ingreso?->toDateString(),
                'fecha_retiro' => $colaborador->fecha_retiro?->toDateString(),
                'acceso' => $colaborador->usuario ? ($colaborador->usuario->activo ? 'activo' : 'bloqueado') : 'sin_acceso',
                'empresa' => $colaborador->empresa?->razon_social,
            ],
            'empresas' => [],
            'empresaInicial' => null,
            'actividadesPorEmpresa' => $this->actividadesPorEmpresa([$colaborador->empresa_id]),
        ]);
    }

    /**
     * Actividades registradas de cada empresa, la principal primero, para el
     * campo "Actividad y clase de riesgo (ARL)".
     *
     * @param  list<int|null>  $empresaIds
     * @return array<int, list<array{codigo: string, clase: int, descripcion: string, principal: bool}>>
     */
    private function actividadesPorEmpresa(array $empresaIds): array
    {
        return DB::table('empresa_actividades as ea')
            ->join('actividades_riesgo as ar', 'ar.codigo', '=', 'ea.codigo')
            ->whereIn('ea.empresa_id', array_filter($empresaIds))
            ->orderBy('ea.empresa_id')->orderByDesc('ea.principal')->orderBy('ea.orden')
            ->get(['ea.empresa_id', 'ea.codigo', 'ar.clase', 'ar.descripcion', 'ea.principal'])
            ->groupBy('empresa_id')
            ->map(fn ($filas) => $filas->map(fn ($f) => [
                'codigo' => $f->codigo,
                'clase' => (int) $f->clase,
                'descripcion' => $f->descripcion,
                'principal' => (bool) $f->principal,
            ])->values()->all())
            ->all();
    }

    public function actualizar(Request $request, Trabajador $colaborador): RedirectResponse
    {
        $reglas = $this->reglas($colaborador->empresa_id, $colaborador) + [
            'activo' => ['boolean'],
            'fecha_retiro' => ['nullable', 'date', ...($request->filled('fecha_ingreso') ? ['after_or_equal:fecha_ingreso'] : [])],
            'dar_acceso' => ['boolean'],
            'bloquear_acceso' => ['boolean'],
            'password' => ['nullable', 'confirmed', Password::min(8)],
        ];

        if ($colaborador->usuario_id) {
            // Si tiene cuenta, el documento también es su usuario de ingreso.
            $reglas['numero_documento'][] = Rule::unique('usuarios', 'numero_documento')->ignore($colaborador->usuario_id);
        }

        $datos = $request->validate($reglas, array_merge($this->mensajes(), [
            'numero_documento.unique' => 'Ese documento ya está en uso por otro colaborador o cuenta.',
        ]), $this->nombres());

        // Retiro: si se desactiva sin fecha, se toma hoy; si se reactiva, se limpia.
        $activo = $request->boolean('activo', $colaborador->activo);
        $datos['fecha_retiro'] = $activo ? null : ($datos['fecha_retiro'] ?? now('America/Bogota')->toDateString());

        DB::transaction(function () use ($datos, $colaborador, $request) {
            $colaborador->update(collect($datos)->except(['dar_acceso', 'bloquear_acceso', 'password', 'password_confirmation'])->all());

            $cuenta = $colaborador->usuario;

            if ($cuenta) {
                $cambios = [
                    'numero_documento' => $colaborador->numero_documento,
                    'tipo_documento' => $colaborador->tipo_documento,
                    'nombres' => $colaborador->nombres,
                    'apellidos' => $colaborador->apellidos,
                    'cargo' => $colaborador->cargo,
                    // Un colaborador retirado o bloqueado no puede ingresar.
                    'activo' => $colaborador->activo && ! $request->boolean('bloquear_acceso'),
                ];
                if (! empty($datos['password'])) {
                    $cambios['password'] = $datos['password'];
                    $cambios['remember_token'] = null;
                }
                $cuenta->update($cambios);
            } elseif ($request->boolean('dar_acceso')) {
                abort_if(empty($datos['password']), 422, 'Falta la contraseña para dar acceso.');
                $this->crearAcceso($colaborador, $datos['password']);
            }
        });

        return redirect()->route('milegado.colaboradores.index', $request->user()->esEquipoMilegado() ? ['empresa' => $colaborador->empresa_id] : [])
            ->with('exito', "Datos de {$colaborador->nombres} {$colaborador->apellidos} actualizados.");
    }

    private function crearAcceso(Trabajador $colaborador, string $password): void
    {
        if (Usuario::withTrashed()->where('numero_documento', $colaborador->numero_documento)->exists()) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'numero_documento' => 'Ese documento ya tiene una cuenta en la plataforma (puede ser de otra empresa). Escríbale a Mi legado para revisarlo.',
            ]);
        }

        $cuenta = Usuario::create([
            'tipo' => Usuario::COLABORADOR,
            'empresa_id' => $colaborador->empresa_id,
            'tipo_documento' => $colaborador->tipo_documento,
            'numero_documento' => $colaborador->numero_documento,
            'nombres' => $colaborador->nombres,
            'apellidos' => $colaborador->apellidos,
            'cargo' => $colaborador->cargo,
            'email' => null,
            'telefono' => $colaborador->telefono,
            'password' => $password,
            'activo' => true,
        ]);

        $colaborador->usuario_id = $cuenta->id;
        $colaborador->save();
    }

    /** @return array<string, mixed> */
    private function reglas(?int $empresaId, ?Trabajador $actual = null): array
    {
        return [
            'tipo_documento' => ['required', Rule::in(['CC', 'CE', 'PA', 'PPT', 'TI'])],
            'numero_documento' => ['required', 'string', 'max:20',
                Rule::unique('trabajadores', 'numero_documento')
                    ->where('empresa_id', $empresaId)
                    ->whereNull('deleted_at')
                    ->ignore($actual?->id)],
            'nombres' => ['required', 'string', 'max:100'],
            'apellidos' => ['required', 'string', 'max:100'],
            'fecha_nacimiento' => ['nullable', 'date', 'before:today'],
            'sexo' => ['nullable', Rule::in(['F', 'M', 'O'])],
            'cargo' => ['nullable', 'string', 'max:100'],
            'area' => ['nullable', 'string', 'max:100'],
            // Obligatoria cuando la empresa ya tiene actividades registradas; si no
            // tiene (p. ej. tras pasar al Decreto 768), se puede guardar sin ella.
            'actividad_codigo' => [
                Rule::requiredIf(fn () => $empresaId && DB::table('empresa_actividades')->where('empresa_id', $empresaId)->exists()),
                'nullable', 'string',
                Rule::exists('empresa_actividades', 'codigo')->where('empresa_id', $empresaId),
            ],
            'fecha_ingreso' => ['nullable', 'date'],
            'eps' => ['nullable', 'string', 'max:100'],
            'afp' => ['nullable', 'string', 'max:100'],
            'arl' => ['nullable', 'string', 'max:100'],
            'telefono' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
        ];
    }

    /** @return array<string, string> */
    private function mensajes(): array
    {
        return [
            'numero_documento.unique' => 'Ya hay un colaborador con ese documento en la empresa.',
            'password.required_if' => 'Escriba una contraseña para darle acceso.',
            'actividad_codigo.required' => 'Elija la actividad y clase de riesgo con la que está afiliado a la ARL.',
            'actividad_codigo.exists' => 'Elija una actividad registrada en la empresa.',
        ];
    }

    /** @return array<string, string> */
    private function nombres(): array
    {
        return [
            'numero_documento' => 'número de documento',
            'fecha_nacimiento' => 'fecha de nacimiento',
            'fecha_ingreso' => 'fecha de ingreso',
            'fecha_retiro' => 'fecha de retiro',
            'empresa_id' => 'empresa',
            'actividad_codigo' => 'actividad y clase de riesgo (ARL)',
            'password' => 'contraseña',
        ];
    }
}
