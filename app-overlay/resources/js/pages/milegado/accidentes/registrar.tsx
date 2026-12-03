import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import type { FormEvent } from 'react';
import Campo, { botonPrincipal, entrada, Seccion } from '../../../milegado/components/Campo';
import CamposEvento, { type ColaboradorOpcion, type DatosEvento } from '../../../milegado/components/CamposEvento';
import AppLayout from '../../../milegado/layouts/AppLayout';

type Props = {
    empresas: { id: number; razon_social: string }[];
    colaboradores: (ColaboradorOpcion & { empresa_id: number })[];
    tipos: Record<string, string>;
    empresaInicial: number | null;
    colaboradorInicial: number | null;
    ahora: string;
};

export default function RegistrarEvento({ empresas, colaboradores, tipos, empresaInicial, colaboradorInicial, ahora }: Props) {
    const esEquipo = empresas.length > 0;
    const { data, setData, post, processing, errors, progress } = useForm<DatosEvento & { empresa_id: number | ''; archivos: File[] }>({
        empresa_id: empresaInicial ?? (empresas.length === 1 ? empresas[0].id : ''),
        trabajador_id: colaboradorInicial ?? '',
        tipo: '',
        ocurrido_en: '',
        lugar: '',
        descripcion: '',
        jefe_inmediato_nombre: '',
        jefe_inmediato_telefono: '',
        parte_cuerpo: '',
        tipo_lesion: '',
        agente: '',
        mecanismo: '',
        dias_incapacidad: '',
        testigos: [],
        archivos: [],
    });

    const deLaEmpresa = esEquipo ? colaboradores.filter((c) => c.empresa_id === data.empresa_id) : colaboradores;

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        post('/accidentes', { forceFormData: true });
    };

    const erroresArchivos = Object.entries(errors)
        .filter(([k]) => k.startsWith('archivos'))
        .map(([, v]) => v);

    return (
        <AppLayout titulo="Registrar evento">
            <Link href="/accidentes" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-800">
                <ArrowLeft className="h-4 w-4" /> Accidentes e incidentes
            </Link>
            <h1 className="mt-2 text-2xl font-bold">Registrar accidente o incidente</h1>
            <p className="mt-1 text-sm text-neutral-500">
                El número del ticket y los plazos legales se calculan solos al guardar. Lo que no sepa ahora lo puede completar después.
            </p>

            <form onSubmit={enviar} className="mt-8 space-y-8">
                {esEquipo && (
                    <Seccion titulo="Empresa">
                        <Campo etiqueta="Empresa *" error={errors.empresa_id} className="max-w-md">
                            <select
                                className={entrada}
                                value={data.empresa_id}
                                onChange={(e) => {
                                    setData((d) => ({ ...d, empresa_id: e.target.value ? Number(e.target.value) : '', trabajador_id: '' }));
                                }}
                            >
                                <option value="">Seleccione…</option>
                                {empresas.map((e) => (
                                    <option key={e.id} value={e.id}>
                                        {e.razon_social}
                                    </option>
                                ))}
                            </select>
                        </Campo>
                    </Seccion>
                )}

                <CamposEvento
                    data={data}
                    setData={(campo, valor) => setData(campo, valor as never)}
                    errors={errors}
                    colaboradores={deLaEmpresa}
                    tipos={tipos}
                    ahora={ahora}
                    sinEmpresa={esEquipo && !data.empresa_id}
                />
                {!(esEquipo && !data.empresa_id) && deLaEmpresa.length === 0 && (
                    <p className="text-sm text-amber-700">
                        Esta empresa no tiene colaboradores activos. <Link href="/colaboradores/crear" className="underline">Registre primero al colaborador</Link>.
                    </p>
                )}

                <Seccion titulo="Fotos y archivos" descripcion="Opcional. PDF, imágenes, Word o Excel; máximo 10 MB cada uno.">
                    <input
                        type="file"
                        multiple
                        accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx"
                        onChange={(e) => setData('archivos', Array.from(e.target.files ?? []))}
                        className="block w-full text-sm text-neutral-700 file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-neutral-200"
                    />
                    {data.archivos.length > 0 && <p className="mt-2 text-xs text-neutral-500">{data.archivos.length} archivo(s) seleccionado(s)</p>}
                    {erroresArchivos.map((m, i) => (
                        <p key={i} className="mt-1 text-sm text-red-600">
                            {m}
                        </p>
                    ))}
                </Seccion>

                <div className="flex flex-wrap items-center gap-3 border-t border-neutral-200 pt-6">
                    <button type="submit" className={botonPrincipal} disabled={processing}>
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        Registrar evento
                    </button>
                    <Link href="/accidentes" className="text-sm text-neutral-600 hover:underline">
                        Cancelar
                    </Link>
                    {progress && <span className="text-sm text-neutral-500">Subiendo… {progress.percentage}%</span>}
                    {Object.keys(errors).length > 0 && <span className="text-sm text-red-600">Revise los campos marcados.</span>}
                </div>
            </form>
        </AppLayout>
    );
}
