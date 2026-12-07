-- Pruebas de la Evaluación inicial (entrega 1). Casos del diseño, sección 7.5:
-- la plataforma debe dar el mismo puntaje que el Excel F-HSEQ-120 V2.
-- Se corre sobre schema + datos_base + ciiu + actividades_riesgo + evaluacion_inicial.
\set ON_ERROR_STOP 1
SET client_min_messages = notice;

CREATE OR REPLACE FUNCTION pg_temp.debe_fallar(sql text, nombre text) RETURNS void AS $$
BEGIN
    EXECUTE sql;
    RAISE NOTICE 'FALLA  %: se esperaba un error y no hubo', nombre;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'OK     %  →  %', nombre, SQLERRM;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION pg_temp.comprobar(cond boolean, nombre text) RETURNS void AS $$
BEGIN
    IF cond THEN RAISE NOTICE 'OK     %', nombre; ELSE RAISE NOTICE 'FALLA  %', nombre; END IF;
END;
$$ LANGUAGE plpgsql;

-- Califica todos los ítems que aplican (no por tamaño) de una evaluación.
CREATE OR REPLACE FUNCTION pg_temp.calificar(p_id bigint, p_calif text, p_donde text DEFAULT 'true') RETURNS void AS $$
BEGIN
    EXECUTE format(
        'UPDATE autoevaluacion_items i SET calificacion = %L,
                plan_actividades = CASE WHEN %L = ''no_cumple'' THEN ''Actividad de prueba'' END
         FROM estandares e
         WHERE e.id = i.estandar_id AND i.autoevaluacion_id = %s AND NOT i.por_tamano AND (%s)',
        p_calif, p_calif, p_id, p_donde);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION pg_temp.puntaje(p_id bigint) RETURNS numeric AS $$
    SELECT puntaje_total FROM autoevaluaciones WHERE id = p_id;
$$ LANGUAGE sql;

INSERT INTO empresas (nit, razon_social, clase_riesgo, numero_trabajadores) VALUES
    ('900111222', 'Pequeña SAS', 3, 8),
    ('900333444', 'Mediana SAS', 2, 30),
    ('900555666', 'Grande SAS', 5, 80);
INSERT INTO usuarios (tipo, numero_documento, nombres, apellidos, password) VALUES
    ('administrador', '1000', 'Milena', 'Valbuena', 'x');

-- ── 7 estándares ───────────────────────────────────────────────────────
SELECT fn_iniciar_autoevaluacion(1, 1, '2026-12-07', 8, 3::smallint);
SELECT pg_temp.comprobar((SELECT grupo_estandares = 7 AND numero_trabajadores = 8 AND clase_riesgo = 3 AND tipo = 'inicial'
                          FROM autoevaluaciones WHERE id = 1)
                         AND (SELECT count(*) = 60 AND count(*) FILTER (WHERE por_tamano) = 53
                                     AND count(*) FILTER (WHERE calificacion = 'sin_calificar') = 7
                              FROM autoevaluacion_items WHERE autoevaluacion_id = 1),
                         '7 estándares: 60 ítems, 53 no aplican por tamaño, 7 por calificar');
SELECT pg_temp.calificar(1, 'no_cumple');
SELECT pg_temp.comprobar(pg_temp.puntaje(1) = 87.5 AND (SELECT valoracion = 'aceptable' FROM autoevaluaciones WHERE id = 1),
                         '7 estándares, todos No cumple → 87,5 aceptable (igual que el Excel)');
SELECT pg_temp.calificar(1, 'cumple');
SELECT pg_temp.comprobar(pg_temp.puntaje(1) = 100, '7 estándares, todos Cumple → 100');
SELECT pg_temp.calificar(1, 'no_cumple', 'e.numeral = ''4.1.2''');
SELECT pg_temp.comprobar(pg_temp.puntaje(1) = 96, '7 estándares, solo 4.1.2 No cumple → 96');
SELECT pg_temp.debe_fallar($$UPDATE autoevaluacion_items SET calificacion = 'cumple'
                             WHERE id = (SELECT id FROM autoevaluacion_items WHERE autoevaluacion_id = 1 AND por_tamano LIMIT 1)$$,
                           'Un ítem que no aplica por tamaño no se puede calificar');
SELECT pg_temp.debe_fallar($$SELECT fn_iniciar_autoevaluacion(1, 1, '2026-12-07', 8, 3::smallint)$$,
                           'Solo una evaluación en curso por empresa');

-- Finalizar: "No cumple" necesita actividades
UPDATE autoevaluacion_items SET plan_actividades = NULL
WHERE autoevaluacion_id = 1 AND estandar_id = (SELECT id FROM estandares WHERE numeral = '4.1.2');
SELECT pg_temp.debe_fallar($$UPDATE autoevaluaciones SET estado = 'finalizada' WHERE id = 1$$,
                           'No se finaliza con un "No cumple" sin actividades del plan de acción');
UPDATE autoevaluacion_items SET plan_actividades = 'Actualizar el plan de emergencias', plan_responsable = 'Milena'
WHERE autoevaluacion_id = 1 AND estandar_id = (SELECT id FROM estandares WHERE numeral = '4.1.2');
UPDATE empresas SET clase_riesgo = 1 WHERE id = 1;
UPDATE autoevaluaciones SET estado = 'finalizada', finalizada_por = 1 WHERE id = 1;
SELECT pg_temp.comprobar((SELECT finalizada_en IS NOT NULL FROM autoevaluaciones WHERE id = 1)
                         AND (SELECT clase_riesgo = 3 FROM empresas WHERE id = 1),
                         'Al finalizar queda la fecha y la clase de riesgo pasa a la ficha de la empresa');
