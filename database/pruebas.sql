-- Pruebas de las reglas del esquema. Cada bloque imprime OK o FALLA.
\set ON_ERROR_STOP 1
SET client_min_messages = notice;

-- Helper: espera que una sentencia falle.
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

-- Datos de prueba (los festivos y estándares vienen de datos_base.sql)
SELECT pg_temp.comprobar((SELECT count(*) = 38 FROM festivos WHERE fecha BETWEEN '2026-01-01' AND '2027-12-31'),
                         'Festivos cargados: 19 en 2026 y 19 en 2027');
SELECT pg_temp.comprobar((SELECT count(*) = 1 FROM festivos WHERE fecha IN ('2026-07-13', '2027-07-12') AND nombre LIKE '%Chiquinquir%' AND fecha = '2026-07-13'),
                         'Chiquinquirá 2026 cae el lunes 13 de julio');
SELECT pg_temp.comprobar((SELECT count(*) = 60 AND sum(valor) = 100 AND count(*) FILTER (WHERE aplica_7) = 7
                                 AND count(*) FILTER (WHERE aplica_21) = 21 FROM estandares),
                         'Estándares: 60 ítems que suman 100, 7 y 21 marcados');
INSERT INTO empresas (nit, razon_social, clase_riesgo, numero_trabajadores) VALUES
    ('900111222', 'Empresa 1 SAS', 3, 8),
    ('900333444', 'Empresa 2 SAS', 5, 30);
INSERT INTO usuarios (tipo, numero_documento, nombres, apellidos, password) VALUES
    ('administrador', '1000', 'Milena', 'Valbuena', 'x'),
    ('gestor', '1001', 'Auxiliar', 'Uno', 'x');
INSERT INTO usuarios (empresa_id, tipo, numero_documento, nombres, apellidos, password) VALUES
    (1, 'empresa', '2000', 'Gerente', 'Empresa 1', 'x');
INSERT INTO trabajadores (empresa_id, numero_documento, nombres, apellidos, cargo) VALUES
    (1, '3000', 'Ana', 'Pérez', 'Operaria');

SELECT pg_temp.debe_fallar($$INSERT INTO usuarios (empresa_id, tipo, numero_documento, nombres, apellidos, password)
                             VALUES (1, 'gestor', '1002', 'x', 'y', 'x')$$, 'Un gestor no puede pertenecer a una empresa');
SELECT pg_temp.debe_fallar($$INSERT INTO usuarios (tipo, numero_documento, nombres, apellidos, password)
                             VALUES ('colaborador', '1003', 'x', 'y', 'x')$$, 'Un colaborador debe tener empresa');

SELECT pg_temp.comprobar(fn_grupo_estandares(8, 3::smallint) = 7, 'Grupo de estándares: 8 trabajadores, riesgo III → 7');
SELECT pg_temp.comprobar(fn_grupo_estandares(30, 3::smallint) = 21, 'Grupo de estándares: 30 trabajadores, riesgo III → 21');
SELECT pg_temp.comprobar(fn_grupo_estandares(30, 5::smallint) = 60, 'Grupo de estándares: 30 trabajadores, riesgo V → 60');

-- Días hábiles: lunes 7 dic 2026 + 2 hábiles, con festivo el martes 8 → jueves 10
SELECT pg_temp.comprobar(fn_sumar_dias_habiles('2026-12-07', 2) = '2026-12-10', 'Días hábiles saltan el festivo del 8 de diciembre');
-- Viernes 4 dic + 2 hábiles → lunes 7, martes festivo → miércoles 9
SELECT pg_temp.comprobar(fn_sumar_dias_habiles('2026-12-04', 2) = '2026-12-09', 'Días hábiles saltan fin de semana y festivo');

