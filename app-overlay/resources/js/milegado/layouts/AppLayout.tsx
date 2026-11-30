import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Bell,
    Building2,
    ChevronDown,
    ClipboardCheck,
    FileText,
    GraduationCap,
    House,
    KeyRound,
    LayoutDashboard,
    ListChecks,
    LogOut,
    Menu,
    TriangleAlert,
    Users,
    X,
} from 'lucide-react';
import { type ComponentType, type ReactNode, useEffect, useState } from 'react';
import Logo from '../components/Logo';
import type { Compartido, TipoUsuario } from '../types';

type ItemMenu = {
    titulo: string;
    href: string;
    icono: ComponentType<{ className?: string }>;
    tipos?: TipoUsuario[];
    /** Se muestra a la empresa solo si tiene habilitado alguno de estos módulos. */
    modulos?: string[];
    proximamente?: boolean;
};

type GrupoMenu = { titulo: string; items: ItemMenu[] };

const EQUIPO: TipoUsuario[] = ['administrador', 'gestor'];
const GESTIONAN_COLABORADORES: TipoUsuario[] = ['administrador', 'gestor', 'empresa'];

const MENU: GrupoMenu[] = [
    {
        titulo: 'General',
        items: [
            { titulo: 'Inicio', href: '/bienvenida', icono: House },
            { titulo: 'Panel principal', href: '/panel', icono: LayoutDashboard, tipos: EQUIPO },
        ],
    },
    {
        titulo: 'Gestión',
        items: [
            { titulo: 'Empresas', href: '/empresas', icono: Building2, tipos: EQUIPO },
            { titulo: 'Colaboradores', href: '/colaboradores', icono: Users, tipos: GESTIONAN_COLABORADORES },
        ],
    },
    {
        titulo: 'SG-SST',
        items: [
            { titulo: 'Estándares mínimos', href: '#', icono: ClipboardCheck, modulos: ['diagnostico'], proximamente: true },
            { titulo: 'Documentos', href: '#', icono: FileText, modulos: ['diseno', 'procedimientos', 'otros'], proximamente: true },
            { titulo: 'Plan de trabajo', href: '#', icono: ListChecks, modulos: ['implementacion', 'seguimiento'], proximamente: true },
            { titulo: 'Accidentes', href: '#', icono: TriangleAlert, modulos: ['accidentes'], proximamente: true },
            { titulo: 'Capacitaciones', href: '#', icono: GraduationCap, modulos: ['capacitaciones'], proximamente: true },
        ],
    },
];

const CLAVE_MENU = 'milegado.menu-abierto';

function leerMenuGuardado(): boolean {
    try {
        return window.localStorage.getItem(CLAVE_MENU) !== '0';
    } catch {
        return true;
    }
}

