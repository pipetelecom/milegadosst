import { Link, router } from '@inertiajs/react';
import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type Aviso = {
    id: number;
    nivel: 'critica' | 'alta' | 'media' | 'baja';
    titulo: string;
    mensaje: string | null;
    empresa: string | null;
    vence: string | null;
    venceEstado: 'vencido' | 'hoy' | 'pronto' | 'ok' | null;
    url: string | null;
    marcable: boolean;
};

const NIVEL: Record<Aviso['nivel'], string> = {
    critica: 'border-l-red-600',
    alta: 'border-l-amber-500',
    media: 'border-l-legado-verde',
    baja: 'border-l-neutral-300',
};

/** Campana de la barra superior: lista los avisos abiertos y lleva a cada ticket. */
export default function CampanaAvisos({ total }: { total: number }) {
    const [abierta, setAbierta] = useState(false);
    const [avisos, setAvisos] = useState<Aviso[] | null>(null);
    const [error, setError] = useState(false);
    const caja = useRef<HTMLDivElement>(null);

    const cargar = () => {
        setError(false);
        fetch('/avisos', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
            .then((r) => (r.ok ? r.json() : Promise.reject(r)))
            .then(setAvisos)
            .catch(() => setError(true));
    };

    useEffect(() => {
        if (!abierta) return;
        cargar();
        const cerrar = (e: MouseEvent) => {
            if (caja.current && !caja.current.contains(e.target as Node)) setAbierta(false);
        };
        document.addEventListener('mousedown', cerrar);
        return () => document.removeEventListener('mousedown', cerrar);
    }, [abierta, total]);

    const marcarVisto = (id: number) =>
        router.patch(`/avisos/${id}/visto`, {}, { preserveScroll: true, preserveState: true, onSuccess: cargar });

    return (
        <div className="relative" ref={caja}>
            <button
                type="button"
                className="relative rounded-lg p-2 text-neutral-600 hover:bg-neutral-100"
                aria-label={`Avisos y pendientes (${total})`}
                aria-expanded={abierta}
                onClick={() => setAbierta(!abierta)}
            >
                <Bell className="h-5 w-5" />
                {total > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
                        {total > 99 ? '99+' : total}
                    </span>
                )}
            </button>
            {abierta && (
                <div className="fixed inset-x-3 top-16 z-40 max-h-[70vh] overflow-y-auto rounded-2xl border border-neutral-200 bg-white shadow-lg sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-96">
                    <p className="border-b border-neutral-100 px-4 py-3 text-sm font-semibold">Avisos y pendientes</p>
                    {error && <p className="p-4 text-sm text-red-600">No se pudieron cargar los avisos. Intente de nuevo.</p>}
                    {!error && avisos === null && <p className="p-4 text-sm text-neutral-500">Cargando…</p>}
                    {avisos?.length === 0 && <p className="p-4 text-sm text-neutral-500">No hay avisos pendientes.</p>}
                    <ul className="divide-y divide-neutral-100">
                        {avisos?.map((a) => (
                            <li key={a.id} className={`border-l-4 px-4 py-3 ${NIVEL[a.nivel]}`}>
                                {a.url ? (
                                    <Link href={a.url} onClick={() => setAbierta(false)} className="text-sm font-medium text-neutral-900 hover:underline">
                                        {a.titulo}
                                    </Link>
                                ) : (
                                    <p className="text-sm font-medium text-neutral-900">{a.titulo}</p>
                                )}
                                {a.empresa && <p className="text-xs text-neutral-500">{a.empresa}</p>}
                                {a.vence && (
                                    <p className={`mt-1 text-xs ${a.venceEstado === 'vencido' ? 'font-semibold text-red-700' : 'text-neutral-600'}`}>
                                        {a.venceEstado === 'vencido' ? 'Venció' : 'Vence'} {a.vence}
                                    </p>
                                )}
                                {a.marcable && (
                                    <button type="button" onClick={() => marcarVisto(a.id)} className="mt-1 text-xs font-medium text-legado-verde hover:underline">
                                        Marcar como visto
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
