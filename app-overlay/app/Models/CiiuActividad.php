<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Clase de la CIIU Rev. 4 A.C. (DANE, 2022). Catálogo de solo lectura. */
class CiiuActividad extends Model
{
    protected $table = 'ciiu_actividades';

    protected $primaryKey = 'codigo';

    protected $keyType = 'string';

    public $incrementing = false;

    public $timestamps = false;

    protected $guarded = ['*'];

    /** Minúsculas y sin tildes, igual que la columna "busqueda" de la base. */
    public static function normalizar(string $texto): string
    {
        return strtr(mb_strtolower(trim($texto)), ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n']);
    }
}
