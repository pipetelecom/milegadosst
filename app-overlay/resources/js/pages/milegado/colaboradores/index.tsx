import { Link, router, usePage } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { botonPrincipal, entrada } from '../../../milegado/components/Campo';
import ClaseRiesgo, { romano } from '../../../milegado/components/ClaseRiesgo';
import Insignia from '../../../milegado/components/Insignia';
import AppLayout from '../../../milegado/layouts/AppLayout';
import type { Compartido, Paginado } from '../../../milegado/types';

type Fila = {
    id: number;
    nombreCompleto: string;
    documento: string;
    cargo: string | null;
    area: string | null;
    clase: number | null;
    actividadCodigo: string | null;
    empresa: string | null;
    activo: boolean;
    acceso: 'activo' | 'bloqueado' | 'sin_acceso';
};

type Props = {
    colaboradores: Paginado<Fila>;
    filtros: { q: string; estado: string; empresa: number | null; riesgo: number | null };
    empresas: { id: number; razon_social: string }[];
};

const ACCESO = {
    activo: { texto: 'Con acceso', color: 'verde' },
    bloqueado: { texto: 'Bloqueado', color: 'rojo' },
    sin_acceso: { texto: 'Sin acceso', color: 'gris' },
} as const;

export default function ColaboradoresIndex({ colaboradores, filtros, empresas }: Props) {
    const { milegado } = usePage<Compartido>().props;
    const esEquipo = milegado.usuario?.tipo === 'administrador' || milegado.usuario?.tipo === 'gestor';
    const [q, setQ] = useState(filtros.q);

    const filtrar = (cambios: Partial<{ q: string; estado: string; empresa: number | null; riesgo: number | null }>) => {
        const f = { ...filtros, q, ...cambios };
        const params: Record<string, string | number> = {};
        if (f.q) params.q = f.q;
        if (f.estado && f.estado !== 'activos') params.estado = f.estado;
        if (esEquipo && f.empresa) params.empresa = f.empresa;
        if (f.riesgo) params.riesgo = f.riesgo;
        router.get('/colaboradores', params, { preserveState: true, replace: true });
    };

    const buscar = (e: FormEvent) => {
        e.preventDefault();
        filtrar({ q });
    };

    const empresaActual = empresas.find((e) => e.id === filtros.empresa);
    const titulo = milegado.usuario?.empresa?.razon_social ?? empresaActual?.razon_social;

    return (
        <AppLayout titulo="Colaboradores">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Colaboradores</h1>
                    <p className="mt-1 text-sm text-neutral-500">
                        {titulo ? `${titulo} · ` : ''}
                        {colaboradores.total} {colaboradores.total === 1 ? 'colaborador' : 'colaboradores'}
                    </p>
                </div>
                <Link href={`/colaboradores/crear${filtros.empresa ? `?empresa=${filtros.empresa}` : ''}`} className={botonPrincipal}>
                    <Plus className="h-4 w-4" /> Nuevo colaborador
                </Link>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
                <form onSubmit={buscar} className="relative min-w-64 flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                        type="search"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Buscar por nombre, documento o cargo"
                        className={`${entrada} pl-9`}
                        aria-label="Buscar colaboradores"
                    />
                </form>
                {esEquipo && (
                    <select
                        className={`${entrada} w-auto min-w-56`}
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
                <select
                    className={`${entrada} w-auto`}
                    value={filtros.estado}
                    onChange={(e) => filtrar({ estado: e.target.value })}
                    aria-label="Filtrar por estado"
                >
                    <option value="activos">Activos</option>
                    <option value="retirados">Retirados</option>
                    <option value="todos">Todos</option>
                </select>
                <select
                    className={`${entrada} w-auto`}
                    value={filtros.riesgo ?? ''}
                    onChange={(e) => filtrar({ riesgo: e.target.value ? Number(e.target.value) : null })}
                    aria-label="Filtrar por clase de riesgo"
                >
                    <option value="">Riesgo: todos</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                            Riesgo {romano(n)}
                        </option>
                    ))}
                </select>
            </div>

            {colaboradores.data.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
                    {filtros.q
                        ? `No hay colaboradores que coincidan con "${filtros.q}".`
                        : filtros.riesgo
                          ? `No hay colaboradores con riesgo ${romano(filtros.riesgo)}.`
                          : 'Aún no hay colaboradores registrados.'}
                </div>
            ) : (
                <div className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200">
                    <table className="w-full text-sm">
                        <thead className="bg-neutral-50 text-left text-xs text-neutral-500 uppercase">
                            <tr>
                                <th className="px-4 py-3 font-medium">Colaborador</th>
                                <th className="px-4 py-3 font-medium">Cargo</th>
                                <th className="px-4 py-3 font-medium">Riesgo</th>
                                {esEquipo && !filtros.empresa && <th className="px-4 py-3 font-medium">Empresa</th>}
                                <th className="px-4 py-3 font-medium">Plataforma</th>
                                <th className="px-4 py-3 font-medium">Estado</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                            {colaboradores.data.map((c) => (
                                <tr key={c.id} className="cursor-pointer hover:bg-neutral-50" onClick={() => router.visit(`/colaboradores/${c.id}/editar`)}>
                                    <td className="px-4 py-3">
                                        <Link
                                            href={`/colaboradores/${c.id}/editar`}
                                            onClick={(ev) => ev.stopPropagation()}
                                            className="font-medium text-neutral-900 hover:text-legado-verde hover:underline"
                                        >
                                            {c.nombreCompleto}
                                        </Link>
                                        <p className="text-xs text-neutral-500">{c.documento}</p>
                                    </td>
                                    <td className="px-4 py-3 text-neutral-600">
                                        {c.cargo ?? '—'}
                                        {c.area && <span className="block text-xs text-neutral-400">{c.area}</span>}
                                    </td>
                                    <td className="px-4 py-3" title={c.actividadCodigo ? `Código ARL ${c.actividadCodigo}` : 'Sin actividad asignada'}>
                                        <ClaseRiesgo clase={c.clase} />
                                    </td>
                                    {esEquipo && !filtros.empresa && <td className="px-4 py-3 text-neutral-600">{c.empresa}</td>}
                                    <td className="px-4 py-3">
                                        <Insignia color={ACCESO[c.acceso].color}>{ACCESO[c.acceso].texto}</Insignia>
                                    </td>
                                    <td className="px-4 py-3">
                                        <Insignia color={c.activo ? 'verde' : 'gris'}>{c.activo ? 'Activo' : 'Retirado'}</Insignia>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {colaboradores.last_page > 1 && (
                <div className="mt-4 flex items-center justify-between text-sm text-neutral-600">
                    <span>
                        {colaboradores.from}–{colaboradores.to} de {colaboradores.total}
                    </span>
                    <div className="flex gap-2">
                        {colaboradores.prev_page_url && (
                            <Link href={colaboradores.prev_page_url} preserveState className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                                Anterior
                            </Link>
                        )}
                        {colaboradores.next_page_url && (
                            <Link href={colaboradores.next_page_url} preserveState className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">
                                Siguiente
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
