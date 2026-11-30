<?php

use App\Http\Controllers\Milegado\EmpresaController;
use App\Http\Controllers\Milegado\IngresoController;
use App\Http\Controllers\Milegado\InicioController;
use App\Http\Controllers\Milegado\PanelController;
use App\Http\Middleware\MilegadoContexto;
use App\Http\Middleware\SoloTipo;
use Illuminate\Support\Facades\Route;

/*
| Rutas de MilegadoSST. Se cargan al final de routes/web.php, así la raíz "/"
| de esta app reemplaza la página de bienvenida de Laravel.
*/

// Páginas de la plantilla de Laravel que no se usan: todas llevan al ingreso
// de Mi legado. Las cuentas solo las crea el Administrador o la empresa.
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

        // Panel general: Administrador y Gestor
        Route::middleware(SoloTipo::class.':administrador,gestor')->group(function () {
            Route::get('/panel', [PanelController::class, 'index'])->name('panel');
            Route::get('/empresas', [EmpresaController::class, 'index'])->name('empresas.index');
            Route::get('/empresas/crear', [EmpresaController::class, 'crear'])->name('empresas.crear');
            Route::post('/empresas', [EmpresaController::class, 'guardar'])->name('empresas.guardar');
        });
    });
});
