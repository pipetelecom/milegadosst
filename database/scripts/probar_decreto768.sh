#!/usr/bin/env bash
# Prueba actividades_riesgo.sql en una base nueva. Uso: database/scripts/probar_decreto768.sh [base]
# Imprime las líneas OK/FALLA y termina con error si hay alguna FALLA.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
SQL="$RAIZ/app-overlay/database/sql"
BD="${1:-prueba_decreto768}"
TOTAL=$(grep -c . "$RAIZ/database/decreto768_actividades.tsv")

dropdb --if-exists "$BD" 2>/dev/null && createdb "$BD"
p() { PGOPTIONS="-c client_min_messages=warning" psql -X -q -v ON_ERROR_STOP=1 -d "$BD" "$@"; }
for f in schema datos_base ciiu accidentes_entrega1; do p -f "$SQL/$f.sql" >/dev/null; done

# Datos como en producción: actividades CIIU de 4 dígitos.
p >/dev/null <<'SQL'
INSERT INTO empresas (nit, razon_social, clase_riesgo, numero_trabajadores, actividad_economica) VALUES
    ('900000001', 'Muebles prueba', 3, 5, '3110, 3120'), ('900000002', 'Telcom prueba', 3, 4, '6110');
INSERT INTO empresa_actividades (empresa_id, codigo, principal, orden) VALUES
    (1, '3110', true, 0), (1, '3120', false, 1), (2, '6110', true, 0);
INSERT INTO trabajadores (empresa_id, numero_documento, nombres, apellidos) VALUES
    (1, '1001', 'Ana', 'Pérez'), (1, '1002', 'Luis', 'Torres'), (2, '2001', 'Yuly', 'Cely');
SQL

p -f "$SQL/actividades_riesgo.sql" >/dev/null
p -f "$SQL/actividades_riesgo.sql" >/dev/null   # segunda vez: no debe fallar ni cambiar nada
p -v total="$TOTAL" -f "$RAIZ/database/pruebas_decreto768.sql" 2>&1 | grep -E 'OK|FALLA' | sed 's/^psql:[^ ]* NOTICE: *//' | tee /tmp/pruebas_decreto768.out
! grep -q FALLA /tmp/pruebas_decreto768.out
