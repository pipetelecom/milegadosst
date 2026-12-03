<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Empresa extends Model
{
    use SoftDeletes;

    protected $table = 'empresas';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'activa' => 'boolean',
            'clase_riesgo' => 'integer',
            'numero_trabajadores' => 'integer',
        ];
    }

    /** 7, 21 o 60 ítems según la Res. 0312 (trabajadores y clase de riesgo). */
    public function grupoEstandares(): int
    {
        if ($this->clase_riesgo <= 3 && $this->numero_trabajadores <= 10) {
            return 7;
        }

        if ($this->clase_riesgo <= 3 && $this->numero_trabajadores <= 50) {
            return 21;
        }

        return 60;
    }

    public function usuarios(): HasMany
    {
        return $this->hasMany(Usuario::class);
    }

    public function trabajadores(): HasMany
    {
        return $this->hasMany(Trabajador::class);
    }

    public function modulos(): BelongsToMany
    {
        return $this->belongsToMany(Modulo::class, 'empresa_modulos')
            ->withPivot(['habilitado', 'permite_edicion', 'habilitado_por'])
            ->withTimestamps();
    }

    /** Actividades económicas del Decreto 768 de 2022; la principal va primero. */
    public function actividades(): BelongsToMany
    {
        return $this->belongsToMany(ActividadRiesgo::class, 'empresa_actividades', 'empresa_id', 'codigo')
            ->withPivot(['principal', 'orden'])
            ->orderByPivot('principal', 'desc')
            ->orderByPivot('orden');
    }

    public function eventos(): HasMany
    {
        return $this->hasMany(Evento::class);
    }

    public function alertas(): HasMany
    {
        return $this->hasMany(Alerta::class);
    }
}
