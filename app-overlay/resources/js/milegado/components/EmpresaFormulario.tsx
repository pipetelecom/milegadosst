import type { ReactNode } from 'react';
import Campo, { entrada, Seccion } from './Campo';

export type DatosEmpresa = {
    nit: string;
    razon_social: string;
    nombre_comercial: string;
    actividad_economica: string;
    actividad_descripcion: string;
    clase_riesgo: number;
    numero_trabajadores: number;
    arl: string;
    direccion: string;
    departamento: string;
    ciudad: string;
    telefono: string;
    correo: string;
    representante_legal: string;
};

export const empresaVacia: DatosEmpresa = {
    nit: '',
    razon_social: '',
    nombre_comercial: '',
    actividad_economica: '',
    actividad_descripcion: '',
    clase_riesgo: 1,
    numero_trabajadores: 0,
    arl: '',
    direccion: '',
    departamento: '',
    ciudad: '',
    telefono: '',
    correo: '',
    representante_legal: '',
};

export function grupoEstandares(riesgo: number, trabajadores: number) {
    if (riesgo <= 3 && trabajadores <= 10) return 7;
    if (riesgo <= 3 && trabajadores <= 50) return 21;
    return 60;
}

type Props = {
    data: DatosEmpresa;
    setData: (campo: keyof DatosEmpresa, valor: string | number) => void;
    errors: Partial<Record<string, string>>;
    /** Grupo de estándares guardado, para avisar si el cambio lo modifica. */
    grupoActual?: number;
    extra?: ReactNode;
};

/** Campos de la empresa: se usan al crearla y al editarla. */
export default function EmpresaFormulario({ data, setData, errors, grupoActual, extra }: Props) {
    const texto = (campo: keyof DatosEmpresa) => ({
        className: entrada,
        value: String(data[campo] ?? ''),
        onChange: (e: { target: { value: string } }) => setData(campo, e.target.value),
    });
    const grupo = grupoEstandares(data.clase_riesgo, data.numero_trabajadores);
    const cambiaGrupo = grupoActual !== undefined && grupo !== grupoActual;

    return (
        <div className="space-y-10">
            <Seccion titulo="Datos de la empresa">
                <div className="grid gap-5 sm:grid-cols-2">
                    <Campo etiqueta="NIT *" error={errors.nit} ayuda="Con dígito de verificación, por ejemplo 900123456-7">
                        <input {...texto('nit')} />
                    </Campo>
                    <Campo etiqueta="Razón social *" error={errors.razon_social}>
                        <input {...texto('razon_social')} />
                    </Campo>
                    <Campo etiqueta="Nombre comercial" error={errors.nombre_comercial}>
                        <input {...texto('nombre_comercial')} />
                    </Campo>
                    <Campo etiqueta="Representante legal" error={errors.representante_legal}>
                        <input {...texto('representante_legal')} />
                    </Campo>
                    <Campo
                        etiqueta="Actividades económicas (CIIU)"
                        error={errors.actividad_economica}
                        ayuda="Códigos de 4 dígitos separados por coma. El primero es la actividad principal."
                    >
                        <input {...texto('actividad_economica')} placeholder="3110, 3120" />
                    </Campo>
                    <Campo etiqueta="Descripción de la actividad" error={errors.actividad_descripcion}>
                        <input {...texto('actividad_descripcion')} />
                    </Campo>
                </div>
            </Seccion>

            <Seccion titulo="Riesgo y tamaño">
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
                        <input {...texto('arl')} />
                    </Campo>
                </div>
                <p
                    className={`mt-4 rounded-xl px-4 py-3 text-sm ${
                        cambiaGrupo ? 'bg-legado-amarillo-claro text-amber-900' : 'bg-legado-verde-claro text-legado-verde'
                    }`}
                >
                    Con estos datos le aplican <strong>{grupo} estándares</strong> de la Res. 0312 de 2019.
                    {cambiaGrupo && ` Antes le aplicaban ${grupoActual}: la próxima autoevaluación usará el nuevo grupo.`}
                </p>
            </Seccion>

            <Seccion titulo="Contacto">
                <div className="grid gap-5 sm:grid-cols-2">
                    <Campo etiqueta="Departamento" error={errors.departamento}>
                        <input {...texto('departamento')} />
                    </Campo>
                    <Campo etiqueta="Ciudad o municipio" error={errors.ciudad}>
                        <input {...texto('ciudad')} />
                    </Campo>
                    <Campo etiqueta="Dirección" error={errors.direccion}>
                        <input {...texto('direccion')} />
                    </Campo>
                    <Campo etiqueta="Teléfono" error={errors.telefono}>
                        <input {...texto('telefono')} />
                    </Campo>
                    <Campo etiqueta="Correo" error={errors.correo}>
                        <input type="email" {...texto('correo')} />
                    </Campo>
                </div>
            </Seccion>

            {extra}
        </div>
    );
}
