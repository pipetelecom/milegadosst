# Actualización 02 · Empresas, usuarios y colaboradores

Aplicar en el servidor como usuario `milegado`:

    cd /var/www/milegadosst
    unzip -o ~/actualizacion-02-empresas-colaboradores.zip -x ACTUALIZAR-02.md
    php artisan optimize:clear
    npm run build
    php artisan config:cache && php artisan route:cache && php artisan view:cache

Para el repositorio: descomprima el mismo zip dentro de `app-overlay/` y haga commit.
No hay cambios en la base de datos.
