import { Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, KeyRound, Loader2, Pencil, Plus, Power, Users } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import Campo, { botonPrincipal, botonSecundario, entrada } from '../../../milegado/components/Campo';
import { type ActividadEmpresa, TablaActividades } from '../../../milegado/components/ActividadesEmpresa';
import Insignia from '../../../milegado/components/Insignia';
import AppLayout from '../../../milegado/layouts/AppLayout';
import type { Compartido } from '../../../milegado/types';

type Empresa = {
    id: number;
    nit: string;
    razon_social: string;
    nombre_comercial: string | null;
    actividades: ActividadEmpresa[];
    clase_riesgo: number;
    numero_trabajadores: number;
    arl: string | null;
    direccion: string | null;
    ciudad: string | null;
    departamento: string | null;
    telefono: string | null;
    correo: string | null;
    representante_legal: string | null;
    grupoEstandares: number;
    activa: boolean;
};

type Modulo = { id: number; codigo: string; nombre: string; habilitado: boolean; permiteEdicion: boolean };

type UsuarioEmpresa = {
    id: number;
    nombreCompleto: string;
    numeroDocumento: string;
    cargo: string | null;
    email: string | null;
    telefono: string | null;
    activo: boolean;
    ultimoAcceso: string | null;
};

type Props = {
    empresa: Empresa;
    modulos: Modulo[];
    usuarios: UsuarioEmpresa[];
    colaboradores: { activos: number; conAcceso: number };
};

const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V'];

function Tarjeta({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) {
    return (
        <section className="rounded-2xl border border-neutral-200 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{titulo}</h2>
                {accion}
            </div>
            {children}
        </section>
    );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: ReactNode }) {
    return (
        <div>
            <dt className="text-xs font-medium tracking-wide text-neutral-500 uppercase">{etiqueta}</dt>
            <dd className="mt-1 text-sm text-neutral-900">{valor || <span className="text-neutral-400">—</span>}</dd>
        </div>
    );
}

function Modulos({ empresaId, modulos, editable }: { empresaId: number; modulos: Modulo[]; editable: boolean }) {
    const { data, setData, put, processing, isDirty, setDefaults } = useForm({ modulos });

    const cambiar = (id: number, campo: 'habilitado' | 'permiteEdicion', valor: boolean) =>
        setData(
            'modulos',
            data.modulos.map((m) => {
                if (m.id !== id) return m;
                const nuevo = { ...m, [campo]: valor };
                if (campo === 'habilitado' && !valor) nuevo.permiteEdicion = false;
                return nuevo;
            }),
        );

    const guardar = (e: FormEvent) => {
        e.preventDefault();
        put(`/empresas/${empresaId}/modulos`, { preserveScroll: true, onSuccess: () => setDefaults() });
    };

    return (
        <form onSubmit={guardar}>
            <p className="mb-4 text-sm text-neutral-500">
                La empresa solo ve los módulos activos. "Puede editar" deja que sus usuarios editen documentos en ese módulo; cada edición guarda una copia de la versión anterior.
            </p>
            <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                {data.modulos.map((m) => {
                    const fijo = m.codigo === 'procedimientos';
                    const activo = fijo || m.habilitado;
                    return (
                        <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                            <span className={`text-sm font-medium ${activo ? 'text-neutral-900' : 'text-neutral-400'}`}>{m.nombre}</span>
                            <div className="flex items-center gap-5 text-sm">
                                <label className={`flex items-center gap-2 ${editable && !fijo ? 'cursor-pointer' : ''}`}>
                                    <input
                                        type="checkbox"
                                        checked={activo}
                                        disabled={!editable || fijo}
                                        onChange={(e) => cambiar(m.id, 'habilitado', e.target.checked)}
                                        className="h-4 w-4 accent-legado-verde"
                                    />
                                    Activo
                                </label>
                                <label className={`flex items-center gap-2 ${editable && activo ? 'cursor-pointer' : 'text-neutral-400'}`}>
                                    <input
                                        type="checkbox"
                                        checked={m.permiteEdicion}
                                        disabled={!editable || !activo}
                                        onChange={(e) => cambiar(m.id, 'permiteEdicion', e.target.checked)}
                                        className="h-4 w-4 accent-legado-verde"
                                    />
                                    Puede editar
                                </label>
                            </div>
                        </div>
                    );
                })}
            </div>
            {editable && (
                <div className="mt-4 flex justify-end">
                    <button type="submit" disabled={processing || !isDirty} className={botonPrincipal}>
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        Guardar módulos
                    </button>
                </div>
            )}
        </form>
    );
}

