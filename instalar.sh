#!/usr/bin/env bash
# =====================================================================
# MilegadoSST · Instalador del paso 1
#
# Crea un proyecto Laravel con la plantilla oficial de React (Inertia,
# TypeScript, Tailwind) y le aplica el código de MilegadoSST.
#
# Uso (en la VM "app", dentro de la carpeta que contiene este archivo):
#   ./instalar.sh [carpeta-destino]        (por defecto: ./milegadosst)
#
# Antes: PostgreSQL con la base y el usuario creados (ver LEEME.md).
# =====================================================================
set -euo pipefail

ORIGEN="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OVERLAY="$ORIGEN/app-overlay"
DESTINO="${1:-milegadosst}"

paso() { printf '\n\033[1;32m==> %s\033[0m\n' "$1"; }
falla() { printf '\n\033[1;31mERROR: %s\033[0m\n' "$1" >&2; exit 1; }

# Escribe CLAVE=valor en .env (reemplaza la línea, aunque esté comentada).
# Lo hace PHP para que valores con símbolos (contraseñas) no rompan nada.
poner_env() {
    CLAVE="$1" VALOR="$2" php -r '
        $k = getenv("CLAVE"); $v = getenv("VALOR");
        if ($v !== "" && preg_match("/[\s#\"\x27\\$=]/", $v)) {
            // Comillas simples: Laravel lee el valor tal cual, sin interpretar $ ni \.
            $v = str_contains($v, "\x27")
                ? "\"" . addcslashes($v, "\"\\") . "\""
                : "\x27" . $v . "\x27";
        }
        $f = ".env"; $s = file_get_contents($f);
        $linea = $k . "=" . $v;
        $patron = "/^#?\s?" . preg_quote($k, "/") . "=.*$/m";
        $s = preg_match($patron, $s)
            ? preg_replace_callback($patron, fn () => $linea, $s, 1)
            : rtrim($s, "\n") . "\n" . $linea . "\n";
        file_put_contents($f, $s);
    '
}

# ---------------------------------------------------------------------
paso "Revisando requisitos"
command -v php >/dev/null      || falla "Falta PHP 8.3 o superior."
php -r 'exit(version_compare(PHP_VERSION, "8.3.0", ">=") ? 0 : 1);' || falla "Se necesita PHP 8.3 o superior."
php -m | grep -qi pdo_pgsql    || falla "Falta la extensión pdo_pgsql de PHP (apt install php8.3-pgsql)."
command -v composer >/dev/null || falla "Falta Composer."
command -v node >/dev/null     || falla "Falta Node.js 20 o superior."
command -v npm >/dev/null      || falla "Falta npm."
[ -d "$OVERLAY" ]              || falla "No encuentro la carpeta app-overlay junto a este script."

# ---------------------------------------------------------------------
if [ -d "$DESTINO" ]; then
    paso "La carpeta $DESTINO ya existe: se aplicará el código sobre ella"
else
    paso "Creando el proyecto Laravel con la plantilla de React"
    if command -v laravel >/dev/null; then
        laravel new "$DESTINO" --react --no-interaction
    else
        composer create-project laravel/react-starter-kit "$DESTINO" --no-interaction
    fi
fi
cd "$DESTINO"
[ -f artisan ] || falla "$DESTINO no parece un proyecto Laravel."
[ -f .env ] || cp .env.example .env

# ---------------------------------------------------------------------
paso "Datos de conexión a PostgreSQL"
read -rp "Servidor (host) [127.0.0.1]: " DB_HOST;      DB_HOST="${DB_HOST:-127.0.0.1}"
read -rp "Puerto [5432]: " DB_PORT;                    DB_PORT="${DB_PORT:-5432}"
read -rp "Base de datos [milegadosst]: " DB_DATABASE;  DB_DATABASE="${DB_DATABASE:-milegadosst}"
read -rp "Usuario [milegadosst]: " DB_USERNAME;        DB_USERNAME="${DB_USERNAME:-milegadosst}"
read -rsp "Contraseña del usuario de la base: " DB_PASSWORD; echo

poner_env APP_NAME 'Mi legado SG-SST'
poner_env APP_LOCALE es
poner_env APP_FALLBACK_LOCALE es
poner_env APP_TIMEZONE America/Bogota
poner_env DB_CONNECTION pgsql
poner_env DB_HOST "$DB_HOST"
poner_env DB_PORT "$DB_PORT"
poner_env DB_DATABASE "$DB_DATABASE"
poner_env DB_USERNAME "$DB_USERNAME"
poner_env DB_PASSWORD "$DB_PASSWORD"
poner_env MILEGADO_SOPORTE_WHATSAPP 573208545766
poner_env MILEGADO_SITIO_WEB https://milegadosst.com.co

