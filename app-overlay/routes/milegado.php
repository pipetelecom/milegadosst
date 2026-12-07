<?php

use App\Http\Controllers\Milegado\AccidenteController;
use App\Http\Controllers\Milegado\AlertaController;
use App\Http\Controllers\Milegado\ArchivoController;
use App\Http\Controllers\Milegado\CiiuController;
use App\Http\Controllers\Milegado\ColaboradorController;
use App\Http\Controllers\Milegado\CuentaController;
use App\Http\Controllers\Milegado\EmpresaController;
use App\Http\Controllers\Milegado\EvaluacionController;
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

            // Avisos de la campana
            Route::get('/avisos', [AlertaController::class, 'index'])->name('avisos.index');
            Route::patch('/avisos/{alerta}/visto', [AlertaController::class, 'visto'])->whereNumber('alerta')->name('avisos.visto');

            // Evaluación inicial de Estándares Mínimos (la empresa ve solo las finalizadas)
            Route::middleware('can:ver-evaluaciones')->group(function () {
                Route::get('/evaluaciones', [EvaluacionController::class, 'index'])->name('evaluaciones.index');
                Route::middleware('can:gestionar-evaluaciones')->group(function () {
                    Route::get('/evaluaciones/nueva', [EvaluacionController::class, 'nueva'])->name('evaluaciones.nueva');
                    Route::post('/evaluaciones', [EvaluacionController::class, 'guardar'])->name('evaluaciones.guardar');
                    Route::put('/evaluaciones/{autoevaluacion}/datos', [EvaluacionController::class, 'actualizarDatos'])->whereNumber('autoevaluacion')->name('evaluaciones.datos');
                    Route::put('/evaluaciones/{autoevaluacion}/items/{item}', [EvaluacionController::class, 'calificar'])->whereNumber(['autoevaluacion', 'item'])->name('evaluaciones.calificar');
                    Route::post('/evaluaciones/{autoevaluacion}/finalizar', [EvaluacionController::class, 'finalizar'])->whereNumber('autoevaluacion')->name('evaluaciones.finalizar');
                    Route::delete('/evaluaciones/{autoevaluacion}', [EvaluacionController::class, 'borrar'])->whereNumber('autoevaluacion')->middleware('can:borrar')->name('evaluaciones.borrar');
                });
                Route::get('/evaluaciones/{autoevaluacion}', [EvaluacionController::class, 'ver'])->whereNumber('autoevaluacion')->name('evaluaciones.ver');
                Route::get('/evaluaciones/{autoevaluacion}/informe', [EvaluacionController::class, 'informe'])->whereNumber('autoevaluacion')->name('evaluaciones.informe');
            });

            // Accidentes e incidentes (la empresa, solo con el módulo habilitado)
            Route::middleware('can:ver-accidentes')->group(function () {
                Route::get('/accidentes', [AccidenteController::class, 'index'])->name('accidentes.index');
                Route::get('/accidentes/registrar', [AccidenteController::class, 'crear'])->name('accidentes.crear');
                Route::post('/accidentes', [AccidenteController::class, 'guardar'])->name('accidentes.guardar');
                Route::get('/accidentes/{evento}', [AccidenteController::class, 'ver'])->whereNumber('evento')->name('accidentes.ver');
                Route::post('/accidentes/{evento}/comentarios', [AccidenteController::class, 'comentar'])->whereNumber('evento')->name('accidentes.comentar');
                Route::post('/accidentes/{evento}/archivos', [ArchivoController::class, 'subir'])->whereNumber('evento')->name('accidentes.archivos.subir');
                Route::get('/archivos/{archivo}', [ArchivoController::class, 'descargar'])->whereNumber('archivo')->name('archivos.descargar');

                Route::middleware('can:editar-accidentes')->group(function () {
                    Route::put('/accidentes/{evento}', [AccidenteController::class, 'actualizar'])->whereNumber('evento')->name('accidentes.actualizar');
                    Route::post('/accidentes/{evento}/reporte', [AccidenteController::class, 'reporte'])->whereNumber('evento')->name('accidentes.reporte');
                    Route::post('/accidentes/{evento}/reporte-ministerio', [AccidenteController::class, 'reporteMinisterio'])->whereNumber('evento')->name('accidentes.ministerio');
                });

                Route::middleware('can:borrar')->group(function () {
                    Route::delete('/accidentes/{evento}', [AccidenteController::class, 'borrar'])->whereNumber('evento')->name('accidentes.borrar');
                    Route::delete('/archivos/{archivo}', [ArchivoController::class, 'borrar'])->whereNumber('archivo')->name('archivos.borrar');
                });
            });
        });
    });
});
