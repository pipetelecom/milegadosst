import type { ColorInsignia } from './components/Insignia';

/** Color de la insignia según el tipo de evento. */
export function colorTipo(tipo: string): ColorInsignia {
    return tipo === 'accidente_grave' || tipo === 'accidente_mortal' ? 'rojo' : tipo === 'incidente' ? 'gris' : 'amarillo';
}

/** Color de la insignia según el estado del ticket. */
export function colorEstado(estado: string): ColorInsignia {
    return estado === 'cerrado' ? 'gris' : estado === 'reportado' ? 'amarillo' : 'verde';
}

export const AYUDA_TIPO: Record<string, string> = {
    incidente: 'Pudo causar lesión pero no la causó (casi accidente). No se reporta a la ARL.',
    accidente_leve: 'Lesión que no es grave. Reportar a ARL y EPS en 2 días hábiles.',
    accidente_grave:
        'Amputación, fractura de huesos largos, quemadura de 2.º o 3.er grado, trauma craneoencefálico, lesión ocular grave, entre otras (Res. 1401 de 2007). También se reporta al Ministerio de Trabajo.',
    accidente_mortal: 'Muerte del trabajador. Se reporta también al Ministerio de Trabajo en 2 días hábiles.',
};

export type Testigo = { nombre: string; documento: string; telefono: string; version: string };

export const TESTIGO_VACIO: Testigo = { nombre: '', documento: '', telefono: '', version: '' };
