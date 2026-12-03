-- Pruebas del Decreto 768 (actividades_riesgo.sql). Cada bloque imprime OK o FALLA.
-- Se ejecuta con database/scripts/probar_decreto768.sh, que carga el esquema,
-- crea datos con actividades CIIU de 4 dígitos, corre actividades_riesgo.sql
-- DOS veces y después este archivo. Variable: total (filas del TSV).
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
    IF coalesce(cond, false) THEN RAISE NOTICE 'OK     %', nombre; ELSE RAISE NOTICE 'FALLA  %', nombre; END IF;
END;
$$ LANGUAGE plpgsql;

-- Catálogo
SELECT pg_temp.comprobar((SELECT count(*) = :total FROM actividades_riesgo), 'Catálogo con todas las filas del TSV (:total)');
SELECT pg_temp.comprobar((SELECT count(*) = 0 FROM actividades_riesgo WHERE codigo <> clase::text || ciiu || codigo_adicional),
                         'Todo código ARL = clase + CIIU + código adicional');
SELECT pg_temp.comprobar((SELECT count(*) = 3 FROM actividades_riesgo WHERE ciiu = '3110'), '3110 tiene 3 filas en el decreto');
SELECT pg_temp.comprobar((SELECT bool_and(busqueda NOT LIKE '%á%') FROM actividades_riesgo), 'Búsqueda sin tildes');
SELECT pg_temp.debe_fallar($$INSERT INTO actividades_riesgo VALUES ('2311009', 3, '3110', '09', 'x')$$,
                           'Código que no coincide con clase + CIIU + código se rechaza');

-- Migración de las actividades de las empresas
-- Empresa 1 tenía 3110 (principal, 3 filas en el decreto) y 3120 (1 fila).
SELECT pg_temp.comprobar((SELECT array_agg(codigo ORDER BY codigo) = ARRAY['3312001']::bpchar[] FROM empresa_actividades WHERE empresa_id = 1),
                         'Empresa 1: 3110 se quitó (varias filas), 3120 pasó a 3312001');
SELECT pg_temp.comprobar((SELECT principal FROM empresa_actividades WHERE empresa_id = 1 AND codigo = '3312001'),
                         'Empresa 1: 3312001 quedó como principal porque la principal se quitó');
SELECT pg_temp.comprobar((SELECT actividad_economica = '3312001' FROM empresas WHERE id = 1), 'Empresa 1: resumen con el código nuevo');
-- Empresa 2 tenía 6110 (principal, varias filas) y nada más: queda vacía.
SELECT pg_temp.comprobar((SELECT count(*) = 0 FROM empresa_actividades WHERE empresa_id = 2), 'Empresa 2: sin actividades (debe elegir de nuevo)');
SELECT pg_temp.comprobar((SELECT actividad_economica IS NULL FROM empresas WHERE id = 2), 'Empresa 2: resumen vacío');

-- Colaboradores
SELECT pg_temp.comprobar((SELECT bool_and(actividad_codigo = '3312001') FROM trabajadores WHERE empresa_id = 1),
                         'Colaboradores de la empresa 1 quedaron con la principal');
SELECT pg_temp.comprobar((SELECT bool_and(actividad_codigo IS NULL) FROM trabajadores WHERE empresa_id = 2),
                         'Colaboradores de la empresa 2 quedaron sin actividad');

INSERT INTO empresa_actividades (empresa_id, codigo, principal, orden) VALUES (1, '2821101', false, 1);
UPDATE trabajadores SET actividad_codigo = '2821101' WHERE empresa_id = 1 AND numero_documento = '1001';
SELECT pg_temp.comprobar((SELECT actividad_codigo = '2821101' FROM trabajadores WHERE empresa_id = 1 AND numero_documento = '1001'),
                         'Se puede asignar otra actividad de la misma empresa');
SELECT pg_temp.debe_fallar($$UPDATE trabajadores SET actividad_codigo = '3612001' WHERE empresa_id = 1 AND numero_documento = '1001'$$,
                           'No se puede asignar una actividad que la empresa no tiene');
INSERT INTO empresa_actividades (empresa_id, codigo, principal, orden) VALUES (2, '3612001', true, 0);
SELECT pg_temp.debe_fallar($$UPDATE trabajadores SET actividad_codigo = '3612001' WHERE empresa_id = 1 AND numero_documento = '1001'$$,
                           'No se puede asignar una actividad de otra empresa');
SELECT pg_temp.debe_fallar($$DELETE FROM empresa_actividades WHERE empresa_id = 1 AND codigo = '2821101'$$,
                           'No se puede quitar una actividad con colaboradores asignados');
SELECT pg_temp.debe_fallar($$INSERT INTO empresa_actividades (empresa_id, codigo, principal, orden) VALUES (1, '2311001', true, 2)$$,
                           'Una empresa no puede tener dos actividades principales');

-- Así guarda la app (EmpresaController::guardarActividades): sin borrar las que siguen.
BEGIN;
UPDATE empresa_actividades SET principal = false WHERE empresa_id = 1;
DELETE FROM empresa_actividades WHERE empresa_id = 1 AND codigo NOT IN ('3312001', '2821101');
INSERT INTO empresa_actividades (empresa_id, codigo, principal, orden) VALUES
    (1, '2821101', true, 0), (1, '3312001', false, 1), (1, '2311001', false, 2)
ON CONFLICT (empresa_id, codigo) DO UPDATE SET principal = EXCLUDED.principal, orden = EXCLUDED.orden;
COMMIT;
SELECT pg_temp.comprobar((SELECT count(*) = 3 AND count(*) FILTER (WHERE principal) = 1
                                 AND bool_or(principal AND codigo = '2821101') FROM empresa_actividades WHERE empresa_id = 1),
                         'Guardar como la app con colaboradores asignados: cambia la principal y agrega sin error');
