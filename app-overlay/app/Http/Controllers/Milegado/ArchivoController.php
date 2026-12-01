<?php

namespace App\Http\Controllers\Milegado;

use App\Http\Controllers\Controller;
use App\Models\Archivo;
use App\Models\Evento;
use App\Support\Archivos;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Archivos de los tickets. Nunca hay enlaces públicos: cada descarga pasa
 * por aquí, y el filtro por empresa del modelo devuelve 404 si el archivo
 * es de otra empresa.
 */
class ArchivoController extends Controller
{
    public function subir(Request $request, Evento $evento): RedirectResponse
    {
        $datos = $request->validate([
            'archivo' => ['required', ...Archivos::regla()],
            'categoria' => ['required', Rule::in(array_keys(Evento::CATEGORIAS_ARCHIVO))],
        ], [
            'archivo.max' => 'El archivo puede pesar máximo 10 MB.',
            'archivo.mimes' => 'Formato no permitido. Use PDF, imagen, Word o Excel.',
        ], ['archivo' => 'archivo', 'categoria' => 'categoría']);

        $archivo = Archivos::guardarEnEvento($evento, $request->file('archivo'), $datos['categoria']);

        return back()->with('exito', "Archivo {$archivo->nombre_original} subido.");
    }

    public function descargar(Archivo $archivo): StreamedResponse
    {
        abort_unless($this->puedeVer($archivo), 404);
        abort_unless(Storage::disk(Archivos::DISCO)->exists($archivo->ruta), 404, 'El archivo no se encuentra en el servidor.');

        return Storage::disk(Archivos::DISCO)->download($archivo->ruta, $archivo->nombre_original);
    }

    public function borrar(Request $request, Archivo $archivo): RedirectResponse
    {
        abort_unless($this->puedeVer($archivo), 404);
        $datos = $request->validate(['motivo' => ['required', 'string', 'max:500']], [], ['motivo' => 'motivo']);

        $archivo->motivo_borrado = $datos['motivo'];
        $archivo->deleted_by = $request->user()->id;
        $archivo->save();
        $archivo->delete();

        $evento = $archivo->adjuntable;
        $evento?->registrarHistorial('archivo_borrado', [
            'archivo_id' => $archivo->id,
            'nombre' => $archivo->nombre_original,
            'motivo' => $datos['motivo'],
        ]);

        return back()->with('exito', "Archivo {$archivo->nombre_original} borrado.");
    }

    /** Por ahora solo hay archivos de tickets: se exige poder ver accidentes y que el ticket exista. */
    private function puedeVer(Archivo $archivo): bool
    {
        return $archivo->adjuntable_type === 'evento'
            && Gate::allows('ver-accidentes')
            && Evento::whereKey($archivo->adjuntable_id)->exists();
    }
}
