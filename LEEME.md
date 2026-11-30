# MilegadoSST · Paso 1: instalación

Este paquete crea la plataforma en `app.milegadosst.com.co` sobre Laravel + Inertia + React + TypeScript + Tailwind + PostgreSQL.

Incluye:
- Base de datos de la fase 1 (31 tablas con sus reglas), festivos 2026–2027 y los 60 ítems de la Res. 0312.
- Ingreso con número de documento y contraseña, con bloqueo tras 5 intentos fallidos.
- Roles: Administrador, Gestor, usuario de empresa y colaborador. Cada empresa ve solo lo suyo.
- Pantallas: ingreso, bienvenida, panel principal (cumplimiento por empresa y alertas), lista de empresas y creación de empresa con sus módulos.

Contenido:
| Archivo | Qué es |
|---|---|
| `instalar.sh` | Crea el proyecto y aplica todo; pregunta los datos de la base y del Administrador |
| `app-overlay/` | El código de MilegadoSST que se copia sobre Laravel |
| `database/` | El esquema SQL, los datos base y las 55 pruebas |

---

## 1. Preparar la VM "db" (PostgreSQL 16)

```bash
sudo apt update && sudo apt install -y postgresql
sudo -u postgres psql
```

Dentro de `psql` (cambie la contraseña):

```sql
CREATE USER milegadosst WITH PASSWORD 'una-contraseña-larga';
CREATE DATABASE milegadosst OWNER milegadosst ENCODING 'UTF8' TEMPLATE template0;
\q
```

Si PostgreSQL está en otra VM que la app, permita la conexión **solo desde la IP privada de la VM app**:
- `/etc/postgresql/16/main/postgresql.conf` → `listen_addresses = '*'`
- `/etc/postgresql/16/main/pg_hba.conf` → `host milegadosst milegadosst IP-VM-APP/32 scram-sha-256`
- `sudo systemctl restart postgresql`

El puerto 5432 **no** se redirige en el router.

## 2. Preparar la VM "app" (Ubuntu 24.04)

```bash
sudo apt update
sudo apt install -y nginx unzip git php8.3-fpm php8.3-cli php8.3-pgsql php8.3-mbstring php8.3-xml \
  php8.3-curl php8.3-zip php8.3-intl php8.3-bcmath php8.3-gd
# Composer
curl -sS https://getcomposer.org/installer | php && sudo mv composer.phar /usr/local/bin/composer
# Node.js 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
```

## 3. Instalar MilegadoSST

Copie esta carpeta a la VM (por ejemplo a `/var/www/instalador`) y ejecute:

```bash
cd /var/www/instalador
chmod +x instalar.sh
./instalar.sh /var/www/milegadosst
```

El script pregunta los datos de PostgreSQL y crea su cuenta de Administrador (documento y contraseña). La contraseña no queda guardada en ningún archivo.

Prueba rápida, sin Nginx: `php artisan serve --host=0.0.0.0 --port=8000` y abra `http://IP-DE-LA-VM:8000`.

Logos: copie `logo-milegado.png` (fondo claro) y `logo-milegado-blanco.png` (para el panel verde del ingreso) en `public/img/`. Mientras no estén, se muestra el nombre "Mi legado" en texto.

## 4. Publicar en app.milegadosst.com.co

Permisos:

```bash
sudo chown -R www-data:www-data /var/www/milegadosst/storage /var/www/milegadosst/bootstrap/cache
```

`/etc/nginx/sites-available/milegadosst`:

```nginx
server {
    listen 80;
    server_name app.milegadosst.com.co;
    root /var/www/milegadosst/public;
    index index.php;
    client_max_body_size 50M;

    add_header X-Frame-Options "SAMEORIGIN";
    add_header X-Content-Type-Options "nosniff";

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
    }

    location ~ /\.(?!well-known) { deny all; }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/milegadosst /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
# Certificado HTTPS (con los puertos 80 y 443 ya redirigidos a esta VM)
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d app.milegadosst.com.co
```

Luego, en el `.env` del proyecto: `APP_URL=https://app.milegadosst.com.co`, `APP_ENV=production`, `APP_DEBUG=false`, y ejecute:

```bash
php artisan config:cache && php artisan route:cache && php artisan view:cache
```

## 5. Comprobar

1. Abra `https://app.milegadosst.com.co`: debe llevarlo a la pantalla de ingreso.
2. Ingrese con su documento y contraseña: ve la bienvenida y el botón al panel principal.
3. En **Empresas → Nueva empresa**, cree una empresa de prueba. El formulario muestra cuántos estándares le aplican (7, 21 o 60).
4. Vuelva al **Panel principal**: aparece la empresa "Sin autoevaluación".

## Notas

- La plantilla de Laravel trae sus propias páginas (`/login`, `/register`, `/dashboard`, `/settings`). Todas redirigen a `/ingresar`: nadie puede registrarse solo. Las cuentas las crea el Administrador (y, en el siguiente paso, cada empresa para sus colaboradores).
- Los menús de Estándares, Documentos, Plan de trabajo, Accidentes y Capacitaciones aparecen como "Pronto": son los siguientes módulos.
- Los colores están en `resources/css/milegado.css` y son aproximados al brochure. Ajústelos con los códigos exactos del logo.
