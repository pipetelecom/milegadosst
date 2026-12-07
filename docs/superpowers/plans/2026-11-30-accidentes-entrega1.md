# Accidentes laborales – Entrega 1 · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tickets de incidentes y accidentes con consecutivo, plazos con semáforo, reportes ARL/EPS/Ministerio por radicado, avisos en la campana, historial, comentarios y archivos.

**Architecture:** Las reglas viven en PostgreSQL (triggers ya existentes + una migración nueva). Laravel expone un controlador `AccidenteController` y un `ArchivoController` con autorización por Gates; React/Inertia muestra lista, registro y ficha. Los archivos van al disco privado vía `Storage`.

**Tech Stack:** Laravel 12 + Inertia + React/TypeScript + Tailwind 4, PostgreSQL 16.

**Spec:** `docs/superpowers/specs/2026-11-30-accidentes-entrega1-design.md`

## Global Constraints

- Textos de pantalla en español de Colombia, usted (como el resto de la app).
- Hora y fechas en `America/Bogota`. `ocurrido_en` llega del formulario como `YYYY-MM-DDTHH:mm` local.
- Máximo 10 MB por archivo; tipos: pdf, jpg, jpeg, png, webp, heic, doc, docx, xls, xlsx.
- Ruta de archivos: `empresas/{empresa_id}/eventos/{evento_id}/{uuid}.{ext}` en el disco `local` (privado).
- Nada se borra físicamente: tickets y archivos con `deleted_at`, `deleted_by` y motivo.
- Cada cambio va al historial (`evento_historial`, solo agregar).
- `database/schema.sql` y `app-overlay/database/sql/schema.sql` deben quedar idénticos.
- Verificación disponible: `database/pruebas.sql` en Postgres local (`psql -h /tmp/pgt -p 5544 -U postgres`), `php -l`, `tsc` con stubs en `/home/claude/tscheck`.

## Review Focus

1. Usuario de empresa con el módulo "accidentes" apagado → no ve menú; `/accidentes*` y descargas responden 403. (Task 2 test)
2. Usuario de empresa intenta abrir ticket o archivo de otra empresa por URL → 404. (Task 2, verificado en vivo en Task 4)
3. `ocurrido_en` en el futuro, o colaborador retirado / de otra empresa → error de validación en español. (Task 2)
4. Registrar reporte sin radicado o sin fecha EPS → mensaje claro, el estado no cambia. (Task 1 SQL + Task 2)
5. Cambiar tipo incidente ↔ accidente → rechazado con mensaje; leve → grave recalcula plazo Ministerio y crea alerta crítica. (Task 1)

---

### Task 1: Migración de base de datos y pruebas SQL

