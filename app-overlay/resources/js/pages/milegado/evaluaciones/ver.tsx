import { Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, FileText, Loader2, Pencil, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { botonPrincipal, botonSecundario } from '../../../milegado/components/Campo';
import DatosEvaluacion, { type FormDatos } from '../../../milegado/components/DatosEvaluacion';
import Insignia from '../../../milegado/components/Insignia';
import ItemEvaluacion from '../../../milegado/components/ItemEvaluacion';
import { CLASES, COLOR_NIVEL, type DatosGenerales, type Evaluacion, type Item, puntos } from '../../../milegado/evaluacion';
import AppLayout from '../../../milegado/layouts/AppLayout';

type Props = {
    evaluacion: Evaluacion;
    items: Item[];
    ciclos: Record<string, string>;
    puedeGestionar: boolean;
    puedeBorrar: boolean;
};

export default function VerEvaluacion({ evaluacion: ev, items, ciclos, puedeGestionar, puedeBorrar }: Props) {
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const [ocultarPorTamano, setOcultarPorTamano] = useState(true);
    const [editandoDatos, setEditandoDatos] = useState(false);
    const [finalizando, setFinalizando] = useState(false);
    // Mientras se guarda algo, los demás ítems esperan: una visita nueva cancelaría la anterior.
    const [ocupado, setOcupado] = useState(false);
    useEffect(() => {
        const quitarInicio = router.on('start', () => setOcupado(true));
        const quitarFin = router.on('finish', () => setOcupado(false));
        return () => {
            quitarInicio();
            quitarFin();
        };
    }, []);

    const datos = useForm<FormDatos & { confirmar_descarte: boolean }>({
        fecha: ev.fechaIso,
        lugar: ev.lugar ?? '',
        evaluador: ev.evaluadorTexto ?? ev.evaluador ?? '',
        numero_trabajadores: ev.numero_trabajadores ?? '',
        clase_riesgo: ev.clase_riesgo ?? 1,
        datos_generales: ev.datos_generales as DatosGenerales,
        confirmar_descarte: false,
    });
    const descarte = datos.errors.confirmar_descarte;

    const guardarDatos = (e?: FormEvent, confirmar = false) => {
        e?.preventDefault();
        datos.transform((d) => ({ ...d, confirmar_descarte: confirmar }));
        datos.put(`/evaluaciones/${ev.id}/datos`, { preserveScroll: true, onSuccess: () => setEditandoDatos(false) });
    };

    // Agrupa por ciclo y estándar, en el orden del Excel.
    const grupos = useMemo(() => {
        const porCiclo = new Map<string, Map<string, Item[]>>();
        for (const it of items) {
            if (ocultarPorTamano && it.por_tamano) continue;
            const c = porCiclo.get(it.ciclo) ?? new Map<string, Item[]>();
            c.set(it.grupo, [...(c.get(it.grupo) ?? []), it]);
            porCiclo.set(it.ciclo, c);
        }
        return porCiclo;
    }, [items, ocultarPorTamano]);

    const finalizar = () => {
        setFinalizando(true);
        router.post(`/evaluaciones/${ev.id}/finalizar`, {}, { preserveScroll: true, onFinish: () => setFinalizando(false) });
    };

    const borrar = () => {
        if (window.confirm('¿Borrar esta evaluación en curso? Se pierden sus calificaciones.')) router.delete(`/evaluaciones/${ev.id}`);
    };

    const enCurso = ev.estado === 'borrador';

    return (
        <AppLayout titulo={`Evaluación inicial · ${ev.empresa}`}>
            <Link href={`/evaluaciones?empresa=${ev.empresaId}`} className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-800">
                <ArrowLeft className="h-4 w-4" /> Evaluación inicial
            </Link>
            <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">{ev.empresa}</h1>
                    <p className="mt-1 text-sm text-neutral-600">
                        {ev.fecha} · {ev.evaluador} · {ev.numero_trabajadores} trabajadores · Clase {CLASES[(ev.clase_riesgo ?? 1) - 1]} · <b>{ev.grupo} estándares</b> ({ev.articulo})
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link href={`/evaluaciones/${ev.id}/informe`} className={botonSecundario}>
                        <FileText className="h-4 w-4" /> {enCurso ? 'Ver informe (borrador)' : 'Informe'}
                    </Link>
                    {puedeBorrar && (
                        <button type="button" onClick={borrar} className="inline-flex items-center gap-1 px-2 text-sm text-red-600 hover:underline">
                            <Trash2 className="h-4 w-4" /> Borrar
                        </button>
                    )}
                </div>
            </div>

            {/* Resumen siempre visible */}
            <div className="sticky top-16 z-10 mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-neutral-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
                <div>
                    <p className="text-xs text-neutral-500">Puntaje</p>
                    <p className="font-mono text-2xl font-bold">{puntos(ev.puntaje)}</p>
                </div>
                {ev.valoracion && <Insignia color={COLOR_NIVEL[ev.valoracion]}>{ev.valoracionLegible}</Insignia>}
                <Insignia color={enCurso ? 'gris' : 'verde'}>{ev.estadoLegible}</Insignia>
                {enCurso && (
                    <p className="text-sm text-neutral-600">
                        Pendientes por evaluar: <b>{ev.pendientes}</b> de {ev.aplican}
                        {ev.sinPlan > 0 && <span className="text-red-700"> · {ev.sinPlan} sin plan de acción</span>}
                    </p>
                )}
                {puedeGestionar && (
                    <button type="button" className={`${botonPrincipal} ml-auto`} onClick={finalizar} disabled={finalizando}>
                        {finalizando && <Loader2 className="h-4 w-4 animate-spin" />}
                        Finalizar evaluación
                    </button>
                )}
            </div>
            {errors.finalizar && <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors.finalizar}</p>}
            {!enCurso && ev.finalizada && <p className="mt-3 text-sm text-neutral-500">Finalizada el {ev.finalizada}. No se puede modificar; para corregir, cree una evaluación nueva.</p>}

            {/* Datos generales */}
            <section className="mt-6 rounded-2xl border border-neutral-200 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold tracking-wider text-neutral-500 uppercase">Datos generales</h2>
                    {puedeGestionar && !editandoDatos && (
                        <button type="button" className={botonSecundario} onClick={() => setEditandoDatos(true)}>
                            <Pencil className="h-4 w-4" /> Editar
                        </button>
                    )}
                </div>
                {editandoDatos ? (
                    <form onSubmit={guardarDatos} className="mt-4 space-y-6">
                        <DatosEvaluacion
                            data={datos.data}
                            setData={(c, v) => {
                                // El aviso de descarte vale para los valores que lo produjeron.
                                if (c === 'numero_trabajadores' || c === 'clase_riesgo') datos.clearErrors('confirmar_descarte');
                                datos.setData(c, v as never);
                            }}
                            errors={datos.errors}
                        />
                        {descarte && (
                            <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                                Con este cambio, <b>{descarte}</b> {descarte === '1' ? 'estándar calificado deja' : 'estándares calificados dejan'} de aplicar y se
                                perderá su calificación.
                                <button type="button" className={`${botonPrincipal} ml-3`} onClick={() => guardarDatos(undefined, true)}>
                                    Sí, recalcular
                                </button>
                            </div>
                        )}
                        <div className="flex gap-3">
                            <button type="submit" className={botonPrincipal} disabled={datos.processing}>
                                Guardar datos
                            </button>
                            <button
                                type="button"
                                className={botonSecundario}
                                onClick={() => {
                                    datos.reset();
                                    datos.clearErrors();
                                    setEditandoDatos(false);
                                }}
                            >
                                Cancelar
                            </button>
                        </div>
                    </form>
                ) : (
                    <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                        {[
                            ['NIT', ev.datos_generales.nit],
                            ['Representante legal', [ev.datos_generales.representante_legal, ev.datos_generales.cargo_representante].filter(Boolean).join(' · ')],
                            ['Dirección', ev.datos_generales.direccion],
                            ['Teléfono / correo', [ev.datos_generales.telefono, ev.datos_generales.correo].filter(Boolean).join(' · ')],
                            ['Actividad principal', ev.datos_generales.actividad_codigo ? `${ev.datos_generales.actividad_codigo} · ${ev.datos_generales.actividad_descripcion}` : null],
                            ['Lugar', ev.lugar],
                        ].map(([k, v]) => (
                            <div key={k as string}>
                                <dt className="text-xs text-neutral-500">{k}</dt>
                                <dd className="text-neutral-900">{v || '—'}</dd>
                            </div>
                        ))}
                    </dl>
                )}
            </section>

            {/* Estándares */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Estándares</h2>
                {ev.grupo !== 60 && (
                    <label className="flex items-center gap-2 text-sm text-neutral-700">
                        <input type="checkbox" checked={ocultarPorTamano} onChange={(e) => setOcultarPorTamano(e.target.checked)} className="h-4 w-4 accent-legado-verde" />
                        Ocultar los que no aplican por tamaño/riesgo
                    </label>
                )}
            </div>
            {Object.entries(ciclos).map(([ciclo, nombreCiclo]) => {
                const porGrupo = grupos.get(ciclo);
                if (!porGrupo) return null;
                return (
                    <section key={ciclo} className="mt-6">
                        <h3 className="text-sm font-bold tracking-wider text-legado-verde uppercase">{nombreCiclo}</h3>
                        {[...porGrupo.entries()].map(([grupo, lista]) => (
                            <div key={grupo} className="mt-3 space-y-3">
                                <p className="text-sm font-semibold text-neutral-700">{grupo}</p>
                                {lista.map((it) => (
                                    <ItemEvaluacion
                                        // La clave incluye el estado guardado: si un recálculo lo cambia, el formulario se rehace.
                                        key={`${it.id}-${it.por_tamano}-${it.calificacion}`}
                                        item={it}
                                        evaluacionId={ev.id}
                                        editable={puedeGestionar}
                                        ocupado={ocupado}
                                    />
                                ))}
                            </div>
                        ))}
                    </section>
                );
            })}
        </AppLayout>
    );
}
