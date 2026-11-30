import { Loader2, Plus, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { botonSecundario, entrada } from './Campo';

export type ActividadEmpresa = { codigo: string; descripcion: string; principal: boolean };

type Resultado = { codigo: string; descripcion: string };

type Props = {
    value: ActividadEmpresa[];
    onChange: (actividades: ActividadEmpresa[]) => void;
    /** Errores del formulario (las claves "actividades..." se muestran aquí). */
    errors: Partial<Record<string, string>>;
};

/**
 * Actividades económicas de la empresa, del catálogo CIIU Rev. 4 A.C. del DANE.
 * Cada actividad es una fila; una se marca como principal.
 */
export default function ActividadesCiiu({ value, onChange, errors }: Props) {
    const [buscando, setBuscando] = useState(value.length === 0);
    const [texto, setTexto] = useState('');
    const [resultados, setResultados] = useState<Resultado[]>([]);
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
                .then((datos: Resultado[]) => {
                    setResultados(datos);
                    setFallo(false);
                })
                .catch(() => setFallo(true))
                .finally(() => setCargando(false));
        }, 250);
        return () => window.clearTimeout(espera);
    }, [texto]);

    const yaEsta = (codigo: string) => value.some((a) => a.codigo === codigo);

    const agregar = (r: Resultado) => {
        if (yaEsta(r.codigo)) return;
        onChange([...value, { codigo: r.codigo, descripcion: r.descripcion, principal: value.length === 0 }]);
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
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Actividades económicas (CIIU)</span>

            {value.length > 0 && (
                <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                    {value.map((a) => (
                        <li key={a.codigo} className="flex items-center gap-3 px-3 py-2.5">
                            <span className="w-12 shrink-0 font-mono text-sm font-semibold text-legado-verde">{a.codigo}</span>
                            <span className="flex-1 text-sm text-neutral-800">{a.descripcion}</span>
                            <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-neutral-600">
                                <input
                                    type="radio"
                                    name="actividad-principal"
                                    checked={a.principal}
                                    onChange={() => marcarPrincipal(a.codigo)}
                                    className="h-4 w-4 accent-legado-verde"
                                />
                                Principal
                            </label>
                            <button
                                type="button"
                                onClick={() => quitar(a.codigo)}
                                className="rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-red-600"
                                aria-label={`Quitar ${a.codigo}`}
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </li>
                    ))}
                </ul>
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
                                if (resultados[0]) agregar(resultados[0]);
                            }
                            if (e.key === 'Escape' && value.length > 0) setBuscando(false);
                        }}
                        placeholder="Busque por código o palabra: 3120, colchones, café…"
                        className={`${entrada} pl-9`}
                        aria-label="Buscar actividad económica"
                    />
                    {cargando && <Loader2 className="absolute top-3 right-3 h-4 w-4 animate-spin text-neutral-400" />}
                    {texto.trim().length >= 2 && !cargando && (
                        <ul className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-lg">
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
                                        <span className="w-12 shrink-0 font-mono font-semibold text-legado-verde">{r.codigo}</span>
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

            <span className="mt-1 block text-xs text-neutral-500">Catálogo CIIU Rev. 4 adaptada para Colombia (DANE, 2022). La principal es la que más ingresos le genera a la empresa.</span>
            {erroresLista.length > 0 && <span className="mt-1 block text-sm text-red-600">{erroresLista[0]}</span>}
        </div>
    );
}
