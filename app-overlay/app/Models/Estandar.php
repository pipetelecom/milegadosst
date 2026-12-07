<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Ítem de la tabla de valores de la Res. 0312 de 2019 (art. 27). Catálogo de solo lectura. */
class Estandar extends Model
{
    public const CICLOS = [
        'planear' => 'I. Planear',
        'hacer' => 'II. Hacer',
        'verificar' => 'III. Verificar',
        'actuar' => 'IV. Actuar',
    ];

    protected $table = 'estandares';

    public $timestamps = false;

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return ['valor' => 'float', 'aplica_7' => 'boolean', 'aplica_21' => 'boolean', 'aplica_60' => 'boolean'];
    }
}
