# Módulo de Accidentes laborales – Entrega 1 (reporte, plazos y avisos)

Fecha: 2026-11-30 · Aprobación pendiente de Milena / pipetelecom.

## 1. Para qué es

Cuando a un trabajador de un cliente le pasa un accidente o un incidente, Milena tiene 2 días hábiles para reportarlo a la ARL y a la EPS (y al Ministerio de Trabajo si es grave o mortal). Hoy se entera por una llamada del jefe inmediato y lleva el control por fuera. El módulo convierte cada evento en un **ticket** con número propio, plazos calculados, avisos y un historial que no se puede borrar, para que ningún plazo legal se pase y quede evidencia de todo.

Se construye en dos entregas (decisión de Milena, opción B):
- **Entrega 1 (este documento):** registrar el evento, numeración, plazos con semáforo, reportes a ARL/EPS/Ministerio, avisos, historial, comentarios y archivos, lista de tickets.
- **Entrega 2:** investigación (equipo, espina de pescado 6M, conclusiones), plan de acción, seguimiento con evidencias, carta de cierre de la ARL y cierre.

## 2. Cómo trabaja Milena hoy (audio del 2026-11-30)

1. El colaborador le avisa al jefe inmediato; el jefe llama a Milena.
2. Milena reporta en la plataforma web de la ARL con el usuario del empleador (rara vez: FURAT manual enviado por correo). La ARL genera el reporte / radicado.
3. Milena llama al colaborador, se presenta y toma los datos del accidente.
4. Investiga con un integrante del COPASST o el vigía y con el gerente (retroalimentación y firma). *(Entrega 2)*
5. El vigía o responsable SST de la empresa ejecuta las acciones y le reporta a Milena; si no hay, lo hace ella. *(Entrega 2)*
6. Con acciones cumplidas y sin más atención médica, pide por correo a la ARL la carta de cierre. **La carta es obligatoria para cerrar un accidente.** *(Entrega 2)*

## 3. Objetivos, no objetivos y lo que lo haría fracasar

**Objetivos de la entrega 1**
- Registrar un evento en menos de 2 minutos, desde celular o computador.
- Que Milena vea de inmediato cada evento nuevo y cuánto le queda a cada plazo.
- Que el reporte a la ARL quede registrado con su número de radicado, fecha y (opcional) el PDF.
- Historial completo: quién hizo qué y cuándo.

**No objetivos (entrega 1)**
- Investigación, plan de acción, seguimiento, carta de cierre, cierre (entrega 2).
- Enviar el reporte a la ARL desde la plataforma (cada ARL tiene su portal; no hay integración).
- Correos y WhatsApp: solo avisos dentro de la plataforma (campana). Correo cuando haya una cuenta SMTP.
- Acceso de los colaboradores al módulo.

**Lo que lo haría fracasar aunque funcione**
- Que una empresa vea tickets de otra.
- Que se pueda alterar o borrar el historial, o cambiar un consecutivo.
- Plazos mal calculados (sin festivos o con la hora mal tomada).
- Exigir el FURAT como archivo para avanzar: Milena casi nunca lo tiene.

## 4. Enfoques considerados

- **A. Todo el módulo en una entrega.** Más tiempo sin poder usarlo. Descartado.
- **B. Dos entregas (elegido).** Los plazos legales corren desde el primer día; la entrega 1 ya sirve para controlarlos y lo aprendido mejora la entrega 2.

## 5. Quién puede hacer qué

| Acción | Administrador | Gestor | Usuario de empresa | Colaborador |
|---|---|---|---|---|
| Ver tickets | Todas las empresas | Todas | Solo su empresa, si el módulo "Accidentes laborales" está activo | No |
| Registrar evento | Sí | Sí | Sí (módulo activo) | No |
| Editar datos del evento | Sí | Sí | Solo si el módulo tiene "Puede editar" | No |
| Registrar reportes ARL/EPS/Ministerio | Sí | Sí | Solo con "Puede editar" | No |
| Comentar y subir archivos | Sí | Sí | Sí | No |
| Borrar un ticket o archivo | Sí (borrado lógico, con motivo) | No | No | No |

*Decisión de Claude:* usar el mismo interruptor "Puede editar" que ya tiene cada módulo, en lugar de inventar un permiso nuevo.

