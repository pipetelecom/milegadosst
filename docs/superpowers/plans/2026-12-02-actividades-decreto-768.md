# Actividades del Decreto 768 y clase de riesgo por colaborador · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Las actividades de la empresa salen de la tabla del Decreto 768 de 2022 (código ARL de 7 dígitos con su clase) y cada colaborador queda asignado a una de ellas.

**Architecture:** Catálogo `actividades_riesgo` en PostgreSQL cargado con la tabla oficial; `empresa_actividades` pasa a códigos de 7 dígitos; `trabajadores.actividad_codigo` con llave foránea compuesta a `empresa_actividades`. Las reglas viven en un SQL que se puede ejecutar varias veces, cargado por una migración de Laravel, igual que `ciiu.sql` y `accidentes_entrega1.sql`. Pantallas Inertia + React.

**Tech Stack:** Laravel 12 + Inertia + React/TypeScript + Tailwind, PostgreSQL 16.

**Spec:** `docs/superpowers/specs/2026-12-02-actividades-decreto-768-design.md`

## Global Constraints
- Se trabaja sobre el commit `f44b3c7` (anterior a la actualización 08, que dejó el repo incompleto) y se le suma lo de la 08 (logo). La entrega es un zip con `app-overlay/` **completo**, `database/` y `docs/`.
- El SQL nuevo se puede ejecutar varias veces sin duplicar ni fallar (`IF NOT EXISTS`, `ON CONFLICT`, bloques `DO`).
- Código ARL = clase (1 dígito) + CIIU (4) + código adicional (2). Clase entre 1 y 5.
- Texto de las descripciones idéntico al del decreto.
- `empresas.clase_riesgo` no cambia ni se calcula.
- En pantalla, las clases van en romanos (I–V). Colores: I–II verde, III amarillo, IV–V rojo.
- Pruebas SQL con el estilo de `database/pruebas.sql` (`pg_temp.comprobar`, `pg_temp.debe_fallar`) en PostgreSQL 16 local. En este entorno no hay `vendor/` ni `node_modules`: lo de PHP se revisa con `php -l` y lo de TSX leyéndolo, y la prueba final se hace en el servidor.

## Review Focus
- Guardar la empresa sin tocar las actividades, cuando hay colaboradores asignados: no debe fallar. Hoy `guardarActividades` borra y vuelve a crear todo, y eso choca con la llave foránea (Task 3).
- Quitar una actividad que tiene colaboradores asignados: error de validación con sus nombres, no un error 500 (Task 3).
- Un colaborador con `actividad_codigo` de otra empresa enviado a mano: se rechaza (Task 2 en la base, Task 4 en la validación).
- Empresa sin actividades al crear un colaborador: aviso y enlace a la empresa, y el formulario no se rompe (Task 4).
- Buscar "3110" debe devolver todas sus filas, y buscar "3311001" la exacta (Task 3).

---

### Task 1: Extraer la tabla del Decreto 768

**Files:**
- Create: `database/decreto768_actividades.tsv` (columnas `clase	ciiu	codigo	descripcion`, sin encabezado)
- Create: `database/scripts/tsv_a_sql.py` (genera los `INSERT` de la Task 2)

**Interfaces:**
- Produces: el TSV con una fila por código de 7 dígitos.

- [ ] **Step 1:** Abrir `https://safetya.co/normatividad/decreto-768-de-2022/` en el navegador integrado y leer el texto de la sección II del anexo técnico (`get_page_text`; si viene cortado, extraer la tabla con `javascript_tool` leyendo las celdas `td` de la tabla).
- [ ] **Step 2:** Guardar como TSV. Si un mismo código de 7 dígitos aparece varias veces con el mismo texto, dejar una sola fila. Si aparece con textos distintos, anotarlo para avisar a Milena y conservar la primera.
- [ ] **Step 3:** Verificar con un script: cada fila tiene clase `^[1-5]$`, CIIU `^[0-9]{4}$`, código `^[0-9]{2}$`; no hay códigos de 7 dígitos repetidos. Imprimir el total y el conteo por clase. Comparar el total con el que da la página.
- [ ] **Step 4:** Revisar a mano que estén las filas de 3110, 3120, 6110 y 6120, y de qué clases son.

### Task 2: Base de datos

**Files:**
- Create: `app-overlay/database/sql/actividades_riesgo.sql` (y una copia en `database/actividades_riesgo.sql`)
- Create: `app-overlay/database/migrations/2026_12_02_000005_actividades_decreto768.php` (mismo patrón que `000004`, con `$withinTransaction = false`)
- Create: `database/pruebas_decreto768.sql`

