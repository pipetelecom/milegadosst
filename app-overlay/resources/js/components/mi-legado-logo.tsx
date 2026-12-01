import { cn } from '@/lib/utils';

/**
 * Logo de Mi legado.
 *
 * variante:
 *  - "completo": ícono + "Mi legado" + "Es tu seguridad." (texto verde, para fondos claros)
 *  - "blanco":   igual, con el texto en blanco (para el panel verde oscuro del ingreso)
 *  - "icono":    solo el corazón con casco y engranaje (cuadrado)
 *
 * El tamaño se controla con className, por ejemplo "h-10 w-auto" o "size-8".
 */
type Variante = 'completo' | 'blanco' | 'icono';

const archivos: Record<Variante, string> = {
    completo: '/img/mi-legado-logo.png',
    blanco: '/img/mi-legado-logo-blanco.png',
    icono: '/img/mi-legado-icono.png',
};

export default function MiLegadoLogo({
    variante = 'completo',
    className,
}: {
    variante?: Variante;
    className?: string;
}) {
    return (
        <img
            src={archivos[variante]}
            alt="Mi legado – Es tu seguridad."
            draggable={false}
            className={cn(
                'select-none object-contain',
                variante === 'icono' ? 'size-10' : 'h-12 w-auto',
                className,
            )}
        />
    );
}
