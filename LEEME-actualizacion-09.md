# Actualización 09 · Actividades del Decreto 768 de 2022 y clase de riesgo por colaborador

## Qué cambia
- **Empresa:** las actividades económicas se eligen de la tabla del Decreto 768 de 2022 (Anexo técnico, sección II). Cada una muestra Clase · CIIU · Código adicional · Código ARL (7 dígitos) · Descripción · Principal. La clase va en color: I–II verde, III amarillo, IV–V rojo. El buscador encuentra por CIIU (3110), por código ARL (3311001) o por palabras (muebles).
- **Colaboradores:** campo obligatorio "Actividad y clase de riesgo (ARL)", con las actividades de la empresa. Al crear, viene elegida la principal. La lista tiene la columna "Riesgo" y un filtro por clase.
- No se puede quitar de la empresa una actividad que tiene colaboradores asignados: la plataforma dice a quiénes hay que cambiar primero.
- La clase de riesgo de la empresa sigue escrita a mano (se revisa con el módulo de Evaluación inicial).

## Esta entrega también arregla el repositorio
La actualización 08 (logo) dejó en GitHub solo los archivos del logo y se perdió el resto de `app-overlay`. Este zip trae **todo**: lo de la 07, el logo de la 08 y lo nuevo.

## Cómo subirla sin perder archivos
1. Descomprima el zip en su computador.
2. En GitHub (pipetelecom/milegadosst) → **Add file → Upload files**.
3. Arrastre **las carpetas completas** `app-overlay`, `database` y `docs`, y los archivos sueltos (`LEEME*.md`, `instalar.sh`, `actualizar.sh`, `CLAUDE.md`). No suba archivos sueltos de adentro de las carpetas.
4. Antes de confirmar, revise que GitHub diga que va a subir unos 113 archivos (no 5 o 10).
5. En el servidor: `su - milegado -c /var/www/instalador/actualizar.sh`

## Qué hace la migración con los datos actuales
- La actividad se pasa sola cuando el CIIU tiene **una sola** fila en el decreto. Si tiene varias, se quita y hay que elegirla de nuevo, porque la clase depende del proceso real.
  - **Muebles:** 3120 pasa a 3312001 (clase III) y queda como principal. 3110 tiene tres filas (2311001, 2311002 y 3311001): hay que elegir la que corresponda.
  - **Telcom:** 6120 pasa a 3612001 (clase III) y queda como principal. 6110 tiene tres filas: hay que elegirla de nuevo.
- Los colaboradores quedan con la actividad principal de su empresa. Después se ajusta persona por persona (operativo, oficina, servicios generales…).

## Qué revisar después de aplicarla
1. Muebles → Editar: elegir la fila de 3110 que corresponde y guardar.
2. Telcom → Editar: elegir la fila de 6110 que corresponde y guardar.
3. Colaboradores: abrir uno, cambiar su actividad y guardar; revisar la columna Riesgo y el filtro.
4. Intentar quitar de la empresa una actividad que tenga colaboradores: debe salir el aviso con sus nombres.
5. Con el usuario de empresa (Ricardo), crear un colaborador: debe ver solo las actividades de Muebles.

## Notas sobre la tabla
- Fuente: https://safetya.co/normatividad/decreto-768-de-2022/ (texto del decreto).
- En la página hay 1.108 filas. Quedaron 1.104 porque se quitaron 4 repetidas con el mismo texto (1462001 aparecía tres veces y 1473201 y 2016101 dos veces cada una).
- Correcciones de forma: en 15 filas el CIIU venía como "4752 (ver ejemplo)" y se dejó solo el número. Los códigos "010" de 7730 (clase 2) y 2651 (clase 3) se tomaron como "10".
- La fila 1475202 (CIIU 4752, código 02, clase I) termina en "…pinturas," en la fuente. Conviene compararla con el PDF oficial.