Si el módulo no está activo para la empresa, su usuario no ve el menú y las rutas responden 403.

## 6. Tipos y caminos del ticket

Tipos: **incidente**, **accidente leve**, **accidente grave**, **accidente mortal**.

- Accidente: `Reportado → Reportado a ARL/EPS → (entrega 2: En investigación → Plan de acción → En seguimiento → Carta de cierre ARL → Cerrado)`.
- Incidente: no se reporta a la ARL. `Reportado → (entrega 2: En investigación → …→ Cerrado)` sin carta de cierre. *(Propuesta de Claude aceptada en conversación.)*

En la entrega 1 solo se usa el paso **Reportado → Reportado a ARL/EPS**.

**Para pasar a "Reportado a ARL/EPS" (accidentes):**
- Fecha y hora del reporte a la ARL y **número de radicado** (obligatorios).
- Fecha del reporte a la EPS (obligatoria); radicado EPS opcional.
- Archivo del reporte (PDF de la ARL o FURAT manual): opcional.
- Si es grave o mortal: además, fecha del reporte al Ministerio de Trabajo (radicado y archivo opcionales). *(Hoy la base pide esto antes de la investigación; se mantiene así y el formulario lo pide en el mismo paso si ya se tiene.)*

**Cambio de tipo:** se permite entre los tipos de accidente (leve ↔ grave ↔ mortal); los plazos y la alerta crítica se recalculan solos. Entre incidente y accidente **no** se permite, porque cambia el prefijo del consecutivo; para eso el Administrador borra el ticket (con motivo) y se registra de nuevo. *(Decisión de Claude.)*

## 7. Pantallas

### 7.1 Lista de tickets (`/accidentes`)
```
Accidentes e incidentes                         [+ Registrar evento]
[Empresa ▾] [Estado ▾] [Tipo ▾] [Solo con plazos vencidos ☐]  [Buscar…]

AT-2026-003  Accidente leve   Carlos Andrés Pérez · Muebles   Reportado
             ● ARL/EPS vence hoy 30 nov                         hace 3 h
IN-2026-001  Incidente        Wilson Castañeda · Telcom       Reportado
             ● Investigación vence 15 dic
```
- Orden: primero los que tienen un plazo más cercano o vencido.
- Semáforo por plazo pendiente: **rojo** vencido, **amarillo** vence hoy o el siguiente día hábil, **verde** más tiempo, **gris** ya cumplido.
- La empresa no ve el filtro de empresa.
- Contador de tickets abiertos junto a "Accidentes" en el menú.

### 7.2 Registrar evento (`/accidentes/registrar`)
Campos:
- Empresa (solo equipo Mi legado) → Colaborador afectado (de la lista de esa empresa, solo activos; buscable).
- Tipo de evento (con una línea de ayuda por tipo).
- Fecha y hora en que ocurrió (no futura; zona America/Bogota).
- Lugar, descripción de lo que pasó.
- Jefe inmediato que reportó: nombre y teléfono.
- Opcionales: parte del cuerpo, tipo de lesión, agente, mecanismo, días de incapacidad, testigos (nombre, documento, teléfono, versión; 0 a n).
- Fotos o archivos iniciales (opcional).

Al guardar: la base asigna el consecutivo y los plazos, se crea el historial "creado" y se generan los avisos (sección 8). Se abre la ficha del ticket.

### 7.3 Ficha del ticket (`/accidentes/{id}`)
```
AT-2026-003 · Accidente leve                          [Reportado]
Carlos Andrés Pérez Rincón · Operario de corte · Ejemplo Empresa Muebles SAS
Ocurrió: 30 nov 2026 08:40 · Taller de corte

PLAZOS
● Reporte ARL/EPS     vence 2 dic   (quedan 2 días hábiles)   [Registrar reporte]
● Investigación       vence 15 dic
● Ministerio          — (solo grave o mortal)

DATOS DEL EVENTO        [Editar]
…descripción, lesión, testigos, jefe inmediato…

ARCHIVOS               [Subir archivo]
foto_mano.jpg · Foto · Ricardo Fonseca · 30 nov 10:20

HISTORIAL Y COMENTARIOS
30 nov 10:15  Ricardo Fonseca   registró el evento
30 nov 15:40  Milena Valbuena   registró reporte ARL (radicado 2026-889123) y EPS
30 nov 15:41  Milena Valbuena   comentó: "Ya hablé con Carlos, va a urgencias"
[Escribir comentario…]                                       [Comentar]
```
- "Registrar reporte" abre un formulario con los campos de la sección 6 y, al guardar, cambia el estado a "Reportado a ARL/EPS".
- El historial muestra todo: creación, cambios de estado, datos editados (qué campo cambió), archivos subidos o borrados, comentarios. Solo se agregan filas.

