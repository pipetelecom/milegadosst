import type { ReactNode } from 'react';

export const entrada =
    'w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-legado-verde focus:ring-2 focus:ring-legado-verde/20 disabled:bg-neutral-50 disabled:text-neutral-500';

export const botonPrincipal =
    'inline-flex items-center justify-center gap-2 rounded-xl bg-legado-verde px-4 py-2.5 text-sm font-semibold text-white hover:bg-legado-verde-oscuro disabled:opacity-60';

export const botonSecundario =
    'inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60';

type Props = { etiqueta: string; error?: string; ayuda?: string; children: ReactNode; className?: string };

export default function Campo({ etiqueta, error, ayuda, children, className = '' }: Props) {
    return (
        <label className={`block ${className}`}>
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">{etiqueta}</span>
            {children}
            {ayuda && !error && <span className="mt-1 block text-xs text-neutral-500">{ayuda}</span>}
            {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
        </label>
    );
}

export function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: ReactNode }) {
    return (
        <section>
            <h2 className="text-sm font-semibold tracking-wider text-neutral-500 uppercase">{titulo}</h2>
            {descripcion && <p className="mt-1 text-sm text-neutral-500">{descripcion}</p>}
            <div className="mt-4">{children}</div>
        </section>
    );
}
