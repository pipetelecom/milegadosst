<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Empresa;
use App\Models\Modulo;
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
            ->withCount(['trabajadores', 'usuarios'])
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
                'usuarios' => $e->usuarios_count,
            ]);

        return Inertia::render('milegado/empresas/index', [
            'empresas' => $empresas,
            'busqueda' => $busqueda,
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

        $datos = $request->validate([
            'nit' => ['required', 'string', 'max:20', Rule::unique('empresas', 'nit')],
            'razon_social' => ['required', 'string', 'max:200'],
            'nombre_comercial' => ['nullable', 'string', 'max:200'],
            'actividad_economica' => ['nullable', 'string', 'max:10'],
            'actividad_descripcion' => ['nullable', 'string', 'max:300'],
            'clase_riesgo' => ['required', 'integer', 'between:1,5'],
            'numero_trabajadores' => ['required', 'integer', 'min:0'],
            'arl' => ['nullable', 'string', 'max:100'],
            'direccion' => ['nullable', 'string', 'max:200'],
            'ciudad' => ['nullable', 'string', 'max:100'],
            'departamento' => ['nullable', 'string', 'max:100'],
            'telefono' => ['nullable', 'string', 'max:30'],
            'correo' => ['nullable', 'email', 'max:150'],
            'representante_legal' => ['nullable', 'string', 'max:150'],
            'modulos' => ['array'],
            'modulos.*' => ['integer', 'exists:modulos,id'],
        ], [], [
            'nit' => 'NIT',
            'razon_social' => 'razón social',
            'clase_riesgo' => 'clase de riesgo',
            'numero_trabajadores' => 'número de trabajadores',
        ]);

        $empresa = DB::transaction(function () use ($datos, $request) {
            $empresa = Empresa::create(collect($datos)->except('modulos')->all());

            // Procedimientos siempre habilitado, más los módulos elegidos.
            $procedimientos = Modulo::where('codigo', Modulo::PROCEDIMIENTOS)->value('id');
            $ids = collect($datos['modulos'] ?? [])->push($procedimientos)->filter()->unique();

            $empresa->modulos()->attach(
                $ids->mapWithKeys(fn ($id) => [$id => ['habilitado' => true, 'habilitado_por' => $request->user()->id]])->all()
            );

            return $empresa;
        });

        return redirect()->route('milegado.empresas.index')
            ->with('exito', "Empresa {$empresa->razon_social} creada.");
    }
}
