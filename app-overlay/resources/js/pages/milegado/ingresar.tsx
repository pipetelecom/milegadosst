import { Head, useForm, usePage } from '@inertiajs/react';
import { Eye, EyeOff, IdCard, Loader2, Lock, MessageCircle } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import Logo from '../../milegado/components/Logo';
import type { Compartido } from '../../milegado/types';

export default function Ingresar({ sitioWeb }: { sitioWeb: string }) {
    const { milegado } = usePage<Compartido>().props;
    const [verClave, setVerClave] = useState(false);
    const { data, setData, post, processing, errors, reset } = useForm({
        numero_documento: '',
        password: '',
        recordar: false,
    });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        post('/ingresar', { onFinish: () => reset('password') });
    };

    const whatsapp = `https://wa.me/${milegado.soporteWhatsapp}`;

    return (
        <>
            <Head title="Ingresar · Mi legado" />
            <div className="grid min-h-screen bg-white text-neutral-900 [color-scheme:light] lg:grid-cols-2">
                {/* Panel de marca */}
                <section className="relative hidden flex-col justify-between overflow-hidden bg-legado-verde p-12 text-white lg:flex">
                    <div aria-hidden className="absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-legado-amarillo/15" />
                    <div aria-hidden className="absolute top-1/3 -left-16 h-56 w-56 rounded-full bg-white/5" />
                    <a href={sitioWeb} className="relative w-fit">
                        <Logo variante="claro" />
                    </a>
                    <div className="relative max-w-md">
                        <h1 className="text-4xl leading-tight font-bold">Gestión SG-SST de tu empresa</h1>
                        <p className="mt-4 text-lg text-white/80">
                            Estándares mínimos, documentos, accidentes, capacitaciones y avances en un solo lugar.
                        </p>
                        <p className="mt-6 text-sm font-semibold tracking-[0.2em] text-legado-amarillo uppercase">
                            Prevenir · Cumplir · Gestionar · Mejorar
                        </p>
                    </div>
                    <p className="relative text-sm text-white/60">© {new Date().getFullYear()} Mi legado · Asesoría y consultoría SG-SST y HSEQ</p>
                </section>

                {/* Formulario */}
                <section className="flex items-center justify-center bg-white px-6 py-12">
                    <div className="w-full max-w-sm">
                        <div className="mb-10 lg:hidden">
                            <Logo />
                        </div>
                        <h2 className="text-2xl font-bold text-neutral-900">Ingresar</h2>
                        <p className="mt-1 text-sm text-neutral-500">Use su número de documento y su contraseña.</p>

                        <form onSubmit={enviar} className="mt-8 space-y-5" noValidate>
                            <div>
                                <label htmlFor="numero_documento" className="mb-1.5 block text-sm font-medium text-neutral-700">
                                    Número de documento
                                </label>
                                <div className="relative">
                                    <IdCard className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-neutral-400" />
                                    <input
                                        id="numero_documento"
                                        inputMode="numeric"
                                        autoComplete="username"
                                        autoFocus
                                        value={data.numero_documento}
                                        onChange={(e) => setData('numero_documento', e.target.value.trim())}
                                        className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pr-3 pl-10 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-legado-verde focus:ring-2 focus:ring-legado-verde/20"
                                        placeholder="Cédula, CE o pasaporte"
                                        aria-invalid={!!errors.numero_documento}
                                        aria-describedby={errors.numero_documento ? 'error-documento' : undefined}
                                    />
                                </div>
                                {errors.numero_documento && (
                                    <p id="error-documento" className="mt-1.5 text-sm text-red-600">
                                        {errors.numero_documento}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-neutral-700">
                                    Contraseña
                                </label>
                                <div className="relative">
                                    <Lock className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-neutral-400" />
                                    <input
                                        id="password"
                                        type={verClave ? 'text' : 'password'}
                                        autoComplete="current-password"
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pr-10 pl-10 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-legado-verde focus:ring-2 focus:ring-legado-verde/20"
                                        aria-invalid={!!errors.password}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setVerClave(!verClave)}
                                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100"
                                        aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                    >
                                        {verClave ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                                {errors.password && <p className="mt-1.5 text-sm text-red-600">{errors.password}</p>}
                            </div>

                            <div className="flex items-center justify-between text-sm">
                                <label className="flex items-center gap-2 text-neutral-600">
                                    <input
                                        type="checkbox"
                                        checked={data.recordar}
                                        onChange={(e) => setData('recordar', e.target.checked)}
                                        className="h-4 w-4 rounded border-neutral-300 accent-legado-verde"
                                    />
                                    Mantener la sesión iniciada
                                </label>
                                <a href={`${whatsapp}?text=${encodeURIComponent('Hola, olvidé mi contraseña de la plataforma Mi legado.')}`} target="_blank" rel="noreferrer" className="font-medium text-legado-verde hover:underline">
                                    ¿Olvidó su contraseña?
                                </a>
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-legado-verde py-3 text-sm font-semibold text-white transition hover:bg-legado-verde-oscuro disabled:opacity-60"
                            >
                                {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                                Ingresar
                            </button>
                        </form>

                        <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-8 flex items-center justify-center gap-2 text-sm text-neutral-500 hover:text-legado-verde">
                            <MessageCircle className="h-4 w-4" /> ¿Necesita ayuda? Escríbanos por WhatsApp
                        </a>
                    </div>
                </section>
            </div>
        </>
    );
}
