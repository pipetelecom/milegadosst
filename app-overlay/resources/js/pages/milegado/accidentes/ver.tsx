import { Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, Download, FileText, Loader2, Pencil, Trash2 } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { botonPrincipal, botonSecundario, entrada } from '../../../milegado/components/Campo';
import CamposEvento, { type ColaboradorOpcion, type DatosEvento } from '../../../milegado/components/CamposEvento';
import Insignia from '../../../milegado/components/Insignia';
import ReporteArlForm from '../../../milegado/components/ReporteArlForm';
import Semaforo, { type Plazo } from '../../../milegado/components/Semaforo';
import SubirArchivo from '../../../milegado/components/SubirArchivo';
import { colorEstado, colorTipo, type Testigo } from '../../../milegado/eventos';
import AppLayout from '../../../milegado/layouts/AppLayout';

type Reporte = { fecha: string | null; radicado: string | null };

type Evento = {
    id: number;
    consecutivo: string;
    tipo: string;
    tipoLegible: string;
    estado: string;
    estadoLegible: string;
    esIncidente: boolean;
    esGrave: boolean;
    empresa: string | null;
    arlEmpresa: string | null;
    colaborador: { id: number; nombre: string; documento: string; cargo: string | null; telefono: string | null; eps: string | null; arl: string | null } | null;
    trabajador_id: number;
    ocurrido: string;
    ocurrido_en: string;
    lugar: string;
    descripcion: string;
    jefe_inmediato_nombre: string | null;
    jefe_inmediato_telefono: string | null;
    parte_cuerpo: string | null;
    tipo_lesion: string | null;
    agente: string | null;
    mecanismo: string | null;
    dias_incapacidad: number | null;
    testigos: Partial<Testigo>[];
    reportes: { arl: Reporte; eps: Reporte; mintrabajo: Reporte };
    plazos: { arlEps: Plazo | null; mintrabajo: Plazo | null; investigacion: Plazo | null };
    registradoPor: string | null;
    registrado: string;
};

type Archivo = { id: number; nombre: string; categoria: string; tamano: number; subidoPor: string | null; fecha: string };

type Historia = {
    id: number;
    accion: string;
    usuario: string;
    fecha: string;
    estadoAnterior: string | null;
    estadoNuevo: string | null;
    detalle: Record<string, unknown> | null;
};

type Props = {
    evento: Evento;
    archivos: Archivo[];
    historial: Historia[];
    colaboradores: ColaboradorOpcion[];
    tipos: Record<string, string>;
    categorias: Record<string, string>;
    puedeEditar: boolean;
    puedeBorrar: boolean;
    ahora: string;
};

const NOMBRE_CAMPO: Record<string, string> = {
    trabajador_id: 'colaborador',
    tipo: 'tipo',
    ocurrido_en: 'fecha y hora',
    lugar: 'lugar',
    descripcion: 'descripción',
    jefe_inmediato_nombre: 'jefe inmediato',
    jefe_inmediato_telefono: 'teléfono del jefe',
    parte_cuerpo: 'parte del cuerpo',
    tipo_lesion: 'tipo de lesión',
    agente: 'agente',
    mecanismo: 'mecanismo',
    dias_incapacidad: 'días de incapacidad',
    testigos: 'testigos',
};

