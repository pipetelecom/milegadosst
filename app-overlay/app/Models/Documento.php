<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Documento extends Model
{
    use PerteneceAEmpresa, SoftDeletes;

    public const ESTADOS = [
        'borrador' => 'Borrador',
        'en_revision' => 'En revisión',
        'aprobado' => 'Aprobado',
        'firmado' => 'Firmado',
        'obsoleto' => 'Obsoleto',
    ];

    protected $table = 'documentos';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'requiere_firma_trabajadores' => 'boolean',
            'fecha_vencimiento' => 'date',
        ];
    }

    public function versiones(): HasMany
    {
        return $this->hasMany(DocumentoVersion::class)->orderByDesc('numero');
    }
}
