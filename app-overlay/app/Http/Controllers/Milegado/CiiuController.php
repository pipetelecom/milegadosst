<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\ActividadRiesgo;
use App\Models\CiiuActividad;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Buscador de la tabla de actividades económicas del Decreto 768 de 2022:
 * por CIIU (1 a 4 dígitos), por código ARL (5 a 7 dígitos) o por palabras.
 */
class CiiuController extends Controller
{
    public function buscar(Request $request): JsonResponse
    {
        $texto = CiiuActividad::normalizar((string) $request->query('q', ''));

        if (mb_strlen($texto) < 2) {
            return response()->json([]);
        }

        $consulta = ActividadRiesgo::query();

        if (preg_match('/^\d{1,4}$/', $texto)) {
            $consulta->where('ciiu', 'like', $texto.'%');
        } elseif (preg_match('/^\d{5,7}$/', $texto)) {
            $consulta->where('codigo', 'like', $texto.'%');
        } else {
            foreach (array_filter(preg_split('/\s+/', $texto)) as $palabra) {
                $consulta->where('busqueda', 'like', '%'.addcslashes($palabra, '%_\\').'%');
            }
        }

        return response()->json(
            $consulta->orderBy('ciiu')->orderBy('clase')->orderBy('codigo_adicional')->limit(30)->get()
                ->map(fn (ActividadRiesgo $a) => $a->resumen())
        );
    }
}
