<?php

namespace App\Support;

use App\Models\Archivo;
use App\Models\Evento;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Guarda archivos de los tickets en el disco privado.
 * Todo pasa por Storage: para usar S3/Garage solo se cambia el disco en .env.
 */
class Archivos
{
    public const DISCO = 'local';

    public const MAX_KB = 10240;

    public const EXTENSIONES = 'pdf,jpg,jpeg,png,webp,heic,doc,docx,xls,xlsx';

    /** Regla de validación para un archivo subido. */
    public static function regla(): array
    {
        return ['file', 'max:'.self::MAX_KB, 'mimes:'.self::EXTENSIONES];
    }

    public static function guardarEnEvento(Evento $evento, UploadedFile $archivo, string $categoria): Archivo
    {
        $extension = strtolower($archivo->getClientOriginalExtension() ?: $archivo->extension() ?: 'bin');
        $carpeta = "empresas/{$evento->empresa_id}/eventos/{$evento->id}";
        $ruta = Storage::disk(self::DISCO)->putFileAs($carpeta, $archivo, Str::uuid().'.'.$extension);

        $registro = Archivo::create([
            'empresa_id' => $evento->empresa_id,
            'adjuntable_type' => 'evento',
            'adjuntable_id' => $evento->id,
            'categoria' => array_key_exists($categoria, Evento::CATEGORIAS_ARCHIVO) ? $categoria : 'otro',
            'ruta' => $ruta,
            'nombre_original' => Str::limit($archivo->getClientOriginalName(), 250, ''),
            'mime' => $archivo->getMimeType() ?: 'application/octet-stream',
            'tamano_bytes' => $archivo->getSize(),
            'hash_sha256' => hash_file('sha256', $archivo->getRealPath()),
            'subido_por' => auth()->id(),
        ]);

        $evento->registrarHistorial('archivo_subido', [
            'archivo_id' => $registro->id,
            'nombre' => $registro->nombre_original,
            'categoria' => Evento::CATEGORIAS_ARCHIVO[$registro->categoria],
        ]);

        return $registro;
    }
}
