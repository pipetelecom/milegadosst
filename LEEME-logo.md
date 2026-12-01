# Actualización 08 – Logo de Mi legado

## Qué trae
- `public/img/mi-legado-logo.png` – logo completo, fondo transparente, texto verde (fondos claros).
- `public/img/mi-legado-logo-blanco.png` – logo completo con texto blanco (panel verde oscuro del ingreso).
- `public/img/mi-legado-icono.png` – solo el ícono (corazón, casco y engranaje), 512×512, colores sólidos y borde blanco para que destaque sobre fondos oscuros.
- `public/img/icono-192.png`, `public/img/icono-512.png` – íconos para celular.
- `public/favicon.ico`, `public/favicon.svg`, `public/apple-touch-icon.png` – reemplazan el ícono de Laravel en la pestaña del navegador.
- `resources/js/components/mi-legado-logo.tsx` – componente nuevo `<MiLegadoLogo variante="completo | blanco | icono" />`.
- `resources/js/components/app-logo.tsx` y `app-logo-icon.tsx` – el menú lateral y las pantallas de la plantilla muestran ahora el logo de Mi legado en vez del de Laravel.

## Cómo aplicarla
1. Subir el contenido de esta carpeta al repo en GitHub (Add file → Upload files, sin borrar nada).
2. En el servidor: `su - milegado -c /var/www/instalador/actualizar.sh`
3. En el navegador, recargar con Ctrl + F5 (el favicon a veces tarda en cambiar por la caché).

## Colores tomados del logo
| Uso | Hex |
|---|---|
| Verde del texto "Mi legado" (primario oscuro) | #0A2E10 |
| Verde del corazón | #164519 |
| Amarillo del casco y corazón | #FCC624 |
| Ámbar (sombras del casco) | #F5AF00 |
| Gris del lema y engranaje | #5C5C5C |
