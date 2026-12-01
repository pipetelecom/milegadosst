import AppLogoIcon from './app-logo-icon';

/**
 * Logo del encabezado del menú lateral: ícono + "Mi legado" + lema.
 * Con el menú contraído solo queda visible el ícono.
 */
export default function AppLogo() {
    return (
        <>
            <div className="flex aspect-square size-8 shrink-0 items-center justify-center">
                <AppLogoIcon className="size-8" />
            </div>
            <div className="ml-1 grid flex-1 text-left">
                <span className="truncate text-base leading-tight font-bold text-[#0A2E10]">Mi legado</span>
                <span className="truncate text-[11px] leading-tight text-[#5C5C5C] italic">Es tu seguridad.</span>
            </div>
        </>
    );
}
