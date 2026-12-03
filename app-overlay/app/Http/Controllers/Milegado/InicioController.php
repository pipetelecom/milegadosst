<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Usuario;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InicioController extends Controller
{
    /** app.milegadosst.com.co/ → bienvenida o ingreso. */
    public function raiz(Request $request): RedirectResponse
    {
        return $request->user()
            ? redirect()->route('milegado.bienvenida')
            : redirect()->route('milegado.ingresar');
    }

    public function bienvenida(Request $request): Response
    {
        /** @var Usuario $usuario */
        $usuario = $request->user();

        return Inertia::render('milegado/bienvenida', [
            'saludo' => $this->saludo(),
            'destino' => match (true) {
                $usuario->esEquipoMilegado() => ['url' => route('milegado.panel'), 'texto' => 'Ir al panel principal'],
                $usuario->tipo === Usuario::EMPRESA => ['url' => route('milegado.colaboradores.index'), 'texto' => 'Ver colaboradores'],
                default => null,
            },
        ]);
    }

    private function saludo(): string
    {
        $hora = (int) now('America/Bogota')->format('G');

        return match (true) {
            $hora < 12 => 'Buenos días',
            $hora < 19 => 'Buenas tardes',
            default => 'Buenas noches',
        };
    }
}
