<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAEmpresa;
use App\Support\Plazo;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Ticket de incidente o accidente.
 * La base de datos asigna el consecutivo, calcula los plazos, controla los
 * cambios de estado, crea y resuelve los avisos y escribe el historial de
 * estados. No envíe "consecutivo" al crear.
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

    /** Categorías de los archivos del ticket. */
    public const CATEGORIAS_ARCHIVO = [
        'foto' => 'Foto',
        'reporte_arl' => 'Reporte ARL / FURAT',
        'reporte_eps' => 'Reporte EPS',
        'reporte_mintrabajo' => 'Reporte Ministerio de Trabajo',
        'incapacidad' => 'Incapacidad',
        'otro' => 'Otro',
    ];

    protected $table = 'eventos';

    /** Con zona horaria, para que PostgreSQL guarde la hora exacta sin importar su configuración. */
    protected $dateFormat = 'Y-m-d H:i:sP';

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
            'dias_incapacidad' => 'integer',
        ];
    }

    public function trabajador(): BelongsTo
    {
        return $this->belongsTo(Trabajador::class)->withTrashed();
    }

    public function creador(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'creado_por')->withTrashed();
    }

    public function historial(): HasMany
    {
        // Por id: refleja el orden real (la hora de la base y la de PHP pueden diferir en fracciones de segundo).
        return $this->hasMany(EventoHistorial::class)->orderBy('id');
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

    public function esIncidente(): bool
    {
        return $this->tipo === 'incidente';
    }

    public function esGrave(): bool
    {
        return in_array($this->tipo, ['accidente_grave', 'accidente_mortal'], true);
    }

    /** Agrega una fila al historial a nombre del usuario actual. */
    public function registrarHistorial(string $accion, array $detalle = []): void
    {
        EventoHistorial::create([
            'evento_id' => $this->id,
            'usuario_id' => auth()->id(),
            'accion' => $accion,
            'detalle' => $detalle,
        ]);
    }

    /**
     * Plazos legales con su semáforo.
     *
     * @return array<string, array{etiqueta: string, vence: ?string, cumplido: bool, estado: ?string}|null>
     */
    public function plazos(): array
    {
        $plazo = fn (string $etiqueta, $vence, bool $cumplido) => [
            'etiqueta' => $etiqueta,
            'vence' => $vence?->toDateString(),
            'cumplido' => $cumplido,
            'estado' => Plazo::estado($vence, $cumplido),
        ];

        return [
            'arlEps' => $this->esIncidente() ? null : $plazo('Reporte a ARL y EPS', $this->vence_reporte_arl_eps,
                $this->reportado_arl_en !== null && $this->reportado_eps_en !== null),
            'mintrabajo' => $this->esGrave() ? $plazo('Reporte al Ministerio de Trabajo', $this->vence_reporte_mintrabajo,
                $this->reportado_mintrabajo_en !== null) : null,
            'investigacion' => $plazo('Investigación', $this->vence_investigacion,
                ! in_array($this->estado, ['reportado', 'reportado_arl_eps'], true)),
        ];
    }

    /** El plazo pendiente que vence primero (o null si no queda ninguno). */
    public function proximoPlazo(): ?array
    {
        return collect($this->plazos())
            ->filter(fn ($p) => $p !== null && ! $p['cumplido'] && $p['vence'] !== null)
            ->sortBy('vence')
            ->first();
    }
}
