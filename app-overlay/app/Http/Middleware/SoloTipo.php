<?php

namespace App\Http\Middleware;

use App\Models\Usuario;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restringe una ruta a ciertos tipos de usuario.
 * Uso: ->middleware(SoloTipo::class.':administrador,gestor')
 */
class SoloTipo
{
    public function handle(Request $request, Closure $next, string ...$tipos): Response
    {
        $usuario = $request->user();

        abort_unless($usuario instanceof Usuario && in_array($usuario->tipo, $tipos, true), 403,
            'No tiene permiso para entrar a esta sección.');

        return $next($request);
    }
}
