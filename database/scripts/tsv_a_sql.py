"""Genera app-overlay/database/sql/actividades_riesgo.sql (y su copia en database/)
desde database/decreto768_actividades.tsv (clase, ciiu, código, descripción).

Uso: python3 database/scripts/tsv_a_sql.py
"""
import re
import shutil
import sys
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
TSV = RAIZ / 'database' / 'decreto768_actividades.tsv'
PLANTILLA = RAIZ / 'database' / 'scripts' / 'actividades_riesgo.plantilla.sql'
SALIDA = RAIZ / 'app-overlay' / 'database' / 'sql' / 'actividades_riesgo.sql'
COPIA = RAIZ / 'database' / 'actividades_riesgo.sql'


def leer(ruta: Path) -> list[tuple[str, str, str, str]]:
    filas, vistos = [], set()
    for n, linea in enumerate(ruta.read_text(encoding='utf-8').splitlines(), 1):
        if not linea.strip():
            continue
        partes = linea.split('\t')
        if len(partes) != 4:
            sys.exit(f'Línea {n}: se esperaban 4 columnas y hay {len(partes)}')
        clase, ciiu, cod, desc = (p.strip() for p in partes)
        if not (re.fullmatch(r'[1-5]', clase) and re.fullmatch(r'\d{4}', ciiu) and re.fullmatch(r'\d{2}', cod) and desc):
            sys.exit(f'Línea {n}: datos no válidos: {partes[:3]}')
        codigo = clase + ciiu + cod
        if codigo in vistos:
            sys.exit(f'Línea {n}: código {codigo} repetido')
        vistos.add(codigo)
        filas.append((codigo, clase, ciiu, cod, desc))
    return filas


def main() -> None:
    filas = leer(TSV)
    valores = ',\n'.join(
        f"    ('{c}', {cl}, '{ci}', '{co}', '{d.replace(chr(39), chr(39) * 2)}')" for c, cl, ci, co, d in filas
    )
    SALIDA.write_text(PLANTILLA.read_text(encoding='utf-8').replace('-- @@DATOS@@', valores), encoding='utf-8')
    shutil.copyfile(SALIDA, COPIA)
    print(f'{len(filas)} actividades;', 'por clase:', dict(sorted(Counter(f[1] for f in filas).items())))


if __name__ == '__main__':
    main()
