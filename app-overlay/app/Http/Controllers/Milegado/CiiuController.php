<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\CiiuActividad;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Buscador del catálogo CIIU por código o por palabras de la descripción. */
class CiiuController extends Controller
{
    public function buscar(Request $request): JsonResponse
    {
        $texto = CiiuActividad::normalizar((string) $request->query('q', ''));

        if (mb_strlen($texto) < 2) {
            return response()->json([]);
        }

        $consulta = CiiuActividad::query()->select(['codigo', 'descripcion']);

        if (preg_match('/^\d{1,4}$/', $texto)) {
            $consulta->where('codigo', 'like', $texto.'%');
        } else {
            foreach (array_filter(preg_split('/\s+/', $texto)) as $palabra) {
                $consulta->where('busqueda', 'like', '%'.addcslashes($palabra, '%_\\').'%');
            }
        }

        return response()->json($consulta->orderBy('codigo')->limit(20)->get());
    }
}