-- Accidente grave: plazos y alerta
INSERT INTO eventos (empresa_id, tipo, trabajador_id, ocurrido_en, lugar, descripcion, creado_por)
VALUES (1, 'accidente_grave', 1, '2026-12-07 10:30-05', 'Bodega', 'Caída de altura', 3);
SELECT pg_temp.comprobar((SELECT consecutivo = 'AT-2026-001' FROM eventos WHERE id = 1), 'Primer accidente de la empresa 1 → AT-2026-001');

SELECT pg_temp.comprobar((SELECT vence_reporte_arl_eps = '2026-12-10' AND vence_reporte_mintrabajo = '2026-12-10'
                          AND vence_investigacion = '2026-12-22' FROM eventos WHERE id = 1),
                         'Plazos del accidente grave: ARL/EPS y MinTrabajo al 10 dic, investigación al 22 dic');
SELECT pg_temp.comprobar((SELECT count(*) = 1 FROM alertas WHERE tipo = 'reporte_mintrabajo' AND nivel = 'critica' AND referencia_id = 1),
                         'Accidente grave crea alerta crítica de reporte a MinTrabajo');
SELECT pg_temp.comprobar((SELECT count(*) = 1 FROM evento_historial WHERE evento_id = 1 AND accion = 'creado'),
                         'El historial registra la creación del ticket');

-- Incidente: sin plazo MinTrabajo ni alerta crítica
INSERT INTO eventos (empresa_id, tipo, trabajador_id, ocurrido_en, lugar, descripcion, creado_por)
VALUES (1, 'incidente', 1, '2026-12-09 08:00-05', 'Patio', 'Resbalón sin lesión', 3);
SELECT pg_temp.comprobar((SELECT count(*) = 1 FROM eventos WHERE consecutivo = 'IN-2026-001'), 'Primer incidente de la empresa 1 → IN-2026-001');

-- Consecutivo por empresa
INSERT INTO trabajadores (empresa_id, numero_documento, nombres, apellidos) VALUES (2, '4000', 'Carlos', 'Ruiz');
INSERT INTO eventos (empresa_id, tipo, trabajador_id, ocurrido_en, lugar, descripcion, creado_por)
VALUES (1, 'accidente_leve', 1, '2026-12-10 09:00-05', 'Oficina', 'Golpe leve', 3),
       (2, 'accidente_leve', 2, '2026-12-10 09:00-05', 'Planta', 'Corte leve', 1),
       (1, 'accidente_leve', 1, '2027-01-04 09:00-05', 'Oficina', 'Golpe leve', 3);
SELECT pg_temp.comprobar((SELECT array_agg(empresa_id || ':' || consecutivo ORDER BY id) FROM eventos WHERE id > 2)
                         = ARRAY['1:AT-2026-002', '2:AT-2026-001', '1:AT-2027-001'],
                         'Consecutivo independiente por empresa y reinicia cada año');
SELECT pg_temp.debe_fallar($$INSERT INTO eventos (empresa_id, consecutivo, tipo, trabajador_id, ocurrido_en, lugar, descripcion, creado_por)
                             VALUES (1, 'AT-2026-099', 'accidente_leve', 1, now(), 'x', 'x', 3)$$, 'No se puede inventar el consecutivo');
SELECT pg_temp.debe_fallar($$UPDATE eventos SET consecutivo = 'AT-2026-050' WHERE id = 1$$, 'El consecutivo no se puede cambiar');
SELECT pg_temp.comprobar((SELECT vence_reporte_mintrabajo IS NULL FROM eventos WHERE consecutivo = 'IN-2026-001')
                         AND (SELECT count(*) = 1 FROM alertas WHERE tipo = 'reporte_mintrabajo'),
                         'Un incidente no tiene plazo de MinTrabajo ni genera alerta crítica');

-- Flujo del ticket
SET app.usuario_id = '2';
SELECT pg_temp.debe_fallar($$UPDATE eventos SET estado = 'en_investigacion' WHERE id = 1$$, 'No se puede saltar estados');
SELECT pg_temp.comprobar((SELECT count(*) = 1 FROM alertas WHERE tipo = 'reporte_arl_eps' AND nivel = 'alta' AND referencia_id = 1
                                 AND resuelta_en IS NULL AND vence_en = '2026-12-10'),
                         'Al crear un accidente se crea el aviso de reportar a ARL y EPS');