**Interfaces:**
- Produces: tabla `actividades_riesgo(codigo char(7) PK, clase smallint 1–5, ciiu char(4), codigo_adicional char(2), descripcion text, busqueda text generada)`. CHECK: `codigo = clase || ciiu || codigo_adicional`. `empresa_actividades.codigo` char(7) FK a `actividades_riesgo`. `trabajadores.actividad_codigo char(7) NULL`, `FOREIGN KEY (empresa_id, actividad_codigo) REFERENCES empresa_actividades (empresa_id, codigo)` (NO ACTION). Índice en `trabajadores (empresa_id, actividad_codigo)`.

- [ ] **Step 1: Pruebas que deben fallar** en `pruebas_decreto768.sql`, después de cargar schema → datos_base → ciiu → accidentes_entrega1 y una empresa con actividades `3110` (principal) y `3120` y dos trabajadores:
  - catálogo cargado: `count(*)` = total de la Task 1; `count(*) FILTER (WHERE codigo <> clase||ciiu||codigo_adicional) = 0`.
  - migración: si 3110 tiene una sola fila en el decreto, la empresa queda con ese código de 7 dígitos y `principal`; si tiene varias, la fila se borró. Los trabajadores quedan con la principal (o NULL si no quedó principal).
  - `debe_fallar`: asignar a un trabajador un código que no está en su empresa.
  - `debe_fallar`: borrar de `empresa_actividades` una actividad con trabajadores asignados.
  - `debe_fallar`: dos principales en la misma empresa (la regla de siempre).
  - Ejecutar el SQL dos veces seguidas no cambia los conteos.
- [ ] **Step 2:** `psql -f` sobre una base limpia y ver los FALLA.
- [ ] **Step 3: Escribir `actividades_riesgo.sql`:** tabla + `INSERT … ON CONFLICT DO NOTHING` generado desde el TSV. Migración de `empresa_actividades` dentro de un `DO` que solo corre si la columna `codigo` todavía es char(4): agregar `codigo_arl`, llenarlo cuando el CIIU tiene exactamente una fila en el decreto, borrar las filas sin equivalente, quitar PK/FK viejas, cambiar `codigo` y crear PK `(empresa_id, codigo)` y FK nuevas. Si la principal se borró y queda alguna actividad, la primera por `orden` pasa a ser la principal. Actualizar `empresas.actividad_economica` con los códigos nuevos. Después, la columna y la FK de `trabajadores`, y llenar `actividad_codigo` con la principal donde esté vacío.
- [ ] **Step 4:** Correr las pruebas (dos veces el SQL) y ver todo OK. Correr también `database/pruebas.sql`, ajustando las líneas 260–270 de CIIU a códigos de 7 dígitos.
- [ ] **Step 5:** Commit local.

### Task 3: Backend de empresa y buscador

**Files:**
- Create: `app-overlay/app/Models/ActividadRiesgo.php` (copia del patrón de `CiiuActividad`: tabla `actividades_riesgo`, llave string, sin timestamps, solo lectura; casts `clase` integer)
- Modify: `app-overlay/app/Models/Empresa.php` (`actividades()` → `ActividadRiesgo`)
- Modify: `app-overlay/app/Models/Trabajador.php` (`actividad(): BelongsTo` → `ActividadRiesgo`, `actividad_codigo`)
- Modify: `app-overlay/app/Http/Controllers/Milegado/CiiuController.php`
- Modify: `app-overlay/app/Http/Controllers/Milegado/EmpresaController.php`

**Interfaces:**
- Produces: `GET /ciiu?q=` (mismo nombre de ruta `ciiu.buscar`) devuelve `[{codigo, clase, ciiu, codigo_adicional, descripcion}]`, máx. 30, orden `ciiu, clase, codigo_adicional`. 1–4 dígitos → `ciiu LIKE q%`; 5–7 dígitos → `codigo LIKE q%`; texto → todas las palabras en `busqueda`.
- Produces: `datos()` de empresa: `actividades: [{codigo, clase, ciiu, codigo_adicional, descripcion, principal}]`.

- [ ] **Step 1:** Buscador como arriba.
- [ ] **Step 2:** Reglas: `actividades.*.codigo` → `exists:actividades_riesgo,codigo`; mensaje "El código :input no está en la tabla del Decreto 768."
- [ ] **Step 3:** `guardarActividades` sin borrar todo: calcular cuáles se quitan; si alguna tiene trabajadores (`Trabajador::withTrashed()` de la empresa con ese `actividad_codigo`), lanzar `ValidationException` en `actividades` con el texto "No se puede quitar {código} – {descripción corta}: la tienen asignada {nombres, máx. 5, "y N más"}. Cámbieles la actividad primero." Si no, `UPDATE principal=false` para todas, borrar las quitadas, y `upsert` de las demás con `principal` y `orden`.
- [ ] **Step 4:** `php -l` en los archivos tocados. Probar en SQL (psql) que el flujo de la Task 3 (quitar sin asignados, upsert con asignados) no viola la FK, simulando las mismas sentencias.
- [ ] **Step 5:** Commit local.

