<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Evaluación inicial de Estándares Mínimos, entrega 1: datos congelados de la
 * evaluación, ítems por tamaño, plan de acción, una sola en curso por empresa y
 * evaluación finalizada inmodificable. El SQL se puede ejecutar varias veces.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('sql/evaluacion_inicial.sql')));
    }

    public function down(): void
    {
        // Las reglas no se revierten; las columnas nuevas quedan.
    }
};