SELECT pg_temp.comprobar((SELECT count(*) = 1 FROM alertas a JOIN eventos e ON e.id = a.referencia_id
                          WHERE a.tipo = 'nuevo_incidente' AND a.nivel = 'media' AND e.tipo = 'incidente'),
                         'Al crear un incidente se crea un aviso de nivel medio');
SELECT pg_temp.debe_fallar($$UPDATE eventos SET estado = 'reportado_arl_eps', reportado_arl_en = now(), reportado_eps_en = now() WHERE id = 1$$,
                           'No avanza a "reportado ARL/EPS" sin radicado ARL');
SELECT pg_temp.debe_fallar($$UPDATE eventos SET estado = 'reportado_arl_eps', reportado_arl_en = now(), furat_numero = '2026-889123' WHERE id = 1$$,
                           'No avanza a "reportado ARL/EPS" sin fecha de reporte a la EPS');
UPDATE eventos SET estado = 'reportado_arl_eps', reportado_arl_en = now(), furat_numero = '2026-889123', reportado_eps_en = now() WHERE id = 1;
SELECT pg_temp.comprobar((SELECT estado = 'reportado_arl_eps' FROM eventos WHERE id = 1),
                         'Con radicado ARL y fechas (sin archivo), avanza a "reportado ARL/EPS"');
SELECT pg_temp.comprobar((SELECT resuelta_en IS NOT NULL AND resuelta_por = 2 FROM alertas WHERE tipo = 'reporte_arl_eps' AND referencia_id = 1),
                         'Al registrar el reporte, el aviso de ARL/EPS queda resuelto por quien lo registró');

-- Incidentes: no pasan por la ARL; no cambian de clase
SELECT pg_temp.debe_fallar($$UPDATE eventos SET estado = 'reportado_arl_eps', reportado_arl_en = now(), furat_numero = 'x', reportado_eps_en = now()
                             WHERE consecutivo = 'IN-2026-001'$$, 'Un incidente no se reporta a la ARL');
SELECT pg_temp.debe_fallar($$UPDATE eventos SET tipo = 'accidente_leve' WHERE consecutivo = 'IN-2026-001'$$,
                           'Un incidente no se puede convertir en accidente');
SELECT pg_temp.debe_fallar($$UPDATE eventos SET tipo = 'incidente' WHERE id = 3$$,
                           'Un accidente no se puede convertir en incidente');
UPDATE eventos SET estado = 'en_investigacion' WHERE consecutivo = 'IN-2026-001';
SELECT pg_temp.comprobar((SELECT estado = 'en_investigacion' FROM eventos WHERE consecutivo = 'IN-2026-001'),
                         'Un incidente pasa de reportado a investigación directamente');

-- Cambio de leve a grave: plazo de Ministerio y alerta crítica
UPDATE eventos SET tipo = 'accidente_grave' WHERE id = 3;
SELECT pg_temp.comprobar((SELECT vence_reporte_mintrabajo IS NOT NULL FROM eventos WHERE id = 3)
                         AND (SELECT count(*) = 1 FROM alertas WHERE tipo = 'reporte_mintrabajo' AND nivel = 'critica' AND referencia_id = 3),
                         'Leve → grave: se calcula el plazo de Ministerio y se crea la alerta crítica');
UPDATE eventos SET reportado_mintrabajo_en = now() WHERE id = 3;
SELECT pg_temp.comprobar((SELECT resuelta_en IS NOT NULL FROM alertas WHERE tipo = 'reporte_mintrabajo' AND referencia_id = 3),
                         'Al registrar el reporte al Ministerio, la alerta crítica se resuelve');