function NuevoUsuario({ empresaId, alTerminar }: { empresaId: number; alTerminar: () => void }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        tipo_documento: 'CC',
        numero_documento: '',
        nombres: '',
        apellidos: '',
        cargo: '',
        email: '',
        telefono: '',
        password: '',
        password_confirmation: '',
    });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        post(`/empresas/${empresaId}/usuarios`, {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                alTerminar();
            },
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <form onSubmit={enviar} className="mb-5 rounded-xl bg-neutral-50 p-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Campo etiqueta="Tipo de documento" error={errors.tipo_documento}>
                    <select className={entrada} value={data.tipo_documento} onChange={(e) => setData('tipo_documento', e.target.value)}>
                        <option value="CC">Cédula de ciudadanía</option>
                        <option value="CE">Cédula de extranjería</option>
                        <option value="PA">Pasaporte</option>
                        <option value="PPT">PPT</option>
                    </select>
                </Campo>
                <Campo etiqueta="Número de documento *" error={errors.numero_documento} ayuda="Con este número ingresa a la plataforma">
                    <input className={entrada} value={data.numero_documento} onChange={(e) => setData('numero_documento', e.target.value.trim())} />
                </Campo>
                <Campo etiqueta="Cargo" error={errors.cargo}>
                    <input className={entrada} value={data.cargo} onChange={(e) => setData('cargo', e.target.value)} placeholder="Gerente, responsable SST…" />
                </Campo>
                <Campo etiqueta="Nombres *" error={errors.nombres}>
                    <input className={entrada} value={data.nombres} onChange={(e) => setData('nombres', e.target.value)} />
                </Campo>
                <Campo etiqueta="Apellidos *" error={errors.apellidos}>
                    <input className={entrada} value={data.apellidos} onChange={(e) => setData('apellidos', e.target.value)} />
                </Campo>
                <Campo etiqueta="Correo" error={errors.email}>
                    <input type="email" className={entrada} value={data.email} onChange={(e) => setData('email', e.target.value)} />
                </Campo>
                <Campo etiqueta="Teléfono" error={errors.telefono}>
                    <input className={entrada} value={data.telefono} onChange={(e) => setData('telefono', e.target.value)} />
                </Campo>
                <Campo etiqueta="Contraseña inicial *" error={errors.password} ayuda="Mínimo 8 caracteres. Pídale que la cambie al ingresar.">
                    <input type="password" autoComplete="new-password" className={entrada} value={data.password} onChange={(e) => setData('password', e.target.value)} />
                </Campo>
                <Campo etiqueta="Repita la contraseña *">
                    <input
                        type="password"
                        autoComplete="new-password"
                        className={entrada}
                        value={data.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                    />
                </Campo>
            </div>
            <div className="mt-4 flex justify-end gap-3">
                <button type="button" onClick={alTerminar} className={botonSecundario}>
                    Cancelar
                </button>
                <button type="submit" disabled={processing} className={botonPrincipal}>
                    {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                    Crear usuario
                </button>
            </div>
        </form>
    );
}

function RestablecerClave({ empresaId, usuario, alTerminar }: { empresaId: number; usuario: UsuarioEmpresa; alTerminar: () => void }) {
    const { data, setData, put, processing, errors, reset } = useForm({ password: '', password_confirmation: '' });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        put(`/empresas/${empresaId}/usuarios/${usuario.id}/contrasena`, {
            preserveScroll: true,
            onSuccess: alTerminar,
            onFinish: () => reset(),
        });
    };

    return (
        <form onSubmit={enviar} className="mt-3 flex flex-wrap items-end gap-3 rounded-xl bg-neutral-50 p-3">
            <Campo etiqueta={`Nueva contraseña para ${usuario.nombreCompleto}`} error={errors.password} className="min-w-56 flex-1">
                <input type="password" autoComplete="new-password" className={entrada} value={data.password} onChange={(e) => setData('password', e.target.value)} />
            </Campo>
            <Campo etiqueta="Repita la contraseña" className="min-w-56 flex-1">
                <input
                    type="password"
                    autoComplete="new-password"
                    className={entrada}
                    value={data.password_confirmation}
                    onChange={(e) => setData('password_confirmation', e.target.value)}
                />
            </Campo>
            <button type="button" onClick={alTerminar} className={botonSecundario}>
                Cancelar
            </button>
            <button type="submit" disabled={processing} className={botonPrincipal}>
                Guardar
            </button>
        </form>
    );
}

