# Evaluación inicial de Estándares Mínimos – Entrega 1 (diseño)

Copia del documento aprobado el 2026-12-04, guardado en el proyecto como
`claude/evaluacion-inicial-entrega1-diseno.md`. Ese documento es la fuente;
aquí se resume lo que el plan necesita.

- Evaluación inicial por empresa con datos generales congelados (copia de la ficha), número de trabajadores (por defecto los colaboradores activos, editable) y clase de riesgo (sugerida, editable; al finalizar se guarda en la ficha).
- Regla de aplicabilidad (Excel C25): clase IV–V o más de 50 trabajadores → 60 (art. 16); 11–50 y clase I–III → 21 (art. 9); 10 o menos y clase I–III → 7 (art. 3).
- Ítems que no aplican por tamaño/riesgo: grises, puntaje máximo, no calificables.
- Ítems que aplican: Cumple totalmente / No cumple / No aplica; evidencias/observaciones; No aplica exige justificación; No cumple exige actividades del plan de acción para finalizar (responsable, fecha, recursos, fundamentos opcionales).
- Puntaje: Cumple → valor; No aplica justificado → valor; No cumple → 0; no aplica por tamaño → valor. Nivel (art. 28): < 60 crítico, 60–85 moderadamente aceptable, > 85 aceptable.
- Casos de prueba: 7 todo cumple 100; 7 todo no cumple 87,5; 7 solo 4.1.2 no cumple 96; 21 todo no cumple 62,25; 21 cumple solo 1.1.1, 1.1.4, 2.4.1, 5.1.1 → 70,25; 60 todo no cumple 0; 60 cumple solo Planear 25; límites 59,99/60/85/85,01.
- Si cambian trabajadores o clase mientras está en curso: se recalcula; se conservan calificaciones de ítems que siguen aplicando; se descartan (con aviso) las de ítems que dejan de aplicar.
- Una sola evaluación en curso por empresa; finalizada de solo lectura; la en curso se puede borrar (solo equipo); la finalizada no.
- Informe `/evaluaciones/{id}/informe` para imprimir: encabezado con logo y F-HSEQ-120, datos generales, clasificación, resultado y acción según nivel, barras por ciclo y por estándar con tabla, tabla de valores de los 60 ítems, brechas con plan de acción, firmas con nota legal. Marca BORRADOR mientras está en curso.
- Permisos: equipo crea/califica/finaliza/borra en curso; usuario de empresa (módulo habilitado) ve solo finalizadas y su informe; colaborador nada.
- Textos de Milena (criterio, modo de verificación, objetivo/alcance/criterio de la hoja "Información inicial", criterios por nivel) vienen de `estandares_0312.json` / Excel F-HSEQ-120 V2.
- Por confirmar con Milena: puntaje de empresas pequeñas (por defecto igual que el Excel).
