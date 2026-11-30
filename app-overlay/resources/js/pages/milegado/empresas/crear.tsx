import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import AppLayout from '../../../milegado/layouts/AppLayout';

type Modulo = { id: number; codigo: string; nombre: string };

function Campo({ etiqueta, error, children, ayuda }: { etiqueta: string; error?: string; children: ReactNode; ayuda?: string }) {
    return (
        <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">{etiqueta}</span>
            {children}
            {ayuda && !error && <span className="mt-1 block text-xs text-neutral-500">{ayuda}</span>}
            {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
        </label>
    );
}

const entrada =
    'w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-legado-verde focus:ring-2 focus:ring-legado-verde/20';

function grupo(riesgo: number, trabajadores: number) {
    if (riesgo <= 3 && trabajadores <= 10) return 7;
    if (riesgo <= 3 && trabajadores <= 50) return 21;
    return 60;
}

export default function EmpresaCrear({ modulos }: { modulos: Modulo[] }) {
    const { data, setData, post, processing, errors } = useForm({
        nit: '',
        razon_social: '',
        nombre_comercial: '',
        actividad_economica: '',
        actividad_descripcion: '',
        clase_riesgo: 1,
        numero_trabajadores: 0,
        arl: '',
        direccion: '',
        ciudad: '',
        departamento: '',
        telefono: '',
        correo: '',
        representante_legal: '',
        modulos: [] as number[],
    });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        post('/empresas');
    };

    const alternarModulo = (id: number) =>
        setData('modulos', data.modulos.includes(id) ? data.modulos.filter((m) => m !== id) : [...data.modulos, id]);

    return (
        <AppLayout titulo="Nueva empresa">
            <Link href="/empresas" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-legado-verde">
                <ArrowLeft className="h-4 w-4" /> Empresas
            </Link>
            <h1 className="mt-2 text-2xl font-bold">Nueva empresa</h1>

            <form onSubmit={enviar} className="mt-8 space-y-10">
                <section>
                    <h2 className="mb-4 text-sm font-semibold tracking-wider text-neutral-500 uppercase">Datos de la empresa</h2>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <Campo etiqueta="NIT *" error={errors.nit}>
                            <input className={entrada} value={data.nit} onChange={(e) => setData('nit', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Razón social *" error={errors.razon_social}>
                            <input className={entrada} value={data.razon_social} onChange={(e) => setData('razon_social', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Nombre comercial" error={errors.nombre_comercial}>
                            <input className={entrada} value={data.nombre_comercial} onChange={(e) => setData('nombre_comercial', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Representante legal" error={errors.representante_legal}>
                            <input className={entrada} value={data.representante_legal} onChange={(e) => setData('representante_legal', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Actividad económica (CIIU)" error={errors.actividad_economica}>
                            <input className={entrada} value={data.actividad_economica} onChange={(e) => setData('actividad_economica', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Descripción de la actividad" error={errors.actividad_descripcion}>
                            <input className={entrada} value={data.actividad_descripcion} onChange={(e) => setData('actividad_descripcion', e.target.value)} />
                        </Campo>
                    </div>
                </section>

                <section>
                    <h2 className="mb-4 text-sm font-semibold tracking-wider text-neutral-500 uppercase">Riesgo y tamaño</h2>
                    <div className="grid gap-5 sm:grid-cols-3">
                        <Campo etiqueta="Clase de riesgo *" error={errors.clase_riesgo}>
                            <select className={entrada} value={data.clase_riesgo} onChange={(e) => setData('clase_riesgo', Number(e.target.value))}>
                                {[1, 2, 3, 4, 5].map((r) => (
                                    <option key={r} value={r}>
                                        Clase {['I', 'II', 'III', 'IV', 'V'][r - 1]}
                                    </option>
                                ))}
                            </select>
                        </Campo>
                        <Campo etiqueta="Número de trabajadores *" error={errors.numero_trabajadores}>
                            <input
                                type="number"
                                min={0}
                                className={entrada}
                                value={data.numero_trabajadores}
                                onChange={(e) => setData('numero_trabajadores', Math.max(0, Number(e.target.value)))}
                            />
                        </Campo>
                        <Campo etiqueta="ARL" error={errors.arl}>
                            <input className={entrada} value={data.arl} onChange={(e) => setData('arl', e.target.value)} />
                        </Campo>
                    </div>
                    <p className="mt-4 rounded-xl bg-legado-verde-claro px-4 py-3 text-sm text-legado-verde">
                        Con estos datos le aplican <strong>{grupo(data.clase_riesgo, data.numero_trabajadores)} estándares</strong> de la Res. 0312 de 2019.
                    </p>
                </section>

                <section>
                    <h2 className="mb-4 text-sm font-semibold tracking-wider text-neutral-500 uppercase">Contacto</h2>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <Campo etiqueta="Dirección" error={errors.direccion}>
                            <input className={entrada} value={data.direccion} onChange={(e) => setData('direccion', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Ciudad" error={errors.ciudad}>
                            <input className={entrada} value={data.ciudad} onChange={(e) => setData('ciudad', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Departamento" error={errors.departamento}>
                            <input className={entrada} value={data.departamento} onChange={(e) => setData('departamento', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Teléfono" error={errors.telefono}>
                            <input className={entrada} value={data.telefono} onChange={(e) => setData('telefono', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Correo" error={errors.correo}>
                            <input type="email" className={entrada} value={data.correo} onChange={(e) => setData('correo', e.target.value)} />
                        </Campo>
                    </div>
                </section>

                <section>
                    <h2 className="mb-1 text-sm font-semibold tracking-wider text-neutral-500 uppercase">Módulos habilitados</h2>
                    <p className="mb-4 text-sm text-neutral-500">Procedimientos queda habilitado siempre. Marque los demás que verá la empresa.</p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {modulos.map((m) => {
                            const fijo = m.codigo === 'procedimientos';
                            const marcado = fijo || data.modulos.includes(m.id);
                            return (
                                <label
                                    key={m.id}
                                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
                                        marcado ? 'border-legado-verde bg-legado-verde-claro' : 'border-neutral-200'
                                    } ${fijo ? 'opacity-70' : 'cursor-pointer'}`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={marcado}
                                        disabled={fijo}
                                        onChange={() => alternarModulo(m.id)}
                                        className="h-4 w-4 accent-legado-verde"
                                    />
                                    {m.nombre}
                                </label>
                            );
                        })}
                    </div>
                    {errors.modulos && <p className="mt-2 text-sm text-red-600">{errors.modulos}</p>}
                </section>

                <div className="flex justify-end gap-3 border-t border-neutral-100 pt-6">
                    <Link href="/empresas" className="rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100">
                        Cancelar
                    </Link>
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex items-center gap-2 rounded-xl bg-legado-verde px-5 py-2.5 text-sm font-semibold text-white hover:bg-legado-verde-oscuro disabled:opacity-60"
                    >
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        Crear empresa
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
