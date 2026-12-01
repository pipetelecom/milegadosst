-- =====================================================================
-- MilegadoSST · Esquema de base de datos · Fase 1
-- PostgreSQL 16
--
-- Convenciones
--   * Llaves primarias bigint identity (compatibles con Laravel).
--   * Fechas con zona horaria (timestamptz), guardadas en UTC.
--   * Estados con CHECK (Laravel los maneja como enums de PHP).
--   * Toda tabla con datos de un cliente tiene empresa_id.
--   * Borrado lógico (deleted_at) donde aplica: solo el Administrador borra.
--   * Archivos: aquí solo se guarda la ruta en el almacenamiento S3 (Garage);
--     el archivo nunca se guarda dentro de la base de datos.
--   * Las tablas de paquetes de Laravel (roles y permisos de Spatie,
--     activity_log, notifications, jobs, sessions, cache) las crean sus
--     propias migraciones y no están aquí.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------

-- Actualiza updated_at en cada UPDATE.
CREATE OR REPLACE FUNCTION fn_touch_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Impide modificar o borrar filas de tablas de solo-agregar (historiales).
CREATE OR REPLACE FUNCTION fn_bloquear_cambios() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'La tabla % es de solo lectura: el historial no se puede modificar ni borrar', TG_TABLE_NAME
        USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

-- Festivos de Colombia, para contar días hábiles en los plazos legales.
CREATE TABLE festivos (
    fecha   date PRIMARY KEY,
    nombre  text NOT NULL
);

-- Suma n días hábiles (lunes a viernes, sin festivos) a una fecha.
-- Ejemplo: accidente el martes → plazo de 2 días hábiles = jueves.
CREATE OR REPLACE FUNCTION fn_sumar_dias_habiles(desde date, dias int) RETURNS date AS $$
DECLARE
    d date := desde;
    contados int := 0;
BEGIN
    WHILE contados < dias LOOP
        d := d + 1;
        IF EXTRACT(ISODOW FROM d) < 6 AND NOT EXISTS (SELECT 1 FROM festivos f WHERE f.fecha = d) THEN
            contados := contados + 1;
        END IF;
    END LOOP;
    RETURN d;
END;
$$ LANGUAGE plpgsql STABLE;

-- ---------------------------------------------------------------------
-- 1. Empresas, usuarios y módulos
-- ---------------------------------------------------------------------

CREATE TABLE empresas (
    id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nit                     varchar(20)  NOT NULL UNIQUE,
    razon_social            varchar(200) NOT NULL,
    nombre_comercial        varchar(200),
    actividad_economica     varchar(100),                      -- códigos CIIU separados por coma; el primero es la principal
    actividad_descripcion   varchar(300),
    clase_riesgo            smallint NOT NULL CHECK (clase_riesgo BETWEEN 1 AND 5),
    numero_trabajadores     integer  NOT NULL DEFAULT 0 CHECK (numero_trabajadores >= 0),
    arl                     varchar(100),
    direccion               varchar(200),
    ciudad                  varchar(100),
    departamento            varchar(100),
    telefono                varchar(30),
    correo                  varchar(150),
    representante_legal     varchar(150),
    logo_path               varchar(500),
    activa                  boolean NOT NULL DEFAULT true,
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now(),
    deleted_at              timestamptz
);

-- Grupo de Estándares Mínimos que aplica (Res. 0312 de 2019):
-- 7 ítems: ≤10 trabajadores y riesgo I-III · 21: 11-50 trabajadores y riesgo I-III · 60: el resto.
CREATE OR REPLACE FUNCTION fn_grupo_estandares(trabajadores int, riesgo smallint) RETURNS smallint AS $$
    SELECT CASE
        WHEN riesgo <= 3 AND trabajadores <= 10 THEN 7
        WHEN riesgo <= 3 AND trabajadores <= 50 THEN 21
        ELSE 60
    END::smallint;
$$ LANGUAGE sql IMMUTABLE;

-- tipo: administrador y gestor = equipo de Mi legado (sin empresa);
--       empresa = usuario de una empresa cliente; colaborador = trabajador con acceso.
CREATE TABLE usuarios (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id          bigint REFERENCES empresas(id) ON DELETE RESTRICT,
    tipo                varchar(20) NOT NULL
                        CHECK (tipo IN ('administrador', 'gestor', 'empresa', 'colaborador')),
    tipo_documento      varchar(5)  NOT NULL DEFAULT 'CC'
                        CHECK (tipo_documento IN ('CC', 'CE', 'PA', 'PPT', 'TI', 'NIT')),
    numero_documento    varchar(20) NOT NULL UNIQUE,
    nombres             varchar(100) NOT NULL,
    apellidos           varchar(100) NOT NULL,
    cargo               varchar(100),
    email               varchar(150) UNIQUE,
    telefono            varchar(30),
    password            varchar(255) NOT NULL,
    remember_token      varchar(100),
    activo              boolean NOT NULL DEFAULT true,
    ultimo_acceso_en    timestamptz,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    deleted_at          timestamptz,
    -- El equipo de Mi legado no pertenece a una empresa; los demás sí.
    CONSTRAINT usuarios_empresa_segun_tipo CHECK (
        (tipo IN ('administrador', 'gestor') AND empresa_id IS NULL) OR
        (tipo IN ('empresa', 'colaborador') AND empresa_id IS NOT NULL)
    )
);
CREATE INDEX ON usuarios (empresa_id);

-- Catálogo de módulos de la plataforma.
CREATE TABLE modulos (
    id          smallint PRIMARY KEY,
    codigo      varchar(40)  NOT NULL UNIQUE,
    nombre      varchar(100) NOT NULL,
    orden       smallint     NOT NULL
);

-- Qué módulos ve cada empresa y si sus usuarios pueden editar documentos ahí.
CREATE TABLE empresa_modulos (
    empresa_id          bigint   NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    modulo_id           smallint NOT NULL REFERENCES modulos(id),
    habilitado          boolean  NOT NULL DEFAULT true,
    permite_edicion     boolean  NOT NULL DEFAULT false,
    habilitado_por      bigint   REFERENCES usuarios(id),
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (empresa_id, modulo_id)
);