export default function EmpresaVer({ empresa, modulos, usuarios, colaboradores }: Props) {
    const { milegado } = usePage<Compartido>().props;
    const esAdmin = !!milegado.usuario?.puedeGestionarEmpresas;
    const [creandoUsuario, setCreandoUsuario] = useState(false);
    const [claveDe, setClaveDe] = useState<number | null>(null);

    const alternar = (u: UsuarioEmpresa) => {
        const texto = u.activo
            ? `¿Bloquear el acceso de ${u.nombreCompleto}? No podrá ingresar hasta que lo vuelva a activar.`
            : `¿Volver a dar acceso a ${u.nombreCompleto}?`;
        if (window.confirm(texto)) {
            router.patch(`/empresas/${empresa.id}/usuarios/${u.id}/activo`, {}, { preserveScroll: true });
        }
    };

    return (
        <AppLayout titulo={empresa.razon_social}>
            <Link href="/empresas" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-legado-verde">
                <ArrowLeft className="h-4 w-4" /> Empresas
            </Link>

            <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">{empresa.razon_social}</h1>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-neutral-500">
                        <span>NIT {empresa.nit}</span>
                        <Insignia color="verde">{empresa.grupoEstandares} estándares</Insignia>
                        <Insignia color={empresa.activa ? 'verde' : 'gris'}>{empresa.activa ? 'Activa' : 'Inactiva'}</Insignia>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Link href={`/colaboradores?empresa=${empresa.id}`} className={botonSecundario}>
                        <Users className="h-4 w-4" /> Colaboradores ({colaboradores.activos})
                    </Link>
                    {esAdmin && (
                        <Link href={`/empresas/${empresa.id}/editar`} className={botonPrincipal}>
                            <Pencil className="h-4 w-4" /> Editar datos
                        </Link>
                    )}
                </div>
            </div>

            <div className="mt-8 grid gap-6 xl:grid-cols-2">
                <Tarjeta titulo="Datos de la empresa">
                    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                        <Dato etiqueta="Nombre comercial" valor={empresa.nombre_comercial} />
                        <Dato etiqueta="Representante legal" valor={empresa.representante_legal} />
                        <Dato etiqueta="Clase de riesgo" valor={`Clase ${ROMANOS[empresa.clase_riesgo]}`} />
                        <Dato etiqueta="Trabajadores" valor={empresa.numero_trabajadores} />
                        <Dato etiqueta="ARL" valor={empresa.arl} />
                        <Dato etiqueta="Ubicación" valor={[empresa.ciudad, empresa.departamento].filter(Boolean).join(', ')} />
                        <Dato etiqueta="Dirección" valor={empresa.direccion} />
                        <Dato etiqueta="Teléfono" valor={empresa.telefono} />
                        <Dato etiqueta="Correo" valor={empresa.correo} />
                        <div className="sm:col-span-2">
                            <dt className="text-xs font-medium tracking-wide text-neutral-500 uppercase">Actividades económicas (Decreto 768 de 2022)</dt>
                            {empresa.actividades.length === 0 ? (
                                <dd className="mt-1 rounded-lg border border-amber-200 bg-legado-amarillo-claro px-3 py-2 text-sm text-amber-800">
                                    Elija de nuevo las actividades según el Decreto 768.{' '}
                                    {esAdmin && (
                                        <Link href={`/empresas/${empresa.id}/editar`} className="font-medium underline">
                                            Editar la empresa
                                        </Link>
                                    )}
                                </dd>
                            ) : (
                                <dd className="mt-2">
                                    <TablaActividades actividades={empresa.actividades} />
                                </dd>
                            )}
                        </div>
                    </dl>
                </Tarjeta>

                <Tarjeta titulo="Módulos habilitados">
                    <Modulos empresaId={empresa.id} modulos={modulos} editable={esAdmin} />
                </Tarjeta>
            </div>

            <div className="mt-6">
                <Tarjeta
                    titulo="Usuarios de la empresa"
                    accion={
                        esAdmin &&
                        !creandoUsuario && (
                            <button type="button" onClick={() => setCreandoUsuario(true)} className={botonPrincipal}>
                                <Plus className="h-4 w-4" /> Nuevo usuario
                            </button>
                        )
                    }
                >
                    {creandoUsuario && <NuevoUsuario empresaId={empresa.id} alTerminar={() => setCreandoUsuario(false)} />}

                    {usuarios.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">
                            Esta empresa aún no tiene usuarios. Cree el del gerente o el responsable SST para que puedan ingresar.
                        </p>
                    ) : (
                        <ul className="divide-y divide-neutral-100">
                            {usuarios.map((u) => (
                                <li key={u.id} className="py-3">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <p className="text-sm font-medium text-neutral-900">
                                                {u.nombreCompleto}{' '}
                                                {!u.activo && (
                                                    <span className="ml-1">
                                                        <Insignia color="rojo">Sin acceso</Insignia>
                                                    </span>
                                                )}
                                            </p>
                                            <p className="text-xs text-neutral-500">
                                                Doc. {u.numeroDocumento}
                                                {u.cargo && ` · ${u.cargo}`}
                                                {u.email && ` · ${u.email}`}
                                                {` · último ingreso: ${u.ultimoAcceso ?? 'nunca'}`}
                                            </p>
                                        </div>
                                        {esAdmin && (
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setClaveDe(claveDe === u.id ? null : u.id)}
                                                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
                                                >
                                                    <KeyRound className="h-3.5 w-3.5" /> Contraseña
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => alternar(u)}
                                                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium hover:bg-neutral-100 ${
                                                        u.activo ? 'text-red-600' : 'text-legado-verde'
                                                    }`}
                                                >
                                                    <Power className="h-3.5 w-3.5" /> {u.activo ? 'Bloquear' : 'Activar'}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    {claveDe === u.id && <RestablecerClave empresaId={empresa.id} usuario={u} alTerminar={() => setClaveDe(null)} />}
                                </li>
                            ))}
                        </ul>
                    )}
                </Tarjeta>
            </div>
        </AppLayout>
    );
}
