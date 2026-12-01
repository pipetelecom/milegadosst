import type { KeyboardEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AYUDA_TIPO, TESTIGO_VACIO, type Testigo } from '../eventos';
import Campo, { botonSecundario, entrada, Seccion } from './Campo';

export type DatosEvento = {
    trabajador_id: number | '';
    tipo: string;
    ocurrido_en: string;
    lugar: string;
    descripcion: string;
    jefe_inmediato_nombre: string;
    jefe_inmediato_telefono: string;
    parte_cuerpo: string;
    tipo_lesion: string;
    agente: string;
    mecanismo: string;
    dias_incapacidad: string;
    testigos: Testigo[];
};

export type ColaboradorOpcion = { id: number; nombres: string; apellidos: string; cargo: string | null; numero_documento?: string };

type Props = {
    data: DatosEvento;
    setData: <K extends keyof DatosEvento>(campo: K, valor: DatosEvento[K]) => void;
    errors: Partial<Record<string, string>>;
    colaboradores: ColaboradorOpcion[];
    tipos: Record<string, string>;
    ahora: string;
    sinEmpresa?: boolean;
};

/** Campos del evento: los usa el registro y la edición del ticket. */
export default function CamposEvento({ data, setData, errors, colaboradores, tipos, ahora, sinEmpresa = false }: Props) {
    const testigo = (i: number, campo: keyof Testigo, valor: string) =>
        setData(
            'testigos',
            data.testigos.map((t, j) => (j === i ? { ...t, [campo]: valor } : t)),
        );
    const sinEnter = (e: KeyboardEvent) => e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && e.preventDefault();

    return (
        <div className="space-y-8" onKeyDown={sinEnter}>
            <Seccion titulo="Qué pasó">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Colaborador afectado *" error={errors.trabajador_id} className="sm:col-span-2">
                        <select
                            className={entrada}
                            value={data.trabajador_id}
                            onChange={(e) => setData('trabajador_id', e.target.value ? Number(e.target.value) : '')}
                            disabled={sinEmpresa}
                        >
                            <option value="">{sinEmpresa ? 'Primero elija la empresa' : 'Seleccione…'}</option>
                            {colaboradores.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.apellidos} {c.nombres}
                                    {c.cargo ? ` · ${c.cargo}` : ''}
                                </option>
                            ))}
                        </select>
                    </Campo>
                    <Campo etiqueta="Tipo de evento *" error={errors.tipo} ayuda={AYUDA_TIPO[data.tipo]} className="sm:col-span-2">
                        <select className={entrada} value={data.tipo} onChange={(e) => setData('tipo', e.target.value)}>
                            <option value="">Seleccione…</option>
                            {Object.entries(tipos).map(([v, t]) => (
                                <option key={v} value={v}>
                                    {t}
                                </option>
                            ))}
                        </select>
                    </Campo>
                    <Campo etiqueta="Fecha y hora en que ocurrió *" error={errors.ocurrido_en}>
                        <input type="datetime-local" className={entrada} max={ahora} value={data.ocurrido_en} onChange={(e) => setData('ocurrido_en', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Lugar *" error={errors.lugar}>
                        <input className={entrada} value={data.lugar} onChange={(e) => setData('lugar', e.target.value)} placeholder="Taller de corte, bodega, vía…" />
                    </Campo>
                    <Campo etiqueta="Descripción de lo que pasó *" error={errors.descripcion} className="sm:col-span-2">
                        <textarea
                            className={`${entrada} min-h-28`}
                            value={data.descripcion}
                            onChange={(e) => setData('descripcion', e.target.value)}
                            placeholder="Qué estaba haciendo, qué pasó y qué consecuencia tuvo."
                        />
                    </Campo>
                    <Campo etiqueta="Jefe inmediato que reportó *" error={errors.jefe_inmediato_nombre}>
                        <input className={entrada} value={data.jefe_inmediato_nombre} onChange={(e) => setData('jefe_inmediato_nombre', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Teléfono del jefe inmediato" error={errors.jefe_inmediato_telefono}>
                        <input className={entrada} inputMode="tel" value={data.jefe_inmediato_telefono} onChange={(e) => setData('jefe_inmediato_telefono', e.target.value)} />
                    </Campo>
                </div>
            </Seccion>

            <Seccion titulo="Lesión" descripcion="Opcional. Se puede completar después.">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Parte del cuerpo afectada" error={errors.parte_cuerpo}>
                        <input className={entrada} value={data.parte_cuerpo} onChange={(e) => setData('parte_cuerpo', e.target.value)} placeholder="Mano derecha, espalda…" />
                    </Campo>
                    <Campo etiqueta="Tipo de lesión" error={errors.tipo_lesion}>
                        <input className={entrada} value={data.tipo_lesion} onChange={(e) => setData('tipo_lesion', e.target.value)} placeholder="Herida, golpe, torcedura…" />
                    </Campo>
                    <Campo etiqueta="Agente" error={errors.agente} ayuda="Con qué se lesionó: máquina, herramienta, material…">
                        <input className={entrada} value={data.agente} onChange={(e) => setData('agente', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Mecanismo" error={errors.mecanismo} ayuda="Cómo: caída, golpe, atrapamiento, contacto…">
                        <input className={entrada} value={data.mecanismo} onChange={(e) => setData('mecanismo', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Días de incapacidad" error={errors.dias_incapacidad}>
                        <input type="number" min={0} className={entrada} value={data.dias_incapacidad} onChange={(e) => setData('dias_incapacidad', e.target.value)} />
                    </Campo>
                </div>
            </Seccion>

            <Seccion titulo="Testigos" descripcion="Opcional. Hasta 10.">
                <div className="space-y-4">
                    {data.testigos.map((t, i) => (
                        <div key={i} className="grid gap-3 rounded-xl border border-neutral-200 p-4 sm:grid-cols-3">
                            <Campo etiqueta={`Testigo ${i + 1} · nombre *`} error={errors[`testigos.${i}.nombre`]}>
                                <input className={entrada} value={t.nombre} onChange={(e) => testigo(i, 'nombre', e.target.value)} />
                            </Campo>
                            <Campo etiqueta="Documento" error={errors[`testigos.${i}.documento`]}>
                                <input className={entrada} value={t.documento} onChange={(e) => testigo(i, 'documento', e.target.value)} />
                            </Campo>
                            <Campo etiqueta="Teléfono" error={errors[`testigos.${i}.telefono`]}>
                                <input className={entrada} value={t.telefono} onChange={(e) => testigo(i, 'telefono', e.target.value)} />
                            </Campo>
                            <Campo etiqueta="Qué vio" error={errors[`testigos.${i}.version`]} className="sm:col-span-3">
                                <textarea className={`${entrada} min-h-16`} value={t.version} onChange={(e) => testigo(i, 'version', e.target.value)} />
                            </Campo>
                            <button
                                type="button"
                                onClick={() => setData('testigos', data.testigos.filter((_, j) => j !== i))}
                                className="inline-flex items-center gap-1 justify-self-start text-sm text-red-600 hover:underline"
                            >
                                <Trash2 className="h-4 w-4" /> Quitar testigo
                            </button>
                        </div>
                    ))}
                    {data.testigos.length < 10 && (
                        <button type="button" className={botonSecundario} onClick={() => setData('testigos', [...data.testigos, { ...TESTIGO_VACIO }])}>
                            <Plus className="h-4 w-4" /> Agregar testigo
                        </button>
                    )}
                </div>
            </Seccion>
        </div>
    );
}