-- Trabajadores (colaboradores) de cada empresa. Es la misma persona en
-- accidentes, capacitaciones, inducción y entregas. Si tiene acceso a la
-- plataforma, usuario_id apunta a su cuenta.
CREATE TABLE trabajadores (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id          bigint NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id          bigint UNIQUE REFERENCES usuarios(id) ON DELETE SET NULL,
    tipo_documento      varchar(5)  NOT NULL DEFAULT 'CC'
                        CHECK (tipo_documento IN ('CC', 'CE', 'PA', 'PPT', 'TI')),
    numero_documento    varchar(20) NOT NULL,
    nombres             varchar(100) NOT NULL,
    apellidos           varchar(100) NOT NULL,
    fecha_nacimiento    date,
    sexo                varchar(1) CHECK (sexo IN ('F', 'M', 'O')),
    cargo               varchar(100),
    area                varchar(100),
    fecha_ingreso       date,
    fecha_retiro        date,
    eps                 varchar(100),
    afp                 varchar(100),
    arl                 varchar(100),
    telefono            varchar(30),
    email               varchar(150),
    activo              boolean NOT NULL DEFAULT true,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    deleted_at          timestamptz,
    UNIQUE (empresa_id, numero_documento)
);
CREATE INDEX ON trabajadores (empresa_id, activo);

-- ---------------------------------------------------------------------
-- 2. Archivos y firmas (comunes a todos los módulos)
-- ---------------------------------------------------------------------

-- Cualquier archivo subido a un registro (evidencias de capacitación,
-- fotos de un accidente, constancias, etc.). Relación polimórfica de Laravel.
CREATE TABLE archivos (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id          bigint NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    adjuntable_type     varchar(100) NOT NULL,
    adjuntable_id       bigint NOT NULL,
    categoria           varchar(50) NOT NULL DEFAULT 'otro',   -- p. ej. foto, furat, constancia_arl, lista_asistencia
    ruta                varchar(500) NOT NULL,                  -- ruta en el bucket S3
    nombre_original     varchar(255) NOT NULL,
    mime                varchar(100) NOT NULL,
    tamano_bytes        bigint NOT NULL CHECK (tamano_bytes > 0),
    hash_sha256         char(64) NOT NULL,
    subido_por          bigint NOT NULL REFERENCES usuarios(id),
    created_at          timestamptz NOT NULL DEFAULT now(),
    deleted_at          timestamptz,
    deleted_by          bigint REFERENCES usuarios(id)
);
CREATE INDEX ON archivos (adjuntable_type, adjuntable_id);
CREATE INDEX ON archivos (empresa_id);

