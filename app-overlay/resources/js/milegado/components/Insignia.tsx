import type { ReactNode } from 'react';

const estilos = {
    verde: 'bg-legado-verde-claro text-legado-verde ring-legado-verde/20',
    amarillo: 'bg-legado-amarillo-claro text-amber-800 ring-amber-600/20',
    rojo: 'bg-red-50 text-red-700 ring-red-600/20',
    gris: 'bg-neutral-100 text-neutral-600 ring-neutral-500/20',
} as const;

export type ColorInsignia = keyof typeof estilos;

export default function Insignia({ color = 'gris', children }: { color?: ColorInsignia; children: ReactNode }) {
    return (
        <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${estilos[color]}`}>
            {children}
        </span>
    );
}
