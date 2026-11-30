<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Archivo guardado en el almacenamiento S3 (Garage). Aquí solo va la ruta y su huella. */
class Archivo extends Model
{
    use PerteneceAEmpresa, SoftDeletes;

    protected $table = 'archivos';

    public const UPDATED_AT = null;

    protected $guarded = ['id'];

    public function adjuntable(): MorphTo
    {
        return $this->morphTo();
    }
}
