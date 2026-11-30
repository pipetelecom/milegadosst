import { useForm } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import type { FormEvent } from 'react';
import Campo, { botonPrincipal, entrada } from '../../../milegado/components/Campo';
import AppLayout from '../../../milegado/layouts/AppLayout';

export default function CambiarClave() {
    const { data, setData, put, processing, errors, reset } = useForm({ actual: '', password: '', password_confirmation: '' });

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        put('/mi-cuenta/contrasena', { onFinish: () => reset() });
    };

    return (
        <AppLayout titulo="Cambiar contraseña">
            <h1 className="text-2xl font-bold">Cambiar contraseña</h1>
            <p className="mt-1 text-sm text-neutral-500">Al cambiarla se cierran las sesiones abiertas en otros dispositivos.</p>

            <form onSubmit={enviar} className="mt-8 max-w-md space-y-5">
                <Campo etiqueta="Contraseña actual" error={errors.actual}>
                    <input type="password" autoComplete="current-password" className={entrada} value={data.actual} onChange={(e) => setData('actual', e.target.value)} />
                </Campo>
                <Campo etiqueta="Contraseña nueva" error={errors.password} ayuda="Mínimo 8 caracteres.">
                    <input type="password" autoComplete="new-password" className={entrada} value={data.password} onChange={(e) => setData('password', e.target.value)} />
                </Campo>
                <Campo etiqueta="Repita la contraseña nueva">
                    <input
                        type="password"
                        autoComplete="new-password"
                        className={entrada}
                        value={data.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                    />
                </Campo>
                <button type="submit" disabled={processing} className={botonPrincipal}>
                    {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                    Guardar contraseña
                </button>
            </form>
        </AppLayout>
    );
}
