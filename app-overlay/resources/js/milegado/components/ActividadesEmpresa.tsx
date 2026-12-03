import { Loader2, Plus, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { botonSecundario, entrada } from './Campo';
import ClaseRiesgo from './ClaseRiesgo';

/** Fila de la tabla del Decreto 768: código ARL = clase + CIIU + código adicional. */
export type ActividadRiesgo = { codigo: string; clase: number; ciiu: string; codigo_adicional: string; descripcion: string };

export type ActividadEmpresa = ActividadRiesgo & { principal: boolean };

type Props = {
    value: ActividadEmpresa[];
    onChange: (actividades: ActividadEmpresa[]) => void;
    /** Errores del formulario (las claves "actividades..." se muestran aquí). */
    errors: Partial<Record<string, string>>;
};

const celda = 'px-3 py-2.5 align-top';

/** Encabezado común de la tabla de actividades (edición y consulta). */
function Encabezado({ editable }: { editable: boolean }) {
    return (
        <thead className="bg-neutral-50 text-left text-xs text-neutral-500 uppercase">
            <tr>
                <th className={`${celda} font-medium`}>Clase</th>
                <th className={`${celda} font-medium`}>CIIU</th>
                <th className={`${celda} font-medium`}>Cód.</th>
                <th className={`${celda} font-medium whitespace-nowrap`}>Código ARL</th>
                <th className={`${celda} w-full font-medium`}>Descripción</th>
                <th className={`${celda} font-medium`}>{editable ? '' : 'Principal'}</th>
                {editable && <th className={celda} />}
            </tr>
        </thead>
    );
}

/** Columnas de clase, CIIU, código y código ARL de una actividad. */
function Codigos({ a }: { a: ActividadRiesgo }) {
    return (
        <>
            <td className={celda}>
                <ClaseRiesgo clase={a.clase} />
            </td>
            <td className={`${celda} font-mono`}>{a.ciiu}</td>
            <td className={`${celda} font-mono`}>{a.codigo_adicional}</td>
            <td className={`${celda} font-mono font-semibold text-legado-verde`}>{a.codigo}</td>
        </>
    );
}

/** Tabla de solo lectura, para la ficha de la empresa. */
export function TablaActividades({ actividades }: { actividades: ActividadEmpresa[] }) {
    return (
        <div className="overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full text-sm">
                <Encabezado editable={false} />
                <tbody className="divide-y divide-neutral-100">
                    {actividades.map((a) => (
                        <tr key={a.codigo}>
                            <Codigos a={a} />
                            <td className={`${celda} text-neutral-800`}>{a.descripcion}</td>
                            <td className={`${celda} text-xs whitespace-nowrap text-legado-verde`}>{a.principal ? '◉ Principal' : ''}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/**
 * Actividades económicas de la empresa, de la tabla de clasificación del
 * Sistema General de Riesgos Laborales (Decreto 768 de 2022). Cada fila es un
 * código ARL de 7 dígitos con su clase de riesgo; una se marca como principal.
 */
export default function ActividadesEmpresa({ value, onChange, errors }: Props) {
    const [buscando, setBuscando] = useState(value.length === 0);
    const [texto, setTexto] = useState('');
    const [resultados, setResultados] = useState<ActividadRiesgo[]>([]);
    const [cargando, setCargando] = useState(false);
    const [fallo, setFallo] = useState(false);

    useEffect(() => {
        const q = texto.trim();
        if (q.length < 2) {
            setResultados([]);
            setCargando(false);
            return;
        }
        setCargando(true);
        const espera = window.setTimeout(() => {
            fetch(`/ciiu?q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
                .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
                .then((datos: ActividadRiesgo[]) => {
                    setResultados(datos);
                    setFallo(false);
                })
                .catch(() => setFallo(true))
                .finally(() => setCargando(false));
        }, 250);
        return () => window.clearTimeout(espera);
    }, [texto]);

    const yaEsta = (codigo: string) => value.some((a) => a.codigo === codigo);

    const agregar = (r: ActividadRiesgo) => {
        if (yaEsta(r.codigo)) return;
        onChange([...value, { ...r, principal: value.length === 0 }]);
        setTexto('');
        setResultados([]);
        setBuscando(false);
    };

    const quitar = (codigo: string) => {
        const resto = value.filter((a) => a.codigo !== codigo);
        if (resto.length > 0 && !resto.some((a) => a.principal)) resto[0] = { ...resto[0], principal: true };
        onChange(resto);
        if (resto.length === 0) setBuscando(true);
    };

    const marcarPrincipal = (codigo: string) => onChange(value.map((a) => ({ ...a, principal: a.codigo === codigo })));

    const erroresLista = Object.entries(errors)
        .filter(([clave, msg]) => clave.startsWith('actividades') && msg)
        .map(([, msg]) => msg as string);

    return (
        <div>
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Actividades económicas (Decreto 768 de 2022)</span>

            {value.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-neutral-200">
                    <table className="w-full text-sm">
                        <Encabezado editable />
                        <tbody className="divide-y divide-neutral-100">
                            {value.map((a) => (
                                <tr key={a.codigo}>
                                    <Codigos a={a} />
                                    <td className={`${celda} text-neutral-800`}>{a.descripcion}</td>
                                    <td className={celda}>
                                        <label className="flex cursor-pointer items-center gap-1.5 text-xs whitespace-nowrap text-neutral-600">
                                            <input
                                                type="radio"
                                                name="actividad-principal"
                                                checked={a.principal}
                                                onChange={() => marcarPrincipal(a.codigo)}
                                                className="h-4 w-4 accent-legado-verde"
                                            />
                                            Principal
                                        </label>
                                    </td>
                                    <td className={celda}>
                                        <button
                                            type="button"
                                            onClick={() => quitar(a.codigo)}
                                            className="rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-red-600"
                                            aria-label={`Quitar ${a.codigo}`}
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {buscando ? (
                <div className="relative mt-2">
                    <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-neutral-400" />
                    <input
                        autoFocus={value.length > 0}
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                const primero = resultados.find((r) => !yaEsta(r.codigo));
                                if (primero) agregar(primero);
                            }
                            if (e.key === 'Escape' && value.length > 0) setBuscando(false);
                        }}
                        placeholder="Busque por CIIU, código ARL o palabra: 3110, 3311001, muebles…"
                        className={`${entrada} pl-9`}
                        aria-label="Buscar actividad económica"
                    />
                    {cargando && <Loader2 className="absolute top-3 right-3 h-4 w-4 animate-spin text-neutral-400" />}
                    {texto.trim().length >= 2 && !cargando && (
                        <ul className="absolute z-10 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-lg">
                            {fallo && <li className="px-3 py-2 text-sm text-red-600">No se pudo buscar. Intente de nuevo.</li>}
                            {!fallo && resultados.length === 0 && (
                                <li className="px-3 py-2 text-sm text-neutral-500">No hay actividades con "{texto.trim()}".</li>
                            )}
                            {resultados.map((r) => (
                                <li key={r.codigo}>
                                    <button
                                        type="button"
                                        disabled={yaEsta(r.codigo)}
                                        onClick={() => agregar(r)}
                                        className="flex w-full items-start gap-3 px-3 py-2 text-left text-sm hover:bg-legado-verde-claro disabled:cursor-default disabled:opacity-40"
                                    >
                                        <span className="w-10 shrink-0">
                                            <ClaseRiesgo clase={r.clase} />
                                        </span>
                                        <span className="w-24 shrink-0 font-mono text-xs leading-5 text-neutral-500">
                                            {r.ciiu} {r.codigo_adicional}
                                            <span className="block font-semibold text-legado-verde">{r.codigo}</span>
                                        </span>
                                        <span className="text-neutral-800">{r.descripcion}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            ) : (
                value.length < 15 && (
                    <button type="button" onClick={() => setBuscando(true)} className={`${botonSecundario} mt-2`}>
                        <Plus className="h-4 w-4" /> Agregar actividad económica
                    </button>
                )
            )}

            <span className="mt-1 block text-xs text-neutral-500">
                Tabla del Decreto 768 de 2022 (Anexo técnico, sección II). La principal es la que más ingresos le genera a la empresa.
            </span>
            {erroresLista.length > 0 && <span className="mt-1 block text-sm text-red-600">{erroresLista[0]}</span>}
        </div>
    );
}
