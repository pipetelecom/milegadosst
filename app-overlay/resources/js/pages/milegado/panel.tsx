import { Link } from '@inertiajs/react';
import { Building2, CircleAlert, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { ComponentType } from 'react';
import Insignia, { type ColorInsignia } from '../../milegado/components/Insignia';
import AppLayout from '../../milegado/layouts/AppLayout';

type EmpresaResumen = {
    id: number;
    razonSocial: string;
    grupoEstandares: number;
    ultimaAutoevaluacion: string | null;
    puntaje: number | null;
    valoracion: 'critico' | 'moderadamente_aceptable' | 'aceptable' | null;
    valoracionLegible: string;
    eventosAbiertos: number;
    accionesVencidas: number;
    alertasAbiertas: number;
};

type AlertaResumen = {
    id: number;
    nivel: 'baja' | 'media' | 'alta' | 'critica';
    titulo: string;
    mensaje: string | null;
    empresa: string | null;
    venceEn: string | null;
};

type Props = {
    resumen: { empresas: number; criticas: number; eventosAbiertos: number; alertasCriticas: number };
    empresas: EmpresaResumen[];
    alertas: AlertaResumen[];
};

const colorValoracion = (v: EmpresaResumen['valoracion']): ColorInsignia =>
    v === 'aceptable' ? 'verde' : v === 'moderadamente_aceptable' ? 'amarillo' : v === 'critico' ? 'rojo' : 'gris';

const colorBarra = (v: EmpresaResumen['valoracion']) =>
    v === 'aceptable' ? 'bg-legado-verde' : v === 'moderadamente_aceptable' ? 'bg-legado-amarillo' : 'bg-red-500';

const fecha = (iso: string | null) =>
    iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

function Tarjeta({ titulo, valor, icono: Icono, alerta = false }: { titulo: string; valor: number; icono: ComponentType<{ className?: string }>; alerta?: boolean }) {
    return (
        <div className="rounded-2xl border border-neutral-200 p-4 sm:p-5">
            <div className={`mb-3 inline-flex rounded-xl p-2.5 ${alerta && valor > 0 ? 'bg-red-50 text-red-600' : 'bg-legado-verde-claro text-legado-verde'}`}>
                <Icono className="h-5 w-5" />
            </div>
            <p className="text-2xl font-bold text-neutral-900 sm:text-3xl">{valor}</p>
            <p className="mt-1 text-sm text-neutral-500">{titulo}</p>
        </div>
    );
}

export default function Panel({ resumen, empresas, alertas }: Props) {
    return (
        <AppLayout titulo="Panel principal">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Panel principal</h1>
                    <p className="mt-1 text-sm text-neutral-500">Cumplimiento de Estándares Mínimos (Res. 0312 de 2019) y pendientes de cada empresa.</p>
                </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <Tarjeta titulo="Empresas activas" valor={resumen.empresas} icono={Building2} />
                <Tarjeta titulo="Empresas en estado crítico" valor={resumen.criticas} icono={ShieldAlert} alerta />
                <Tarjeta titulo="Tickets de accidentes abiertos" valor={resumen.eventosAbiertos} icono={TriangleAlert} />
                <Tarjeta titulo="Alertas críticas" valor={resumen.alertasCriticas} icono={CircleAlert} alerta />
            </div>

            <div className="mt-8 grid gap-8 xl:grid-cols-3">
                <section className="xl:col-span-2">
                    <h2 className="mb-3 text-lg font-semibold">Empresas</h2>
                    {empresas.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
                            Aún no hay empresas.{' '}
                            <Link href="/empresas/crear" className="font-medium text-legado-verde hover:underline">
                                Crear la primera
                            </Link>
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-2xl border border-neutral-200">
                            <table className="w-full text-sm">
                                <thead className="bg-neutral-50 text-left text-xs text-neutral-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Empresa</th>
                                        <th className="px-4 py-3 font-medium">Cumplimiento</th>
                                        <th className="px-4 py-3 font-medium">Valoración</th>
                                        <th className="px-4 py-3 text-right font-medium">Tickets</th>
                                        <th className="px-4 py-3 text-right font-medium">Acciones vencidas</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-100">
                                    {empresas.map((e) => (
                                        <tr key={e.id} className="hover:bg-neutral-50">
                                            <td className="px-4 py-3">
                                                <Link href={`/empresas/${e.id}`} className="font-medium text-neutral-900 hover:text-legado-verde hover:underline">
                                                    {e.razonSocial}
                                                </Link>
                                                <p className="text-xs text-neutral-500">
                                                    {e.grupoEstandares} estándares · última evaluación {fecha(e.ultimaAutoevaluacion)}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                {e.puntaje === null ? (
                                                    <span className="text-neutral-400">—</span>
                                                ) : (
                                                    <div className="flex items-center gap-2">
                                                        <div className="h-2 w-24 overflow-hidden rounded-full bg-neutral-100">
                                                            <div className={`h-full ${colorBarra(e.valoracion)}`} style={{ width: `${Math.min(100, e.puntaje)}%` }} />
                                                        </div>
                                                        <span className="font-medium tabular-nums">{e.puntaje.toLocaleString('es-CO')} %</span>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <Insignia color={colorValoracion(e.valoracion)}>{e.valoracionLegible}</Insignia>
                                            </td>
                                            <td className="px-4 py-3 text-right tabular-nums">{e.eventosAbiertos}</td>
                                            <td className={`px-4 py-3 text-right tabular-nums ${e.accionesVencidas > 0 ? 'font-semibold text-red-600' : ''}`}>
                                                {e.accionesVencidas}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <section>
                    <h2 className="mb-3 text-lg font-semibold">Alertas</h2>
                    {alertas.length === 0 ? (
                        <p className="rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">Sin alertas abiertas.</p>
                    ) : (
                        <ul className="space-y-3">
                            {alertas.map((a) => (
                                <li
                                    key={a.id}
                                    className={`rounded-2xl border p-4 ${a.nivel === 'critica' ? 'border-red-200 bg-red-50' : 'border-neutral-200'}`}
                                >
                                    <p className={`text-sm font-semibold ${a.nivel === 'critica' ? 'text-red-800' : 'text-neutral-900'}`}>{a.titulo}</p>
                                    {a.empresa && <p className="mt-0.5 text-xs text-neutral-500">{a.empresa}</p>}
                                    {a.mensaje && <p className="mt-2 text-sm text-neutral-600">{a.mensaje}</p>}
                                    {a.venceEn && <p className="mt-2 text-xs font-medium text-red-700">Vence: {fecha(a.venceEn)}</p>}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}
