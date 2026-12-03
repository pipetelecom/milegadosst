import { Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useEffect, type FormEvent } from 'react';
import Campo, { botonPrincipal, entrada, Seccion } from '../../../milegado/components/Campo';
import { romano } from '../../../milegado/components/ClaseRiesgo';
import Insignia from '../../../milegado/components/Insignia';
import AppLayout from '../../../milegado/layouts/AppLayout';
import type { Compartido } from '../../../milegado/types';

type Colaborador = {
    id: number;
    empresa_id: number;
    empresa: string | null;
    tipo_documento: string;
    numero_documento: string;
    nombres: string;
    apellidos: string;
    fecha_nacimiento: string | null;
    sexo: string | null;
    cargo: string | null;
    area: string | null;
    actividad_codigo: string | null;
    fecha_ingreso: string | null;
    fecha_retiro: string | null;
    eps: string | null;
    afp: string | null;
    arl: string | null;
    telefono: string | null;
    email: string | null;
    activo: boolean;
    acceso: 'activo' | 'bloqueado' | 'sin_acceso';
};

type ActividadOpcion = { codigo: string; clase: number; descripcion: string; principal: boolean };

type Props = {
    colaborador: Colaborador | null;
    empresas: { id: number; razon_social: string }[];
    empresaInicial: number | null;
    actividadesPorEmpresa: Record<number, ActividadOpcion[]>;
};

