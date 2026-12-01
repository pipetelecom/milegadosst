import { cn } from '@/lib/utils';
import type { ImgHTMLAttributes } from 'react';

/**
 * Ícono de Mi legado (corazón con casco y engranaje).
 * Reemplaza el ícono de Laravel de la plantilla. Se usa en el menú lateral
 * y en las pantallas de ingreso de la plantilla.
 */
export default function AppLogoIcon({ className, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
    return (
        <img
            src="/img/mi-legado-icono.png"
            alt="Mi legado"
            draggable={false}
            {...props}
            className={cn('select-none object-contain', className)}
        />
    );
}