-- Firmas electrónicas sobre cualquier registro (versión de documento,
-- asistencia, certificado, entrega de EPP...). Se guardan las pruebas.
CREATE TABLE firmas (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id          bigint REFERENCES empresas(id) ON DELETE RESTRICT,
    firmable_type       varchar(100) NOT NULL,
    firmable_id         bigint NOT NULL,
    usuario_id          bigint NOT NULL REFERENCES usuarios(id),
    metodo              varchar(20) NOT NULL CHECK (metodo IN ('dibujada', 'clic')),
    imagen_ruta         varchar(500),                -- trazo de la firma dibujada
    hash_contenido      char(64) NOT NULL,           -- huella de lo que se firmó
    ip                  inet NOT NULL,
    user_agent          text,
    firmado_en          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON firmas (firmable_type, firmable_id);
CREATE TRIGGER firmas_inmutables BEFORE UPDATE OR DELETE ON firmas
    FOR EACH ROW EXECUTE FUNCTION fn_bloquear_cambios();

-- ---------------------------------------------------------------------
-- 3. Documentos del SG-SST, con versiones y flujo de aprobación
-- ---------------------------------------------------------------------

CREATE TABLE documentos (
    id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id              bigint   NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    modulo_id               smallint NOT NULL REFERENCES modulos(id),
    codigo                  varchar(30),                    -- p. ej. SST-PR-001
    titulo                  varchar(250) NOT NULL,
    tipo                    varchar(20) NOT NULL
                            CHECK (tipo IN ('politica', 'procedimiento', 'programa', 'plan', 'formato',
                                            'registro', 'matriz', 'manual', 'instructivo', 'otro')),
    ciclo_phva              varchar(10) CHECK (ciclo_phva IN ('planear', 'hacer', 'verificar', 'actuar')),
    estado                  varchar(20) NOT NULL DEFAULT 'borrador'
                            CHECK (estado IN ('borrador', 'en_revision', 'aprobado', 'firmado', 'obsoleto')),
    version_actual          integer NOT NULL DEFAULT 0,
    requiere_firma_trabajadores boolean NOT NULL DEFAULT false,
    fecha_vencimiento       date,
    creado_por              bigint NOT NULL REFERENCES usuarios(id),
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now(),
    deleted_at              timestamptz,
    deleted_by              bigint REFERENCES usuarios(id),
    UNIQUE (empresa_id, codigo)
);
CREATE INDEX ON documentos (empresa_id, modulo_id, estado);
CREATE INDEX ON documentos (fecha_vencimiento) WHERE deleted_at IS NULL;

-- Cada edición crea una versión nueva; las anteriores nunca se modifican.
CREATE TABLE documento_versiones (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    documento_id        bigint  NOT NULL REFERENCES documentos(id) ON DELETE RESTRICT,
    numero              integer NOT NULL CHECK (numero > 0),
    ruta                varchar(500) NOT NULL,
    ruta_vista_previa   varchar(500),                  -- PDF generado por Gotenberg
    nombre_original     varchar(255) NOT NULL,
    mime                varchar(100) NOT NULL,
    tamano_bytes        bigint NOT NULL CHECK (tamano_bytes > 0),
    hash_sha256         char(64) NOT NULL,
    descripcion_cambios text,
    subido_por          bigint NOT NULL REFERENCES usuarios(id),
    created_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (documento_id, numero)
);
-- Las versiones solo admiten completar la vista previa; nada más cambia.
CREATE OR REPLACE FUNCTION fn_version_solo_vista_previa() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Las versiones de documentos no se pueden borrar';
    END IF;
    IF (NEW.documento_id, NEW.numero, NEW.ruta, NEW.hash_sha256, NEW.subido_por, NEW.created_at)
       IS DISTINCT FROM
       (OLD.documento_id, OLD.numero, OLD.ruta, OLD.hash_sha256, OLD.subido_por, OLD.created_at) THEN
        RAISE EXCEPTION 'Las versiones de documentos no se pueden modificar; suba una versión nueva';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER documento_versiones_inmutables BEFORE UPDATE OR DELETE ON documento_versiones
    FOR EACH ROW EXECUTE FUNCTION fn_version_solo_vista_previa();

-- Historial del flujo: enviado a revisión, aprobado, rechazado, firmado, obsoleto.
CREATE TABLE documento_revisiones (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    documento_id        bigint NOT NULL REFERENCES documentos(id) ON DELETE RESTRICT,
    version_numero      integer NOT NULL,
    accion              varchar(20) NOT NULL
                        CHECK (accion IN ('enviado_revision', 'aprobado', 'rechazado', 'firmado', 'obsoleto', 'restaurado')),
    estado_anterior     varchar(20) NOT NULL,
    estado_nuevo        varchar(20) NOT NULL,
    comentario          text,
    usuario_id          bigint NOT NULL REFERENCES usuarios(id),
    created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON documento_revisiones (documento_id, created_at);
CREATE TRIGGER documento_revisiones_inmutables BEFORE UPDATE OR DELETE ON documento_revisiones
    FOR EACH ROW EXECUTE FUNCTION fn_bloquear_cambios();

-- ---------------------------------------------------------------------
-- 4. Estándares Mínimos (Res. 0312 de 2019) · Diagnóstico inicial
-- ---------------------------------------------------------------------

-- Catálogo de los 60 ítems de la tabla de valores (Res. 0312, art. 27).
-- Se carga desde datos_base.sql. aplica_7 / aplica_21 indican qué ítems
-- de la tabla corresponden a los estándares de los artículos 3 y 9.
CREATE TABLE estandares (
    id              smallint PRIMARY KEY,
    numeral         varchar(10)  NOT NULL UNIQUE,         -- p. ej. 1.1.1
    ciclo_phva      varchar(10)  NOT NULL CHECK (ciclo_phva IN ('planear', 'hacer', 'verificar', 'actuar')),
    grupo           varchar(150) NOT NULL,                -- estándar, p. ej. Recursos (10%)
    subgrupo        varchar(200) NOT NULL,                -- p. ej. Capacitación en el SG-SST (6%)
    descripcion     text         NOT NULL,
    valor           numeric(5,2) NOT NULL CHECK (valor > 0),   -- peso en la tabla de 60 ítems
    aplica_7        boolean NOT NULL DEFAULT false,
    aplica_21       boolean NOT NULL DEFAULT false,
    aplica_60       boolean NOT NULL DEFAULT true
);

CREATE TABLE autoevaluaciones (
    id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id              bigint NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    anio                    smallint NOT NULL,
    fecha                   date NOT NULL,
    grupo_estandares        smallint NOT NULL CHECK (grupo_estandares IN (7, 21, 60)),
    estado                  varchar(20) NOT NULL DEFAULT 'borrador'
                            CHECK (estado IN ('borrador', 'finalizada', 'reportada')),
    puntaje_total           numeric(5,2) CHECK (puntaje_total BETWEEN 0 AND 100),
    valoracion              varchar(30)
                            CHECK (valoracion IN ('critico', 'moderadamente_aceptable', 'aceptable')),
    realizada_por           bigint NOT NULL REFERENCES usuarios(id),
    reportada_mintrabajo_en timestamptz,
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON autoevaluaciones (empresa_id, fecha);

CREATE TABLE autoevaluacion_items (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    autoevaluacion_id   bigint   NOT NULL REFERENCES autoevaluaciones(id) ON DELETE CASCADE,
    estandar_id         smallint NOT NULL REFERENCES estandares(id),
    calificacion        varchar(20) NOT NULL DEFAULT 'sin_calificar'
                        CHECK (calificacion IN ('sin_calificar', 'cumple', 'no_cumple', 'no_aplica')),
    justificacion_no_aplica text,
    puntaje             numeric(5,2) NOT NULL DEFAULT 0,
    observacion         text,
    UNIQUE (autoevaluacion_id, estandar_id),
    CONSTRAINT no_aplica_justificado CHECK (calificacion <> 'no_aplica' OR justificacion_no_aplica IS NOT NULL)
);
-- Las evidencias de cada ítem se guardan en "archivos" (adjuntable = autoevaluacion_items).

-- Crea una autoevaluación con los 60 ítems de la tabla de valores.
-- Para empresas de 7 o 21 estándares, los ítems que no les aplican quedan
-- en "no_aplica" con el puntaje máximo, como ordena el art. 27.
CREATE OR REPLACE FUNCTION fn_iniciar_autoevaluacion(p_empresa bigint, p_usuario bigint, p_fecha date)
RETURNS bigint AS $$
DECLARE
    v_grupo smallint;
    nuevo bigint;
BEGIN
    SELECT fn_grupo_estandares(numero_trabajadores, clase_riesgo) INTO v_grupo
    FROM empresas WHERE id = p_empresa AND deleted_at IS NULL;
    IF v_grupo IS NULL THEN
        RAISE EXCEPTION 'Empresa % no existe', p_empresa;
    END IF;

    INSERT INTO autoevaluaciones (empresa_id, anio, fecha, grupo_estandares, realizada_por)
    VALUES (p_empresa, EXTRACT(YEAR FROM p_fecha), p_fecha, v_grupo, p_usuario)
    RETURNING id INTO nuevo;

    INSERT INTO autoevaluacion_items (autoevaluacion_id, estandar_id, calificacion, justificacion_no_aplica)
    SELECT nuevo, e.id,
           CASE WHEN (v_grupo = 7 AND NOT e.aplica_7) OR (v_grupo = 21 AND NOT e.aplica_21)
                THEN 'no_aplica' ELSE 'sin_calificar' END,
           CASE WHEN (v_grupo = 7 AND NOT e.aplica_7) OR (v_grupo = 21 AND NOT e.aplica_21)
                THEN format('No aplica a empresas de %s estándares (Res. 0312 de 2019, art. 27)', v_grupo) END
    FROM estandares e
    ORDER BY e.id;

    RETURN nuevo;
END;
$$ LANGUAGE plpgsql;

-- Puntaje de cada ítem y total de la autoevaluación (Res. 0312, arts. 27 y 28):
-- cumple o no aplica justificado = valor completo; no cumple o sin calificar = 0.
-- Valoración: menor a 60 crítico, 60 a 85 moderadamente aceptable, mayor a 85 aceptable.
CREATE OR REPLACE FUNCTION fn_item_puntaje() RETURNS trigger AS $$
BEGIN
    NEW.puntaje := CASE WHEN NEW.calificacion IN ('cumple', 'no_aplica')
                        THEN (SELECT valor FROM estandares WHERE id = NEW.estandar_id)
                        ELSE 0 END;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER autoevaluacion_items_puntaje BEFORE INSERT OR UPDATE OF calificacion, estandar_id ON autoevaluacion_items
    FOR EACH ROW EXECUTE FUNCTION fn_item_puntaje();

CREATE OR REPLACE FUNCTION fn_autoevaluacion_total() RETURNS trigger AS $$
DECLARE
    aid   bigint := coalesce(NEW.autoevaluacion_id, OLD.autoevaluacion_id);
    total numeric(5,2);
BEGIN
    SELECT coalesce(sum(puntaje), 0) INTO total FROM autoevaluacion_items WHERE autoevaluacion_id = aid;
    UPDATE autoevaluaciones SET
        puntaje_total = total,
        valoracion = CASE WHEN total < 60 THEN 'critico'
                          WHEN total <= 85 THEN 'moderadamente_aceptable'
                          ELSE 'aceptable' END
    WHERE id = aid;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER autoevaluacion_items_total AFTER INSERT OR UPDATE OR DELETE ON autoevaluacion_items
    FOR EACH ROW EXECUTE FUNCTION fn_autoevaluacion_total();

-- Una autoevaluación finalizada no se cambia (queda como evidencia).
CREATE OR REPLACE FUNCTION fn_autoevaluacion_bloqueada() RETURNS trigger AS $$
DECLARE
    est varchar(20);
BEGIN
    SELECT estado INTO est FROM autoevaluaciones WHERE id = coalesce(NEW.autoevaluacion_id, OLD.autoevaluacion_id);
    IF est <> 'borrador' THEN
        RAISE EXCEPTION 'La autoevaluación ya está %; no se puede modificar', est;
    END IF;
    RETURN coalesce(NEW, OLD);
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER autoevaluacion_items_bloqueados BEFORE UPDATE OR DELETE ON autoevaluacion_items
    FOR EACH ROW EXECUTE FUNCTION fn_autoevaluacion_bloqueada();

-- No se finaliza con ítems sin calificar.
CREATE OR REPLACE FUNCTION fn_autoevaluacion_finalizar() RETURNS trigger AS $$
BEGIN
    IF OLD.estado = 'borrador' AND NEW.estado <> 'borrador' AND EXISTS (
        SELECT 1 FROM autoevaluacion_items WHERE autoevaluacion_id = NEW.id AND calificacion = 'sin_calificar'
    ) THEN
        RAISE EXCEPTION 'Faltan ítems por calificar';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER autoevaluaciones_finalizar BEFORE UPDATE OF estado ON autoevaluaciones
    FOR EACH ROW EXECUTE FUNCTION fn_autoevaluacion_finalizar();

-- ---------------------------------------------------------------------
-- 5. Plan de trabajo anual
-- ---------------------------------------------------------------------

CREATE TABLE planes_trabajo (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id      bigint   NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    anio            smallint NOT NULL,
    objetivo        text,
    aprobado_por    bigint REFERENCES usuarios(id),
    aprobado_en     timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (empresa_id, anio)
);

CREATE TABLE plan_actividades (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plan_id             bigint NOT NULL REFERENCES planes_trabajo(id) ON DELETE CASCADE,
    ciclo_phva          varchar(10) NOT NULL CHECK (ciclo_phva IN ('planear', 'hacer', 'verificar', 'actuar')),
    actividad           text NOT NULL,
    responsable_id      bigint REFERENCES usuarios(id),
    responsable_texto   varchar(150),
    recursos            text,
    fecha_programada    date NOT NULL,
    fecha_ejecucion     date,
    estado              varchar(20) NOT NULL DEFAULT 'programada'
                        CHECK (estado IN ('programada', 'en_proceso', 'ejecutada', 'reprogramada', 'cancelada')),
    observacion         text,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON plan_actividades (plan_id, fecha_programada);

-- ---------------------------------------------------------------------
-- 6. Acciones de mejora (un solo lugar para todas)
-- ---------------------------------------------------------------------
-- origen puede ser: un ítem de autoevaluación, un evento (accidente),
-- y en la fase 2 un hallazgo de auditoría o de inspección.

CREATE TABLE acciones (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id          bigint NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    origen_type         varchar(100) NOT NULL,
    origen_id           bigint NOT NULL,
    tipo                varchar(20) NOT NULL CHECK (tipo IN ('correctiva', 'preventiva', 'mejora')),
    descripcion         text NOT NULL,
    responsable_id      bigint REFERENCES usuarios(id),
    responsable_texto   varchar(150),
    fecha_limite        date NOT NULL,
    estado              varchar(20) NOT NULL DEFAULT 'pendiente'
                        CHECK (estado IN ('pendiente', 'en_proceso', 'ejecutada', 'verificada', 'cancelada')),
    ejecutada_en        date,
    verificada_por      bigint REFERENCES usuarios(id),
    verificada_en       timestamptz,
    resultado_verificacion text,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT verificada_tiene_verificador CHECK (estado <> 'verificada' OR (verificada_por IS NOT NULL AND verificada_en IS NOT NULL))
);
CREATE INDEX ON acciones (empresa_id, estado, fecha_limite);
CREATE INDEX ON acciones (origen_type, origen_id);

-- ---------------------------------------------------------------------
-- 7. Eventos laborales (tickets de incidentes y accidentes)
-- ---------------------------------------------------------------------

CREATE TABLE eventos (
    id                          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id                  bigint NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    consecutivo                 varchar(20) NOT NULL,             -- AT-2026-001 / IN-2026-001, por empresa (lo asigna la base)
    tipo                        varchar(20) NOT NULL
                                CHECK (tipo IN ('incidente', 'accidente_leve', 'accidente_grave', 'accidente_mortal')),
    estado                      varchar(30) NOT NULL DEFAULT 'reportado'
                                CHECK (estado IN ('reportado', 'reportado_arl_eps', 'en_investigacion',
                                                  'plan_accion', 'en_seguimiento', 'cerrado')),
    trabajador_id               bigint NOT NULL REFERENCES trabajadores(id),
    ocurrido_en                 timestamptz NOT NULL,
    lugar                       varchar(250) NOT NULL,
    descripcion                 text NOT NULL,
    testigos                    jsonb NOT NULL DEFAULT '[]'::jsonb,  -- [{nombre, documento, telefono, version}]
    parte_cuerpo                varchar(100),
    tipo_lesion                 varchar(100),
    agente                      varchar(150),
    mecanismo                   varchar(150),
    dias_incapacidad            integer CHECK (dias_incapacidad >= 0),
    -- Reportes y plazos legales (calculados en días hábiles al crear el evento)
    furat_numero                varchar(50),
    reportado_arl_en            timestamptz,
    reportado_eps_en            timestamptz,
    vence_reporte_arl_eps       date,
    reportado_mintrabajo_en     timestamptz,
    vence_reporte_mintrabajo    date,                 -- solo grave o mortal
    vence_investigacion         date,
    creado_por                  bigint NOT NULL REFERENCES usuarios(id),
    cerrado_en                  timestamptz,
    cerrado_por                 bigint REFERENCES usuarios(id),
    created_at                  timestamptz NOT NULL DEFAULT now(),
    updated_at                  timestamptz NOT NULL DEFAULT now(),
    deleted_at                  timestamptz,
    deleted_by                  bigint REFERENCES usuarios(id),
    CONSTRAINT grave_tiene_plazo_mintrabajo CHECK (
        tipo NOT IN ('accidente_grave', 'accidente_mortal') OR vence_reporte_mintrabajo IS NOT NULL
    ),
    CONSTRAINT cerrado_coherente CHECK ((estado = 'cerrado') = (cerrado_en IS NOT NULL)),
    UNIQUE (empresa_id, consecutivo)
);
CREATE INDEX ON eventos (empresa_id, estado);

-- Contador de consecutivos por empresa, prefijo y año.
-- IN = incidente; AT = accidente (leve, grave o mortal).
CREATE TABLE evento_consecutivos (
    empresa_id  bigint   NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    prefijo     varchar(2) NOT NULL CHECK (prefijo IN ('AT', 'IN')),
    anio        smallint NOT NULL,
    ultimo      integer  NOT NULL,
    PRIMARY KEY (empresa_id, prefijo, anio)
);

-- Asigna el consecutivo al crear el ticket: cada empresa empieza en 001
-- cada año. El contador se bloquea por fila, así dos tickets creados al
-- mismo tiempo nunca reciben el mismo número.
CREATE OR REPLACE FUNCTION fn_eventos_consecutivo() RETURNS trigger AS $$
DECLARE
    pre  varchar(2) := CASE WHEN NEW.tipo = 'incidente' THEN 'IN' ELSE 'AT' END;
    an   smallint   := EXTRACT(YEAR FROM NEW.ocurrido_en AT TIME ZONE 'America/Bogota')::smallint;
    n    integer;
BEGIN
    IF NEW.consecutivo IS NOT NULL THEN
        RAISE EXCEPTION 'El consecutivo lo asigna la base de datos; no lo envíe al crear el ticket';
    END IF;
    INSERT INTO evento_consecutivos AS c (empresa_id, prefijo, anio, ultimo)
    VALUES (NEW.empresa_id, pre, an, 1)
    ON CONFLICT (empresa_id, prefijo, anio) DO UPDATE SET ultimo = c.ultimo + 1
    RETURNING ultimo INTO n;
    NEW.consecutivo := format('%s-%s-%s', pre, an, lpad(n::text, 3, '0'));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER eventos_consecutivo BEFORE INSERT ON eventos
    FOR EACH ROW EXECUTE FUNCTION fn_eventos_consecutivo();

-- El consecutivo no cambia después de asignado.
CREATE OR REPLACE FUNCTION fn_eventos_consecutivo_fijo() RETURNS trigger AS $$
BEGIN
    IF NEW.consecutivo IS DISTINCT FROM OLD.consecutivo OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id THEN
        RAISE EXCEPTION 'El consecutivo y la empresa de un ticket no se pueden cambiar';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER eventos_consecutivo_fijo BEFORE UPDATE OF consecutivo, empresa_id ON eventos
    FOR EACH ROW EXECUTE FUNCTION fn_eventos_consecutivo_fijo();
CREATE INDEX ON eventos (trabajador_id);
CREATE INDEX ON eventos (vence_reporte_arl_eps) WHERE reportado_arl_en IS NULL;
CREATE INDEX ON eventos (vence_reporte_mintrabajo) WHERE reportado_mintrabajo_en IS NULL;

-- Calcula los plazos al crear el evento (o si cambia su tipo).
-- ARL y EPS: 2 días hábiles. MinTrabajo (grave/mortal): 2 días hábiles.
-- Investigación: 15 días calendario (Res. 1401 de 2007).
CREATE OR REPLACE FUNCTION fn_eventos_plazos() RETURNS trigger AS $$
DECLARE
    dia date := (NEW.ocurrido_en AT TIME ZONE 'America/Bogota')::date;
BEGIN
    NEW.vence_reporte_arl_eps := fn_sumar_dias_habiles(dia, 2);
    NEW.vence_investigacion   := dia + 15;
    IF NEW.tipo IN ('accidente_grave', 'accidente_mortal') THEN
        NEW.vence_reporte_mintrabajo := fn_sumar_dias_habiles(dia, 2);
    ELSE
        NEW.vence_reporte_mintrabajo := NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER eventos_plazos BEFORE INSERT OR UPDATE OF tipo, ocurrido_en ON eventos
    FOR EACH ROW EXECUTE FUNCTION fn_eventos_plazos();

-- Orden de estados: el ticket solo avanza un paso a la vez, y no avanza
-- sin el documento obligatorio de la etapa. Solo se reabre desde la app
-- por el Administrador (pasa de cerrado a en_seguimiento).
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
    -- Reapertura: de cerrado a en_seguimiento (la app valida que sea el Administrador).
    IF OLD.estado = 'cerrado' AND NEW.estado = 'en_seguimiento' THEN
        NEW.cerrado_en := NULL;
        NEW.cerrado_por := NULL;
        RETURN NEW;
    END IF;
    IF pos_new <> pos_old + 1 THEN
        RAISE EXCEPTION 'El ticket % no puede pasar de "%" a "%"', OLD.consecutivo, OLD.estado, NEW.estado;
    END IF;
    IF NEW.estado = 'reportado_arl_eps' AND (
        NEW.reportado_arl_en IS NULL OR NEW.reportado_eps_en IS NULL OR
        NOT EXISTS (SELECT 1 FROM archivos a WHERE a.adjuntable_type = 'evento' AND a.adjuntable_id = NEW.id
                    AND a.categoria = 'furat' AND a.deleted_at IS NULL)
    ) THEN
        RAISE EXCEPTION 'Para marcar el reporte a ARL y EPS se necesitan el FURAT adjunto y las fechas de envío';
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
CREATE TRIGGER eventos_transicion BEFORE UPDATE OF estado ON eventos
    FOR EACH ROW EXECUTE FUNCTION fn_eventos_transicion();

-- Historial del ticket: solo se agregan filas, nunca se editan ni borran.
CREATE TABLE evento_historial (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evento_id           bigint NOT NULL REFERENCES eventos(id) ON DELETE RESTRICT,
    usuario_id          bigint REFERENCES usuarios(id),          -- null = acción automática (aviso enviado)
    accion              varchar(40) NOT NULL,                     -- creado, cambio_estado, archivo_subido, comentario, dato_editado, aviso_enviado
    estado_anterior     varchar(30),
    estado_nuevo        varchar(30),
    detalle             jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON evento_historial (evento_id, created_at);
CREATE TRIGGER evento_historial_inmutable BEFORE UPDATE OR DELETE ON evento_historial
    FOR EACH ROW EXECUTE FUNCTION fn_bloquear_cambios();

-- El cambio de estado queda en el historial automáticamente.
-- La app pone el usuario con: SET LOCAL app.usuario_id = '<id>';
CREATE OR REPLACE FUNCTION fn_eventos_registrar_estado() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO evento_historial (evento_id, usuario_id, accion, estado_nuevo)
        VALUES (NEW.id, NEW.creado_por, 'creado', NEW.estado);
    ELSIF NEW.estado IS DISTINCT FROM OLD.estado THEN
        INSERT INTO evento_historial (evento_id, usuario_id, accion, estado_anterior, estado_nuevo)
        VALUES (NEW.id, nullif(current_setting('app.usuario_id', true), '')::bigint,
                'cambio_estado', OLD.estado, NEW.estado);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER eventos_registrar_estado AFTER INSERT OR UPDATE OF estado ON eventos
    FOR EACH ROW EXECUTE FUNCTION fn_eventos_registrar_estado();

-- Investigación (una por evento) con la espina de pescado.
CREATE TABLE investigaciones (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evento_id           bigint NOT NULL UNIQUE REFERENCES eventos(id) ON DELETE RESTRICT,
    problema_central    text NOT NULL,
    conclusiones        text,
    iniciada_en         date NOT NULL DEFAULT CURRENT_DATE,
    finalizada_en       date,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now()
);

-- Espinas del diagrama: las 6M de Ishikawa.
CREATE TABLE investigacion_causas (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    investigacion_id    bigint NOT NULL REFERENCES investigaciones(id) ON DELETE CASCADE,
    categoria           varchar(20) NOT NULL
                        CHECK (categoria IN ('metodo', 'mano_de_obra', 'maquinaria', 'materiales',
                                             'medio_ambiente', 'medicion')),
    causa               text NOT NULL,
    causa_padre_id      bigint REFERENCES investigacion_causas(id) ON DELETE CASCADE,   -- sub-causas
    es_causa_raiz       boolean NOT NULL DEFAULT false,
    orden               smallint NOT NULL DEFAULT 0
);
CREATE INDEX ON investigacion_causas (investigacion_id, categoria);

-- Equipo investigador (Res. 1401: jefe inmediato, COPASST/vigía, responsable SST...).
CREATE TABLE investigacion_equipo (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    investigacion_id    bigint NOT NULL REFERENCES investigaciones(id) ON DELETE CASCADE,
    usuario_id          bigint REFERENCES usuarios(id),
    nombre              varchar(150) NOT NULL,
    cargo               varchar(100),
    rol                 varchar(30) NOT NULL
                        CHECK (rol IN ('jefe_inmediato', 'copasst_vigia', 'responsable_sst',
                                       'profesional_licencia', 'trabajador', 'otro'))
);

-- ---------------------------------------------------------------------
-- 8. Capacitaciones y evidencias
-- ---------------------------------------------------------------------

CREATE TABLE capacitaciones (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id          bigint NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    tema                varchar(250) NOT NULL,
    categoria           varchar(30) NOT NULL
                        CHECK (categoria IN ('peligros_riesgos', 'emergencias', 'acoso_discriminacion',
                                             'seguridad_vial_pesv', 'alto_riesgo', 'induccion', 'otra')),
    fecha               date NOT NULL,
    duracion_horas      numeric(5,2) CHECK (duracion_horas > 0),
    modalidad           varchar(20) NOT NULL CHECK (modalidad IN ('presencial', 'virtual', 'mixta')),
    facilitador         varchar(150),
    lugar               varchar(200),
    descripcion         text,
    plan_actividad_id   bigint REFERENCES plan_actividades(id) ON DELETE SET NULL,
    creado_por          bigint NOT NULL REFERENCES usuarios(id),
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    deleted_at          timestamptz
);
CREATE INDEX ON capacitaciones (empresa_id, fecha);
-- Evidencias (lista de asistencia, fotos, presentación, evaluaciones) → "archivos".

CREATE TABLE capacitacion_asistentes (
    capacitacion_id     bigint NOT NULL REFERENCES capacitaciones(id) ON DELETE CASCADE,
    trabajador_id       bigint NOT NULL REFERENCES trabajadores(id),
    asistio             boolean NOT NULL DEFAULT true,
    nota                numeric(3,1) CHECK (nota BETWEEN 0 AND 5),
    PRIMARY KEY (capacitacion_id, trabajador_id)
);

-- ---------------------------------------------------------------------
-- 9. Inducción, evaluación de aptitud y certificados
-- ---------------------------------------------------------------------

-- empresa_id NULL = plantilla base de Mi legado; con empresa = su inducción.
CREATE TABLE inducciones (
    id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id              bigint REFERENCES empresas(id) ON DELETE RESTRICT,
    plantilla_id            bigint REFERENCES inducciones(id),
    titulo                  varchar(200) NOT NULL,
    actividad_economica     varchar(100),
    contenido               jsonb NOT NULL DEFAULT '[]'::jsonb,   -- secciones: [{titulo, texto, video_url, archivo_id}]
    recomendaciones         text,
    nota_minima             numeric(3,1) NOT NULL DEFAULT 3.0 CHECK (nota_minima BETWEEN 0 AND 5),
    intentos_maximos        smallint NOT NULL DEFAULT 3 CHECK (intentos_maximos > 0),
    activa                  boolean NOT NULL DEFAULT true,
    created_at              timestamptz NOT NULL DEFAULT now(),
    updated_at              timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE induccion_preguntas (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    induccion_id        bigint NOT NULL REFERENCES inducciones(id) ON DELETE CASCADE,
    pregunta            text NOT NULL,
    opciones            jsonb NOT NULL,                 -- ["opción A", "opción B", ...]
    respuesta_correcta  smallint NOT NULL,              -- índice dentro de opciones
    orden               smallint NOT NULL DEFAULT 0,
    CONSTRAINT opciones_es_lista CHECK (jsonb_typeof(opciones) = 'array' AND jsonb_array_length(opciones) >= 2),
    CONSTRAINT respuesta_valida CHECK (respuesta_correcta >= 0 AND respuesta_correcta < jsonb_array_length(opciones))
);

CREATE TABLE induccion_asignaciones (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    induccion_id        bigint NOT NULL REFERENCES inducciones(id),
    trabajador_id       bigint NOT NULL REFERENCES trabajadores(id),
    estado              varchar(20) NOT NULL DEFAULT 'pendiente'
                        CHECK (estado IN ('pendiente', 'en_curso', 'aprobada', 'reprobada')),
    intentos_usados     smallint NOT NULL DEFAULT 0,
    nota_final          numeric(3,1),
    asignada_en         timestamptz NOT NULL DEFAULT now(),
    completada_en       timestamptz,
    UNIQUE (induccion_id, trabajador_id)
);

CREATE TABLE induccion_intentos (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    asignacion_id       bigint NOT NULL REFERENCES induccion_asignaciones(id) ON DELETE RESTRICT,
    numero              smallint NOT NULL,
    respuestas          jsonb NOT NULL,                 -- {pregunta_id: opción elegida}
    nota                numeric(3,1) NOT NULL CHECK (nota BETWEEN 0 AND 5),
    created_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (asignacion_id, numero)
);
CREATE TRIGGER induccion_intentos_inmutables BEFORE UPDATE OR DELETE ON induccion_intentos
    FOR EACH ROW EXECUTE FUNCTION fn_bloquear_cambios();

-- Al registrar un intento: suma el intento, aprueba o reprueba, y si se
-- agotan los intentos sin aprobar deja una alerta para la empresa.
CREATE OR REPLACE FUNCTION fn_induccion_resultado() RETURNS trigger AS $$
DECLARE
    a   induccion_asignaciones%ROWTYPE;
    ind inducciones%ROWTYPE;
    emp bigint;
BEGIN
    SELECT * INTO a FROM induccion_asignaciones WHERE id = NEW.asignacion_id FOR UPDATE;
    SELECT * INTO ind FROM inducciones WHERE id = a.induccion_id;
    IF a.estado IN ('aprobada', 'reprobada') THEN
        RAISE EXCEPTION 'La evaluación ya terminó (%)', a.estado;
    END IF;
    IF NEW.numero <> a.intentos_usados + 1 OR NEW.numero > ind.intentos_maximos THEN
        RAISE EXCEPTION 'Intento % no permitido (máximo %)', NEW.numero, ind.intentos_maximos;
    END IF;

    UPDATE induccion_asignaciones SET
        intentos_usados = NEW.numero,
        nota_final      = NEW.nota,
        estado          = CASE
                              WHEN NEW.nota >= ind.nota_minima THEN 'aprobada'
                              WHEN NEW.numero >= ind.intentos_maximos THEN 'reprobada'
                              ELSE 'en_curso'
                          END,
        completada_en   = CASE
                              WHEN NEW.nota >= ind.nota_minima OR NEW.numero >= ind.intentos_maximos THEN now()
                          END
    WHERE id = a.id;

    IF NEW.nota < ind.nota_minima AND NEW.numero >= ind.intentos_maximos THEN
        SELECT empresa_id INTO emp FROM trabajadores WHERE id = a.trabajador_id;
        INSERT INTO alertas (empresa_id, tipo, nivel, titulo, mensaje, referencia_type, referencia_id)
        VALUES (emp, 'induccion_reprobada', 'alta',
                'Colaborador reprobó la evaluación de inducción',
                format('Agotó los %s intentos. Nota final: %s.', ind.intentos_maximos, NEW.nota),
                'induccion_asignacion', a.id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE certificados (
    id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id              bigint NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    trabajador_id           bigint NOT NULL REFERENCES trabajadores(id),
    asignacion_id           bigint UNIQUE REFERENCES induccion_asignaciones(id),
    capacitacion_id         bigint REFERENCES capacitaciones(id),
    codigo_verificacion     varchar(20) NOT NULL UNIQUE,     -- para validar el certificado en línea
    ruta                    varchar(500) NOT NULL,           -- PDF con logos de Mi legado y la empresa
    firmado_por             varchar(150) NOT NULL DEFAULT 'Deisy Milena Valbuena Rojas',
    emitido_en              timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT certificado_de_algo CHECK (asignacion_id IS NOT NULL OR capacitacion_id IS NOT NULL)
);
CREATE INDEX ON certificados (trabajador_id);

-- ---------------------------------------------------------------------
-- 10. Alertas para los tableros
-- ---------------------------------------------------------------------
-- Los correos y avisos en pantalla los envía Laravel (tabla notifications);
-- esta tabla alimenta el tablero de alertas de cada empresa y del panel general.

CREATE TABLE alertas (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    empresa_id          bigint NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    tipo                varchar(40) NOT NULL,     -- reporte_mintrabajo, reporte_arl_eps, investigacion, accion_vencida, documento_vence, induccion_reprobada
    nivel               varchar(10) NOT NULL CHECK (nivel IN ('baja', 'media', 'alta', 'critica')),
    titulo              varchar(200) NOT NULL,
    mensaje             text,
    referencia_type     varchar(100),
    referencia_id       bigint,
    vence_en            date,
    resuelta_en         timestamptz,
    resuelta_por        bigint REFERENCES usuarios(id),
    created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON alertas (empresa_id) WHERE resuelta_en IS NULL;

CREATE TRIGGER induccion_intentos_resultado AFTER INSERT ON induccion_intentos
    FOR EACH ROW EXECUTE FUNCTION fn_induccion_resultado();

-- Accidente grave o mortal: alerta crítica inmediata (además del correo que envía Laravel).
CREATE OR REPLACE FUNCTION fn_eventos_alerta_grave() RETURNS trigger AS $$
BEGIN
    IF NEW.tipo IN ('accidente_grave', 'accidente_mortal')
       AND (TG_OP = 'INSERT' OR OLD.tipo NOT IN ('accidente_grave', 'accidente_mortal')) THEN
        INSERT INTO alertas (empresa_id, tipo, nivel, titulo, mensaje, referencia_type, referencia_id, vence_en)
        VALUES (NEW.empresa_id, 'reporte_mintrabajo', 'critica',
                format('Accidente %s %s: reportar al Ministerio de Trabajo', replace(NEW.tipo, 'accidente_', ''), NEW.consecutivo),
                'Reportar a la Dirección Territorial del Ministerio de Trabajo dentro de los 2 días hábiles siguientes (Decreto 1072 de 2015, art. 2.2.4.1.7), además del reporte a ARL y EPS.',
                'evento', NEW.id, NEW.vence_reporte_mintrabajo);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER eventos_alerta_grave AFTER INSERT OR UPDATE OF tipo ON eventos
    FOR EACH ROW EXECUTE FUNCTION fn_eventos_alerta_grave();

-- ---------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['empresas', 'usuarios', 'empresa_modulos', 'trabajadores', 'documentos',
                             'autoevaluaciones', 'planes_trabajo', 'plan_actividades', 'acciones',
                             'eventos', 'investigaciones', 'capacitaciones', 'inducciones'] LOOP
        EXECUTE format('CREATE TRIGGER %I_touch BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION fn_touch_updated_at()', t, t);
    END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- Vista para el tablero: cumplimiento actual de cada empresa
-- ---------------------------------------------------------------------
CREATE VIEW v_cumplimiento_empresas AS
SELECT DISTINCT ON (e.id)
    e.id                AS empresa_id,
    e.razon_social,
    fn_grupo_estandares(e.numero_trabajadores, e.clase_riesgo) AS grupo_estandares,
    a.fecha             AS ultima_autoevaluacion,
    a.puntaje_total,
    a.valoracion,
    (SELECT count(*) FROM eventos ev WHERE ev.empresa_id = e.id AND ev.estado <> 'cerrado' AND ev.deleted_at IS NULL) AS eventos_abiertos,
    (SELECT count(*) FROM acciones ac WHERE ac.empresa_id = e.id AND ac.estado IN ('pendiente', 'en_proceso') AND ac.fecha_limite < CURRENT_DATE) AS acciones_vencidas,
    (SELECT count(*) FROM alertas al WHERE al.empresa_id = e.id AND al.resuelta_en IS NULL) AS alertas_abiertas
FROM empresas e
LEFT JOIN autoevaluaciones a ON a.empresa_id = e.id AND a.estado IN ('finalizada', 'reportada')
WHERE e.deleted_at IS NULL
ORDER BY e.id, a.fecha DESC NULLS LAST;

-- ---------------------------------------------------------------------
-- Datos base
-- ---------------------------------------------------------------------
INSERT INTO modulos (id, codigo, nombre, orden) VALUES
    (1,  'diagnostico',     'Diagnóstico inicial',              1),
    (2,  'diseno',          'Diseño del SG-SST',                2),
    (3,  'implementacion',  'Implementación',                   3),
    (4,  'seguimiento',     'Seguimiento y mejora',             4),
    (5,  'alto_riesgo',     'Alto riesgo',                      5),
    (6,  'auditorias',      'Auditorías internas HSEQ',         6),
    (8,  'otros',           'Otros servicios',                  8),
    (9,  'capacitaciones',  'Capacitaciones',                   9),
    (10, 'accidentes',      'Accidentes laborales',            10),
    (11, 'procedimientos',  'Procedimientos',                  11);

-- ---------------------------------------------------------------------
-- Accidentes entrega 1 (también en database/sql/accidentes_entrega1.sql)
-- ---------------------------------------------------------------------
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

COMMIT;
