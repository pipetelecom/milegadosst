#!/usr/bin/env bash
# Actualiza MilegadoSST en el servidor con lo último de GitHub.
# Uso (como usuario milegado): /var/www/instalador/actualizar.sh
set -euo pipefail
APP=/var/www/milegadosst
cd /var/www/instalador
git pull --ff-only
cp -R app-overlay/. "$APP"/
cd "$APP"
php artisan optimize:clear
php artisan migrate --force
npm run build
php artisan config:cache && php artisan route:cache && php artisan view:cache
echo "MilegadoSST actualizado."