export default function AppLayout({ titulo, children }: { titulo: string; children: ReactNode }) {
    const { milegado } = usePage<Compartido>().props;
    const rutaActual = usePage().url;
    const usuario = milegado.usuario;

    const [menuAbierto, setMenuAbierto] = useState(true);
    const [menuMovil, setMenuMovil] = useState(false);
    const [menuUsuario, setMenuUsuario] = useState(false);
    const [avisoVisible, setAvisoVisible] = useState(true);

    useEffect(() => setMenuAbierto(leerMenuGuardado()), []);
    useEffect(() => setAvisoVisible(true), [milegado.flash.exito, milegado.flash.error]);

    const alternarMenu = () => {
        const nuevo = !menuAbierto;
        setMenuAbierto(nuevo);
        try {
            window.localStorage.setItem(CLAVE_MENU, nuevo ? '1' : '0');
        } catch {
            /* sin almacenamiento: solo dura en esta visita */
        }
    };

    const visibles = MENU.map((g) => ({
        ...g,
        items: g.items.filter((i) => {
            if (!usuario) return false;
            if (i.tipos && !i.tipos.includes(usuario.tipo)) return false;
            // El equipo de Mi legado ve todos los módulos; la empresa, solo los habilitados.
            if (i.modulos && usuario.modulos !== null) return i.modulos.some((m) => usuario.modulos?.includes(m));
            return true;
        }),
    })).filter((g) => g.items.length > 0);

    const iniciales = usuario
        ? usuario.nombreCompleto
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((p) => p[0])
              .join('')
              .toUpperCase()
        : '';

    const navegacion = (
        <nav aria-label="Menú principal" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
            {visibles.map((grupo) => (
                <div key={grupo.titulo}>
                    {(menuAbierto || menuMovil) && (
                        <p className="mb-2 px-3 text-xs font-semibold tracking-wider text-neutral-400 uppercase">{grupo.titulo}</p>
                    )}
                    <ul className="space-y-1">
                        {grupo.items.map((item) => {
                            const activo = !item.proximamente && rutaActual.startsWith(item.href);
                            const Icono = item.icono;
                            const contenido = (
                                <>
                                    <Icono className="h-5 w-5 shrink-0" />
                                    {(menuAbierto || menuMovil) && <span className="flex-1 truncate">{item.titulo}</span>}
                                    {(menuAbierto || menuMovil) && item.proximamente && (
                                        <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-500">Pronto</span>
                                    )}
                                </>
                            );
                            const clases = `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                                activo
                                    ? 'bg-legado-verde-claro text-legado-verde'
                                    : item.proximamente
                                      ? 'cursor-not-allowed text-neutral-400'
                                      : 'text-neutral-700 hover:bg-neutral-100'
                            }`;
                            return (
                                <li key={item.titulo}>
                                    {item.proximamente ? (
                                        <span className={clases} title={`${item.titulo}: próximamente`} aria-disabled="true">
                                            {contenido}
                                        </span>
                                    ) : (
                                        <Link href={item.href} className={clases} title={item.titulo} onClick={() => setMenuMovil(false)}>
                                            {contenido}
                                        </Link>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            ))}
        </nav>
    );

    return (
        <>
            <Head title={titulo} />
            <div className="min-h-screen bg-legado-fondo text-neutral-900 [color-scheme:light]">
                {/* Barra superior */}
                <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-3 border-b border-neutral-200 bg-white px-4">
                    <button
                        type="button"
                        onClick={() => (window.innerWidth < 1024 ? setMenuMovil(true) : alternarMenu())}
                        className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-100"
                        aria-label="Abrir o cerrar el menú"
                    >
                        <Menu className="h-5 w-5" />
                    </button>
                    <Link href="/bienvenida" aria-label="Inicio">
                        <Logo />
                    </Link>
                    <div className="flex-1" />
                    <button
                        type="button"
                        className="relative rounded-lg p-2 text-neutral-600 hover:bg-neutral-100"
                        aria-label={`Avisos y pendientes (${milegado.alertasAbiertas})`}
                        onClick={() => usuario && ['administrador', 'gestor'].includes(usuario.tipo) && router.visit('/panel')}
                    >
                        <Bell className="h-5 w-5" />
                        {milegado.alertasAbiertas > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
                                {milegado.alertasAbiertas > 99 ? '99+' : milegado.alertasAbiertas}
                            </span>
                        )}
                    </button>
                    {usuario && (
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setMenuUsuario(!menuUsuario)}
                                className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-neutral-100"
                                aria-expanded={menuUsuario}
                            >
                                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-legado-verde text-sm font-semibold text-white">
                                    {iniciales}
                                </span>
                                <span className="hidden text-left sm:block">
                                    <span className="block text-sm font-semibold">{usuario.nombreCompleto}</span>
                                    <span className="block text-xs text-neutral-500 uppercase">
                                        {usuario.rol}
                                        {usuario.empresa ? ` · ${usuario.empresa.razon_social}` : ''}
                                    </span>
                                </span>
                                <ChevronDown className="h-4 w-4 text-neutral-500" />
                            </button>
                            {menuUsuario && (
                                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg">
                                    <Link
                                        href="/mi-cuenta/contrasena"
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
                                        onClick={() => setMenuUsuario(false)}
                                    >
                                        <KeyRound className="h-4 w-4" /> Cambiar contraseña
                                    </Link>
                                    <Link
                                        href="/salir"
                                        method="post"
                                        as="button"
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
                                    >
                                        <LogOut className="h-4 w-4" /> Cerrar sesión
                                    </Link>
                                </div>
                            )}
                        </div>
                    )}
                </header>

                {/* Menú lateral (escritorio) */}
                <aside
                    className={`fixed top-16 bottom-0 left-0 z-20 hidden flex-col border-r border-neutral-200 bg-white transition-all lg:flex ${
                        menuAbierto ? 'w-64' : 'w-20'
                    }`}
                >
                    {navegacion}
                </aside>

                {/* Menú lateral (celular) */}
                {menuMovil && (
                    <div className="fixed inset-0 z-40 lg:hidden">
                        <div className="absolute inset-0 bg-black/30" onClick={() => setMenuMovil(false)} />
                        <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl">
                            <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-4">
                                <Logo />
                                <button type="button" onClick={() => setMenuMovil(false)} aria-label="Cerrar menú" className="rounded-lg p-2 hover:bg-neutral-100">
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                            {navegacion}
                        </aside>
                    </div>
                )}

                {/* Contenido */}
                <div className={`flex min-h-screen flex-col pt-16 transition-all ${menuAbierto ? 'lg:pl-64' : 'lg:pl-20'}`}>
                    <main className="flex-1 p-4 sm:p-6">
                        {avisoVisible && (milegado.flash.exito || milegado.flash.error) && (
                            <div
                                role="status"
                                className={`mb-4 flex items-start justify-between gap-4 rounded-xl px-4 py-3 text-sm ${
                                    milegado.flash.error ? 'bg-red-50 text-red-800' : 'bg-legado-verde-claro text-legado-verde'
                                }`}
                            >
                                <span>{milegado.flash.error ?? milegado.flash.exito}</span>
                                <button type="button" onClick={() => setAvisoVisible(false)} aria-label="Cerrar aviso">
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        )}
                        <div className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-8">{children}</div>
                    </main>
                    <footer className="flex items-center justify-between px-6 pb-4 text-xs text-neutral-500">
                        <span>Mi legado · SG-SST © {new Date().getFullYear()}</span>
                        <a href={`https://wa.me/${milegado.soporteWhatsapp}`} target="_blank" rel="noreferrer" className="hover:text-legado-verde">
                            Soporte
                        </a>
                    </footer>
                </div>
            </div>
        </>
    );
}