SELECT pg_temp.debe_fallar($$UPDATE eventos SET estado = 'en_investigacion' WHERE id = 1$$,
                           'Accidente grave no pasa a investigación sin reporte a MinTrabajo');
UPDATE eventos SET reportado_mintrabajo_en = now(), estado = 'en_investigacion' WHERE id = 1;

INSERT INTO investigaciones (evento_id, problema_central) VALUES (1, 'Caída desde escalera');
SELECT pg_temp.debe_fallar($$UPDATE eventos SET estado = 'plan_accion' WHERE id = 1$$, 'No pasa a plan de acción sin causas en la espina de pescado');
INSERT INTO investigacion_causas (investigacion_id, categoria, causa, es_causa_raiz)
VALUES (1, 'metodo', 'No había procedimiento de trabajo en alturas', true),
       (1, 'maquinaria', 'Escalera sin antideslizantes', false);
UPDATE eventos SET estado = 'plan_accion' WHERE id = 1;

SELECT pg_temp.debe_fallar($$UPDATE eventos SET estado = 'en_seguimiento' WHERE id = 1$$, 'No pasa a seguimiento sin medidas');
INSERT INTO acciones (empresa_id, origen_type, origen_id, tipo, descripcion, responsable_id, fecha_limite)
VALUES (1, 'evento', 1, 'correctiva', 'Elaborar procedimiento de trabajo en alturas', 2, '2027-01-15');
UPDATE eventos SET estado = 'en_seguimiento' WHERE id = 1;

SELECT pg_temp.debe_fallar($$UPDATE eventos SET estado = 'cerrado' WHERE id = 1$$, 'No se cierra con medidas sin verificar');
UPDATE acciones SET estado = 'verificada', verificada_por = 1, verificada_en = now() WHERE origen_id = 1 AND origen_type = 'evento';
UPDATE eventos SET estado = 'cerrado' WHERE id = 1;
SELECT pg_temp.comprobar((SELECT estado = 'cerrado' AND cerrado_en IS NOT NULL FROM eventos WHERE id = 1), 'Con medidas verificadas, el ticket se cierra');

UPDATE eventos SET estado = 'en_seguimiento' WHERE id = 1;
SELECT pg_temp.comprobar((SELECT estado = 'en_seguimiento' AND cerrado_en IS NULL FROM eventos WHERE id = 1), 'Un ticket cerrado se puede reabrir a seguimiento');

SELECT pg_temp.comprobar((SELECT count(*) = 7 FROM evento_historial WHERE evento_id = 1),
                         'El historial guardó creación + 6 cambios de estado');
SELECT pg_temp.comprobar((SELECT bool_and(usuario_id = 2) FROM evento_historial WHERE evento_id = 1 AND accion = 'cambio_estado'),
                         'El historial guarda quién hizo cada cambio');
SELECT pg_temp.debe_fallar($$UPDATE evento_historial SET accion = 'otro' WHERE evento_id = 1$$, 'El historial no se puede editar');
SELECT pg_temp.debe_fallar($$DELETE FROM evento_historial WHERE evento_id = 1$$, 'El historial no se puede borrar');

-- Revisión final: grave → leve resuelve la alerta del Ministerio; editar la fecha mueve los avisos
INSERT INTO eventos (empresa_id, tipo, trabajador_id, ocurrido_en, lugar, descripcion, creado_por)
VALUES (2, 'accidente_grave', 2, '2026-12-14 09:00-05', 'Planta', 'Caída', 1);
UPDATE eventos SET tipo = 'accidente_leve' WHERE empresa_id = 2 AND tipo = 'accidente_grave';
SELECT pg_temp.comprobar((SELECT count(*) = 0 FROM alertas a JOIN eventos e ON e.id = a.referencia_id
                          WHERE e.empresa_id = 2 AND a.tipo = 'reporte_mintrabajo' AND a.resuelta_en IS NULL),
                         'Grave → leve: la alerta del Ministerio queda resuelta');
