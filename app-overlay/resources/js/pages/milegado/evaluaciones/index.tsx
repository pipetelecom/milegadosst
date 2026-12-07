import { Link, router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { botonPrincipal, entrada } from '../../../milegado/components/Campo';
import Insignia from '../../../milegado/components/Insignia';
import { COLOR_NIVEL, puntos } from '../../../milegado/evaluacion';
import AppLayout from '../../../milegado/layouts/AppLayout';
import type { Paginado } from '../../../milegado/types';

type Fila = {
    id: number;
    empresa: string | null;
    fecha: string;
    evaluador: string | null;
    grupo: number;
    puntaje: number | null;
    valoracion: string | null;
    valoracionLegible: string | null;
    estado: string;
    estadoLegible: string;
};

type Props = {
    evaluaciones: Paginado<Fila>;
    empresas: { id: number; razon_social: string }[];
    empresaId: number | null;
    puedeGestionar: boolean;
};

export default function EvaluacionesIndex({ evaluaciones, empresas, empresaId, puedeGestionar }: Props) {
    const [nuevaPara, setNuevaPara] = useState<number | ''>(empresaId ?? '');

    return (
        <AppLayout titulo="Evaluación inicial">
            <h1 className="text-2xl font-bold">Evaluación inicial de Estándares Mínimos</h1>
            <p className="mt-1 text-sm text-neutral-500">Resolución 0312 de 2019 · {evaluaciones.total} {evaluaciones.total === 1 ? 'evaluación' : 'evaluaciones'}</p>

            {puedeGestionar && (
                <div className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-neutral-200 p-4">
                    <label className="min-w-64 flex-1 text-sm">
                        <span className="mb-1 block font-medium text-neutral-700">Empresa</span>
                        <select
                            className={entrada}
                            value={nuevaPara}
                            onChange={(e) => {
                                const v = e.target.value ? Number(e.target.value) : '';
                                setNuevaPara(v);
                                router.get('/evaluaciones', v ? { empresa: v } : {}, { preserveState: true, replace: true });
                            }}
                        >
                            <option value="">Todas las empresas</option>
                            {empresas.map((e) => (
                                <option key={e.id} value={e.id}>
                                    {e.razon_social}
                                </option>
                            ))}
                        </select>
                    </label>
                    {nuevaPara ? (
                        <Link href={`/evaluaciones/nueva?empresa=${nuevaPara}`} className={botonPrincipal}>
                            <Plus className="h-4 w-4" /> Nueva evaluación
                        </Link>
                    ) : (
                        <p className="text-sm text-neutral-500">Elija una empresa para crear una evaluación.</p>
                    )}
                </div>
            )}

            {evaluaciones.data.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
                    {puedeGestionar ? 'Todavía no hay evaluaciones.' : 'Todavía no hay evaluaciones finalizadas para su empresa.'}
                </div>
            ) : (
                <ul className="mt-6 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200">
                    {evaluaciones.data.map((e) => (
                        <li key={e.id}>
                            <Link href={`/evaluaciones/${e.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 hover:bg-neutral-50">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium text-neutral-900">{e.empresa}</p>
                                    <p className="text-sm text-neutral-500">
                                        {e.fecha} · {e.evaluador} · {e.grupo} estándares
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-lg font-semibold">{puntos(e.puntaje)}</span>
                                    {e.valoracion && <Insignia color={COLOR_NIVEL[e.valoracion]}>{e.valoracionLegible}</Insignia>}
                                    <Insignia color={e.estado === 'borrador' ? 'gris' : 'verde'}>{e.estadoLegible}</Insignia>
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}

            {evaluaciones.last_page > 1 && (
                <div className="mt-4 flex justify-end gap-2 text-sm">
                    {evaluaciones.prev_page_url && (
                        <Link href={evaluaciones.prev_page_url} className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                            Anterior
                        </Link>
                    )}
                    {evaluaciones.next_page_url && (
                        <Link href={evaluaciones.next_page_url} className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                            Siguiente
                        </Link>
                    )}
                </div>
            )}
        </AppLayout>
    );
}
