export type TipoUsuario = 'administrador' | 'gestor' | 'empresa' | 'colaborador';

export type UsuarioActual = {
    id: number;
    nombres: string;
    nombreCompleto: string;
    tipo: TipoUsuario;
    rol: string;
    empresa: { id: number; razon_social: string } | null;
    puedeBorrar: boolean;
    puedeGestionarEmpresas: boolean;
    /** Códigos de módulos habilitados para la empresa; null = equipo de Mi legado (ve todos). */
    modulos: string[] | null;
};

export type Compartido = {
    milegado: {
        usuario: UsuarioActual | null;
        alertasAbiertas: number;
        accidentesAbiertos: number;
        flash: { exito: string | null; error: string | null };
        soporteWhatsapp: string;
    };
    errors: Record<string, string>;
    [key: string]: unknown;
};

export type Paginado<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
};
