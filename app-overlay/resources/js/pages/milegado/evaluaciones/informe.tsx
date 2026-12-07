import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Printer } from 'lucide-react';
import { CLASES, type Evaluacion, type Item, puntos } from '../../../milegado/evaluacion';

type Barra = { nombre: string; maximo: number; obtenido: number; porcentaje: number };

type Props = {
    evaluacion: Evaluacion;
    items: Item[];
    porCiclo: Barra[];
    porEstandar: Barra[];
    acciones: string[];
};

const COLOR_NIVEL: Record<string, string> = {
    critico: 'bg-red-600 text-white',
    moderadamente_aceptable: 'bg-amber-400 text-neutral-900',
    aceptable: 'bg-legado-verde text-white',
};

const CALIF: Record<Item['calificacion'], string> = {
    sin_calificar: 'Pendiente',
    cumple: 'Cumple',
    no_cumple: 'No cumple',
    no_aplica: 'No aplica',
};

function Barras({ titulo, filas }: { titulo: string; filas: Barra[] }) {
    return (
        <section className="informe-bloque mt-6">
            <h2 className="text-sm font-bold tracking-wider text-legado-verde uppercase">{titulo}</h2>
            <div className="mt-3 space-y-2">
                {filas.map((f) => (
                    <div key={f.nombre} className="grid grid-cols-[minmax(0,14rem)_1fr_7rem] items-center gap-3 text-sm">
                        <span className="truncate" title={f.nombre}>
                            {f.nombre}
                        </span>
                        <div className="h-4 overflow-hidden rounded bg-neutral-100" role="img" aria-label={`${f.nombre}: ${f.porcentaje} %`}>
                            <div className="h-full bg-legado-verde" style={{ width: `${Math.min(100, f.porcentaje)}%` }} />
                        </div>
                        <span className="text-right font-mono text-xs">
                            {puntos(f.obtenido)} / {puntos(f.maximo)} · {f.porcentaje}%
                        </span>
                    </div>
                ))}
            </div>
        </section>
    );
}