export default function ColaboradorFormulario({ colaborador, empresas, empresaInicial, actividadesPorEmpresa }: Props) {
    const { milegado } = usePage<Compartido>().props;
    const esEquipo = milegado.usuario?.tipo === 'administrador' || milegado.usuario?.tipo === 'gestor';
    const editando = colaborador !== null;
    const tieneCuenta = editando && colaborador.acceso !== 'sin_acceso';

    const { data, setData, post, put, processing, errors } = useForm({
        empresa_id: colaborador?.empresa_id ?? empresaInicial ?? (empresas.length === 1 ? empresas[0].id : ''),
        tipo_documento: colaborador?.tipo_documento ?? 'CC',
        numero_documento: colaborador?.numero_documento ?? '',
        nombres: colaborador?.nombres ?? '',
        apellidos: colaborador?.apellidos ?? '',
        fecha_nacimiento: colaborador?.fecha_nacimiento ?? '',
        sexo: colaborador?.sexo ?? '',
        cargo: colaborador?.cargo ?? '',
        area: colaborador?.area ?? '',
        actividad_codigo: colaborador?.actividad_codigo ?? '',
        fecha_ingreso: colaborador?.fecha_ingreso ?? '',
        fecha_retiro: colaborador?.fecha_retiro ?? '',
        eps: colaborador?.eps ?? '',
        afp: colaborador?.afp ?? '',
        arl: colaborador?.arl ?? '',
        telefono: colaborador?.telefono ?? '',
        email: colaborador?.email ?? '',
        activo: colaborador?.activo ?? true,
        dar_acceso: false,
        bloquear_acceso: colaborador?.acceso === 'bloqueado',
        password: '',
        password_confirmation: '',
    });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        if (editando) {
            put(`/colaboradores/${colaborador.id}`);
        } else {
            post('/colaboradores');
        }
    };

    const texto = (campo: keyof typeof data) => ({
        className: entrada,
        value: String(data[campo] ?? ''),
        onChange: (e: { target: { value: string } }) => setData(campo, e.target.value as never),
    });

    // El equipo elige la empresa; el usuario de empresa siempre trabaja con la suya.
    const empresaActual = Number(data.empresa_id) || milegado.usuario?.empresa?.id || 0;
    const actividades = actividadesPorEmpresa[empresaActual] ?? [];

    // Al crear (o al cambiar de empresa) queda elegida la principal.
    useEffect(() => {
        if (actividades.some((a) => a.codigo === data.actividad_codigo)) return;
        setData('actividad_codigo', actividades.find((a) => a.principal)?.codigo ?? actividades[0]?.codigo ?? '');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [empresaActual]);

    const volver = esEquipo && data.empresa_id ? `/colaboradores?empresa=${data.empresa_id}` : '/colaboradores';
    const titulo = editando ? `${colaborador.nombres} ${colaborador.apellidos}` : 'Nuevo colaborador';

    return (
        <AppLayout titulo={titulo}>
            <Link href={volver} className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-legado-verde">
                <ArrowLeft className="h-4 w-4" /> Colaboradores
            </Link>
            <h1 className="mt-2 text-2xl font-bold">{titulo}</h1>
            {editando && colaborador.empresa && <p className="mt-1 text-sm text-neutral-500">{colaborador.empresa}</p>}

            <form onSubmit={enviar} className="mt-8 space-y-10">
                {esEquipo && !editando && (
                    <Seccion titulo="Empresa">
                        <Campo etiqueta="Empresa *" error={errors.empresa_id} className="max-w-md">
                            <select
                                className={entrada}
                                value={data.empresa_id}
                                onChange={(e) => setData('empresa_id', e.target.value ? Number(e.target.value) : '')}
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

                <Seccion titulo="Datos personales">
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        <Campo etiqueta="Tipo de documento *" error={errors.tipo_documento}>
                            <select className={entrada} value={data.tipo_documento} onChange={(e) => setData('tipo_documento', e.target.value)}>
                                <option value="CC">Cédula de ciudadanía</option>
                                <option value="CE">Cédula de extranjería</option>
                                <option value="PA">Pasaporte</option>
                                <option value="PPT">PPT</option>
                                <option value="TI">Tarjeta de identidad</option>
                            </select>
                        </Campo>
                        <Campo etiqueta="Número de documento *" error={errors.numero_documento}>
                            <input {...texto('numero_documento')} />
                        </Campo>
                        <Campo etiqueta="Sexo" error={errors.sexo}>
                            <select className={entrada} value={data.sexo} onChange={(e) => setData('sexo', e.target.value)}>
                                <option value="">—</option>
                                <option value="F">Femenino</option>
                                <option value="M">Masculino</option>
                                <option value="O">Otro</option>
                            </select>
                        </Campo>
                        <Campo etiqueta="Nombres *" error={errors.nombres}>
                            <input {...texto('nombres')} />
                        </Campo>
                        <Campo etiqueta="Apellidos *" error={errors.apellidos}>
                            <input {...texto('apellidos')} />
                        </Campo>
                        <Campo etiqueta="Fecha de nacimiento" error={errors.fecha_nacimiento}>
                            <input type="date" {...texto('fecha_nacimiento')} />
                        </Campo>
                        <Campo etiqueta="Teléfono" error={errors.telefono}>
                            <input {...texto('telefono')} />
                        </Campo>
                        <Campo etiqueta="Correo" error={errors.email}>
                            <input type="email" {...texto('email')} />
                        </Campo>
                    </div>
                </Seccion>

                <Seccion titulo="Trabajo y seguridad social">
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        <Campo etiqueta="Cargo" error={errors.cargo}>
                            <input {...texto('cargo')} />
                        </Campo>
                        <Campo etiqueta="Área" error={errors.area}>
                            <input {...texto('area')} />
                        </Campo>
                        <Campo etiqueta="Actividad y clase de riesgo (ARL) *" error={errors.actividad_codigo} className="sm:col-span-2 lg:col-span-3">
                            {actividades.length > 0 ? (
                                <select className={entrada} value={data.actividad_codigo} onChange={(e) => setData('actividad_codigo', e.target.value)}>
                                    <option value="">Seleccione…</option>
                                    {actividades.map((a) => (
                                        <option key={a.codigo} value={a.codigo}>
                                            {romano(a.clase)} · {a.codigo} · {a.descripcion}
                                            {a.principal ? ' (principal)' : ''}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <p className="rounded-lg border border-amber-200 bg-legado-amarillo-claro px-3 py-2 text-sm text-amber-800">
                                    {empresaActual === 0 ? (
                                        'Elija primero la empresa.'
                                    ) : esEquipo ? (
                                        <>
                                            La empresa no tiene actividades económicas registradas.{' '}
                                            <Link href={`/empresas/${empresaActual}/editar`} className="font-medium underline">
                                                Registrarlas en la ficha de la empresa
                                            </Link>
                                        </>
                                    ) : (
                                        'La empresa no tiene actividades económicas registradas. Pídale a Mi legado que las registre.'
                                    )}
                                </p>
                            )}
                        </Campo>
                        <Campo etiqueta="Fecha de ingreso" error={errors.fecha_ingreso}>
                            <input type="date" {...texto('fecha_ingreso')} />
                        </Campo>
                        <Campo etiqueta="EPS" error={errors.eps}>
                            <input {...texto('eps')} />
                        </Campo>
                        <Campo etiqueta="AFP (pensión)" error={errors.afp}>
                            <input {...texto('afp')} />
                        </Campo>
                        <Campo etiqueta="ARL" error={errors.arl}>
                            <input {...texto('arl')} />
                        </Campo>
                    </div>
                </Seccion>

                {editando && (
                    <Seccion titulo="Estado">
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            <label className="flex items-start gap-3 rounded-xl border border-neutral-200 px-4 py-3 text-sm sm:col-span-2">
                                <input
                                    type="checkbox"
                                    checked={data.activo}
                                    onChange={(e) => setData('activo', e.target.checked)}
                                    className="mt-0.5 h-4 w-4 accent-legado-verde"
                                />
                                <span>
                                    <span className="font-medium text-neutral-900">Colaborador activo</span>
                                    <span className="block text-neutral-500">
                                        Desmárquelo cuando se retire. Su historial (accidentes, capacitaciones) se conserva y ya no podrá ingresar.
                                    </span>
                                </span>
                            </label>
                            {!data.activo && (
                                <Campo etiqueta="Fecha de retiro" error={errors.fecha_retiro}>
                                    <input type="date" {...texto('fecha_retiro')} />
                                </Campo>
                            )}
                        </div>
                    </Seccion>
                )}

                <Seccion
                    titulo="Acceso a la plataforma"
                    descripcion="Con acceso, el colaborador ingresa con su número de documento para hacer su inducción, ver sus capacitaciones y descargar sus certificados."
                >
                    {tieneCuenta ? (
                        <div className="space-y-4">
                            <p className="flex items-center gap-2 text-sm">
                                Estado:{' '}
                                <Insignia color={colaborador.acceso === 'activo' ? 'verde' : 'rojo'}>
                                    {colaborador.acceso === 'activo' ? 'Con acceso' : 'Bloqueado'}
                                </Insignia>
                            </p>
                            <label className="flex items-center gap-3 text-sm">
                                <input
                                    type="checkbox"
                                    checked={data.bloquear_acceso}
                                    onChange={(e) => setData('bloquear_acceso', e.target.checked)}
                                    className="h-4 w-4 accent-legado-verde"
                                />
                                Bloquear el acceso
                            </label>
                            <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
                                <Campo etiqueta="Nueva contraseña" error={errors.password} ayuda="Déjela vacía para no cambiarla.">
                                    <input type="password" autoComplete="new-password" {...texto('password')} />
                                </Campo>
                                <Campo etiqueta="Repita la contraseña">
                                    <input type="password" autoComplete="new-password" {...texto('password_confirmation')} />
                                </Campo>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <label className="flex items-center gap-3 text-sm">
                                <input
                                    type="checkbox"
                                    checked={data.dar_acceso}
                                    onChange={(e) => setData('dar_acceso', e.target.checked)}
                                    className="h-4 w-4 accent-legado-verde"
                                />
                                Darle acceso a la plataforma
                            </label>
                            {data.dar_acceso && (
                                <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
                                    <Campo etiqueta="Contraseña inicial *" error={errors.password} ayuda="Mínimo 8 caracteres. Ingresa con su número de documento.">
                                        <input type="password" autoComplete="new-password" {...texto('password')} />
                                    </Campo>
                                    <Campo etiqueta="Repita la contraseña *">
                                        <input type="password" autoComplete="new-password" {...texto('password_confirmation')} />
                                    </Campo>
                                </div>
                            )}
                        </div>
                    )}
                </Seccion>

                <div className="flex justify-end gap-3 border-t border-neutral-100 pt-6">
                    <Link href={volver} className="rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100">
                        Cancelar
                    </Link>
                    <button type="submit" disabled={processing} className={botonPrincipal}>
                        {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                        {editando ? 'Guardar cambios' : 'Registrar colaborador'}
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
