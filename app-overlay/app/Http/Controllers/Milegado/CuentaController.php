<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/** Cada usuario cambia su propia contraseña. */
class CuentaController extends Controller
{
    public function clave(): Response
    {
        return Inertia::render('milegado/cuenta/clave');
    }

    public function actualizarClave(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'actual' => ['required', 'current_password'],
            'password' => ['required', 'confirmed', Password::min(8), 'different:actual'],
        ], [
            'actual.current_password' => 'La contraseña actual no es correcta.',
            'password.different' => 'La contraseña nueva debe ser distinta de la actual.',
        ], [
            'actual' => 'contraseña actual',
            'password' => 'contraseña nueva',
        ]);

        $request->user()->update(['password' => $datos['password']]);

        // Cierra las demás sesiones abiertas con la contraseña anterior.
        Auth::logoutOtherDevices($datos['password']);

        return redirect()->route('milegado.bienvenida')->with('exito', 'Su contraseña quedó actualizada.');
    }
}