function tamano(bytes: number) {
    return bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function textoHistoria(h: Historia): ReactNode {
    const d = h.detalle ?? {};
    switch (h.accion) {
        case 'creado':
            return 'registró el evento';
        case 'cambio_estado':
            return (
                <>
                    cambió el estado de <b>{h.estadoAnterior}</b> a <b>{h.estadoNuevo}</b>
                </>
            );
        case 'reporte_registrado':
            return `registró el reporte${d.radicado_arl ? ` · radicado ARL ${d.radicado_arl}` : ''}${d.radicado_eps ? ` · EPS ${d.radicado_eps}` : ''}${d.radicado_mintrabajo ? ` · Ministerio ${d.radicado_mintrabajo}` : ''}`;
        case 'reporte_mintrabajo':
            return `registró el reporte al Ministerio de Trabajo${d.radicado_mintrabajo ? ` · radicado ${d.radicado_mintrabajo}` : ''}`;
        case 'archivo_subido':
            return `subió ${String(d.categoria ?? 'un archivo').toLowerCase()}: ${String(d.nombre ?? '')}`;
        case 'archivo_borrado':
            return `borró el archivo ${String(d.nombre ?? '')} · motivo: ${String(d.motivo ?? '')}`;
        case 'dato_editado': {
            const campos = Object.keys((d.campos as Record<string, unknown>) ?? {}).map((c) => NOMBRE_CAMPO[c] ?? c);
            return `editó ${campos.join(', ')}`;
        }
        case 'borrado':
            return `borró el ticket · motivo: ${String(d.motivo ?? '')}`;
        default:
            return h.accion.replace(/_/g, ' ');
    }
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
    return (
        <div>
            <dt className="text-xs font-medium tracking-wide text-neutral-500 uppercase">{etiqueta}</dt>
            <dd className="mt-0.5 text-sm whitespace-pre-line text-neutral-900">{children || '—'}</dd>
        </div>
    );
}

function Tarjeta({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) {
    return (
        <section className="rounded-2xl border border-neutral-200 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold tracking-wider text-neutral-500 uppercase">{titulo}</h2>
                {accion}
            </div>
            {children}
        </section>
    );
}

export default function VerEvento({ evento, archivos, historial, colaboradores, tipos, categorias, puedeEditar, puedeBorrar, ahora }: Props) {
    const [reportando, setReportando] = useState<null | 'completo' | 'ministerio'>(null);
    const [editando, setEditando] = useState(false);

    const faltaReporteArl = !evento.esIncidente && !evento.plazos.arlEps?.cumplido;
    const faltaMinisterio = evento.esGrave && !evento.plazos.mintrabajo?.cumplido && !faltaReporteArl;

    const edicion = useForm<DatosEvento>({
        trabajador_id: evento.trabajador_id,
        tipo: evento.tipo,
        ocurrido_en: evento.ocurrido_en,
        lugar: evento.lugar,
        descripcion: evento.descripcion,
        jefe_inmediato_nombre: evento.jefe_inmediato_nombre ?? '',
        jefe_inmediato_telefono: evento.jefe_inmediato_telefono ?? '',
        parte_cuerpo: evento.parte_cuerpo ?? '',
        tipo_lesion: evento.tipo_lesion ?? '',
        agente: evento.agente ?? '',
        mecanismo: evento.mecanismo ?? '',
        dias_incapacidad: evento.dias_incapacidad?.toString() ?? '',
        testigos: evento.testigos.map((t) => ({ nombre: t.nombre ?? '', documento: t.documento ?? '', telefono: t.telefono ?? '', version: t.version ?? '' })),
    });

    const guardarEdicion = (e: FormEvent) => {
        e.preventDefault();
        edicion.put(`/accidentes/${evento.id}`, { preserveScroll: true, onSuccess: () => setEditando(false) });
    };

    const comentario = useForm({ texto: '' });
    const comentar = (e: FormEvent) => {
        e.preventDefault();
        comentario.post(`/accidentes/${evento.id}/comentarios`, { preserveScroll: true, onSuccess: () => comentario.reset() });
    };

    const pedirMotivo = (que: string) => {
        const motivo = window.prompt(`Escriba el motivo para borrar ${que}. Quedará en el historial.`);
        return motivo && motivo.trim() ? motivo.trim() : null;
    };

    const borrarArchivo = (a: Archivo) => {
        const motivo = pedirMotivo(`el archivo ${a.nombre}`);
        if (motivo) router.delete(`/archivos/${a.id}`, { data: { motivo }, preserveScroll: true });
    };

    const borrarTicket = () => {
        const motivo = pedirMotivo(`el ticket ${evento.consecutivo}`);
        if (motivo) router.delete(`/accidentes/${evento.id}`, { data: { motivo } });
    };

    const plazos = [evento.plazos.arlEps, evento.plazos.mintrabajo, evento.plazos.investigacion].filter((p): p is Plazo => p !== null);

    return (
        <AppLayout titulo={`${evento.consecutivo} · ${evento.tipoLegible}`}>
            <Link href="/accidentes" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-800">
                <ArrowLeft className="h-4 w-4" /> Accidentes e incidentes
            </Link>

            <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="font-mono text-2xl font-bold">{evento.consecutivo}</h1>
                        <Insignia color={colorTipo(evento.tipo)}>{evento.tipoLegible}</Insignia>
                        <Insignia color={colorEstado(evento.estado)}>{evento.estadoLegible}</Insignia>
                    </div>
                    <p className="mt-1 text-sm text-neutral-600">
                        {evento.colaborador?.nombre}
                        {evento.colaborador?.cargo ? ` · ${evento.colaborador.cargo}` : ''} · {evento.empresa}
                    </p>
                    <p className="text-sm text-neutral-500">
                        Ocurrió {evento.ocurrido} · {evento.lugar}
                    </p>
                </div>
                {puedeBorrar && (
                    <button type="button" onClick={borrarTicket} className="inline-flex items-center gap-1 text-sm text-red-600 hover:underline">
                        <Trash2 className="h-4 w-4" /> Borrar ticket
                    </button>
                )}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-2">
                    <Tarjeta titulo="Plazos y reportes">
                        <ul className="space-y-2">
                            {plazos.map((p) => (
                                <li key={p.etiqueta}>
                                    <Semaforo plazo={p} />
                                </li>
                            ))}
                        </ul>
                        {evento.esIncidente && <p className="mt-3 text-sm text-neutral-500">Los incidentes no se reportan a la ARL. La investigación se registra en la siguiente etapa.</p>}

                        {(evento.reportes.arl.fecha || evento.reportes.mintrabajo.fecha) && (
                            <dl className="mt-4 grid gap-4 border-t border-neutral-100 pt-4 sm:grid-cols-3">
                                <Dato etiqueta="ARL">{evento.reportes.arl.fecha && `${evento.reportes.arl.fecha} · radicado ${evento.reportes.arl.radicado}`}</Dato>
                                <Dato etiqueta="EPS">
                                    {evento.reportes.eps.fecha && `${evento.reportes.eps.fecha}${evento.reportes.eps.radicado ? ` · radicado ${evento.reportes.eps.radicado}` : ''}`}
                                </Dato>
                                {evento.esGrave && (
                                    <Dato etiqueta="Ministerio de Trabajo">
                                        {evento.reportes.mintrabajo.fecha &&
                                            `${evento.reportes.mintrabajo.fecha}${evento.reportes.mintrabajo.radicado ? ` · radicado ${evento.reportes.mintrabajo.radicado}` : ''}`}
                                    </Dato>
                                )}
                            </dl>
                        )}

                        {puedeEditar && reportando === null && (faltaReporteArl || faltaMinisterio) && (
                            <div className="mt-4 flex flex-wrap gap-3">
                                {faltaReporteArl && (
                                    <button type="button" className={botonPrincipal} onClick={() => setReportando('completo')}>
                                        Registrar reporte a ARL y EPS
                                    </button>
                                )}
                                {faltaMinisterio && (
                                    <button type="button" className={botonPrincipal} onClick={() => setReportando('ministerio')}>
                                        Registrar reporte al Ministerio
                                    </button>
                                )}
                            </div>
                        )}
                        {reportando && (
                            <div className="mt-4">
                                <ReporteArlForm
                                    eventoId={evento.id}
                                    esGrave={evento.esGrave}
                                    soloMinisterio={reportando === 'ministerio'}
                                    ahora={ahora}
                                    arlEmpresa={evento.colaborador?.arl || evento.arlEmpresa}
                                    alTerminar={() => setReportando(null)}
                                />
                            </div>
                        )}
                        {!puedeEditar && faltaReporteArl && <p className="mt-4 text-sm text-neutral-500">Mi legado registrará el reporte a la ARL y a la EPS.</p>}
                    </Tarjeta>

                    <Tarjeta
                        titulo="Datos del evento"
                        accion={
                            puedeEditar &&
                            !editando && (
                                <button type="button" className={botonSecundario} onClick={() => setEditando(true)}>
                                    <Pencil className="h-4 w-4" /> Editar
                                </button>
                            )
                        }
                    >
                        {editando ? (
                            <form onSubmit={guardarEdicion} className="space-y-6">
                                <CamposEvento
                                    data={edicion.data}
                                    setData={(campo, valor) => edicion.setData(campo, valor as never)}
                                    errors={edicion.errors}
                                    colaboradores={colaboradores}
                                    tipos={tipos}
                                    ahora={ahora}
                                />
                                <div className="flex flex-wrap gap-3">
                                    <button type="submit" className={botonPrincipal} disabled={edicion.processing}>
                                        {edicion.processing && <Loader2 className="h-4 w-4 animate-spin" />}
                                        Guardar cambios
                                    </button>
                                    <button
                                        type="button"
                                        className={botonSecundario}
                                        onClick={() => {
                                            edicion.reset();
                                            edicion.clearErrors();
                                            setEditando(false);
                                        }}
                                    >
                                        Cancelar
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <dl className="grid gap-4 sm:grid-cols-2">
                                <div className="sm:col-span-2">
                                    <Dato etiqueta="Descripción">{evento.descripcion}</Dato>
                                </div>
                                <Dato etiqueta="Jefe inmediato">
                                    {evento.jefe_inmediato_nombre}
                                    {evento.jefe_inmediato_telefono ? ` · ${evento.jefe_inmediato_telefono}` : ''}
                                </Dato>
                                <Dato etiqueta="Colaborador">
                                    {evento.colaborador && `${evento.colaborador.documento}${evento.colaborador.telefono ? ` · ${evento.colaborador.telefono}` : ''}`}
                                    {evento.colaborador?.eps ? `\nEPS ${evento.colaborador.eps}` : ''}
                                </Dato>
                                <Dato etiqueta="Parte del cuerpo">{evento.parte_cuerpo}</Dato>
                                <Dato etiqueta="Tipo de lesión">{evento.tipo_lesion}</Dato>
                                <Dato etiqueta="Agente">{evento.agente}</Dato>
                                <Dato etiqueta="Mecanismo">{evento.mecanismo}</Dato>
                                <Dato etiqueta="Días de incapacidad">{evento.dias_incapacidad?.toString()}</Dato>
                                <div className="sm:col-span-2">
                                    <Dato etiqueta="Testigos">
                                        {evento.testigos.length > 0 &&
                                            evento.testigos
                                                .map((t) => `${t.nombre}${t.documento ? ` (${t.documento})` : ''}${t.telefono ? ` · ${t.telefono}` : ''}${t.version ? `\n  "${t.version}"` : ''}`)
                                                .join('\n')}
                                    </Dato>
                                </div>
                            </dl>
                        )}
                    </Tarjeta>

                    <Tarjeta titulo={`Archivos (${archivos.length})`}>
                        {archivos.length > 0 && (
                            <ul className="mb-4 divide-y divide-neutral-100">
                                {archivos.map((a) => (
                                    <li key={a.id} className="flex flex-wrap items-center gap-3 py-2">
                                        <FileText className="h-5 w-5 shrink-0 text-neutral-400" />
                                        <div className="min-w-0 flex-1">
                                            <a href={`/archivos/${a.id}`} className="block truncate text-sm font-medium text-neutral-900 hover:underline">
                                                {a.nombre}
                                            </a>
                                            <p className="text-xs text-neutral-500">
                                                {a.categoria} · {tamano(a.tamano)} · {a.subidoPor} · {a.fecha}
                                            </p>
                                        </div>
                                        <a href={`/archivos/${a.id}`} className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100" aria-label={`Descargar ${a.nombre}`}>
                                            <Download className="h-4 w-4" />
                                        </a>
                                        {puedeBorrar && (
                                            <button type="button" onClick={() => borrarArchivo(a)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label={`Borrar ${a.nombre}`}>
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                        <SubirArchivo eventoId={evento.id} categorias={categorias} />
                    </Tarjeta>
                </div>

                <Tarjeta titulo="Historial y comentarios">
                    <ol className="space-y-4">
                        {historial.map((h) => (
                            <li key={h.id} className="border-l-2 border-neutral-200 pl-3">
                                <p className="text-xs text-neutral-500">
                                    {h.fecha} · <span className="font-medium text-neutral-700">{h.usuario}</span>
                                </p>
                                {h.accion === 'comentario' ? (
                                    <p className="mt-1 rounded-lg bg-neutral-50 px-3 py-2 text-sm whitespace-pre-line text-neutral-900">{String(h.detalle?.texto ?? '')}</p>
                                ) : (
                                    <p className="mt-0.5 text-sm text-neutral-800">{textoHistoria(h)}</p>
                                )}
                            </li>
                        ))}
                    </ol>
                    <form onSubmit={comentar} className="mt-6 space-y-2">
                        <textarea
                            className={`${entrada} min-h-20`}
                            placeholder="Escribir un comentario…"
                            value={comentario.data.texto}
                            onChange={(e) => comentario.setData('texto', e.target.value)}
                            aria-label="Comentario"
                        />
                        {comentario.errors.texto && <p className="text-sm text-red-600">{comentario.errors.texto}</p>}
                        <button type="submit" className={botonSecundario} disabled={comentario.processing || !comentario.data.texto.trim()}>
                            Comentar
                        </button>
                    </form>
                </Tarjeta>
            </div>
        </AppLayout>
    );
}