UPDATE eventos SET tipo = 'accidente_grave' WHERE empresa_id = 2 AND ocurrido_en = '2026-12-14 09:00-05';
SELECT pg_temp.comprobar((SELECT count(*) = 1 FROM alertas a JOIN eventos e ON e.id = a.referencia_id
                          WHERE e.empresa_id = 2 AND a.tipo = 'reporte_mintrabajo' AND a.resuelta_en IS NULL),
                         'Leve → grave otra vez: una sola alerta del Ministerio abierta');
UPDATE eventos SET ocurrido_en = '2026-12-16 09:00-05' WHERE empresa_id = 2 AND ocurrido_en = '2026-12-14 09:00-05';
SELECT pg_temp.comprobar((SELECT bool_and(a.vence_en = CASE a.tipo WHEN 'reporte_arl_eps' THEN e.vence_reporte_arl_eps
                                                                 ELSE e.vence_reporte_mintrabajo END)
                                 AND count(*) = 2 AND min(a.vence_en) = '2026-12-18'
                          FROM alertas a JOIN eventos e ON e.id = a.referencia_id
                          WHERE e.empresa_id = 2 AND e.tipo = 'accidente_grave' AND a.resuelta_en IS NULL),
                         'Al corregir la fecha del evento, los avisos abiertos toman los nuevos vencimientos');

