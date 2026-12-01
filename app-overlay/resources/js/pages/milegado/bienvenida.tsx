import { Link, usePage } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import Logo from '../../milegado/components/Logo';
import AppLayout from '../../milegado/layouts/AppLayout';
import type { Compartido } from '../../milegado/types';

export default function Bienvenida({ saludo, destino }: { saludo: string; destino: { url: string; texto: string } | null }) {
    const { milegado } = usePage<Compartido>().props;
    const nombre = milegado.usuario?.nombres.split(' ')[0] ?? '';

    return (
        <AppLayout titulo="Inicio">
            <div className="relative flex min-h-[60vh] flex-col items-center justify-center overflow-hidden py-12 text-center">
                {/* Marca de agua */}
                <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-[28rem] w-[28rem] rounded-full border-[48px] border-legado-verde/5" />
                </div>
                <p className="relative text-xs font-semibold tracking-[0.3em] text-legado-verde uppercase">
                    {saludo}, {nombre}
                </p>
                <h1 className="relative mt-4 font-titulo text-5xl text-neutral-900 sm:text-6xl">Bienvenido</h1>
                <p className="relative mt-6 text-sm tracking-[0.3em] text-neutral-500 uppercase">a la plataforma SG-SST de</p>
                <div className="relative mt-6">
                    <Logo className="scale-125" />
                </div>
                <div className="relative mt-8 h-px w-16 bg-legado-amarillo" />
                <p className="relative mt-6 max-w-md text-neutral-600">
                    Donde su sistema de gestión deja de ser solo papel y se vuelve <span className="font-semibold text-legado-verde">prevención</span>.
                </p>
                {destino && (
                    <Link
                        href={destino.url}
                        className="relative mt-8 inline-flex items-center gap-2 rounded-xl bg-legado-verde px-5 py-2.5 text-sm font-semibold text-white hover:bg-legado-verde-oscuro"
                    >
                        {destino.texto} <ArrowRight className="h-4 w-4" />
                    </Link>
                )}
            </div>
        </AppLayout>
    );
}