**Files:**
- Create: `app-overlay/database/migrations/2026_12_01_000004_accidentes_entrega1.php` (carga `database/sql/accidentes_entrega1.sql` con `DB::unprepared`)
- Create: `app-overlay/database/sql/accidentes_entrega1.sql` (idempotente: `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, `DROP TRIGGER IF EXISTS` + `CREATE TRIGGER`)
- Modify: `database/schema.sql` y `app-overlay/database/sql/schema.sql` (mismo contenido incorporado), `database/pruebas.sql`

**Interfaces:**
- Produces: columnas `eventos.jefe_inmediato_nombre varchar(150)`, `jefe_inmediato_telefono varchar(30)`, `radicado_eps varchar(50)`, `radicado_mintrabajo varchar(50)`, `motivo_borrado text`; `archivos.motivo_borrado text`. `furat_numero` = radicado ARL.
- Produces: alertas con `tipo` `reporte_arl_eps` (nivel `alta`, `vence_en = vence_reporte_arl_eps`) al crear un accidente y `nuevo_incidente` (nivel `media`, `vence_en = vence_investigacion`) al crear un incidente; `referencia_type='evento'`.

- [ ] **Step 1: Escribir las pruebas nuevas en `database/pruebas.sql`** (reemplazan la del FURAT adjunto)
  - `debe_fallar`: pasar a `reportado_arl_eps` con fechas pero sin `furat_numero` → "No avanza sin radicado ARL".
  - `debe_fallar`: con radicado ARL pero sin `reportado_eps_en` → "No avanza sin fecha EPS".
  - `comprobar`: con `furat_numero='2026-889123'`, `reportado_arl_en`, `reportado_eps_en` y **sin archivo** → estado `reportado_arl_eps`.
  - `debe_fallar`: incidente → `reportado_arl_eps` ("Un incidente no se reporta a la ARL").
  - `comprobar`: incidente → `en_investigacion` directo funciona.
  - `debe_fallar`: `UPDATE eventos SET tipo='accidente_leve'` sobre un incidente, y al revés.
  - `comprobar`: leve → grave deja `vence_reporte_mintrabajo` no nulo y crea alerta `reporte_mintrabajo` crítica.
  - `comprobar`: al crear un accidente existe 1 alerta abierta `reporte_arl_eps`; tras registrar el reporte queda `resuelta_en` no nulo.
  - `comprobar`: alerta crítica `reporte_mintrabajo` se resuelve al llenar `reportado_mintrabajo_en`.
  - `comprobar`: al crear un incidente existe 1 alerta `nuevo_incidente` nivel `media`.
  - Ajustar el conteo de `alertas_abiertas` del tablero (bloque "Tablero") al nuevo número esperado.

- [ ] **Step 2: Ejecutar y ver fallar**
  Run: recrear base de prueba y cargar `schema.sql` → `datos_base.sql` → `ciiu.sql` → `pruebas.sql`, `grep -c FALLA`.
  Expected: las pruebas nuevas en FALLA.

- [ ] **Step 3: Implementar el SQL**
  - `fn_eventos_transicion`: orden con un salto permitido `reportado → en_investigacion` solo si `tipo='incidente'`; `reportado_arl_eps` exige `tipo <> 'incidente'`, `reportado_arl_en`, `furat_numero` no vacío y `reportado_eps_en`; se quita la exigencia de archivo `furat`. Resto igual.
  - Trigger `BEFORE UPDATE OF tipo` que rechaza pasar entre `incidente` y cualquier `accidente_*` (mensaje: "Un incidente no se puede convertir en accidente (ni al revés). Bórrelo y regístrelo de nuevo.").
  - `fn_eventos_alertas_inicio()` `AFTER INSERT`: alertas de la Interfaz.
  - `fn_eventos_resolver_alertas()` `AFTER UPDATE`: si `reportado_arl_en` y `reportado_eps_en` dejan de ser nulos → resuelve `reporte_arl_eps` abiertas del evento; si `reportado_mintrabajo_en` deja de ser nulo → resuelve `reporte_mintrabajo`. `resuelta_por = nullif(current_setting('app.usuario_id', true), '')::bigint`.
  - Copiar el contenido al final de las secciones correspondientes de `schema.sql` (ambas copias) para instalaciones nuevas.

- [ ] **Step 4: Ejecutar pruebas**
  Expected: 0 FALLA. Además cargar la migración SQL sobre una base con el esquema anterior (`git show origin/main:database/schema.sql`) y comprobar que corre sin error dos veces seguidas.

- [ ] **Step 5: Commit** `feat(bd): reglas de accidentes entrega 1`

### Task 2: Backend Laravel

**Files:**
- Create: `app-overlay/app/Http/Controllers/Milegado/AccidenteController.php`
- Create: `app-overlay/app/Http/Controllers/Milegado/ArchivoController.php`
- Create: `app-overlay/app/Http/Controllers/Milegado/AlertaController.php`
- Create: `app-overlay/app/Support/Plazo.php`
- Modify: `app-overlay/app/Models/Evento.php`, `Archivo.php`, `EventoHistorial.php`, `Usuario.php`; `app-overlay/app/Providers/MilegadoServiceProvider.php`; `app-overlay/app/Http/Middleware/MilegadoContexto.php`; `app-overlay/routes/milegado.php`; `app-overlay/lang/es/validation.php` (atributos nuevos)

**Interfaces:**
- Produces `Usuario::permisoModulo(string $codigo): ?array` → `null` si el usuario es del equipo (todo permitido), `['habilitado'=>bool,'edicion'=>bool]` para usuario de empresa.
- Gates: `ver-accidentes` (equipo, o empresa con módulo `accidentes` habilitado), `editar-accidentes` (equipo, o empresa con `permite_edicion`). Colaborador: siempre falso.
- `Plazo::estado(?Carbon $vence, ?Carbon $cumplido): 'cumplido'|'vencido'|'hoy'|'pronto'|'ok'|null` – `pronto` = vence el siguiente día hábil (consulta `fn_sumar_dias_habiles(current_date,1)`).
- `Evento::registrarHistorial(string $accion, array $detalle = []): void` → inserta en `evento_historial` con `auth()->id()`.
- Rutas (grupo `auth`, `SoloTipo:administrador,gestor,empresa`, `can:ver-accidentes`):
  - `GET /accidentes` `accidentes.index` (filtros `empresa`, `estado`, `tipo`, `vencidos`, `q`)
  - `GET /accidentes/registrar` `accidentes.crear`; `POST /accidentes` `accidentes.guardar`
  - `GET /accidentes/{evento}` `accidentes.ver`
  - `PUT /accidentes/{evento}` `accidentes.actualizar` (`can:editar-accidentes`)
  - `POST /accidentes/{evento}/reporte` `accidentes.reporte` (`can:editar-accidentes`)
  - `POST /accidentes/{evento}/comentarios` `accidentes.comentar`
  - `DELETE /accidentes/{evento}` `accidentes.borrar` (`can:borrar`, pide `motivo`)
  - `POST /accidentes/{evento}/archivos` `accidentes.archivos.subir`
  - `GET /archivos/{archivo}` `archivos.descargar`; `DELETE /archivos/{archivo}` `archivos.borrar` (`can:borrar`, `motivo`)
  - `GET /avisos` `avisos.index` (JSON para la campana: 30 abiertas, crítica → alta → media → baja, luego `vence_en`); `PATCH /avisos/{alerta}/visto` `avisos.visto` (solo tipo `nuevo_incidente`)
- Páginas Inertia: `milegado/accidentes/index`, `milegado/accidentes/registrar`, `milegado/accidentes/ver`. Props de `ver`: `evento` (datos + `tipoLegible`, `estadoLegible`, `plazos: {arlEps, mintrabajo, investigacion}` con `{vence, cumplido, estado}`), `archivos[]`, `historial[]` (con `usuario`), `puedeEditar`, `puedeBorrar`, `categoriasArchivo`.
- Compartido: `milegado.accidentesAbiertos` (int, tickets no cerrados visibles al usuario) para el contador del menú.

- [ ] **Step 1: Validaciones de `guardar`**: `empresa_id` (requerido si equipo), `trabajador_id` exists en `trabajadores` con `empresa_id` igual y `activo=true`, `tipo` in TIPOS, `ocurrido_en` date `before_or_equal:now` (Bogotá), `lugar` max 250, `descripcion` requerido, `jefe_inmediato_nombre` requerido max 150, `jefe_inmediato_telefono` max 30, opcionales de lesión, `dias_incapacidad` integer ≥0, `testigos` array max 10 con `nombre` requerido, `archivos.*` file max 10240 mimes de la constante. Mensajes en español.
- [ ] **Step 2: Implementar `AccidenteController`** según las rutas. `actualizar` registra `dato_editado` con `{campo: [antes, después]}` solo de campos que cambiaron; captura `QueryException` de triggers y la devuelve como error de formulario con el mensaje de PostgreSQL (sin el prefijo SQLSTATE). `reporte` valida `reportado_arl_en`, `furat_numero` (requeridos), `reportado_eps_en` (requerido), `radicado_eps`, y si es grave/mortal `reportado_mintrabajo_en` (opcional en este paso) y `radicado_mintrabajo`; archivos opcionales con categoría; actualiza y cambia estado a `reportado_arl_eps` en una transacción. El reporte al Ministerio también se puede registrar después desde la ficha sin cambiar estado.
- [ ] **Step 3: `ArchivoController`**: guarda con `Storage::disk('local')->putFileAs`, calcula `hash_sha256` y tamaño, historial `archivo_subido` / `archivo_borrado`. Descarga con `Storage::download` tras cargar el archivo con el scope de empresa (404 si no es suyo) y comprobar `ver-accidentes`.
- [ ] **Step 4: Menú, campana y contador**: `MilegadoContexto` comparte `accidentesAbiertos`; `AlertaController` como en Interfaces.
- [ ] **Step 5: Verificar** `php -l` en todos los archivos tocados; `php artisan route:list` no disponible aquí → revisar a mano que cada `Inertia::render` apunta a una página de Task 3.
- [ ] **Step 6: Commit** `feat: backend de accidentes entrega 1`

### Task 3: Pantallas React

**Files:**
- Create: `app-overlay/resources/js/pages/milegado/accidentes/index.tsx`, `registrar.tsx`, `ver.tsx`
- Create: `app-overlay/resources/js/milegado/components/Semaforo.tsx` (`{estado: 'cumplido'|'vencido'|'hoy'|'pronto'|'ok', vence: string|null, etiqueta: string}`), `ReporteArlForm.tsx`, `SubirArchivo.tsx`, `CampanaAvisos.tsx`
- Modify: `app-overlay/resources/js/milegado/layouts/AppLayout.tsx` (ítem Accidentes con `href: '/accidentes'`, sin `proximamente`, contador `accidentesAbiertos`; campana abre `CampanaAvisos`), `app-overlay/resources/js/milegado/types.ts` (`accidentesAbiertos: number`)

- [ ] **Step 1: Lista** con filtros (empresa solo para equipo), tarjetas en celular y tabla en escritorio como `colaboradores/index.tsx`, semáforo del plazo más cercano pendiente, paginación.
- [ ] **Step 2: Registrar**: empresa → colaboradores activos de esa empresa (prop `colaboradores` agrupada por empresa), testigos con agregar/quitar, archivos múltiples, ayuda por tipo; Enter no envía el formulario desde campos de testigos.
- [ ] **Step 3: Ficha**: encabezado, plazos con `Semaforo`, botón "Registrar reporte" (abre `ReporteArlForm`; no aparece en incidentes ni si `!puedeEditar`), botón "Registrar reporte al Ministerio" si grave/mortal y falta, datos con "Editar" en línea, archivos con descarga y borrar (solo Administrador, pide motivo), historial + caja de comentario, "Borrar ticket" (solo Administrador, motivo).
- [ ] **Step 4: Campana**: al abrir pide `/avisos`, lista con nivel en color, vence, enlace al ticket; "Marcar como visto" solo en `nuevo_incidente`.
- [ ] **Step 5: Verificar** `tsc` con los stubs: 0 errores.
- [ ] **Step 6: Commit** `feat: pantallas de accidentes entrega 1`

### Task 4: Paquete, despliegue y prueba en vivo

- [ ] **Step 1:** zip con `git diff --name-only --diff-filter=AM origin/main HEAD` (excluyendo `docs/`) → `/home/claude/actualizacion-06-accidentes.zip`; enviar con instrucciones (subir `app-overlay` y `database`, correr `actualizar.sh`). Comprobar que `actualizar.sh` crea `storage/app/private` con permisos de `milegado` (ya existe en Laravel; no requiere cambio).
- [ ] **Step 2:** Tras aplicarlo, en el navegador como Administrador: registrar un accidente leve (Muebles, Carlos Pérez), ver semáforo y aviso; registrar reporte sin radicado (error) y con radicado (avanza, aviso resuelto); subir y descargar un archivo; comentar; cambiar leve → grave (alerta crítica); intentar incidente → accidente (rechazado). Registrar un incidente en Telcom.
- [ ] **Step 3:** Como Ricardo (si Milena vuelve a entrar con él): ve solo tickets de Muebles; URL de un ticket de Telcom → 404; sin "Puede editar" no ve "Registrar reporte". Con el módulo apagado: sin menú y 403.
- [ ] **Step 4:** Actualizar `claude/avance-desarrollo.md` en el proyecto.
