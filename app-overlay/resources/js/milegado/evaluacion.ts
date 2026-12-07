import type { ColorInsignia } from './components/Insignia';

export const COLOR_NIVEL: Record<string, ColorInsignia> = {
    critico: 'rojo',
    moderadamente_aceptable: 'amarillo',
    aceptable: 'verde',
};

/** Grupo de estándares según trabajadores y clase de riesgo (Res. 0312; igual que la base). */
export function grupoEstandares(trabajadores: number, clase: number): 7 | 21 | 60 {
    if (clase <= 3 && trabajadores <= 10) return 7;
    if (clase <= 3 && trabajadores <= 50) return 21;
    return 60;
}

export const ARTICULO: Record<number, string> = { 7: 'Artículo 3', 21: 'Artículo 9', 60: 'Artículo 16' };

export const CLASES = ['I', 'II', 'III', 'IV', 'V'];

export function puntos(n: number | null | undefined): string {
    return n == null ? '—' : n.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export type DatosGenerales = {
    razon_social: string;
    nit: string;
    direccion: string | null;
    telefono: string | null;
    representante_legal: string | null;
    cargo_representante: string | null;
    correo: string | null;
    actividad_codigo: string | null;
    ciiu: string | null;
    actividad_descripcion: string | null;
};

export type Item = {
    id: number;
    numeral: string;
    ciclo: string;
    grupo: string;
    subgrupo: string;
    descripcion: string;
    criterio: string | null;
    modo_verificacion: string | null;
    valor: number;
    calificacion: 'sin_calificar' | 'cumple' | 'no_cumple' | 'no_aplica';
    por_tamano: boolean;
    puntaje: number;
    observacion: string | null;
    justificacion_no_aplica: string | null;
    plan_actividades: string | null;
    plan_responsable: string | null;
    plan_fecha: string | null;
    plan_recursos: string | null;
    plan_fundamentos: string | null;
};

export type Evaluacion = {
    id: number;
    empresa: string | null;
    empresaId: number;
    nit: string | null;
    fecha: string;
    fechaIso: string;
    evaluador: string | null;
    evaluadorTexto: string | null;
    lugar: string | null;
    grupo: number;
    articulo: string | null;
    numero_trabajadores: number | null;
    clase_riesgo: number | null;
    puntaje: number | null;
    valoracion: string | null;
    valoracionLegible: string | null;
    estado: string;
    estadoLegible: string;
    datos_generales: Partial<DatosGenerales>;
    finalizada: string | null;
    pendientes: number;
    sinPlan: number;
    aplican: number;
};
