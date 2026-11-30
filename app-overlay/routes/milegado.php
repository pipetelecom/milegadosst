<?php

use App\Http\Controllers\Milegado\CiiuController;
use App\Http\Controllers\Milegado\ColaboradorController;
use App\Http\Controllers\Milegado\CuentaController;
use App\Http\Controllers\Milegado\EmpresaController;
use App\Http\Controllers\Milegado\IngresoController;
use App\Http\Controllers\Milegado\InicioController;
use App\Http\Controllers\Milegado\PanelController;
use App\Http\Controllers\Milegado\UsuarioEmpresaController;
use App\Http\Middleware\MilegadoContexto;
use App\Http\Middleware\SoloTipo;
use Illuminate\Support\Facades\Route;

/*
| Rutas de MilegadoSST. Se cargan al final de routes/web.php, así la raíz "/"
| de esta app reemplaza la página de bienvenida de Laravel.
*/

// Páginas de la plantilla de Laravel que no se usan: todas llevan al ingreso
// de Mi legado. Las cuentas solo las crean el Administrador o la empresa.
foreach (['register', 'login', 'forgot-password', 'reset-password/{token?}', 'verify-email', 'confirm-password',
          'dashboard', 'settings/{cualquiera?}', 'two-factor-challenge', 'user/{cualquiera?}'] as $uri) {
    Route::match(['get', 'post', 'put', 'patch', 'delete'], $uri, fn () => redirect('/ingresar'))
        ->where('cualquiera', '.*');
}

Route::middleware(MilegadoContexto::class)->name('milegado.')->group(function () {
    Route::get('/', [InicioController::class, 'raiz'])->name('raiz');

    Route::middleware('guest')->group(function () {
        Route::get('/ingresar', [IngresoController::class, 'mostrar'])->name('ingresar');
        Route::post('/ingresar', [IngresoController::class, 'ingresar'])->name('ingresar.enviar');
    });

    Route::middleware('auth')->group(function () {
        Route::post('/salir', [IngresoController::class, 'salir'])->name('salir');
        Route::get('/bienvenida', [InicioController::class, 'bienvenida'])->name('bienvenida');

        // Mi cuenta: todos los usuarios
        Route::get('/mi-cuenta/contrasena', [CuentaController::class, 'clave'])->name('cuenta.clave');
        Route::put('/mi-cuenta/contrasena', [CuentaController::class, 'actualizarClave'])->name('cuenta.clave.actualizar');

        // Panel general: Administrador y Gestor
        Route::middleware(SoloTipo::class.':administrador,gestor')->group(function () {
            Route::get('/panel', [PanelController::class, 'index'])->name('panel');
            Route::get('/ciiu', [CiiuController::class, 'buscar'])->name('ciiu.buscar');

            Route::get('/empresas', [EmpresaController::class, 'index'])->name('empresas.index');
            Route::get('/empresas/crear', [EmpresaController::class, 'crear'])->name('empresas.crear');
            Route::post('/empresas', [EmpresaController::class, 'guardar'])->name('empresas.guardar');
            Route::get('/empresas/{empresa}', [EmpresaController::class, 'ver'])->whereNumber('empresa')->name('empresas.ver');
            Route::get('/empresas/{empresa}/editar', [EmpresaController::class, 'editar'])->whereNumber('empresa')->name('empresas.editar');
            Route::put('/empresas/{empresa}', [EmpresaController::class, 'actualizar'])->whereNumber('empresa')->name('empresas.actualizar');
            Route::put('/empresas/{empresa}/modulos', [EmpresaController::class, 'modulos'])->whereNumber('empresa')->name('empresas.modulos');

            Route::post('/empresas/{empresa}/usuarios', [UsuarioEmpresaController::class, 'guardar'])->whereNumber('empresa')->name('empresas.usuarios.guardar');
            Route::patch('/empresas/{empresa}/usuarios/{usuario}/activo', [UsuarioEmpresaController::class, 'alternar'])->whereNumber(['empresa', 'usuario'])->name('empresas.usuarios.alternar');
            Route::put('/empresas/{empresa}/usuarios/{usuario}/contrasena', [UsuarioEmpresaController::class, 'restablecerClave'])->whereNumber(['empresa', 'usuario'])->name('empresas.usuarios.clave');
        });

        // Colaboradores: equipo de Mi legado y usuarios de empresa
        Route::middleware(SoloTipo::class.':administrador,gestor,empresa')->group(function () {
            Route::get('/colaboradores', [ColaboradorController::class, 'index'])->name('colaboradores.index');
            Route::get('/colaboradores/crear', [ColaboradorController::class, 'crear'])->name('colaboradores.crear');
            Route::post('/colaboradores', [ColaboradorController::class, 'guardar'])->name('colaboradores.guardar');
            Route::get('/colaboradores/{colaborador}/editar', [ColaboradorController::class, 'editar'])->whereNumber('colaborador')->name('colaboradores.editar');
            Route::put('/colaboradores/{colaborador}', [ColaboradorController::class, 'actualizar'])->whereNumber('colaborador')->name('colaboradores.actualizar');
        });
    });
});
