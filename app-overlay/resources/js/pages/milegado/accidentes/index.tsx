import { Link, router, usePage } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { botonPrincipal, entrada } from '../../../milegado/components/Campo';
import Insignia from '../../../milegado/components/Insignia';
import Semaforo, { type Plazo } from '../../../milegado/components/Semaforo';
import { colorEstado, colorTipo } from '../../../milegado/eventos';
import AppLayout from '../../../milegado/layouts/AppLayout';
import type { Compartido, Paginado } from '../../../milegado/types';

type Fila = {
    id: number;
    consecutivo: string;
    tipo: string;
    tipoLegible: string;
    estado: string;
    estadoLegible: string;
    colaborador: string;
    empresa: string | null;
    ocurrido: string;
    proximo: Plazo | null;
};

type Filtros = { empresa: number | null; estado: string; tipo: string | null; vencidos: boolean; q: string };

type Props = {
    eventos: Paginado<Fila>;
    filtros: Filtros;
    empresas: { id: number; razon_social: string }[];
    estados: Record<string, string>;
    tipos: Record<string, string>;
};

export default function AccidentesIndex({ eventos, filtros, empresas, estados, tipos }: Props) {
    const { milegado } = usePage<Compartido>().props;
    const esEquipo = milegado.usuario?.tipo === 'administrador' || milegado.usuario?.tipo === 'gestor';
    const [q, setQ] = useState(filtros.q);

    const filtrar = (cambios: Partial<Filtros>) => {
        const f = { ...filtros, q, ...cambios };
        const params: Record<string, string | number> = {};
        if (f.q) params.q = f.q;
        if (f.estado && f.estado !== 'abiertos') params.estado = f.estado;
        if (f.tipo) params.tipo = f.tipo;
        if (f.vencidos) params.vencidos = 1;
        if (esEquipo && f.empresa) params.empresa = f.empresa;
        router.get('/accidentes', params, { preserveState: true, replace: true });
    };

    const buscar = (e: FormEvent) => {
        e.preventDefault();
        filtrar({ q });
    };

    const hayFiltros = filtros.q || filtros.tipo || filtros.vencidos || filtros.estado !== 'abiertos' || filtros.empresa;

    return (
        <AppLayout titulo="Accidentes e incidentes">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Accidentes e incidentes</h1>
                    <p className="mt-1 text-sm text-neutral-500">
                        {eventos.total} {eventos.total === 1 ? 'ticket' : 'tickets'}
                        {filtros.estado === 'abiertos' ? ' abiertos' : ''} · primero los plazos más cercanos
                    </p>
                </div>
                <Link href={`/accidentes/registrar${filtros.empresa ? `?empresa=${filtros.empresa}` : ''}`} className={botonPrincipal}>
                    <Plus className="h-4 w-4" /> Registrar evento
                </Link>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
                <form onSubmit={buscar} className="relative min-w-56 flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                        type="search"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Buscar por número o colaborador"
                        className={`${entrada} pl-9`}
                        aria-label="Buscar tickets"
                    />
                </form>
                {esEquipo && (
                    <select
                        className={`${entrada} w-auto min-w-52`}
                        value={filtros.empresa ?? ''}
                        onChange={(e) => filtrar({ empresa: e.target.value ? Number(e.target.value) : null })}
                        aria-label="Filtrar por empresa"
                    >
                        <option value="">Todas las empresas</option>
                        {empresas.map((e) => (
                            <option key={e.id} value={e.id}>
                                {e.razon_social}
                            </option>
                        ))}
                    </select>
                )}
                <select className={`${entrada} w-auto`} value={filtros.estado} onChange={(e) => filtrar({ estado: e.target.value })} aria-label="Filtrar por estado">
                    <option value="abiertos">Abiertos</option>
                    <option value="todos">Todos</option>
                    {Object.entries(estados).map(([v, t]) => (
                        <option key={v} value={v}>
                            {t}
                        </option>
                    ))}
                </select>
                <select className={`${entrada} w-auto`} value={filtros.tipo ?? ''} onChange={(e) => filtrar({ tipo: e.target.value || null })} aria-label="Filtrar por tipo">
                    <option value="">Todos los tipos</option>
                    {Object.entries(tipos).map(([v, t]) => (
                        <option key={v} value={v}>
                            {t}
                        </option>
                    ))}
                </select>
                <label className="flex items-center gap-2 text-sm text-neutral-700">
                    <input type="checkbox" checked={filtros.vencidos} onChange={(e) => filtrar({ vencidos: e.target.checked })} className="h-4 w-4 accent-legado-verde" />
                    Solo con plazos vencidos
                </label>
            </div>

            {eventos.data.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
                    {hayFiltros ? 'No hay tickets con esos filtros.' : 'No hay accidentes ni incidentes abiertos.'}
                </div>
            ) : (
                <ul className="mt-6 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200">
                    {eventos.data.map((e) => (
                        <li key={e.id}>
                            <Link href={`/accidentes/${e.id}`} className="flex flex-wrap items-start gap-x-6 gap-y-2 px-4 py-4 hover:bg-neutral-50">
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono text-sm font-semibold text-neutral-900">{e.consecutivo}</span>
                                        <Insignia color={colorTipo(e.tipo)}>{e.tipoLegible}</Insignia>
                                    </div>
                                    <p className="mt-1 truncate text-sm text-neutral-700">
                                        {e.colaborador}
                                        {esEquipo && e.empresa ? ` · ${e.empresa}` : ''}
                                    </p>
                                    <p className="text-xs text-neutral-500">Ocurrió {e.ocurrido}</p>
                                </div>
                                <div className="flex flex-col items-start gap-1 sm:items-end">
                                    <Insignia color={colorEstado(e.estado)}>{e.estadoLegible}</Insignia>
                                    {e.proximo && <Semaforo plazo={e.proximo} />}
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}

            {eventos.last_page > 1 && (
                <div className="mt-4 flex items-center justify-between text-sm text-neutral-600">
                    <span>
                        {eventos.from}–{eventos.to} de {eventos.total}
                    </span>
                    <div className="flex gap-2">
                        {eventos.prev_page_url && (
                            <Link href={eventos.prev_page_url} preserveState className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                                Anterior
                            </Link>
                        )}
                        {eventos.next_page_url && (
                            <Link href={eventos.next_page_url} preserveState className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                                Siguiente
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
