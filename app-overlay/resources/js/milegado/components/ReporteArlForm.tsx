import { useForm } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import type { FormEvent } from 'react';
import Campo, { botonPrincipal, botonSecundario, entrada } from './Campo';

type Props = {
    eventoId: number;
    esGrave: boolean;
    /** Solo el reporte al Ministerio (accidente grave o mortal ya reportado a ARL/EPS). */
    soloMinisterio?: boolean;
    ahora: string;
    arlEmpresa: string | null;
    alTerminar: () => void;
};

const ARCHIVOS = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx';
const claseArchivo =
    'block w-full text-sm text-neutral-700 file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-neutral-200';

/** Registro de los reportes a ARL, EPS y (si es grave o mortal) Ministerio de Trabajo. */
export default function ReporteArlForm({ eventoId, esGrave, soloMinisterio = false, ahora, arlEmpresa, alTerminar }: Props) {
    const { data, setData, post, processing, errors } = useForm({
        reportado_arl_en: '',
        furat_numero: '',
        reportado_eps_en: '',
        radicado_eps: '',
        reportado_mintrabajo_en: '',
        radicado_mintrabajo: '',
        archivo_arl: null as File | null,
        archivo_eps: null as File | null,
        archivo_mintrabajo: null as File | null,
    });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        post(soloMinisterio ? `/accidentes/${eventoId}/reporte-ministerio` : `/accidentes/${eventoId}/reporte`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: alTerminar,
        });
    };

    const archivo = (campo: 'archivo_arl' | 'archivo_eps' | 'archivo_mintrabajo') => (
        <input type="file" accept={ARCHIVOS} className={claseArchivo} onChange={(e) => setData(campo, e.target.files?.[0] ?? null)} />
    );

    return (
        <form onSubmit={enviar} className="space-y-6 rounded-2xl border border-legado-verde/30 bg-legado-verde-claro/40 p-5">
            {!soloMinisterio && (
                <>
                    <fieldset className="grid gap-4 sm:grid-cols-2">
                        <legend className="mb-2 text-sm font-semibold text-neutral-800">ARL{arlEmpresa ? ` (${arlEmpresa})` : ''}</legend>
                        <Campo etiqueta="Fecha y hora del reporte *" error={errors.reportado_arl_en}>
                            <input type="datetime-local" max={ahora} className={entrada} value={data.reportado_arl_en} onChange={(e) => setData('reportado_arl_en', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Número de radicado *" error={errors.furat_numero} ayuda="El que da la plataforma de la ARL al terminar el reporte.">
                            <input className={entrada} value={data.furat_numero} onChange={(e) => setData('furat_numero', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Reporte o FURAT (opcional)" error={errors.archivo_arl} className="sm:col-span-2">
                            {archivo('archivo_arl')}
                        </Campo>
                    </fieldset>
                    <fieldset className="grid gap-4 sm:grid-cols-2">
                        <legend className="mb-2 text-sm font-semibold text-neutral-800">EPS</legend>
                        <Campo etiqueta="Fecha y hora del reporte *" error={errors.reportado_eps_en}>
                            <input type="datetime-local" max={ahora} className={entrada} value={data.reportado_eps_en} onChange={(e) => setData('reportado_eps_en', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Radicado (opcional)" error={errors.radicado_eps}>
                            <input className={entrada} value={data.radicado_eps} onChange={(e) => setData('radicado_eps', e.target.value)} />
                        </Campo>
                        <Campo etiqueta="Constancia (opcional)" error={errors.archivo_eps} className="sm:col-span-2">
                            {archivo('archivo_eps')}
                        </Campo>
                    </fieldset>
                </>
            )}
            {esGrave && (
                <fieldset className="grid gap-4 sm:grid-cols-2">
                    <legend className="mb-2 text-sm font-semibold text-neutral-800">
                        Ministerio de Trabajo {soloMinisterio ? '' : '(si ya lo hizo; si no, regístrelo después)'}
                    </legend>
                    <Campo etiqueta={`Fecha y hora del reporte${soloMinisterio ? ' *' : ''}`} error={errors.reportado_mintrabajo_en}>
                        <input
                            type="datetime-local"
                            max={ahora}
                            className={entrada}
                            value={data.reportado_mintrabajo_en}
                            onChange={(e) => setData('reportado_mintrabajo_en', e.target.value)}
                        />
                    </Campo>
                    <Campo etiqueta="Radicado (opcional)" error={errors.radicado_mintrabajo}>
                        <input className={entrada} value={data.radicado_mintrabajo} onChange={(e) => setData('radicado_mintrabajo', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Constancia (opcional)" error={errors.archivo_mintrabajo} className="sm:col-span-2">
                        {archivo('archivo_mintrabajo')}
                    </Campo>
                </fieldset>
            )}
            <div className="flex flex-wrap gap-3">
                <button type="submit" className={botonPrincipal} disabled={processing}>
                    {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                    Guardar reporte
                </button>
                <button type="button" className={botonSecundario} onClick={alTerminar}>
                    Cancelar
                </button>
            </div>
        </form>
    );
}
