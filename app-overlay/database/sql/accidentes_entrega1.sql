-- Accidentes laborales – entrega 1 (2026-12-01).
-- Se puede ejecutar varias veces sin error.
--  * Datos del jefe inmediato, radicados EPS y Ministerio, motivo de borrado.
--  * El reporte a ARL/EPS se registra con el radicado de la ARL (furat_numero);
--    el FURAT como archivo es opcional.
--  * Los incidentes no se reportan a la ARL: pasan de reportado a investigación.
--  * Un incidente no se convierte en accidente ni al revés.
--  * Avisos automáticos al crear el evento y resueltos al registrar los reportes.

ALTER TABLE eventos ADD COLUMN IF NOT EXISTS jefe_inmediato_nombre   varchar(150);
ALTER TABLE eventos ADD COLUMN IF NOT EXISTS jefe_inmediato_telefono varchar(30);
ALTER TABLE eventos ADD COLUMN IF NOT EXISTS radicado_eps            varchar(50);
ALTER TABLE eventos ADD COLUMN IF NOT EXISTS radicado_mintrabajo     varchar(50);
ALTER TABLE eventos ADD COLUMN IF NOT EXISTS motivo_borrado          text;
ALTER TABLE archivos ADD COLUMN IF NOT EXISTS motivo_borrado         text;
COMMENT ON COLUMN eventos.furat_numero IS 'Número de radicado del reporte en la ARL';

-- Orden de estados: el ticket avanza un paso a la vez y no avanza sin lo
-- que exige cada etapa. Incidente: no pasa por la ARL. Solo se reabre desde
-- la app por el Administrador (de cerrado a en_seguimiento).
CREATE OR REPLACE FUNCTION fn_eventos_transicion() RETURNS trigger AS $$
DECLARE
    orden text[] := ARRAY['reportado', 'reportado_arl_eps', 'en_investigacion',
                          'plan_accion', 'en_seguimiento', 'cerrado'];
    pos_old int := array_position(orden, OLD.estado);
    pos_new int := array_position(orden, NEW.estado);
BEGIN
    IF NEW.estado = OLD.estado THEN
        RETURN NEW;
    END IF;
    IF OLD.estado = 'cerrado' AND NEW.estado = 'en_seguimiento' THEN
        NEW.cerrado_en := NULL;
        NEW.cerrado_por := NULL;
        RETURN NEW;
    END IF;
    IF NEW.tipo = 'incidente' AND NEW.estado = 'reportado_arl_eps' THEN
        RAISE EXCEPTION 'Un incidente no se reporta a la ARL; pasa directo a investigación';
    END IF;
    IF NOT (pos_new = pos_old + 1
            OR (NEW.tipo = 'incidente' AND OLD.estado = 'reportado' AND NEW.estado = 'en_investigacion')) THEN
        RAISE EXCEPTION 'El ticket % no puede pasar de "%" a "%"', OLD.consecutivo, OLD.estado, NEW.estado;
    END IF;
    IF NEW.estado = 'reportado_arl_eps' AND (
        NEW.reportado_arl_en IS NULL OR coalesce(btrim(NEW.furat_numero), '') = '' OR NEW.reportado_eps_en IS NULL
    ) THEN
        RAISE EXCEPTION 'Para marcar el reporte a ARL y EPS se necesitan la fecha y el número de radicado de la ARL y la fecha de reporte a la EPS';
    END IF;
    IF NEW.estado = 'en_investigacion' AND NEW.tipo IN ('accidente_grave', 'accidente_mortal')
       AND NEW.reportado_mintrabajo_en IS NULL THEN
        RAISE EXCEPTION 'Un accidente grave o mortal debe tener el reporte al Ministerio de Trabajo antes de la investigación';
    END IF;
    IF NEW.estado = 'plan_accion' AND NOT EXISTS (
        SELECT 1 FROM investigacion_causas c JOIN investigaciones i ON i.id = c.investigacion_id
        WHERE i.evento_id = NEW.id
    ) THEN
        RAISE EXCEPTION 'La investigación necesita al menos una causa en la espina de pescado';
    END IF;
    IF NEW.estado = 'en_seguimiento' AND NOT EXISTS (
        SELECT 1 FROM acciones a WHERE a.origen_type = 'evento' AND a.origen_id = NEW.id
    ) THEN
        RAISE EXCEPTION 'El plan de acción necesita al menos una medida';
    END IF;
    IF NEW.estado = 'cerrado' THEN
        IF EXISTS (
            SELECT 1 FROM acciones a WHERE a.origen_type = 'evento' AND a.origen_id = NEW.id
              AND a.estado NOT IN ('verificada', 'cancelada')
        ) THEN
            RAISE EXCEPTION 'El ticket no se puede cerrar: hay medidas sin verificar';
        END IF;
        NEW.cerrado_en := coalesce(NEW.cerrado_en, now());
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Un incidente no se convierte en accidente ni al revés (cambiaría el prefijo del consecutivo).
CREATE OR REPLACE FUNCTION fn_eventos_clase_fija() RETURNS trigger AS $$
BEGIN
    IF (OLD.tipo = 'incidente') <> (NEW.tipo = 'incidente') THEN
        RAISE EXCEPTION 'Un incidente no se puede convertir en accidente (ni al revés). Bórrelo y regístrelo de nuevo.';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS eventos_clase_fija ON eventos;
