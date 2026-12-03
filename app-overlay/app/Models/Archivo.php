<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/** Archivo privado (disco local por ahora; S3/Garage después). Aquí solo va la ruta y su huella. */
class Archivo extends Model
{
    use PerteneceAEmpresa, SoftDeletes;

    protected $table = 'archivos';

    public const UPDATED_AT = null;

    /** Con zona horaria, para que PostgreSQL guarde la hora exacta. */
    protected $dateFormat = 'Y-m-d H:i:sP';

    protected $guarded = ['id'];

    public function adjuntable(): MorphTo
    {
        return $this->morphTo();
    }

    public function subidoPor(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'subido_por')->withTrashed();
    }
}
