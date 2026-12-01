<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** Ingreso con número de documento y contraseña. */
class IngresoController extends Controller
{
    public function mostrar(): Response
    {
        return Inertia::render('milegado/ingresar', [
            'sitioWeb' => config('milegado.sitio_web'),
        ]);
    }

    public function ingresar(Request $request): RedirectResponse
    {
        $datos = $request->validate([
            'numero_documento' => ['required', 'string', 'max:20'],
            'password' => ['required', 'string'],
            'recordar' => ['boolean'],
        ], [], [
            'numero_documento' => 'número de documento',
            'password' => 'contraseña',
        ]);

        $llave = Str::lower($datos['numero_documento']).'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($llave, 5)) {
            $segundos = RateLimiter::availableIn($llave);
            throw ValidationException::withMessages([
                'numero_documento' => "Demasiados intentos. Intente de nuevo en {$segundos} segundos.",
            ]);
        }

        $credenciales = [
            'numero_documento' => $datos['numero_documento'],
            'password' => $datos['password'],
            'activo' => true,
        ];

        if (! Auth::attempt($credenciales, $request->boolean('recordar'))) {
            RateLimiter::hit($llave, 60);
            throw ValidationException::withMessages([
                'numero_documento' => 'El documento o la contraseña no son correctos.',
            ]);
        }

        RateLimiter::clear($llave);
        $request->session()->regenerate();
        $request->user()->forceFill(['ultimo_acceso_en' => now()])->saveQuietly();

        return redirect()->intended(route('milegado.bienvenida'));
    }

    public function salir(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('milegado.ingresar');
    }
}