## 8. Avisos (campana)

Se usan la tabla `alertas` y la campana existente.
| Cuándo | Aviso | Nivel | Se resuelve cuando |
|---|---|---|---|
| Se registra un accidente | "Reportar AT-… a ARL y EPS" con vencimiento | alta | Se registra el reporte ARL/EPS |
| Se registra un incidente | "Nuevo incidente IN-…: programar investigación" | media | Entrega 2 (al iniciar la investigación); en la entrega 1 se puede marcar como visto |
| Accidente grave o mortal | Ya existe en la base: alerta crítica Ministerio | crítica | Se registra el reporte al Ministerio |

- Los avisos de una empresa los ven el equipo de Mi legado y los usuarios de esa empresa.
- La campana lista los avisos abiertos, más urgentes primero, y cada uno lleva a su ticket.
- No hace falta tarea programada: el semáforo se calcula al mostrar.

## 9. Cambios en la base de datos (migración nueva)

- `eventos`: agregar `jefe_inmediato_nombre varchar(150)`, `jefe_inmediato_telefono varchar(30)`, `radicado_eps varchar(50)`, `radicado_mintrabajo varchar(50)`, `motivo_borrado text`. `furat_numero` pasa a significar "radicado ARL" (se muestra así; no se renombra la columna).
- `fn_eventos_transicion`:
  - Paso a `reportado_arl_eps`: exige `reportado_arl_en`, `furat_numero` (radicado) y `reportado_eps_en`; **ya no exige archivo FURAT**. Solo para accidentes; un incidente no puede entrar a ese estado.
  - Incidente: puede pasar de `reportado` a `en_investigacion` directamente (se usa en la entrega 2).
- Regla: no se puede cambiar `tipo` entre incidente y accidente (trigger).
- Avisos: trigger al crear el evento (sección 8) y resolución automática cuando se llenan las fechas de reporte.
- Actualizar `database/schema.sql` (y su copia en `app-overlay/database/sql/`) y `database/pruebas.sql` con pruebas nuevas de todo lo anterior.

## 10. Archivos

- Disco privado de Laravel (`storage/app/private`), ruta `empresas/{empresa_id}/eventos/{evento_id}/{uuid}.{ext}`. Todo pasa por `Storage`, para cambiar a S3/Garage después solo con `.env`.
- Tipos permitidos: PDF, JPG, PNG, WEBP, HEIC, DOC/DOCX, XLS/XLSX. Máximo 10 MB por archivo.
- Se guardan tamaño y SHA-256 (tabla `archivos`, `adjuntable_type = 'evento'`).
- Descarga solo por una ruta que valida que el usuario puede ver ese ticket. Nunca enlaces públicos.
- Categorías: foto, reporte_arl (o furat), reporte_eps, reporte_mintrabajo, incapacidad, otro.

## 11. Lo que se deja al constructor

- Componentes visuales exactos, siguiendo `referencia-estetica.md` y lo ya construido (tarjetas, `Campo`, `Insignia`).
- Paginación (25 por página, igual que colaboradores) y búsqueda sin tildes (igual que colaboradores).
- Textos de ayuda por tipo de evento.
- Pruebas: SQL en `database/pruebas.sql`; PHP con `php -l` y TypeScript con el chequeo de tipos usado hasta ahora; prueba en vivo con las empresas de ejemplo.

## 12. Decisiones de Claude para revisar

1. Usuario de empresa registra reportes y edita datos solo si el módulo tiene "Puede editar".
2. No se cambia de incidente a accidente; se borra y se registra de nuevo.
3. Plazo de investigación: 15 días calendario (como está en la base, Res. 1401 de 2007).
4. Avisos solo en la campana hasta tener cuenta de correo.
5. Archivos en el disco del servidor por ahora, máximo 10 MB.
