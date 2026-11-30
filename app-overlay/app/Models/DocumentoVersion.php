<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Versión de un documento. La base impide reemplazarla o borrarla. */
class DocumentoVersion extends Model
{
    protected $table = 'documento_versiones';

    public const UPDATED_AT = null;

    protected $guarded = ['id'];

    public function documento(): BelongsTo
    {
        return $this->belongsTo(Documento::class);
    }
}
