<?php

namespace App\Providers;

use App\Models\AutoevaluacionItem;
use App\Models\DocumentoVersion;
use App\Models\Evento;
use App\Models\Usuario;
use Illuminate\Auth\Middleware\Authenticate;
use Illuminate\Auth\Middleware\RedirectIfAuthenticated;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class MilegadoServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // Nombres cortos en las columnas *_type. Las reglas de la base de datos
        // buscan exactamente 'evento' (FURAT adjunto, medidas del plan de acción).
        Relation::morphMap([
            'evento' => Evento::class,
            'documento_version' => DocumentoVersion::class,
            'autoevaluacion_item' => AutoevaluacionItem::class,
        ]);

        // Quien no ha ingresado va a la pantalla de ingreso de Mi legado.
        Authenticate::redirectUsing(fn () => route('milegado.ingresar'));
        RedirectIfAuthenticated::redirectUsing(fn () => route('milegado.bienvenida'));

        // Permisos
        Gate::define('equipo-milegado', fn (Usuario $u) => $u->esEquipoMilegado());
        Gate::define('administrar', fn (Usuario $u) => $u->esAdministrador());
        // Solo el Administrador borra; el Gestor edita pero nunca borra.
        Gate::define('borrar', fn (Usuario $u) => $u->esAdministrador());
        // Crear empresas y habilitar módulos: solo el Administrador.
        Gate::define('gestionar-empresas', fn (Usuario $u) => $u->esAdministrador());
        // Registrar y editar colaboradores: equipo de Mi legado y usuarios de empresa.
        Gate::define('gestionar-colaboradores', fn (Usuario $u) => $u->esEquipoMilegado() || $u->tipo === Usuario::EMPRESA);
    }
}
