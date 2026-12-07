import { ARTICULO, CLASES, type DatosGenerales, grupoEstandares } from '../evaluacion';
import Campo, { entrada, Seccion } from './Campo';

export type FormDatos = {
    fecha: string;
    lugar: string;
    evaluador: string;
    numero_trabajadores: number | '';
    clase_riesgo: number;
    datos_generales: DatosGenerales;
};

type Props = {
    data: FormDatos;
    setData: <K extends keyof FormDatos>(campo: K, valor: FormDatos[K]) => void;
    errors: Partial<Record<string, string>>;
    colaboradoresPorClase?: Record<string, number>;
    trabajadoresActivos?: number;
};

/** Paso 1 de la evaluación: datos generales (como la hoja "Información inicial" del Excel). */
export default function DatosEvaluacion({ data, setData, errors, colaboradoresPorClase, trabajadoresActivos }: Props) {
    const dg = data.datos_generales;
    const dato = (campo: keyof DatosGenerales, valor: string) => setData('datos_generales', { ...dg, [campo]: valor });
    const grupo = data.numero_trabajadores ? grupoEstandares(Number(data.numero_trabajadores), data.clase_riesgo) : null;
    const conteo = Object.entries(colaboradoresPorClase ?? {});

    return (
        <div className="space-y-8">
            <Seccion titulo="Clasificación" descripcion="Con estos dos datos se define cuántos estándares aplican.">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Campo
                        etiqueta="Número de trabajadores *"
                        error={errors.numero_trabajadores}
                        ayuda={trabajadoresActivos !== undefined ? `Colaboradores activos registrados: ${trabajadoresActivos}. Sume contratistas u otros vinculados si aplica.` : undefined}
                    >
                        <input
                            type="number"
                            min={1}
                            className={entrada}
                            value={data.numero_trabajadores}
                            onChange={(e) => setData('numero_trabajadores', e.target.value ? Number(e.target.value) : '')}
                        />
                    </Campo>
                    <Campo
                        etiqueta="Clase de riesgo de la empresa *"
                        error={errors.clase_riesgo}
                        ayuda={conteo.length > 0 ? 'Colaboradores por clase: ' + conteo.map(([c, n]) => `${CLASES[Number(c) - 1]}: ${n}`).join(' · ') : undefined}
                    >
                        <select className={entrada} value={data.clase_riesgo} onChange={(e) => setData('clase_riesgo', Number(e.target.value))}>
                            {CLASES.map((c, i) => (
                                <option key={c} value={i + 1}>
                                    Clase {c}
                                </option>
                            ))}
                        </select>
                    </Campo>
                </div>
                {grupo && (
                    <p className="mt-4 rounded-xl bg-legado-verde-claro px-4 py-3 text-sm text-legado-verde">
                        Aplican <b>{grupo} estándares</b> ({ARTICULO[grupo]} de la Resolución 0312 de 2019).
                    </p>
                )}
            </Seccion>

            <Seccion titulo="Evaluación">
                <div className="grid gap-4 sm:grid-cols-3">
                    <Campo etiqueta="Fecha *" error={errors.fecha}>
                        <input type="date" className={entrada} value={data.fecha} onChange={(e) => setData('fecha', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Lugar" error={errors.lugar}>
                        <input className={entrada} value={data.lugar} onChange={(e) => setData('lugar', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Quién realiza la evaluación *" error={errors.evaluador}>
                        <input className={entrada} value={data.evaluador} onChange={(e) => setData('evaluador', e.target.value)} />
                    </Campo>
                </div>
            </Seccion>

            <Seccion titulo="Datos de la empresa" descripcion="Se copian de la ficha y quedan guardados en esta evaluación.">
                <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Razón social *" error={errors['datos_generales.razon_social']}>
                        <input className={entrada} value={dg.razon_social ?? ''} onChange={(e) => dato('razon_social', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="NIT *" error={errors['datos_generales.nit']}>
                        <input className={entrada} value={dg.nit ?? ''} onChange={(e) => dato('nit', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Dirección">
                        <input className={entrada} value={dg.direccion ?? ''} onChange={(e) => dato('direccion', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Teléfono">
                        <input className={entrada} value={dg.telefono ?? ''} onChange={(e) => dato('telefono', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Representante legal">
                        <input className={entrada} value={dg.representante_legal ?? ''} onChange={(e) => dato('representante_legal', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Cargo">
                        <input className={entrada} value={dg.cargo_representante ?? ''} onChange={(e) => dato('cargo_representante', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Correo" error={errors['datos_generales.correo']}>
                        <input type="email" className={entrada} value={dg.correo ?? ''} onChange={(e) => dato('correo', e.target.value)} />
                    </Campo>
                    <Campo etiqueta="Actividad económica principal">
                        <p className="py-2 text-sm text-neutral-700">
                            {dg.actividad_codigo ? `${dg.actividad_codigo} (CIIU ${dg.ciiu}) · ${dg.actividad_descripcion}` : 'Sin actividad principal en la ficha'}
                        </p>
                    </Campo>
                </div>
            </Seccion>
        </div>
    );
}