SELECT pg_temp.debe_fallar($$UPDATE autoevaluaciones SET numero_trabajadores = 9 WHERE id = 1$$,
                           'Una evaluación finalizada no cambia sus datos');
SELECT pg_temp.debe_fallar($$DELETE FROM autoevaluaciones WHERE id = 1$$, 'Una evaluación finalizada no se borra');

-- ── 21 estándares ──────────────────────────────────────────────────────
SELECT fn_iniciar_autoevaluacion(2, 1, '2026-12-07', 30, 2::smallint);
SELECT pg_temp.calificar(2, 'no_cumple');
SELECT pg_temp.comprobar(pg_temp.puntaje(2) = 62.25 AND (SELECT valoracion = 'moderadamente_aceptable' FROM autoevaluaciones WHERE id = 2),
                         '21 estándares, todos No cumple → 62,25 moderadamente aceptable');
SELECT pg_temp.calificar(2, 'cumple', 'e.numeral IN (''1.1.1'', ''1.1.4'', ''2.4.1'', ''5.1.1'')');
SELECT pg_temp.comprobar(pg_temp.puntaje(2) = 70.25, '21 estándares, Cumple solo 1.1.1, 1.1.4, 2.4.1 y 5.1.1 → 70,25');

-- Recalcular: 21 → 7 descarta las calificaciones de los ítems que dejan de aplicar
CREATE TEMP TABLE r AS SELECT fn_evaluacion_recalcular(2, 8, 2::smallint) AS n;
SELECT pg_temp.comprobar((SELECT n = 15 FROM r)
                         AND (SELECT grupo_estandares = 7 AND numero_trabajadores = 8 FROM autoevaluaciones WHERE id = 2)
                         AND (SELECT count(*) = 53 FROM autoevaluacion_items WHERE autoevaluacion_id = 2 AND por_tamano),
                         '21 → 7: descarta 15 calificaciones (4.2.1 es de 7 pero no de 21) y quedan 53 ítems por tamaño');
SELECT pg_temp.comprobar((SELECT calificacion = 'cumple' FROM autoevaluacion_items i JOIN estandares e ON e.id = i.estandar_id
                          WHERE i.autoevaluacion_id = 2 AND e.numeral = '1.1.1'),
                         '21 → 7: el 1.1.1, que sigue aplicando, conserva su calificación');
UPDATE r SET n = fn_evaluacion_recalcular(2, 30, 2::smallint);
SELECT pg_temp.comprobar((SELECT n = 0 FROM r)
                         AND (SELECT count(*) = 15 FROM autoevaluacion_items WHERE autoevaluacion_id = 2 AND calificacion = 'sin_calificar'),
                         '7 → 21: 4.2.1 estaba sin calificar, no descarta nada; los 15 que vuelven quedan por calificar');
DELETE FROM autoevaluaciones WHERE id = 2;
SELECT pg_temp.comprobar(NOT EXISTS (SELECT 1 FROM autoevaluaciones WHERE id = 2), 'Una evaluación en curso se puede borrar');

-- ── 60 estándares ──────────────────────────────────────────────────────
SELECT fn_iniciar_autoevaluacion(3, 1, '2026-12-07', 80, 5::smallint);
SELECT pg_temp.calificar(3, 'no_cumple');
SELECT pg_temp.comprobar(pg_temp.puntaje(3) = 0 AND (SELECT valoracion = 'critico' FROM autoevaluaciones WHERE id = 3),
                         '60 estándares, todos No cumple → 0 crítico');
SELECT pg_temp.calificar(3, 'cumple', 'e.ciclo_phva = ''planear''');
SELECT pg_temp.comprobar(pg_temp.puntaje(3) = 25, '60 estándares, Cumple solo el ciclo Planear → 25');
SELECT pg_temp.comprobar(fn_grupo_estandares(10, 3::smallint) = 7 AND fn_grupo_estandares(11, 3::smallint) = 21
                         AND fn_grupo_estandares(50, 3::smallint) = 21 AND fn_grupo_estandares(51, 1::smallint) = 60
                         AND fn_grupo_estandares(5, 4::smallint) = 60,
                         'Aplicabilidad: ≤10 → 7, 11–50 → 21, >50 o clase IV–V → 60');
SELECT pg_temp.comprobar(fn_valoracion(59.99) = 'critico' AND fn_valoracion(60) = 'moderadamente_aceptable'
                         AND fn_valoracion(85) = 'moderadamente_aceptable' AND fn_valoracion(85.01) = 'aceptable',
                         'Límites del nivel: 59,99 crítico · 60 y 85 moderado · 85,01 aceptable');

-- La función de 3 parámetros (anterior) sigue funcionando con los datos de la ficha
DELETE FROM autoevaluaciones WHERE id = 3;
UPDATE r SET n = fn_iniciar_autoevaluacion(3, 1, '2026-12-07');
SELECT pg_temp.comprobar((SELECT grupo_estandares = 60 AND numero_trabajadores = 80 AND clase_riesgo = 5 FROM autoevaluaciones WHERE id = (SELECT n FROM r)),
                         'fn_iniciar_autoevaluacion(empresa, usuario, fecha) usa trabajadores y clase de la ficha');
