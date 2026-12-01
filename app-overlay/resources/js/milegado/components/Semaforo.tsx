export type EstadoPlazo = 'cumplido' | 'vencido' | 'hoy' | 'pronto' | 'ok';

export type Plazo = { etiqueta: string; vence: string | null; cumplido: boolean; estado: EstadoPlazo | null };

const ESTILOS: Record<EstadoPlazo, { punto: string; texto: string; leyenda: string }> = {
    vencido: { punto: 'bg-red-600', texto: 'text-red-700', leyenda: 'Vencido' },
    hoy: { punto: 'bg-amber-500', texto: 'text-amber-800', leyenda: 'Vence hoy' },
    pronto: { punto: 'bg-amber-500', texto: 'text-amber-800', leyenda: 'Vence el siguiente día hábil' },
    ok: { punto: 'bg-legado-verde', texto: 'text-neutral-700', leyenda: 'A tiempo' },
    cumplido: { punto: 'bg-neutral-300', texto: 'text-neutral-500', leyenda: 'Cumplido' },
};

/** "2026-12-10" → "10 dic 2026" sin depender de la zona del navegador. */
export function fechaCorta(iso: string | null): string {
    if (!iso) return '—';
    const [a, m, d] = iso.split('-').map(Number);
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${d} ${meses[m - 1]} ${a}`;
}

export default function Semaforo({ plazo, compacto = false }: { plazo: Plazo; compacto?: boolean }) {
    const estilo = ESTILOS[plazo.estado ?? 'ok'];
    return (
        <span className={`inline-flex items-center gap-2 text-sm ${estilo.texto}`} title={estilo.leyenda}>
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${estilo.punto}`} aria-hidden="true" />
            <span>
                {compacto ? '' : `${plazo.etiqueta}: `}
                {plazo.cumplido ? 'cumplido' : `${plazo.estado === 'vencido' ? 'venció' : 'vence'} ${fechaCorta(plazo.vence)}`}
                <span className="sr-only"> ({estilo.leyenda})</span>
            </span>
        </span>
    );
}
