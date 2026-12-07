# Evaluación inicial – Entrega 1 · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Evaluación inicial de Estándares Mínimos (Res. 0312) por empresa: datos congelados, aplicabilidad 7/21/60, calificación ítem por ítem con plan de acción, puntaje idéntico al Excel F-HSEQ-120, finalización e informe imprimible.

**Architecture:** Reglas y cálculo en PostgreSQL sobre las tablas existentes (`estandares`, `autoevaluaciones`, `autoevaluacion_items`) más una migración aditiva. Laravel `EvaluacionController` con Gates por módulo `diagnostico`; React/Inertia: lista, nueva/datos, calificación e informe.

**Tech Stack:** Laravel 12 + Inertia + React/TS + Tailwind 4, PostgreSQL 16.

**Spec:** `claude/evaluacion-inicial-entrega1-diseno.md` (proyecto) · resumen en `docs/superpowers/specs/2026-12-04-evaluacion-inicial-entrega1-design.md`

## Global Constraints

- Todo en español; hora y fechas America/Bogota; `$dateFormat = 'Y-m-d H:i:sP'` en modelos nuevos.
- Migraciones solo aditivas e idempotentes (`IF NOT EXISTS`, `CREATE OR REPLACE`); `database/schema.sql` y `app-overlay/database/sql/schema.sql` idénticos.
- Módulo `diagnostico` (tabla `modulos`). Menú: "Evaluación inicial" → `/evaluaciones`.
- Puntaje con 2 decimales; nivel: `< 60` crítico, `60 ≤ x ≤ 85` moderadamente aceptable, `> 85` aceptable.
- Textos de Milena (criterio, modo de verificación, textos fijos, criterios por nivel) se cargan de `estandares_0312.json` cuando llegue; mientras tanto las columnas existen y la pantalla oculta lo vacío.
- La entrega va como zip con el repositorio completo (`app-overlay/` y `database/`).

## Review Focus

1. Usuario de empresa abre por URL una evaluación en curso o de otra empresa → 404; intenta calificar → 403.
2. Dos personas del equipo crean una evaluación para la misma empresa a la vez → solo una en curso (índice único), la otra recibe mensaje.
3. Cambiar trabajadores/clase con ítems ya calificados que dejan de aplicar → aviso con la cantidad antes de guardar; los que siguen aplicando conservan su calificación.
4. Finalizar con un "No cumple" sin actividades o un "No aplica" sin justificación → lista de ítems pendientes, no finaliza.
5. Informe impreso: tablas no se cortan a la mitad de una fila; marca BORRADOR solo en curso.

---

### Task 1: Base de datos

**Files:** Create `app-overlay/database/sql/evaluacion_inicial.sql`, `app-overlay/database/migrations/2026_12_07_000006_evaluacion_inicial.php`; Modify `database/schema.sql` (+ copia), `database/pruebas.sql`.

**Interfaces (Produces):**
- `estandares`: `criterio text`, `modo_verificacion text`.
- `autoevaluaciones`: `tipo varchar(10) DEFAULT 'inicial' CHECK IN ('inicial','anual')`, `numero_trabajadores int`, `clase_riesgo smallint CHECK 1..5`, `datos_generales jsonb DEFAULT '{}'`, `lugar varchar(200)`, `evaluador varchar(150)`, `finalizada_en timestamptz`, `finalizada_por bigint`.
- `autoevaluacion_items`: `por_tamano boolean DEFAULT false`, `plan_actividades text`, `plan_responsable varchar(150)`, `plan_fecha date`, `plan_recursos text`, `plan_fundamentos text`.
- Índice único parcial `autoevaluaciones (empresa_id) WHERE estado = 'borrador'`.
- `fn_iniciar_autoevaluacion(p_empresa bigint, p_usuario bigint, p_fecha date, p_trabajadores int, p_clase smallint) RETURNS bigint` (la de 3 parámetros sigue funcionando y llama a esta con los datos de la ficha).
- `fn_evaluacion_recalcular(p_id bigint, p_trabajadores int, p_clase smallint) RETURNS int` → número de calificaciones descartadas.
- Ítems por tamaño: `calificacion='no_aplica'`, `por_tamano=true`, puntaje = valor; no editables (trigger).
- Finalizar exige: sin `sin_calificar`, todo `no_cumple` con `plan_actividades` no vacío; al finalizar llena `finalizada_en` y copia `clase_riesgo` a `empresas.clase_riesgo`.

