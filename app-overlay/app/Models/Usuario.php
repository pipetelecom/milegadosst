<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;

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

    /** @var array<string, array{habilitado: bool, edicion: bool}> */
    private array $permisosModulo = [];

    /**
     * Permiso del usuario sobre un módulo SG-SST de su empresa.
     * null = equipo de Mi legado (todo permitido). Colaborador o módulo no
     * habilitado: habilitado = false.
     *
     * @return array{habilitado: bool, edicion: bool}|null
     */
    public function permisoModulo(string $codigo): ?array
    {
        if ($this->esEquipoMilegado()) {
            return null;
        }
        if ($this->tipo !== self::EMPRESA || ! $this->empresa_id) {
            return ['habilitado' => false, 'edicion' => false];
        }

        return $this->permisosModulo[$codigo] ??= (function () use ($codigo) {
            $fila = DB::table('empresa_modulos')
                ->join('modulos', 'modulos.id', '=', 'empresa_modulos.modulo_id')
                ->where('empresa_modulos.empresa_id', $this->empresa_id)
                ->where('modulos.codigo', $codigo)
                ->first(['empresa_modulos.habilitado', 'empresa_modulos.permite_edicion']);

            return [
                'habilitado' => (bool) ($fila->habilitado ?? false),
                'edicion' => (bool) ($fila->habilitado ?? false) && (bool) ($fila->permite_edicion ?? false),
            ];
        })();
    }
}
