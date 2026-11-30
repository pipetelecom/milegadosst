import { Link, router, usePage } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import Insignia from '../../../milegado/components/Insignia';
import AppLayout from '../../../milegado/layouts/AppLayout';
import type { Compartido, Paginado } from '../../../milegado/types';

type Fila = {
    id: number;
    nit: string;
    razonSocial: string;
    ciudad: string | null;
    claseRiesgo: number;
    numeroTrabajadores: number;
    grupoEstandares: number;
    activa: boolean;
};

const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V'];

export default function EmpresasIndex({ empresas, busqueda }: { empresas: Paginado<Fila>; busqueda: string }) {
    const { milegado } = usePage<Compartido>().props;
    const [q, setQ] = useState(busqueda);

    const buscar = (e: FormEvent) => {
        e.preventDefault();
        router.get('/empresas', q ? { q } : {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout titulo="Empresas">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Empresas</h1>
                    <p className="mt-1 text-sm text-neutral-500">
                        {empresas.total} {empresas.total === 1 ? 'empresa cliente' : 'empresas cliente'}
                    </p>
                </div>
                {milegado.usuario?.puedeGestionarEmpresas && (
                    <Link
                        href="/empresas/crear"
                        className="inline-flex items-center gap-2 rounded-xl bg-legado-verde px-4 py-2.5 text-sm font-semibold text-white hover:bg-legado-verde-oscuro"
                    >
                        <Plus className="h-4 w-4" /> Nueva empresa
                    </Link>
                )}
            </div>

            <form onSubmit={buscar} className="relative mt-6 max-w-md">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Buscar por razón social o NIT"
                    className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pr-3 pl-9 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-legado-verde focus:ring-2 focus:ring-legado-verde/20"
                    aria-label="Buscar empresas"
                />
            </form>

            {empresas.data.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
                    {busqueda ? `No hay empresas que coincidan con "${busqueda}".` : 'Aún no hay empresas registradas.'}
                </div>
            ) : (
                <div className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200">
                    <table className="w-full text-sm">
                        <thead className="bg-neutral-50 text-left text-xs text-neutral-500 uppercase">
                            <tr>
                                <th className="px-4 py-3 font-medium">Empresa</th>
                                <th className="px-4 py-3 font-medium">Ciudad</th>
                                <th className="px-4 py-3 font-medium">Riesgo</th>
                                <th className="px-4 py-3 text-right font-medium">Trabajadores</th>
                                <th className="px-4 py-3 font-medium">Estándares</th>
                                <th className="px-4 py-3 font-medium">Estado</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                            {empresas.data.map((e) => (
                                <tr key={e.id} className="cursor-pointer hover:bg-neutral-50" onClick={() => router.visit(`/empresas/${e.id}`)}>
                                    <td className="px-4 py-3">
                                        <Link
                                            href={`/empresas/${e.id}`}
                                            onClick={(ev) => ev.stopPropagation()}
                                            className="font-medium text-neutral-900 hover:text-legado-verde hover:underline"
                                        >
                                            {e.razonSocial}
                                        </Link>
                                        <p className="text-xs text-neutral-500">NIT {e.nit}</p>
                                    </td>
                                    <td className="px-4 py-3 text-neutral-600">{e.ciudad ?? '—'}</td>
                                    <td className="px-4 py-3 text-neutral-600">Clase {ROMANOS[e.claseRiesgo]}</td>
                                    <td className="px-4 py-3 text-right tabular-nums">{e.numeroTrabajadores}</td>
                                    <td className="px-4 py-3">
                                        <Insignia color="verde">{e.grupoEstandares} ítems</Insignia>
                                    </td>
                                    <td className="px-4 py-3">
                                        <Insignia color={e.activa ? 'verde' : 'gris'}>{e.activa ? 'Activa' : 'Inactiva'}</Insignia>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {empresas.last_page > 1 && (
                <div className="mt-4 flex items-center justify-between text-sm text-neutral-600">
                    <span>
                        {empresas.from}–{empresas.to} de {empresas.total}
                    </span>
                    <div className="flex gap-2">
                        {empresas.prev_page_url && (
                            <Link href={empresas.prev_page_url} preserveState className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                                Anterior
                            </Link>
                        )}
                        {empresas.next_page_url && (
                            <Link href={empresas.next_page_url} preserveState className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                                Siguiente
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
