import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { botonPrincipal, Seccion } from '../../../milegado/components/Campo';
import EmpresaFormulario, { type DatosEmpresa, grupoEstandares } from '../../../milegado/components/EmpresaFormulario';
import AppLayout from '../../../milegado/layouts/AppLayout';

type EmpresaGuardada = { [K in keyof DatosEmpresa]: DatosEmpresa[K] | null } & { id: number; activa: boolean };

export default function EmpresaEditar({ empresa }: { empresa: EmpresaGuardada }) {
    const { data, setData, put, processing, errors, isDirty } = useForm({
        nit: empresa.nit ?? '',
        razon_social: empresa.razon_social ?? '',
        nombre_comercial: empresa.nombre_comercial ?? '',
        actividad_economica: empresa.actividad_economica ?? '',
        actividad_descripcion: empresa.actividad_descripcion ?? '',
        clase_riesgo: empresa.clase_riesgo ?? 1,
        numero_trabajadores: empresa.numero_trabajadores ?? 0,
        arl: empresa.arl ?? '',
        direccion: empresa.direccion ?? '',
        departamento: empresa.departamento ?? '',
        ciudad: empresa.ciudad ?? '',
        telefono: empresa.telefono ?? '',
        correo: empresa.correo ?? '',
        representante_legal: empresa.representante_legal ?? '',
        activa: empresa.activa,
    });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        put(`/empresas/${empresa.id}`);
    };

    const grupoActual = grupoEstandares(empresa.clase_riesgo ?? 1, empresa.numero_trabajadores ?? 0);

    return (
        <AppLayout titulo={`Editar ${empresa.razon_social}`}>
            <Link href={`/empresas/${empresa.id}`} className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-legado-verde">
                <ArrowLeft className="h-4 w-4" /> {empresa.razon_social}
            </Link>
            <h1 className="mt-2 text-2xl font-bold">Editar empresa</h1>

            <form onSubmit={enviar} className="mt-8 space-y-10">
                <EmpresaFormulario
                    data={data}
                    setData={(campo, valor) => setData(campo, valor as never)}
                    errors={errors}
                    grupoActual={grupoActual}
                    extra={
                        <Seccion titulo="Estado">
                            <label className="flex items-start gap-3 rounded-xl border border-neutral-200 px-4 py-3 text-sm">
                                <input
                                    type="checkbox"
                                    checked={data.activa}
                                    onChange={(e) => setData('activa', e.target.checked)}
                                    className="mt-0.5 h-4 w-4 accent-legado-verde"
                                />
                                <span>
                                    <span className="font-medium text-neutral-900">Empresa activa</span>
                                    <span className="block text-neutral-500">
                                        Si la desactiva, deja de aparecer para crear colaboradores nuevos. No se borra nada.
                                    </span>
                                </span>
                            </label>
                        </Seccion>
                    }
                />

                <div className="flex justify-end gap-3 border-t border-neutral-100 pt-6">
                    <Link href={`/empresas/${empresa.id}`} className="rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100">
                        Cancelar
                    </Link>
                    <button type="submit" disabled={processing || !isDirty} className={botonPrincipal}>
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        Guardar cambios
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
