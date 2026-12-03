-- =====================================================================
-- MilegadoSST · Actividades económicas del Sistema General de Riesgos
-- Laborales (Decreto 768 de 2022, Anexo técnico, sección II) y clase de
-- riesgo de cada colaborador.
-- Fuente de la tabla: https://safetya.co/normatividad/decreto-768-de-2022/
-- ARCHIVO GENERADO por database/scripts/tsv_a_sql.py desde
-- database/decreto768_actividades.tsv. No editar a mano.
-- Se puede ejecutar varias veces: no duplica ni falla.
-- =====================================================================

-- 1. Catálogo. Código ARL (7 dígitos) = clase + CIIU + código adicional.
CREATE TABLE IF NOT EXISTS actividades_riesgo (
    codigo            char(7)  PRIMARY KEY,
    clase             smallint NOT NULL CHECK (clase BETWEEN 1 AND 5),
    ciiu              char(4)  NOT NULL CHECK (ciiu ~ '^[0-9]{4}$'),
    codigo_adicional  char(2)  NOT NULL CHECK (codigo_adicional ~ '^[0-9]{2}$'),
    descripcion       text     NOT NULL,
    -- descripción en minúsculas y sin tildes, para buscar sin importar cómo se escriba
    busqueda          text GENERATED ALWAYS AS (translate(lower(descripcion), 'áéíóúüñ', 'aeiouun')) STORED,
    CONSTRAINT actividades_riesgo_codigo_armado CHECK (codigo = clase::text || ciiu || codigo_adicional)
);
CREATE INDEX IF NOT EXISTS actividades_riesgo_ciiu ON actividades_riesgo (ciiu);

INSERT INTO actividades_riesgo (codigo, clase, ciiu, codigo_adicional, descripcion) VALUES
-- @@DATOS@@
ON CONFLICT (codigo) DO UPDATE SET descripcion = EXCLUDED.descripcion
    WHERE actividades_riesgo.descripcion IS DISTINCT FROM EXCLUDED.descripcion;

-- 2. Hasta 15 códigos de 7 dígitos en el resumen de la empresa.
ALTER TABLE empresas ALTER COLUMN actividad_economica TYPE varchar(200);

-- 3. Las actividades de cada empresa pasan de CIIU (4 dígitos) a código ARL (7).
--    Se pasan solas las que tienen una sola fila en el decreto; las demás se
--    quitan y la empresa debe elegirlas de nuevo.
DO $$
BEGIN
    IF (SELECT character_maximum_length FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'empresa_actividades' AND column_name = 'codigo') = 4 THEN

        ALTER TABLE empresa_actividades ADD COLUMN codigo_arl char(7);

        UPDATE empresa_actividades ea
        SET codigo_arl = (SELECT ar.codigo FROM actividades_riesgo ar WHERE ar.ciiu = ea.codigo)
        WHERE (SELECT count(*) FROM actividades_riesgo ar WHERE ar.ciiu = ea.codigo) = 1;

        DELETE FROM empresa_actividades WHERE codigo_arl IS NULL;

        ALTER TABLE empresa_actividades DROP COLUMN codigo;   -- se lleva la llave primaria y la foránea al CIIU
        ALTER TABLE empresa_actividades RENAME COLUMN codigo_arl TO codigo;
        ALTER TABLE empresa_actividades ALTER COLUMN codigo SET NOT NULL;
        ALTER TABLE empresa_actividades ADD PRIMARY KEY (empresa_id, codigo);
        ALTER TABLE empresa_actividades ADD CONSTRAINT empresa_actividades_codigo_fkey
            FOREIGN KEY (codigo) REFERENCES actividades_riesgo (codigo);

        -- Si la principal se quitó, la primera que queda pasa a ser la principal.
        UPDATE empresa_actividades ea SET principal = true
        FROM (SELECT DISTINCT ON (empresa_id) empresa_id, codigo
              FROM empresa_actividades e2
              WHERE NOT EXISTS (SELECT 1 FROM empresa_actividades p WHERE p.empresa_id = e2.empresa_id AND p.principal)
              ORDER BY empresa_id, orden, codigo) primera
        WHERE ea.empresa_id = primera.empresa_id AND ea.codigo = primera.codigo;

        UPDATE empresas e SET actividad_economica = (
            SELECT string_agg(ea.codigo, ', ' ORDER BY ea.principal DESC, ea.orden)
            FROM empresa_actividades ea WHERE ea.empresa_id = e.id);
    END IF;
END $$;

-- 4. Actividad (y con ella la clase de riesgo) de cada colaborador.
--    Solo puede ser una actividad registrada en su propia empresa, y la
--    empresa no puede quitar una actividad que tenga colaboradores.
ALTER TABLE trabajadores ADD COLUMN IF NOT EXISTS actividad_codigo char(7);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'trabajadores_actividad_fkey') THEN
        ALTER TABLE trabajadores ADD CONSTRAINT trabajadores_actividad_fkey
            FOREIGN KEY (empresa_id, actividad_codigo) REFERENCES empresa_actividades (empresa_id, codigo);
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS trabajadores_actividad ON trabajadores (empresa_id, actividad_codigo);

-- Los colaboradores sin actividad quedan con la principal de su empresa.
UPDATE trabajadores t SET actividad_codigo = ea.codigo
FROM empresa_actividades ea
WHERE ea.empresa_id = t.empresa_id AND ea.principal AND t.actividad_codigo IS NULL;
