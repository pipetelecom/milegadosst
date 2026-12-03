<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Tabla de actividades económicas del Decreto 768 de 2022 (código ARL de 7
 * dígitos con su clase de riesgo). Las actividades de cada empresa pasan a esos
 * códigos y cada colaborador queda con una actividad de su empresa.
 * El SQL se puede ejecutar varias veces.
 */
return new class extends Migration
{
    public $withinTransaction = false;

    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('sql/actividades_riesgo.sql')));
    }

    public function down(): void
    {
        // No se revierte: las actividades de 4 dígitos que se quitaron no se pueden reconstruir.
    }
};
