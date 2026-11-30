import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { botonPrincipal, Seccion } from '../../../milegado/components/Campo';
import EmpresaFormulario, { empresaVacia } from '../../../milegado/components/EmpresaFormulario';
import AppLayout from '../../../milegado/layouts/AppLayout';

type Modulo = { id: number; codigo: string; nombre: string };

export default function EmpresaCrear({ modulos }: { modulos: Modulo[] }) {
    const { data, setData, post, processing, errors } = useForm({ ...empresaVacia, modulos: [] as number[] });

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
                <EmpresaFormulario
                    data={data}
                    setData={(campo, valor) => setData(campo, valor as never)}
                    errors={errors}
                    extra={
                        <Seccion titulo="Módulos habilitados" descripcion="Procedimientos queda habilitado siempre. Marque los demás que verá la empresa.">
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
                        </Seccion>
                    }
                />

                <div className="flex justify-end gap-3 border-t border-neutral-100 pt-6">
                    <Link href="/empresas" className="rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100">
                        Cancelar
                    </Link>
                    <button type="submit" disabled={processing} className={botonPrincipal}>
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        Crear empresa
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