-- Documentos y versiones
INSERT INTO documentos (empresa_id, modulo_id, codigo, titulo, tipo, ciclo_phva, creado_por)
VALUES (1, 2, 'SST-PO-001', 'Política de SST', 'politica', 'planear', 2);
INSERT INTO documento_versiones (documento_id, numero, ruta, nombre_original, mime, tamano_bytes, hash_sha256, subido_por)
VALUES (1, 1, 'empresas/1/documentos/1/v1.docx', 'politica.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 5000, repeat('b', 64), 2);
UPDATE documento_versiones SET ruta_vista_previa = 'empresas/1/documentos/1/v1.pdf' WHERE id = 1;
SELECT pg_temp.comprobar((SELECT ruta_vista_previa IS NOT NULL FROM documento_versiones WHERE id = 1), 'Se puede completar la vista previa PDF de una versión');
SELECT pg_temp.debe_fallar($$UPDATE documento_versiones SET ruta = 'otra.docx' WHERE id = 1$$, 'Una versión no se puede reemplazar');
SELECT pg_temp.debe_fallar($$DELETE FROM documento_versiones WHERE id = 1$$, 'Una versión no se puede borrar');
SELECT pg_temp.debe_fallar($$INSERT INTO documento_versiones (documento_id, numero, ruta, nombre_original, mime, tamano_bytes, hash_sha256, subido_por)
                             VALUES (1, 1, 'x', 'x', 'x', 1, repeat('c', 64), 2)$$, 'No se repite el número de versión');

-- Inducción: nota mínima 3,0 y 3 intentos
INSERT INTO inducciones (empresa_id, titulo) VALUES (1, 'Inducción Empresa 1');
INSERT INTO induccion_preguntas (induccion_id, pregunta, opciones, respuesta_correcta)
VALUES (1, '¿Qué hacer ante un accidente?', '["Reportarlo", "Ignorarlo"]', 0);
SELECT pg_temp.debe_fallar($$INSERT INTO induccion_preguntas (induccion_id, pregunta, opciones, respuesta_correcta)
                             VALUES (1, 'x', '["a", "b"]', 5)$$, 'La respuesta correcta debe existir entre las opciones');

INSERT INTO induccion_asignaciones (induccion_id, trabajador_id) VALUES (1, 1);
INSERT INTO induccion_intentos (asignacion_id, numero, respuestas, nota) VALUES (1, 1, '{}', 2.0);
SELECT pg_temp.comprobar((SELECT estado = 'en_curso' AND intentos_usados = 1 FROM induccion_asignaciones WHERE id = 1), 'Primer intento con 2,0 → sigue en curso');
INSERT INTO induccion_intentos (asignacion_id, numero, respuestas, nota) VALUES (1, 2, '{}', 2.5);
INSERT INTO induccion_intentos (asignacion_id, numero, respuestas, nota) VALUES (1, 3, '{}', 2.9);
SELECT pg_temp.comprobar((SELECT estado = 'reprobada' AND completada_en IS NOT NULL FROM induccion_asignaciones WHERE id = 1), 'Tercer intento sin aprobar → reprobada');
SELECT pg_temp.comprobar((SELECT count(*) = 1 FROM alertas WHERE tipo = 'induccion_reprobada' AND empresa_id = 1), 'Reprobar los 3 intentos crea alerta para la empresa');
SELECT pg_temp.debe_fallar($$INSERT INTO induccion_intentos (asignacion_id, numero, respuestas, nota) VALUES (1, 4, '{}', 5.0)$$, 'No hay cuarto intento');

INSERT INTO trabajadores (empresa_id, numero_documento, nombres, apellidos) VALUES (1, '3001', 'Luis', 'Gómez');
INSERT INTO induccion_asignaciones (induccion_id, trabajador_id)
SELECT 1, id FROM trabajadores WHERE numero_documento = '3001';
INSERT INTO induccion_intentos (asignacion_id, numero, respuestas, nota) VALUES (2, 1, '{}', 3.0);
SELECT pg_temp.comprobar((SELECT estado = 'aprobada' FROM induccion_asignaciones WHERE id = 2), 'Nota 3,0 en el primer intento → aprobada');

-- Autoevaluación de Estándares Mínimos
-- Empresa 1: 8 trabajadores, riesgo III → 7 estándares
SELECT fn_iniciar_autoevaluacion(1, 1, '2026-12-01');
SELECT pg_temp.comprobar((SELECT grupo_estandares = 7 FROM autoevaluaciones WHERE id = 1)
                         AND (SELECT count(*) = 60 AND count(*) FILTER (WHERE calificacion = 'no_aplica') = 53
                              FROM autoevaluacion_items WHERE autoevaluacion_id = 1),
                         'Empresa de 7 estándares: 60 ítems, 53 en "no aplica" con su justificación');
SELECT pg_temp.comprobar((SELECT puntaje_total = 87.5 FROM autoevaluaciones WHERE id = 1),
                         'Al iniciar, los 53 ítems que no aplican suman su puntaje máximo (87,5)');
SELECT pg_temp.debe_fallar($$UPDATE autoevaluaciones SET estado = 'finalizada' WHERE id = 1$$, 'No se finaliza con ítems sin calificar');

UPDATE autoevaluacion_items SET calificacion = 'cumple' WHERE autoevaluacion_id = 1 AND calificacion = 'sin_calificar';
SELECT pg_temp.comprobar((SELECT puntaje_total = 100 AND valoracion = 'aceptable' FROM autoevaluaciones WHERE id = 1),
                         'Cumple los 7 → 100 %, aceptable');
UPDATE autoevaluacion_items SET calificacion = 'no_cumple'
WHERE autoevaluacion_id = 1 AND estandar_id = (SELECT id FROM estandares WHERE numeral = '4.1.2');
SELECT pg_temp.comprobar((SELECT puntaje_total = 96 FROM autoevaluaciones WHERE id = 1), 'No cumple 4.1.2 (valor 4) → 96 %');
SELECT pg_temp.debe_fallar($$UPDATE autoevaluacion_items SET calificacion = 'no_aplica', justificacion_no_aplica = NULL
                             WHERE autoevaluacion_id = 1 AND estandar_id = 1$$, '"No aplica" sin justificación se rechaza');

-- Desde la evaluación inicial (2026-12-07), un "No cumple" necesita actividades del plan de acción.
UPDATE autoevaluacion_items SET plan_actividades = 'Actualizar el plan de emergencias'
WHERE autoevaluacion_id = 1 AND calificacion = 'no_cumple';
UPDATE autoevaluaciones SET estado = 'finalizada' WHERE id = 1;
SELECT pg_temp.debe_fallar($$UPDATE autoevaluacion_items SET calificacion = 'cumple' WHERE autoevaluacion_id = 1$$,
                           'Una autoevaluación finalizada no se puede modificar');

-- Empresa 2: 30 trabajadores, riesgo V → 60 estándares
SELECT fn_iniciar_autoevaluacion(2, 1, '2026-12-01');
SELECT pg_temp.comprobar((SELECT grupo_estandares = 60 AND puntaje_total = 0 AND valoracion = 'critico' FROM autoevaluaciones WHERE id = 2)
                         AND (SELECT count(*) FILTER (WHERE calificacion = 'no_aplica') = 0 FROM autoevaluacion_items WHERE autoevaluacion_id = 2),
                         'Empresa de 60 estándares: todos aplican, empieza en 0 % (crítico)');
UPDATE autoevaluacion_items SET calificacion = 'cumple'
WHERE autoevaluacion_id = 2 AND estandar_id IN (SELECT id FROM estandares WHERE numeral LIKE '1.%' OR numeral LIKE '2.%' OR numeral LIKE '3.%' OR numeral LIKE '5.%');
SELECT pg_temp.comprobar((SELECT puntaje_total = 55 AND valoracion = 'critico' FROM autoevaluaciones WHERE id = 2),
                         'Cumple planear, salud y emergencias (55 %) → crítico');
UPDATE autoevaluacion_items SET calificacion = 'cumple'
WHERE autoevaluacion_id = 2 AND estandar_id IN (SELECT id FROM estandares WHERE numeral LIKE '4.1.%' OR numeral LIKE '6.%');
SELECT pg_temp.comprobar((SELECT puntaje_total = 75 AND valoracion = 'moderadamente_aceptable' FROM autoevaluaciones WHERE id = 2),
                         '75 % → moderadamente aceptable');

-- Tablero
SELECT pg_temp.comprobar((SELECT count(*) = 2 FROM v_cumplimiento_empresas), 'La vista del tablero lista las 2 empresas');
SELECT pg_temp.comprobar((SELECT alertas_abiertas = 3 AND eventos_abiertos = 4 AND puntaje_total = 96 FROM v_cumplimiento_empresas WHERE empresa_id = 1),
                         'El tablero muestra puntaje, alertas y tickets abiertos de la empresa');

-- Firmas inmutables
INSERT INTO firmas (empresa_id, firmable_type, firmable_id, usuario_id, metodo, hash_contenido, ip)
VALUES (1, 'documento_version', 1, 1, 'clic', repeat('b', 64), '10.0.0.5');
SELECT pg_temp.debe_fallar($$DELETE FROM firmas WHERE id = 1$$, 'Una firma no se puede borrar');

-- Catálogo CIIU y actividades por empresa (database/ciiu.sql)
SELECT pg_temp.comprobar((SELECT count(*) = 502 AND count(DISTINCT division) = 88 FROM ciiu_actividades),
                         'Catálogo CIIU: 502 clases en 88 divisiones');
SELECT pg_temp.comprobar((SELECT codigo = '3120' FROM ciiu_actividades WHERE busqueda LIKE '%colchon%'),
                         'La búsqueda sin tildes encuentra "colchones" → 3120');
INSERT INTO empresa_actividades (empresa_id, codigo, principal, orden) VALUES (1, '3110', true, 0), (1, '3120', false, 1);
SELECT pg_temp.debe_fallar($$INSERT INTO empresa_actividades (empresa_id, codigo, principal, orden) VALUES (1, '4631', true, 2)$$,
                           'Una empresa no puede tener dos actividades principales');
SELECT pg_temp.debe_fallar($$INSERT INTO empresa_actividades (empresa_id, codigo, principal, orden) VALUES (1, '9999', false, 3)$$,
                           'No se acepta un código que no está en el catálogo');
