<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

/**
 * Cuenta de acceso. Ingresa con número de documento y contraseña.
 *
 * tipo: administrador | gestor  → equipo de Mi legado, sin empresa
 *       empresa | colaborador   → pertenecen a una empresa cliente
 */
class Usuario extends Authenticatable
{
    use Notifiable, SoftDeletes;

    public const ADMINISTRADOR = 'administrador';
    public const GESTOR = 'gestor';
    public const EMPRESA = 'empresa';
    public const COLABORADOR = 'colaborador';

    public const ROLES = [
        self::ADMINISTRADOR => 'Administrador',
        self::GESTOR => 'Gestor',
        self::EMPRESA => 'Empresa',
        self::COLABORADOR => 'Colaborador',
    ];

    protected $table = 'usuarios';

    protected $guarded = ['id'];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'activo' => 'boolean',
            'ultimo_acceso_en' => 'datetime',
        ];
    }

    public function empresa(): BelongsTo
    {
        return $this->belongsTo(Empresa::class);
    }

    public function trabajador(): HasOne
    {
        return $this->hasOne(Trabajador::class);
    }

    public function esAdministrador(): bool
    {
        return $this->tipo === self::ADMINISTRADOR;
    }

    public function esGestor(): bool
    {
        return $this->tipo === self::GESTOR;
    }

    /** Administrador o Gestor: ve todas las empresas. */
    public function esEquipoMilegado(): bool
    {
        return in_array($this->tipo, [self::ADMINISTRADOR, self::GESTOR], true);
    }

    public function nombreCompleto(): string
    {
        return trim("{$this->nombres} {$this->apellidos}");
    }

    public function rolLegible(): string
    {
        return self::ROLES[$this->tipo] ?? $this->tipo;
    }
}
