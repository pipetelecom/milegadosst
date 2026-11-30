<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class InvestigacionCausa extends Model
{
    protected $table = 'investigacion_causas';

    public $timestamps = false;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['es_causa_raiz' => 'boolean'];
    }
}