### Task 4: Colaboradores

**Files:**
- Modify: `app-overlay/app/Http/Controllers/Milegado/ColaboradorController.php`
- Modify: `app-overlay/resources/js/pages/milegado/colaboradores/formulario.tsx`
- Modify: `app-overlay/resources/js/pages/milegado/colaboradores/index.tsx`
- Create: `app-overlay/resources/js/milegado/components/ClaseRiesgo.tsx` (`<ClaseRiesgo clase={n} />` → insignia con el romano y el color; `romano(n: number): string`)

**Interfaces:**
- Consumes: `Empresa::actividades()`, `Trabajador::actividad()`.
- Produces: props `actividadesPorEmpresa: Record<number, {codigo, clase, descripcion, principal}[]>` para el formulario; en la lista, `clase` y `actividadCodigo` por fila; filtro `riesgo` (1–5) en la consulta.

- [ ] **Step 1:** Regla `actividad_codigo`: `required`, `Rule::exists('empresa_actividades','codigo')->where('empresa_id', $empresaId)`; mensaje "Elija una actividad registrada en la empresa." Nombre: "actividad y clase de riesgo (ARL)".
- [ ] **Step 2:** `crear`/`editar` envían las actividades de la(s) empresa(s) posibles (el equipo de Mi legado elige empresa; las actividades cambian con ella). `editar` incluye `actividad_codigo`.
- [ ] **Step 3:** Formulario: select "Actividad y clase de riesgo (ARL) *" junto a Cargo/Área, opción `"{romano} · {codigo} · {descripcion}"` (+ " (principal)"), preseleccionada la principal al crear o al cambiar de empresa. Si la empresa no tiene actividades: texto "La empresa no tiene actividades económicas registradas." y enlace a su ficha (solo para el equipo de Mi legado; para el usuario de empresa: "Pídale a Mi legado que las registre.").
- [ ] **Step 4:** Lista: columna "Riesgo" con `<ClaseRiesgo>` (guion si es NULL) y selector "Riesgo: Todos / I … V" que va en la query string.
- [ ] **Step 5:** `php -l`; revisión de tipos a ojo. Commit local.

### Task 5: Pantallas de empresa

**Files:**
- Modify: `app-overlay/resources/js/milegado/components/ActividadesCiiu.tsx` (renombrar a `ActividadesEmpresa.tsx` y actualizar el import en `EmpresaFormulario.tsx`)
- Modify: `app-overlay/resources/js/pages/milegado/empresas/ver.tsx:311-330`
- Modify: `app-overlay/resources/js/pages/milegado/empresas/editar.tsx` (tipo)

**Interfaces:**
- Consumes: respuesta de `/ciiu` (Task 3), `<ClaseRiesgo>` (Task 4).
- Produces: `ActividadEmpresa = {codigo, clase, ciiu, codigo_adicional, descripcion, principal}`.

- [ ] **Step 1:** Lista con encabezado de columnas Clase · CIIU · Cód. · Código ARL · Descripción · Principal · ✕, y resultados del buscador con clase, CIIU, código y código ARL. Placeholder "Busque por CIIU, código ARL o palabra: 3110, 3311001, muebles…". Pie: "Tabla del Decreto 768 de 2022 (Anexo técnico, sección II). La principal es la que más ingresos le genera a la empresa." Título: "Actividades económicas (Decreto 768 de 2022)".
- [ ] **Step 2:** `ver.tsx`: la misma tabla, de solo lectura. Si la empresa no tiene actividades, aviso "Elija de nuevo las actividades según el Decreto 768." con enlace a Editar (solo el equipo).
- [ ] **Step 3:** Revisar los imports y tipos de las tres pantallas. Commit local.

### Task 6: Entrega

**Files:**
- Create: `LEEME-actualizacion-09.md`
- Create: `milegadosst-actualizacion-09-decreto768.zip` con `app-overlay/` completo (f44b3c7 + logo 08 + cambios), `database/`, `docs/`, `LEEME*.md`, `instalar.sh`, `actualizar.sh`.

- [ ] **Step 1:** Armar el zip y comprobar que `app-overlay/` tenga todos los archivos de f44b3c7 más los nuevos (comparar listados).
- [ ] **Step 2:** LEEME: cómo subirlo **sin que se pierdan archivos** (subir la carpeta completa), qué hace la migración con Muebles y Telcom, qué revisar en pantalla.
- [ ] **Step 3:** Revisión final con un revisor nuevo sobre todo el cambio.
- [ ] **Step 4:** Actualizar `claude/avance-desarrollo.md` del proyecto.
