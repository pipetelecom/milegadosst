import Insignia, { type ColorInsignia } from './Insignia';

const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V'];

/** Clase de riesgo (1 a 5) en números romanos. */
export function romano(clase: number): string {
    return ROMANOS[clase] ?? String(clase);
}

/** I–II verde, III amarillo, IV–V rojo. */
export function colorClase(clase: number): ColorInsignia {
    if (clase <= 2) return 'verde';
    if (clase === 3) return 'amarillo';
    return 'rojo';
}

/** Insignia con la clase de riesgo; guion si no tiene. */
export default function ClaseRiesgo({ clase }: { clase: number | null | undefined }) {
    if (!clase) return <span className="text-neutral-400">—</span>;
    return (
        <Insignia color={colorClase(clase)}>
            <span title={`Clase de riesgo ${romano(clase)}`}>{romano(clase)}</span>
        </Insignia>
    );
}
