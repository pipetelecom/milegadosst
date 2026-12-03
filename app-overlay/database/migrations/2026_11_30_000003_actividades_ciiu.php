<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Catálogo CIIU Rev. 4 A.C. (2022) y actividades económicas por empresa.
 *
 * Pasa lo que estaba escrito en empresas.actividad_economica ("3110, 3120")
 * a la nueva tabla: el primer código queda como actividad principal. Los
 * códigos que no existen en el catálogo se omiten.
 */
return new class extends Migration
{
    public $withinTransaction = false;

    public function up(): void
    {
        DB::unprepared(file_get_contents(database_path('sql/ciiu.sql')));

        DB::unprepared(<<<'SQL'
            INSERT INTO empresa_actividades (empresa_id, codigo, principal, orden)
            SELECT e.id, c.codigo, (x.n = min(x.n) OVER (PARTITION BY e.id)), x.n - 1
            FROM empresas e
            CROSS JOIN LATERAL regexp_split_to_table(coalesce(e.actividad_economica, ''), '[\s,;]+')
                WITH ORDINALITY AS x(codigo, n)
            JOIN ciiu_actividades c ON c.codigo = x.codigo
            ON CONFLICT (empresa_id, codigo) DO NOTHING;
        SQL);
    }

    public function down(): void
    {
        DB::unprepared('DROP TABLE IF EXISTS empresa_actividades; DROP TABLE IF EXISTS ciiu_actividades;');
    }
};