CREATE TRIGGER eventos_clase_fija BEFORE UPDATE OF tipo ON eventos
    FOR EACH ROW EXECUTE FUNCTION fn_eventos_clase_fija();

-- Avisos al registrar el evento.
CREATE OR REPLACE FUNCTION fn_eventos_alertas_inicio() RETURNS trigger AS $$
BEGIN
    IF NEW.tipo = 'incidente' THEN
        INSERT INTO alertas (empresa_id, tipo, nivel, titulo, mensaje, referencia_type, referencia_id, vence_en)
        VALUES (NEW.empresa_id, 'nuevo_incidente', 'media',
                format('Nuevo incidente %s: programar la investigación', NEW.consecutivo),
                'Investigar el incidente dentro de los 15 días siguientes (Res. 1401 de 2007).',
                'evento', NEW.id, NEW.vence_investigacion);
    ELSE
        INSERT INTO alertas (empresa_id, tipo, nivel, titulo, mensaje, referencia_type, referencia_id, vence_en)
        VALUES (NEW.empresa_id, 'reporte_arl_eps', 'alta',
                format('Reportar %s a la ARL y a la EPS', NEW.consecutivo),
                'Reportar dentro de los 2 días hábiles siguientes al accidente (Res. 156 de 2005).',
                'evento', NEW.id, NEW.vence_reporte_arl_eps);
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS eventos_alertas_inicio ON eventos;
CREATE TRIGGER eventos_alertas_inicio AFTER INSERT ON eventos
    FOR EACH ROW EXECUTE FUNCTION fn_eventos_alertas_inicio();

-- Resuelve los avisos cuando se registran los reportes.
CREATE OR REPLACE FUNCTION fn_eventos_resolver_alertas() RETURNS trigger AS $$
DECLARE
    quien bigint := nullif(current_setting('app.usuario_id', true), '')::bigint;
BEGIN
    IF NEW.reportado_arl_en IS NOT NULL AND NEW.reportado_eps_en IS NOT NULL
       AND (OLD.reportado_arl_en IS NULL OR OLD.reportado_eps_en IS NULL) THEN
        UPDATE alertas SET resuelta_en = now(), resuelta_por = quien
        WHERE referencia_type = 'evento' AND referencia_id = NEW.id AND tipo = 'reporte_arl_eps' AND resuelta_en IS NULL;
    END IF;
    IF NEW.reportado_mintrabajo_en IS NOT NULL AND OLD.reportado_mintrabajo_en IS NULL THEN
        UPDATE alertas SET resuelta_en = now(), resuelta_por = quien
        WHERE referencia_type = 'evento' AND referencia_id = NEW.id AND tipo = 'reporte_mintrabajo' AND resuelta_en IS NULL;
    END IF;
    -- De grave o mortal a leve: ya no hay reporte al Ministerio pendiente.
    IF OLD.tipo IN ('accidente_grave', 'accidente_mortal') AND NEW.tipo NOT IN ('accidente_grave', 'accidente_mortal') THEN
        UPDATE alertas SET resuelta_en = now(), resuelta_por = quien
        WHERE referencia_type = 'evento' AND referencia_id = NEW.id AND tipo = 'reporte_mintrabajo' AND resuelta_en IS NULL;
    END IF;
    -- Si cambian la fecha o el tipo, los avisos abiertos toman los nuevos vencimientos.
    IF NEW.ocurrido_en IS DISTINCT FROM OLD.ocurrido_en OR NEW.tipo IS DISTINCT FROM OLD.tipo THEN
        UPDATE alertas SET vence_en = CASE tipo
                WHEN 'reporte_arl_eps'    THEN NEW.vence_reporte_arl_eps
                WHEN 'reporte_mintrabajo' THEN NEW.vence_reporte_mintrabajo
                WHEN 'nuevo_incidente'    THEN NEW.vence_investigacion END
        WHERE referencia_type = 'evento' AND referencia_id = NEW.id AND resuelta_en IS NULL
          AND tipo IN ('reporte_arl_eps', 'reporte_mintrabajo', 'nuevo_incidente');
    END IF;
    IF NEW.estado <> 'reportado' AND OLD.estado = 'reportado' AND NEW.tipo = 'incidente' THEN
        UPDATE alertas SET resuelta_en = now(), resuelta_por = quien
        WHERE referencia_type = 'evento' AND referencia_id = NEW.id AND tipo = 'nuevo_incidente' AND resuelta_en IS NULL;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS eventos_resolver_alertas ON eventos;
CREATE TRIGGER eventos_resolver_alertas AFTER UPDATE ON eventos
    FOR EACH ROW EXECUTE FUNCTION fn_eventos_resolver_alertas();