# ---------------------------------------------------------------------
paso "Copiando el código de MilegadoSST"
cp -R "$OVERLAY"/. .

# Proveedor de servicios
if ! grep -q 'MilegadoServiceProvider' bootstrap/providers.php; then
    php -r '
        $f = "bootstrap/providers.php";
        $s = file_get_contents($f);
        $i = strrpos($s, "];");
        $s = substr($s, 0, $i) . "    App\\Providers\\MilegadoServiceProvider::class,\n" . substr($s, $i);
        file_put_contents($f, $s);
    '
fi

# Rutas
grep -q "milegado.php" routes/web.php || printf "\nrequire __DIR__.'/milegado.php';\n" >> routes/web.php

# Colores de la marca
if ! grep -q "milegado.css" resources/css/app.css; then
    if grep -qE "^@import ['\"]tailwindcss['\"]" resources/css/app.css; then
        sed -i -E "0,/^@import ['\"]tailwindcss['\"];?/s//&\n@import '.\/milegado.css';/" resources/css/app.css
    else
        sed -i "1i @import './milegado.css';" resources/css/app.css
    fi
fi

# El registro de la plantilla queda bloqueado por dos lados: routes/milegado.php
# redirige sus páginas a /ingresar, y App\Models\User ahora apunta a la tabla
# "usuarios", donde un registro sin tipo ni documento falla. No se tocan los
# archivos de rutas de la plantilla para no romper la compilación de sus pantallas.

# Modelo de usuario para el ingreso: App\Models\Usuario
sed -i 's/App\\Models\\User::class/App\\Models\\Usuario::class/' config/auth.php

# ---------------------------------------------------------------------
paso "Cuenta del Administrador"
read -rp "Número de documento del Administrador: " ADMIN_DOC
read -rp "Nombres [Deisy Milena]: " ADMIN_NOMBRES;       ADMIN_NOMBRES="${ADMIN_NOMBRES:-Deisy Milena}"
read -rp "Apellidos [Valbuena Rojas]: " ADMIN_APELLIDOS; ADMIN_APELLIDOS="${ADMIN_APELLIDOS:-Valbuena Rojas}"
read -rp "Correo (opcional): " ADMIN_EMAIL
while true; do
    read -rsp "Contraseña (mínimo 10 caracteres): " ADMIN_PASS; echo
    read -rsp "Repita la contraseña: " ADMIN_PASS2; echo
    [ "${#ADMIN_PASS}" -ge 10 ] && [ "$ADMIN_PASS" = "$ADMIN_PASS2" ] && break
    echo "No coinciden o es muy corta. Intente de nuevo."
done

# ---------------------------------------------------------------------
paso "Instalando dependencias de PHP"
composer install --no-interaction
grep -qE '^APP_KEY=.+' .env || php artisan key:generate --force
php artisan config:clear

paso "Creando las tablas en PostgreSQL"
php artisan migrate --force

paso "Cargando festivos, estándares de la Res. 0312 y el Administrador"
MILEGADO_ADMIN_DOCUMENTO="$ADMIN_DOC" \
MILEGADO_ADMIN_NOMBRES="$ADMIN_NOMBRES" \
MILEGADO_ADMIN_APELLIDOS="$ADMIN_APELLIDOS" \
MILEGADO_ADMIN_EMAIL="$ADMIN_EMAIL" \
MILEGADO_ADMIN_PASSWORD="$ADMIN_PASS" \
    php artisan db:seed --class='Database\Seeders\MilegadoSeeder' --force
unset ADMIN_PASS ADMIN_PASS2

paso "Compilando las pantallas"
npm install
npm run build

paso "Listo"
cat <<EOF

MilegadoSST quedó instalado en: $(pwd)

Para probarlo en esta máquina:
    php artisan serve --host=0.0.0.0 --port=8000
y abra http://IP-DE-LA-VM:8000 · ingrese con el documento $ADMIN_DOC.

Logos: copie sus archivos a public/img/logo-milegado.png y
public/img/logo-milegado-blanco.png (versión clara para el panel verde).

Para publicarlo en app.milegadosst.com.co con Nginx y HTTPS, siga LEEME.md.
EOF
