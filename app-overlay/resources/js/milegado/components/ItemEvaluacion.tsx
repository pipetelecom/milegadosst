import { useForm } from '@inertiajs/react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { type Item, puntos } from '../evaluacion';
import Campo, { botonPrincipal, entrada } from './Campo';

const BOTONES: { valor: Item['calificacion']; texto: string; activo: string }[] = [
    { valor: 'cumple', texto: 'Cumple totalmente', activo: 'bg-legado-verde text-white ring-legado-verde' },
    { valor: 'no_cumple', texto: 'No cumple', activo: 'bg-red-600 text-white ring-red-600' },
    { valor: 'no_aplica', texto: 'No aplica', activo: 'bg-neutral-700 text-white ring-neutral-700' },
];

const ETIQUETA: Record<Item['calificacion'], string> = {
    sin_calificar: 'Pendiente',
    cumple: 'Cumple totalmente',
    no_cumple: 'No cumple',
    no_aplica: 'No aplica',
};

/** Un estándar de la evaluación: calificación, evidencias y plan de acción. */
export default function ItemEvaluacion({ item, evaluacionId, editable, ocupado = false }: { item: Item; evaluacionId: number; editable: boolean; ocupado?: boolean }) {
    const [verCriterio, setVerCriterio] = useState(false);
    const { data, setData, put, processing, errors, isDirty, transform, setDefaults } = useForm({
        calificacion: item.calificacion,
        observacion: item.observacion ?? '',
        justificacion_no_aplica: item.justificacion_no_aplica ?? '',
        plan_actividades: item.plan_actividades ?? '',
        plan_responsable: item.plan_responsable ?? '',
        plan_fecha: item.plan_fecha ?? '',
        plan_recursos: item.plan_recursos ?? '',
        plan_fundamentos: item.plan_fundamentos ?? '',
    });

    const guardar = (cambios: Partial<typeof data> = {}) => {
        // transform: el cambio recién elegido aún no está en "data" en este mismo clic.
        const enviado = { ...data, ...cambios };
        transform(() => enviado);
        put(`/evaluaciones/${evaluacionId}/items/${item.id}`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => setDefaults(enviado),
        });
    };

    const elegir = (valor: Item['calificacion']) => {
        setData('calificacion', valor);
        // "Cumple" se guarda de una vez; "No cumple" y "No aplica" piden datos antes.
        if (valor === 'cumple') guardar({ calificacion: 'cumple' });
    };

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        guardar();
    };

    const estado =
        item.calificacion === 'sin_calificar'
            ? { texto: 'Pendiente', clase: 'text-amber-700' }
            : item.calificacion === 'no_cumple' && !item.plan_actividades
              ? { texto: 'Falta plan de acción', clase: 'text-red-700' }
              : { texto: 'Evaluado', clase: 'text-legado-verde' };

    if (item.por_tamano) {
        return (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl bg-neutral-50 px-4 py-3 text-sm text-neutral-500">
                <span className="font-mono">{item.numeral}</span>
                <span className="min-w-0 flex-1">{item.descripcion}</span>
                <span>No aplica por tamaño/riesgo · {puntos(item.valor)}</span>
            </div>
        );
    }

    return (
        <form onSubmit={enviar} className="rounded-xl border border-neutral-200 p-4">
            <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                <span className="font-mono text-sm font-semibold">{item.numeral}</span>
                <p className="min-w-0 flex-1 text-sm font-medium text-neutral-900">{item.descripcion}</p>
                <span className="text-xs text-neutral-500">
                    Valor {puntos(item.valor)} · Obtenido {puntos(item.puntaje)}
                </span>
            </div>
            <p className={`mt-1 text-xs font-medium ${estado.clase}`}>{estado.texto}</p>

            {(item.criterio || item.modo_verificacion) && (
                <button type="button" onClick={() => setVerCriterio(!verCriterio)} className="mt-2 inline-flex items-center gap-1 text-xs text-neutral-600 hover:underline">
                    <ChevronDown className={`h-3 w-3 transition ${verCriterio ? 'rotate-180' : ''}`} /> Criterio y modo de verificación
                </button>
            )}
            {verCriterio && (
                <div className="mt-2 space-y-2 rounded-lg bg-neutral-50 p-3 text-xs whitespace-pre-line text-neutral-700">
                    {item.criterio && (
                        <p>
                            <b>Criterio:</b> {item.criterio}
                        </p>
                    )}
                    {item.modo_verificacion && (
                        <p>
                            <b>Modo de verificación:</b> {item.modo_verificacion}
                        </p>
                    )}
                </div>
            )}

            {editable ? (
                <>
                    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Calificación de ${item.numeral}`}>
                        {BOTONES.map((b) => (
                            <button
                                key={b.valor}
                                type="button"
                                onClick={() => elegir(b.valor)}
                                disabled={processing || ocupado}
                                aria-pressed={data.calificacion === b.valor}
                                className={`rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ${
                                    data.calificacion === b.valor ? b.activo : 'bg-white text-neutral-700 ring-neutral-300 hover:bg-neutral-50'
                                }`}
                            >
                                {b.texto}
                            </button>
                        ))}
                        {processing && <Loader2 className="h-4 w-4 animate-spin self-center text-neutral-400" />}
                    </div>
                    {errors.calificacion && <p className="mt-1 text-sm text-red-600">{errors.calificacion}</p>}

                    {data.calificacion !== 'sin_calificar' && (
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            {data.calificacion === 'no_aplica' && (
                                <Campo etiqueta="Justificación de por qué no aplica *" error={errors.justificacion_no_aplica} className="sm:col-span-2">
                                    <textarea className={`${entrada} min-h-16`} value={data.justificacion_no_aplica} onChange={(e) => setData('justificacion_no_aplica', e.target.value)} />
                                </Campo>
                            )}
                            <Campo etiqueta="Evidencias / observaciones" error={errors.observacion} className="sm:col-span-2">
                                <textarea className={`${entrada} min-h-16`} value={data.observacion} onChange={(e) => setData('observacion', e.target.value)} />
                            </Campo>
                            {data.calificacion === 'no_cumple' && (
                                <>
                                    <Campo etiqueta="Plan de acción: actividades *" error={errors.plan_actividades} className="sm:col-span-2">
                                        <textarea className={`${entrada} min-h-16`} value={data.plan_actividades} onChange={(e) => setData('plan_actividades', e.target.value)} />
                                    </Campo>
                                    <Campo etiqueta="Responsable" error={errors.plan_responsable}>
                                        <input className={entrada} value={data.plan_responsable} onChange={(e) => setData('plan_responsable', e.target.value)} />
                                    </Campo>
                                    <Campo etiqueta="Fecha (plazo)" error={errors.plan_fecha}>
                                        <input type="date" className={entrada} value={data.plan_fecha} onChange={(e) => setData('plan_fecha', e.target.value)} />
                                    </Campo>
                                    <Campo etiqueta="Recursos (administrativos y financieros)" error={errors.plan_recursos}>
                                        <input className={entrada} value={data.plan_recursos} onChange={(e) => setData('plan_recursos', e.target.value)} />
                                    </Campo>
                                    <Campo etiqueta="Fundamentos y soportes de la efectividad" error={errors.plan_fundamentos}>
                                        <input className={entrada} value={data.plan_fundamentos} onChange={(e) => setData('plan_fundamentos', e.target.value)} />
                                    </Campo>
                                </>
                            )}
                            <div className="sm:col-span-2">
                                <button type="submit" className={botonPrincipal} disabled={processing || ocupado || (!isDirty && data.calificacion === item.calificacion)}>
                                    Guardar
                                </button>
                            </div>
                        </div>
                    )}
                </>
            ) : (
                <div className="mt-2 space-y-1 text-sm text-neutral-700">
                    <p>
                        <b>{ETIQUETA[item.calificacion]}</b>
                    </p>
                    {item.justificacion_no_aplica && <p>Justificación: {item.justificacion_no_aplica}</p>}
                    {item.observacion && <p className="whitespace-pre-line">Evidencias: {item.observacion}</p>}
                    {item.calificacion === 'no_cumple' && item.plan_actividades && (
                        <p className="whitespace-pre-line">
                            Plan de acción: {item.plan_actividades}
                            {item.plan_responsable ? ` · Responsable: ${item.plan_responsable}` : ''}
                            {item.plan_fecha ? ` · Fecha: ${item.plan_fecha}` : ''}
                        </p>
                    )}
                </div>
            )}
        </form>
    );
}
