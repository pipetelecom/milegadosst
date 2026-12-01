<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Una empresa puede tener varias actividades económicas (principal y
 * secundarias). Se guardan como códigos CIIU separados por coma.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('ALTER TABLE empresas ALTER COLUMN actividad_economica TYPE varchar(100)');
        DB::statement('ALTER TABLE inducciones ALTER COLUMN actividad_economica TYPE varchar(100)');
    }

    public function down(): void
    {
        // No se reduce el tamaño para no cortar datos ya guardados.
    }
};
