<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Alerta extends Model
{
    use PerteneceAEmpresa;

    protected $table = 'alertas';

    public const UPDATED_AT = null;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['vence_en' => 'date', 'resuelta_en' => 'datetime'];
    }

    public function scopeAbiertas(Builder $query): Builder
    {
        return $query->whereNull('resuelta_en');
    }
}
