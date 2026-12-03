import { useState } from 'react';

type Props = {
    /** 'claro' para fondos oscuros (panel verde del ingreso). */
    variante?: 'normal' | 'claro';
    className?: string;
};

/**
 * Logo de Mi legado. Usa /img/logo-milegado.png si existe;
 * si no, muestra el nombre con el lema.
 */
export default function Logo({ variante = 'normal', className = '' }: Props) {
    const [sinImagen, setSinImagen] = useState(false);
    const claro = variante === 'claro';

    if (!sinImagen) {
        return (
            <img
                src={claro ? '/img/logo-milegado-blanco.png' : '/img/logo-milegado.png'}
                alt="Mi legado – Es tu seguridad"
                className={`h-10 w-auto ${className}`}
                onError={() => setSinImagen(true)}
            />
        );
    }

    return (
        <span className={`inline-flex flex-col leading-none ${className}`}>
            <span className={`text-xl font-bold tracking-tight ${claro ? 'text-white' : 'text-legado-verde'}`}>
                Mi legado
            </span>
            <span className={`text-xs italic ${claro ? 'text-legado-amarillo' : 'text-neutral-500'}`}>Es tu seguridad.</span>
        </span>
    );
}