export default function InformeEvaluacion({ evaluacion: ev, items, porCiclo, porEstandar, acciones }: Props) {
    const borrador = ev.estado === 'borrador';
    const brechas = items.filter((i) => i.calificacion === 'no_cumple');
    const dg = ev.datos_generales;

    return (
        <div className="min-h-screen bg-neutral-100 py-6 print:bg-white print:py-0">
            <Head title={`Informe · Evaluación inicial · ${ev.empresa}`} />
            <style>{`@media print { @page { size: letter; margin: 14mm; } .no-imprimir { display: none !important; }
                .informe-bloque { break-inside: avoid; } tr { break-inside: avoid; } thead { display: table-header-group; } }`}</style>

            <div className="no-imprimir mx-auto mb-4 flex max-w-4xl items-center justify-between px-4">
                <Link href={`/evaluaciones/${ev.id}`} className="inline-flex items-center gap-1 text-sm text-neutral-600 hover:text-neutral-900">
                    <ArrowLeft className="h-4 w-4" /> Volver a la evaluación
                </Link>
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-legado-verde px-4 py-2 text-sm font-medium text-white">
                    <Printer className="h-4 w-4" /> Imprimir / Guardar PDF
                </button>
            </div>

            <article className="relative mx-auto max-w-4xl bg-white p-8 text-neutral-900 shadow-sm print:max-w-none print:p-0 print:shadow-none">
                {borrador && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center print:fixed" aria-hidden="true">
                        <span className="-rotate-30 text-8xl font-black tracking-widest text-neutral-200/70">BORRADOR</span>
                    </div>
                )}

                <header className="informe-bloque flex items-center justify-between gap-4 border-b-2 border-legado-verde pb-4">
                    <img src="/img/mi-legado-logo.png" alt="Mi legado – Es tu seguridad." className="h-14 w-auto" />
                    <div className="text-right">
                        <p className="text-lg font-bold">Evaluación inicial – Estándares Mínimos</p>
                        <p className="text-sm text-neutral-600">Resolución 0312 de 2019 · F-HSEQ-120</p>
                        <p className="text-sm text-neutral-600">{ev.fecha}</p>
                    </div>
                </header>

                <section className="informe-bloque mt-6 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2 print:grid-cols-2">
                    <p><b>Empresa:</b> {dg.razon_social ?? ev.empresa}</p>
                    <p><b>NIT:</b> {dg.nit ?? ev.nit}</p>
                    <p><b>Dirección:</b> {dg.direccion || '—'}</p>
                    <p><b>Teléfono:</b> {dg.telefono || '—'}</p>
                    <p><b>Representante legal:</b> {dg.representante_legal || '—'}{dg.cargo_representante ? ` (${dg.cargo_representante})` : ''}</p>
                    <p><b>Correo:</b> {dg.correo || '—'}</p>
                    <p className="sm:col-span-2 print:col-span-2">
                        <b>Actividad económica:</b> {dg.actividad_codigo ? `${dg.actividad_codigo} · CIIU ${dg.ciiu} · ${dg.actividad_descripcion}` : '—'}
                    </p>
                    <p><b>Realizó la evaluación:</b> {ev.evaluador}</p>
                    <p><b>Lugar:</b> {ev.lugar || '—'}</p>
                </section>

                <section className="informe-bloque mt-6 grid gap-4 rounded-xl border border-neutral-200 p-4 text-sm sm:grid-cols-3 print:grid-cols-3">
                    <div>
                        <p className="text-xs text-neutral-500">Trabajadores · Clase de riesgo · CIIU</p>
                        <p className="font-semibold">
                            {ev.numero_trabajadores} · Clase {CLASES[(ev.clase_riesgo ?? 1) - 1]}
                            {dg.ciiu ? ` · CIIU ${dg.ciiu}` : ''}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-neutral-500">Estándares que aplican</p>
                        <p className="font-semibold">
                            {ev.grupo} ({ev.articulo})
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-neutral-500">Resultado</p>
                        <p className="flex items-center gap-2">
                            <span className="font-mono text-2xl font-bold">{puntos(ev.puntaje)}</span>
                            {ev.valoracion && <span className={`rounded px-2 py-0.5 text-xs font-semibold ${COLOR_NIVEL[ev.valoracion]}`}>{ev.valoracionLegible}</span>}
                        </p>
                    </div>
                    {acciones.length > 0 && (
                        <ul className="list-disc space-y-1 pl-5 text-sm sm:col-span-3 print:col-span-3">
                            {acciones.map((a) => (
                                <li key={a}>{a}</li>
                            ))}
                        </ul>
                    )}
                </section>

                <Barras titulo="Resultado por ciclo PHVA" filas={porCiclo} />
                <Barras titulo="Resultado por estándar" filas={porEstandar} />

                <section className="mt-8">
                    <h2 className="text-sm font-bold tracking-wider text-legado-verde uppercase">Tabla de valores</h2>
                    <table className="mt-3 w-full border-collapse text-xs">
                        <thead>
                            <tr className="border-b border-neutral-300 text-left">
                                <th className="py-1 pr-2">Numeral</th>
                                <th className="py-1 pr-2">Ítem</th>
                                <th className="py-1 pr-2 text-right">Valor</th>
                                <th className="py-1 pr-2">Calificación</th>
                                <th className="py-1 text-right">Puntaje</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((i) => (
                                <tr key={i.id} className="border-b border-neutral-100">
                                    <td className="py-1 pr-2 font-mono">{i.numeral}</td>
                                    <td className="py-1 pr-2">{i.descripcion}</td>
                                    <td className="py-1 pr-2 text-right">{puntos(i.valor)}</td>
                                    <td className="py-1 pr-2">{i.por_tamano ? 'No aplica por tamaño' : CALIF[i.calificacion]}</td>
                                    <td className="py-1 text-right">{puntos(i.puntaje)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>

                <section className="mt-8">
                    <h2 className="text-sm font-bold tracking-wider text-legado-verde uppercase">Brechas y plan de acción ({brechas.length})</h2>
                    {brechas.length === 0 ? (
                        <p className="mt-2 text-sm">No hay estándares en "No cumple".</p>
                    ) : (
                        <table className="mt-3 w-full border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-neutral-300 text-left">
                                    <th className="py-1 pr-2">Numeral</th>
                                    <th className="py-1 pr-2">Actividades</th>
                                    <th className="py-1 pr-2">Responsable</th>
                                    <th className="py-1 pr-2">Plazo</th>
                                    <th className="py-1">Recursos</th>
                                </tr>
                            </thead>
                            <tbody>
                                {brechas.map((i) => (
                                    <tr key={i.id} className="border-b border-neutral-100 align-top">
                                        <td className="py-1 pr-2 font-mono">{i.numeral}</td>
                                        <td className="py-1 pr-2 whitespace-pre-line">
                                            <span className="text-neutral-500">{i.descripcion}. </span>
                                            {i.plan_actividades || '—'}
                                        </td>
                                        <td className="py-1 pr-2">{i.plan_responsable || '—'}</td>
                                        <td className="py-1 pr-2">{i.plan_fecha || '—'}</td>
                                        <td className="py-1">{i.plan_recursos || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </section>

                <section className="informe-bloque mt-12 grid grid-cols-2 gap-12 text-sm">
                    <div className="border-t border-neutral-400 pt-2">
                        <p className="font-semibold">Empleador o contratante</p>
                        <p className="text-neutral-600">{dg.representante_legal}</p>
                    </div>
                    <div className="border-t border-neutral-400 pt-2">
                        <p className="font-semibold">Responsable de la evaluación</p>
                        <p className="text-neutral-600">{ev.evaluador}</p>
                    </div>
                </section>
            </article>
        </div>
    );
}
