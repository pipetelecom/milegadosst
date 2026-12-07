-- Evaluación inicial de Estándares Mínimos – entrega 1 (2026-12-07).
-- Diseño: claude/evaluacion-inicial-entrega1-diseno.md. Se puede ejecutar varias veces.
--  * Datos congelados de la evaluación (trabajadores, clase, datos generales).
--  * Ítems que no aplican por tamaño/riesgo marcados (por_tamano): puntaje máximo, no calificables.
--  * Plan de acción por ítem "No cumple".
--  * Una sola evaluación en curso por empresa; la finalizada no cambia ni se borra.
--  * Al finalizar, la clase de riesgo pasa a la ficha de la empresa.

ALTER TABLE estandares ADD COLUMN IF NOT EXISTS criterio          text;
ALTER TABLE estandares ADD COLUMN IF NOT EXISTS modo_verificacion text;

ALTER TABLE autoevaluaciones ADD COLUMN IF NOT EXISTS tipo varchar(10) NOT NULL DEFAULT 'inicial';
ALTER TABLE autoevaluaciones ADD COLUMN IF NOT EXISTS numero_trabajadores int;
ALTER TABLE autoevaluaciones ADD COLUMN IF NOT EXISTS clase_riesgo smallint;
ALTER TABLE autoevaluaciones ADD COLUMN IF NOT EXISTS datos_generales jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE autoevaluaciones ADD COLUMN IF NOT EXISTS lugar varchar(200);
ALTER TABLE autoevaluaciones ADD COLUMN IF NOT EXISTS evaluador varchar(150);
ALTER TABLE autoevaluaciones ADD COLUMN IF NOT EXISTS finalizada_en timestamptz;
ALTER TABLE autoevaluaciones ADD COLUMN IF NOT EXISTS finalizada_por bigint REFERENCES usuarios(id);
DO $$ BEGIN
    ALTER TABLE autoevaluaciones ADD CONSTRAINT autoevaluaciones_tipo_check CHECK (tipo IN ('inicial', 'anual'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TABLE autoevaluaciones ADD CONSTRAINT autoevaluaciones_clase_check CHECK (clase_riesgo BETWEEN 1 AND 5);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS autoevaluaciones_una_en_curso ON autoevaluaciones (empresa_id) WHERE estado = 'borrador';

ALTER TABLE autoevaluacion_items ADD COLUMN IF NOT EXISTS por_tamano       boolean NOT NULL DEFAULT false;
ALTER TABLE autoevaluacion_items ADD COLUMN IF NOT EXISTS plan_actividades text;
ALTER TABLE autoevaluacion_items ADD COLUMN IF NOT EXISTS plan_responsable varchar(150);
ALTER TABLE autoevaluacion_items ADD COLUMN IF NOT EXISTS plan_fecha       date;
ALTER TABLE autoevaluacion_items ADD COLUMN IF NOT EXISTS plan_recursos    text;
ALTER TABLE autoevaluacion_items ADD COLUMN IF NOT EXISTS plan_fundamentos text;

-- Evaluaciones creadas antes de esta versión: marcar los ítems que no aplicaban por tamaño.
ALTER TABLE autoevaluacion_items DISABLE TRIGGER USER;
UPDATE autoevaluacion_items SET por_tamano = true
WHERE NOT por_tamano AND calificacion = 'no_aplica' AND justificacion_no_aplica LIKE 'No aplica a empresas de % estándares%';
ALTER TABLE autoevaluacion_items ENABLE TRIGGER USER;

-- Nivel según el puntaje (Res. 0312, art. 28).
CREATE OR REPLACE FUNCTION fn_valoracion(p numeric) RETURNS varchar AS $$
    SELECT CASE WHEN p < 60 THEN 'critico' WHEN p <= 85 THEN 'moderadamente_aceptable' ELSE 'aceptable' END::varchar;
$$ LANGUAGE sql IMMUTABLE;

-- ¿Aplica el estándar al grupo (7, 21 o 60)?
CREATE OR REPLACE FUNCTION fn_estandar_aplica(e estandares, grupo smallint) RETURNS boolean AS $$
    SELECT CASE grupo WHEN 7 THEN e.aplica_7 WHEN 21 THEN e.aplica_21 ELSE true END;
$$ LANGUAGE sql IMMUTABLE;

-- Crea una evaluación con los 60 ítems para los trabajadores y la clase dados.
CREATE OR REPLACE FUNCTION fn_iniciar_autoevaluacion(p_empresa bigint, p_usuario bigint, p_fecha date,
                                                     p_trabajadores int, p_clase smallint)
RETURNS bigint AS $$
DECLARE
    v_grupo smallint := fn_grupo_estandares(p_trabajadores, p_clase);
    nuevo bigint;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM empresas WHERE id = p_empresa AND deleted_at IS NULL) THEN
        RAISE EXCEPTION 'Empresa % no existe', p_empresa;
    END IF;
    IF EXISTS (SELECT 1 FROM autoevaluaciones WHERE empresa_id = p_empresa AND estado = 'borrador') THEN
        RAISE EXCEPTION 'La empresa ya tiene una evaluación en curso. Termínela o bórrela antes de crear otra.';
    END IF;

    BEGIN
        INSERT INTO autoevaluaciones (empresa_id, anio, fecha, grupo_estandares, realizada_por, tipo, numero_trabajadores, clase_riesgo)
        VALUES (p_empresa, EXTRACT(YEAR FROM p_fecha), p_fecha, v_grupo, p_usuario, 'inicial', p_trabajadores, p_clase)
        RETURNING id INTO nuevo;
    EXCEPTION WHEN unique_violation THEN
        -- Otra persona creó una al mismo tiempo (el índice autoevaluaciones_una_en_curso lo impide).
        RAISE EXCEPTION 'La empresa ya tiene una evaluación en curso. Termínela o bórrela antes de crear otra.';
    END;

    INSERT INTO autoevaluacion_items (autoevaluacion_id, estandar_id, calificacion, justificacion_no_aplica, por_tamano)
    SELECT nuevo, e.id,
           CASE WHEN fn_estandar_aplica(e, v_grupo) THEN 'sin_calificar' ELSE 'no_aplica' END,
           CASE WHEN fn_estandar_aplica(e, v_grupo) THEN NULL
                ELSE format('No aplica a empresas de %s estándares (Res. 0312 de 2019, art. 27)', v_grupo) END,
           NOT fn_estandar_aplica(e, v_grupo)
    FROM estandares e
    ORDER BY e.id;

    RETURN nuevo;
END;
$$ LANGUAGE plpgsql;

-- La versión anterior (3 parámetros) toma trabajadores y clase de la ficha de la empresa.
CREATE OR REPLACE FUNCTION fn_iniciar_autoevaluacion(p_empresa bigint, p_usuario bigint, p_fecha date)
RETURNS bigint AS $$
DECLARE
    v_trab int;
    v_clase smallint;
BEGIN
    SELECT numero_trabajadores, clase_riesgo INTO v_trab, v_clase FROM empresas WHERE id = p_empresa AND deleted_at IS NULL;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Empresa % no existe', p_empresa;
    END IF;
    RETURN fn_iniciar_autoevaluacion(p_empresa, p_usuario, p_fecha, v_trab, v_clase);
END;
$$ LANGUAGE plpgsql;

-- Cambia trabajadores/clase de una evaluación en curso y recalcula qué aplica.
-- Conserva las calificaciones de los ítems que siguen aplicando; descarta las de
-- los que dejan de aplicar. Devuelve cuántas calificaciones se descartaron.
CREATE OR REPLACE FUNCTION fn_evaluacion_recalcular(p_id bigint, p_trabajadores int, p_clase smallint)
RETURNS int AS $$
DECLARE
    v_grupo smallint := fn_grupo_estandares(p_trabajadores, p_clase);
    descartadas int;
BEGIN
    IF (SELECT estado FROM autoevaluaciones WHERE id = p_id) IS DISTINCT FROM 'borrador' THEN
        RAISE EXCEPTION 'Solo se puede cambiar una evaluación en curso';
    END IF;

    SELECT count(*) INTO descartadas
    FROM autoevaluacion_items i JOIN estandares e ON e.id = i.estandar_id
    WHERE i.autoevaluacion_id = p_id AND NOT i.por_tamano AND NOT fn_estandar_aplica(e, v_grupo)
      AND i.calificacion <> 'sin_calificar';

    -- Dejan de aplicar
    UPDATE autoevaluacion_items i SET
        por_tamano = true, calificacion = 'no_aplica', observacion = NULL,
        justificacion_no_aplica = format('No aplica a empresas de %s estándares (Res. 0312 de 2019, art. 27)', v_grupo),
        plan_actividades = NULL, plan_responsable = NULL, plan_fecha = NULL, plan_recursos = NULL, plan_fundamentos = NULL
    FROM estandares e
    WHERE e.id = i.estandar_id AND i.autoevaluacion_id = p_id AND NOT i.por_tamano AND NOT fn_estandar_aplica(e, v_grupo);

    -- Empiezan a aplicar
    UPDATE autoevaluacion_items i SET por_tamano = false, calificacion = 'sin_calificar', justificacion_no_aplica = NULL
    FROM estandares e
    WHERE e.id = i.estandar_id AND i.autoevaluacion_id = p_id AND i.por_tamano AND fn_estandar_aplica(e, v_grupo);

    -- El texto de los que siguen por tamaño refleja el grupo nuevo
    UPDATE autoevaluacion_items SET
        justificacion_no_aplica = format('No aplica a empresas de %s estándares (Res. 0312 de 2019, art. 27)', v_grupo)
    WHERE autoevaluacion_id = p_id AND por_tamano;

    UPDATE autoevaluaciones SET grupo_estandares = v_grupo, numero_trabajadores = p_trabajadores, clase_riesgo = p_clase
    WHERE id = p_id;

    RETURN descartadas;
END;
$$ LANGUAGE plpgsql;

-- Un ítem que no aplica por tamaño/riesgo no se califica (solo lo cambia el recálculo).
CREATE OR REPLACE FUNCTION fn_item_por_tamano_fijo() RETURNS trigger AS $$
BEGIN
    IF OLD.por_tamano AND NEW.por_tamano AND (
        NEW.calificacion IS DISTINCT FROM OLD.calificacion
        OR NEW.plan_actividades IS DISTINCT FROM OLD.plan_actividades
        OR NEW.observacion IS DISTINCT FROM OLD.observacion
    ) THEN
        RAISE EXCEPTION 'Este estándar no aplica por el tamaño o la clase de riesgo de la empresa; no se califica';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS autoevaluacion_items_por_tamano ON autoevaluacion_items;
CREATE TRIGGER autoevaluacion_items_por_tamano BEFORE UPDATE ON autoevaluacion_items
    FOR EACH ROW EXECUTE FUNCTION fn_item_por_tamano_fijo();

-- Total con fn_valoracion (mismo cálculo; un solo lugar para los límites del nivel).
CREATE OR REPLACE FUNCTION fn_autoevaluacion_total() RETURNS trigger AS $$
DECLARE
    aid   bigint := coalesce(NEW.autoevaluacion_id, OLD.autoevaluacion_id);
    total numeric(5,2);
BEGIN
    SELECT coalesce(sum(puntaje), 0) INTO total FROM autoevaluacion_items WHERE autoevaluacion_id = aid;
    UPDATE autoevaluaciones SET puntaje_total = total, valoracion = fn_valoracion(total)
    WHERE id = aid AND (puntaje_total IS DISTINCT FROM total OR valoracion IS DISTINCT FROM fn_valoracion(total));
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Finalizar: sin pendientes, "No cumple" con actividades; queda la fecha y la clase pasa a la empresa.
CREATE OR REPLACE FUNCTION fn_autoevaluacion_finalizar() RETURNS trigger AS $$
BEGIN
    IF OLD.estado = 'borrador' AND NEW.estado <> 'borrador' THEN
        IF EXISTS (SELECT 1 FROM autoevaluacion_items WHERE autoevaluacion_id = NEW.id AND calificacion = 'sin_calificar') THEN
            RAISE EXCEPTION 'Faltan ítems por calificar';
        END IF;
        IF EXISTS (SELECT 1 FROM autoevaluacion_items WHERE autoevaluacion_id = NEW.id AND calificacion = 'no_cumple'
                   AND coalesce(btrim(plan_actividades), '') = '') THEN
            RAISE EXCEPTION 'Hay ítems "No cumple" sin actividades en el plan de acción';
        END IF;
        NEW.finalizada_en := coalesce(NEW.finalizada_en, now());
        IF NEW.clase_riesgo IS NOT NULL THEN
            UPDATE empresas SET clase_riesgo = NEW.clase_riesgo WHERE id = NEW.empresa_id AND clase_riesgo <> NEW.clase_riesgo;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Una evaluación finalizada no cambia ni se borra; solo puede marcarse como reportada al Ministerio.
CREATE OR REPLACE FUNCTION fn_autoevaluacion_fija() RETURNS trigger AS $$
BEGIN
    IF OLD.estado = 'borrador' THEN
        RETURN coalesce(NEW, OLD);
    END IF;
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Una evaluación finalizada no se puede borrar; queda como registro';
    END IF;
    IF (to_jsonb(NEW) - 'estado' - 'reportada_mintrabajo_en' - 'updated_at')
       IS DISTINCT FROM (to_jsonb(OLD) - 'estado' - 'reportada_mintrabajo_en' - 'updated_at')
       OR NOT (NEW.estado = OLD.estado OR (OLD.estado = 'finalizada' AND NEW.estado = 'reportada')) THEN
        RAISE EXCEPTION 'La evaluación ya está %; no se puede modificar', OLD.estado;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS autoevaluaciones_fija ON autoevaluaciones;
CREATE TRIGGER autoevaluaciones_fija BEFORE UPDATE OR DELETE ON autoevaluaciones
    FOR EACH ROW EXECUTE FUNCTION fn_autoevaluacion_fija();
