# Actividades económicas según el Decreto 768 de 2022 y clase de riesgo por colaborador

Fecha: 2026-12-02 · Decidido con Deisy Milena Valbuena

## Para qué
Cada colaborador debe tener la clase de riesgo (I a V) con la que está afiliado a la ARL. Esa clase sale de la tabla de clasificación de actividades económicas del Sistema General de Riesgos Laborales (Decreto 768 de 2022, Anexo técnico, sección II). Un operario y una persona de oficina de la misma empresa pueden tener clases distintas.

## Objetivos
- Las actividades de la empresa se eligen de la tabla del decreto, no del CIIU del DANE. Cada fila muestra: Clase · CIIU · Código adicional · Código ARL (7 dígitos) · Descripción · Principal.
- Cada colaborador tiene una "Actividad y clase de riesgo (ARL)", que se elige entre las actividades de su empresa. Por defecto viene la principal y se cambia según el trabajo de la persona.
- La lista de colaboradores muestra la clase y se puede filtrar por ella. La ficha muestra el código ARL y la descripción.

## Fuera de alcance
- La clase de riesgo de la empresa (`empresas.clase_riesgo`) sigue escrita a mano. Se decide con el módulo de Evaluación inicial.
- Centros de trabajo: no se registran.

## Anti-objetivos
- Clases o códigos escritos a mano que no existan en el decreto.
- Que un colaborador quede con una actividad de otra empresa, o con una que la empresa ya no tiene.

## Enfoques considerados
- **A (elegido):** catálogo del decreto como tabla propia; las actividades de la empresa y la del colaborador apuntan a sus filas. Garantiza que todo coincida con la norma.
- B: mantener el CIIU de 4 dígitos y agregar código adicional y clase al lado. Se descartó porque permite combinaciones que no existen.
- C: guardar solo la clase (I–V) en el colaborador. Se descartó porque no deja rastro de la actividad que la justifica.

## Diseño
**Datos**
- Tabla nueva `actividades_riesgo`: `codigo` char(7) PK (clase + CIIU + código adicional), `clase` 1–5, `ciiu` char(4), `codigo_adicional` char(2), `descripcion`, `busqueda` (minúsculas y sin tildes, generada). Se carga con la tabla completa del decreto, texto exacto, desde la página de Safetya (anexo técnico). El mismo par CIIU + código se repite en el decreto con clases distintas; la clave es el código de 7 dígitos.
- `empresa_actividades` pasa a referirse a `actividades_riesgo.codigo` (7 dígitos). Se mantiene una sola principal por empresa.
- `trabajadores.actividad_codigo` char(7), con llave foránea compuesta a `empresa_actividades (empresa_id, codigo)`: solo se puede asignar una actividad de la propia empresa. Al quitar una actividad de la empresa que tiene colaboradores asignados, la app lo impide y dice a quiénes hay que cambiar primero.
- Migración: las actividades actuales (Muebles 3110/3120, Telcom 6110/6120) se pasan solas cuando su CIIU tiene una sola fila en el decreto; si tiene varias, se quitan y la empresa queda con aviso para elegirlas de nuevo. A los colaboradores existentes se les asigna la principal si la hay.
- El catálogo `ciiu_actividades` (DANE) se conserva por ahora; deja de usarse en la pantalla.

**Pantallas**
- Empresa (ver y editar): tabla de actividades con las columnas de arriba; la clase lleva color (I–II verde, III amarillo, IV–V rojo). Buscador por código CIIU, código ARL o palabras, sin tildes; buscar "3110" muestra todas sus filas con su clase.
- Colaborador (formulario): campo obligatorio "Actividad y clase de riesgo (ARL)" con las actividades de la empresa, la principal preseleccionada. Si la empresa no tiene actividades, aviso con enlace a la ficha de la empresa.
- Colaboradores (lista): columna "Riesgo" (I–V) y filtro por clase.

## Queda a criterio de quien construye
- Nombres de componentes y rutas, siguiendo lo que ya existe (`ActividadesCiiu`, `CiiuController`).
- Cómo leer y convertir la tabla del decreto (se verifica el número de filas y que todo código tenga 7 dígitos y clase 1–5).
