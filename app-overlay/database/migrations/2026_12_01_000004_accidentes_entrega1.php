<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Accidentes laborales, entrega 1: datos del jefe inmediato, radicados,
 * reporte ARL por radicado (FURAT opcional), incidentes sin paso por la ARL
 * y avisos automáticos. El SQL se puede ejecutar varias veces.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('sql/accidentes_entrega1.sql')));
    }

    public function down(): void
    {
        // Las reglas legales no se revierten; las columnas nuevas quedan.
    }
};