- [ ] **Step 1: Pruebas en `database/pruebas.sql`** (bloque "Evaluación inicial") con los casos del spec: 7 todo no cumple = 87,5; 7 todo cumple = 100; 7 solo 4.1.2 no cumple = 96; 21 todo no cumple = 62,25; 21 cumple solo 1.1.1, 1.1.4, 2.4.1, 5.1.1 = 70,25; 60 todo no cumple = 0 crítico; 60 cumple solo planear = 25; segunda evaluación en curso de la misma empresa falla; ítem por tamaño no se puede calificar; finalizar con no_cumple sin actividades falla; recalcular 7→21 conserva calificaciones de los 7 y devuelve 0 descartadas; 21→7 devuelve las descartadas; finalizar copia clase a la empresa; límites del nivel (función `fn_valoracion(numeric)` con 59.99/60/85/85.01).
- [ ] **Step 2:** correr y ver FALLA.
- [ ] **Step 3:** implementar SQL y migración; añadir al final de `schema.sql` (ambas copias).
- [ ] **Step 4:** correr: 0 FALLA; migración dos veces sobre el esquema de origin/main sin error.
- [ ] **Step 5:** commit.

### Task 2: Backend

**Files:** Create `app/Http/Controllers/Milegado/EvaluacionController.php`, `app/Models/Estandar.php`; Modify `app/Models/Autoevaluacion.php`, `AutoevaluacionItem.php`, `MilegadoServiceProvider.php` (Gates `ver-evaluaciones`, `gestionar-evaluaciones`), `routes/milegado.php`.

**Interfaces:**
- Gates: `ver-evaluaciones` = `permisoModulo('diagnostico')['habilitado'] ?? true`; `gestionar-evaluaciones` = equipo.
- Rutas (`can:ver-evaluaciones`): `GET /evaluaciones` (index, `?empresa=` para equipo), `GET /evaluaciones/{autoevaluacion}` (ver), `GET /evaluaciones/{autoevaluacion}/informe`; (`can:gestionar-evaluaciones`): `GET /evaluaciones/nueva?empresa=`, `POST /evaluaciones`, `PUT /evaluaciones/{a}/datos` (con `confirmar_descarte`), `PUT /evaluaciones/{a}/items/{item}`, `POST /evaluaciones/{a}/finalizar`, `DELETE /evaluaciones/{a}` (solo borrador).
- Usuario de empresa: consultas con `estado <> 'borrador'`; en curso → 404.
- Sugerencias al crear: trabajadores = colaboradores activos; clase = `empresas.clase_riesgo`, y se muestra el conteo de colaboradores por clase (de `trabajadores.actividad_codigo` → `actividades_riesgo.clase`).
- `PUT items`: JSON `{calificacion, observacion, justificacion_no_aplica, plan_*}`; responde Inertia back con flash; errores de triggers → error de formulario (como `AccidenteController::ejecutar`).

- [ ] Steps: validaciones; controlador; `php -l`; commit.

### Task 3: Pantallas

**Files:** Create `resources/js/pages/milegado/evaluaciones/index.tsx`, `nueva.tsx`, `ver.tsx`, `informe.tsx`, `resources/js/milegado/components/BarrasPuntaje.tsx`; Modify `AppLayout.tsx` (ítem "Evaluación inicial").

- [ ] Steps: lista; paso 1 datos (con aviso de grupo 7/21/60 y artículo en vivo); calificación por ciclo/estándar con botones, guardado por ítem, barra fija de puntaje y pendientes, filtro "ocultar no aplica por tamaño"; finalizar con lista de faltantes; informe con `@media print`; `tsc` 0 errores; commit.

### Task 4: Paquete y prueba en vivo

- [ ] zip completo; instrucciones; prueba en vivo con Muebles y Telcom (casos del spec), vista de Ricardo; actualizar `claude/avance-desarrollo.md`.
