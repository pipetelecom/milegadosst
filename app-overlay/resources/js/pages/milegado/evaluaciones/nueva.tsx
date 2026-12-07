import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { botonPrincipal } from '../../../milegado/components/Campo';
import DatosEvaluacion, { type FormDatos } from '../../../milegado/components/DatosEvaluacion';
import type { DatosGenerales } from '../../../milegado/evaluacion';
import AppLayout from '../../../milegado/layouts/AppLayout';

type Props = {
    empresa: { id: number; razon_social: string };
    sugerido: { fecha: string; lugar: string; evaluador: string; numero_trabajadores: number; clase_riesgo: number; datos_generales: DatosGenerales };
    colaboradoresPorClase: Record<string, number>;
};

export default function NuevaEvaluacion({ empresa, sugerido, colaboradoresPorClase }: Props) {
    const { data, setData, post, processing, errors } = useForm<FormDatos & { empresa_id: number }>({
        empresa_id: empresa.id,
        fecha: sugerido.fecha,
        lugar: sugerido.lugar,
        evaluador: sugerido.evaluador,
        numero_trabajadores: sugerido.numero_trabajadores || '',
        clase_riesgo: sugerido.clase_riesgo,
        datos_generales: sugerido.datos_generales,
    });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        post('/evaluaciones');
    };

    return (
        <AppLayout titulo="Nueva evaluación inicial">
            <Link href={`/evaluaciones?empresa=${empresa.id}`} className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-800">
                <ArrowLeft className="h-4 w-4" /> Evaluación inicial
            </Link>
            <h1 className="mt-2 text-2xl font-bold">Nueva evaluación · {empresa.razon_social}</h1>
            <p className="mt-1 text-sm text-neutral-500">Paso 1 de 2: datos generales. Después se califica cada estándar que aplica.</p>
            <form onSubmit={enviar} className="mt-8 space-y-8">
                <DatosEvaluacion
                    data={data}
                    setData={(campo, valor) => setData(campo, valor as never)}
                    errors={errors}
                    colaboradoresPorClase={colaboradoresPorClase}
                    trabajadoresActivos={sugerido.numero_trabajadores}
                />
                {errors.empresa_id && <p className="text-sm text-red-600">{errors.empresa_id}</p>}
                <div className="border-t border-neutral-200 pt-6">
                    <button type="submit" className={botonPrincipal} disabled={processing}>
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        Crear evaluación y calificar
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
