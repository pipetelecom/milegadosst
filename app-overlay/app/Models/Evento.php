<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Ticket de incidente o accidente.
 * La base de datos asigna el consecutivo, calcula los plazos, controla los
 * cambios de estado y escribe el historial. No envíe "consecutivo" al crear.
 */
class Evento extends Model
{
    use PerteneceAEmpresa, SoftDeletes;

    public const ESTADOS = [
        'reportado' => 'Reportado',
        'reportado_arl_eps' => 'Reportado a ARL y EPS',
        'en_investigacion' => 'En investigación',
        'plan_accion' => 'Plan de acción',
        'en_seguimiento' => 'En seguimiento',
        'cerrado' => 'Cerrado',
    ];

    public const TIPOS = [
        'incidente' => 'Incidente',
        'accidente_leve' => 'Accidente leve',
        'accidente_grave' => 'Accidente grave',
        'accidente_mortal' => 'Accidente mortal',
    ];

    protected $table = 'eventos';

    protected $guarded = ['id', 'consecutivo', 'vence_reporte_arl_eps', 'vence_reporte_mintrabajo', 'vence_investigacion'];

    protected function casts(): array
    {
        return [
            'testigos' => 'array',
            'ocurrido_en' => 'datetime',
            'reportado_arl_en' => 'datetime',
            'reportado_eps_en' => 'datetime',
            'reportado_mintrabajo_en' => 'datetime',
            'vence_reporte_arl_eps' => 'date',
            'vence_reporte_mintrabajo' => 'date',
            'vence_investigacion' => 'date',
            'cerrado_en' => 'datetime',
        ];
    }

    public function trabajador(): BelongsTo
    {
        return $this->belongsTo(Trabajador::class);
    }

    public function historial(): HasMany
    {
        return $this->hasMany(EventoHistorial::class)->orderBy('created_at');
    }

    public function investigacion(): HasOne
    {
        return $this->hasOne(Investigacion::class);
    }

    public function archivos(): MorphMany
    {
        return $this->morphMany(Archivo::class, 'adjuntable');
    }

    public function acciones(): MorphMany
    {
        return $this->morphMany(Accion::class, 'origen');
    }

    public function esGrave(): bool
    {
        return in_array($this->tipo, ['accidente_grave', 'accidente_mortal'], true);
    }
}
