<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Crea el esquema de MilegadoSST (fase 1) a partir de database/sql/schema.sql.
 *
 * El SQL es la fuente de verdad: contiene tablas, restricciones y las reglas
 * (triggers) que se probaron en PostgreSQL 16. No se reescribe con el
 * Schema Builder para no perder esas reglas.
 */
return new class extends Migration
{
    /** El archivo SQL maneja su propia transacción. */
    public $withinTransaction = false;

    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            throw new RuntimeException('MilegadoSST requiere PostgreSQL (DB_CONNECTION=pgsql).');
        }

        DB::unprepared(file_get_contents(database_path('sql/schema.sql')));
    }

    public function down(): void
    {
        DB::unprepared(<<<'SQL'
            DROP VIEW IF EXISTS v_cumplimiento_empresas;
            DROP TABLE IF EXISTS
                alertas, certificados, induccion_intentos, induccion_asignaciones, induccion_preguntas,
                inducciones, capacitacion_asistentes, capacitaciones, investigacion_equipo,
                investigacion_causas, investigaciones, evento_historial, evento_consecutivos, eventos,
                acciones, plan_actividades, planes_trabajo, autoevaluacion_items, autoevaluaciones,
                estandares, documento_revisiones, documento_versiones, documentos, firmas, archivos,
                trabajadores, empresa_modulos, modulos, usuarios, empresas, festivos
            CASCADE;
            DROP FUNCTION IF EXISTS
                fn_touch_updated_at, fn_bloquear_cambios, fn_sumar_dias_habiles, fn_grupo_estandares,
                fn_version_solo_vista_previa, fn_iniciar_autoevaluacion, fn_item_puntaje,
                fn_autoevaluacion_total, fn_autoevaluacion_bloqueada, fn_autoevaluacion_finalizar,
                fn_eventos_consecutivo, fn_eventos_consecutivo_fijo, fn_eventos_plazos,
                fn_eventos_transicion, fn_eventos_registrar_estado, fn_induccion_resultado,
                fn_eventos_alerta_grave
            CASCADE;
        SQL);
    }
};
