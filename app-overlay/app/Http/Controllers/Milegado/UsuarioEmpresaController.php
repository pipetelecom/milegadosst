<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Empresa;
use App\Models\Usuario;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/**
 * Usuarios de una empresa cliente (gerente, responsable SST...).
 * Solo el Administrador los crea, activa o desactiva y les restablece la contraseña.
 */
class UsuarioEmpresaController extends Controller
{
    public function guardar(Request $request, Empresa $empresa): RedirectResponse
    {
        Gate::authorize('gestionar-empresas');

        $datos = $request->validate([
            'tipo_documento' => ['required', Rule::in(['CC', 'CE', 'PA', 'PPT'])],
            'numero_documento' => ['required', 'string', 'max:20', Rule::unique('usuarios', 'numero_documento')],
            'nombres' => ['required', 'string', 'max:100'],
            'apellidos' => ['required', 'string', 'max:100'],
            'cargo' => ['nullable', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:150', Rule::unique('usuarios', 'email')],
            'telefono' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ], [
            'numero_documento.unique' => 'Ya existe una cuenta con ese número de documento.',
            'email.unique' => 'Ya existe una cuenta con ese correo.',
        ], [
            'numero_documento' => 'número de documento',
            'password' => 'contraseña',
        ]);

        $usuario = Usuario::create($datos + [
            'tipo' => Usuario::EMPRESA,
            'empresa_id' => $empresa->id,
            'activo' => true,
        ]);

        return back()->with('exito', "Usuario {$usuario->nombreCompleto()} creado. Ya puede ingresar con su documento.");
    }

    public function alternar(Empresa $empresa, Usuario $usuario): RedirectResponse
    {
        Gate::authorize('gestionar-empresas');
        $this->deLaEmpresa($empresa, $usuario);

        $usuario->update(['activo' => ! $usuario->activo]);

        return back()->with('exito', $usuario->activo
            ? "{$usuario->nombreCompleto()} puede volver a ingresar."
            : "{$usuario->nombreCompleto()} ya no puede ingresar.");
    }

    public function restablecerClave(Request $request, Empresa $empresa, Usuario $usuario): RedirectResponse
    {
        Gate::authorize('gestionar-empresas');
        $this->deLaEmpresa($empresa, $usuario);

        $datos = $request->validate([
            'password' => ['required', 'confirmed', Password::min(8)],
        ], [], ['password' => 'contraseña']);

        $usuario->update(['password' => $datos['password'], 'remember_token' => null]);

        return back()->with('exito', "Contraseña de {$usuario->nombreCompleto()} restablecida.");
    }

    private function deLaEmpresa(Empresa $empresa, Usuario $usuario): void
    {
        abort_unless($usuario->empresa_id === $empresa->id && $usuario->tipo === Usuario::EMPRESA, 404);
    }
}
