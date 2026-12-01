import { useForm } from '@inertiajs/react';
import { Loader2, Upload } from 'lucide-react';
import { type FormEvent, useRef } from 'react';
import { botonSecundario, entrada } from './Campo';

/** Sube un archivo al ticket con su categoría. */
export default function SubirArchivo({ eventoId, categorias }: { eventoId: number; categorias: Record<string, string> }) {
    const entradaArchivo = useRef<HTMLInputElement>(null);
    const { data, setData, post, processing, errors, reset, progress } = useForm({ archivo: null as File | null, categoria: 'foto' });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        post(`/accidentes/${eventoId}/archivos`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                reset('archivo');
                if (entradaArchivo.current) entradaArchivo.current.value = '';
            },
        });
    };

    return (
        <form onSubmit={enviar} className="flex flex-wrap items-start gap-3">
            <select className={`${entrada} w-auto`} value={data.categoria} onChange={(e) => setData('categoria', e.target.value)} aria-label="Tipo de archivo">
                {Object.entries(categorias).map(([v, t]) => (
                    <option key={v} value={v}>
                        {t}
                    </option>
                ))}
            </select>
            <div className="min-w-52 flex-1">
                <input
                    ref={entradaArchivo}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx"
                    onChange={(e) => setData('archivo', e.target.files?.[0] ?? null)}
                    className="block w-full text-sm text-neutral-700 file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-neutral-200"
                    aria-label="Archivo"
                />
                {(errors.archivo || errors.categoria) && <p className="mt-1 text-sm text-red-600">{errors.archivo ?? errors.categoria}</p>}
            </div>
            <button type="submit" className={botonSecundario} disabled={processing || !data.archivo}>
                {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {progress ? `${progress.percentage}%` : 'Subir'}
            </button>
        </form>
    );
}
