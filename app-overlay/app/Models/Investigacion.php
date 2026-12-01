<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Investigación del evento con la espina de pescado (6M). */
class Investigacion extends Model
{
    protected $table = 'investigaciones';

    protected $guarded = ['id'];

    public const CATEGORIAS = [
        'metodo' => 'Método',
        'mano_de_obra' => 'Mano de obra',
        'maquinaria' => 'Maquinaria',
        'materiales' => 'Materiales',
        'medio_ambiente' => 'Medio ambiente',
        'medicion' => 'Medición',
    ];

    protected function casts(): array
    {
        return ['iniciada_en' => 'date', 'finalizada_en' => 'date'];
    }

    public function evento(): BelongsTo
    {
        return $this->belongsTo(Evento::class);
    }

    public function causas(): HasMany
    {
        return $this->hasMany(InvestigacionCausa::class)->orderBy('orden');
    }
}
