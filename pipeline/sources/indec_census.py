"""Censo Nacional 2022: definitive provincial totals and the public radio-level person tables.

The person tables on datos.gob.ar are counts by census radio, variable and category
(not individual records). Summing a variable's categories across radios gives the
department. Industry is question P33, which is a branch of activity, not an occupation.
"""

from __future__ import annotations

import csv
import io
import zipfile
from collections import defaultdict

from ..core.source import Source, SourceInfo
from ..core.xlsx import sheet_rows

# Distribution ids are the ones datos.gob.ar publishes for dataset 48 (Censo 2022).
ZIPS = {
    "02": "48.1/download/02-caba-2022.zip",
    "06": "48.2/download/06-buenos-aires-2022.zip",
    "10": "48.3/download/10-catamarca-2022.zip",
    "14": "48.4/download/14-cordoba-2022.zip",
    "18": "48.5/download/18-corrientes-2022.zip",
    "22": "48.6/download/22-chaco-2022.zip",
    "26": "48.7/download/26-chubut-2022.zip",
    "30": "48.8/download/30-entre-rios-2022.zip",
    "34": "48.9/download/34-formosa-2022.zip",
    "38": "48.10/download/38-jujuy-2022.zip",
    "42": "48.11/download/42-la-pampa-2022.zip",
    "46": "48.12/download/46-la-rioja-2022.zip",
    "50": "48.13/download/50-mendoza-2022.zip",
    "54": "48.14/download/54-misiones-2022.zip",
    "58": "48.15/download/58-neuquen-2022.zip",
    "62": "48.16/download/62-rio-negro-2022.zip",
    "66": "48.17/download/66-salta-2022.zip",
    "70": "48.18/download/70-san-juan-2022.zip",
    "74": "48.19/download/74-san-luis-2022.zip",
    "78": "48.20/download/78-santa-cruz-2022.zip",
    "82": "48.21/download/82-santa-fe-2022.zip",
    "86": "48.22/download/86-santiago-del-estero-2022.zip",
    "90": "48.23/download/90-tucuman-2022.zip",
    "94": "48.24/download/94-tierra-del-fuego-2022.zip",
}
BASE = "https://infra.datos.gob.ar/catalog/indec/dataset/48/distribution/"
PROVINCE_XLSX = "https://www.indec.gob.ar/ftp/cuadros/poblacion/c2022_tp_est_c1.xlsx"

# Person-table variables we keep. Everything else in the zip is ignored.
KEEP = {"PERSONA_EDADGRU", "PERSONA_CONDACT", "PERSONA_NIV_ASI", "PERSONA_P33"}

LICENSE = (
    "CC BY-SA 4.0, Instituto Nacional de Estadística y Censos (INDEC). "
    "https://creativecommons.org/licenses/by-sa/4.0/deed.es — los cuadros derivados en web/data "
    "que salen de estos conteos se comparten con la misma licencia."
)


class IndecCensus(Source):
    info = SourceInfo(
        id="indec_census",
        title="Censo Nacional de Población, Hogares y Viviendas 2022",
        publisher="Instituto Nacional de Estadística y Censos (INDEC)",
        homepage="https://www.indec.gob.ar/",
        license=LICENSE,
        description="Totales provinciales definitivos (cuadro de población 2010 y 2022) y tablas públicas por radio "
        "censal en datos.gob.ar. De las tablas de personas se suman edad (grupos), condición de actividad, "
        "nivel de instrucción (NIV_ASI) y rama de actividad (P33). P33 no es un oficio: agrupa industria, comercio, "
        "agro, educación y salud, etc. No hay ingreso, alquiler ni valor de la vivienda en este extracto.",
        used_for=[
            "Población provincial y departamental",
            "Crecimiento 2010–2022",
            "Desocupación",
            "Nivel universitario",
            "Rendimientos por rama (alimento, producción, ciencia, cultura)",
            "Distritos por especialización",
        ],
    )

    def fetch(self, force=False):
        self.download(PROVINCE_XLSX, "c2022_tp_est_c1.xlsx", force=force)
        for code, path in ZIPS.items():
            self.download(BASE + path, f"{code}.zip", force=force)

    def process(self):
        provinces = _provinces(self.raw_dir / "c2022_tp_est_c1.xlsx")
        departments: dict[str, dict] = {}
        for code in ZIPS:
            _accumulate(self.raw_dir / f"{code}.zip", departments)
            print(f"    census {code}: {sum(1 for g in departments if g.startswith(code))} departments so far")
        # Scale department population onto the definitive provincial total when the
        # radio tables and the published total disagree. Counts of workers are left
        # as published (they are not the whole population).
        by_prov: dict[str, int] = defaultdict(int)
        for geoid, row in departments.items():
            by_prov[geoid[:2]] += row["pop"]
        scales = {}
        for code, prov in provinces.items():
            got = by_prov.get(code) or 0
            scales[code] = (prov["pop_2022"] / got) if got else None
        return {
            "vintage": "Censo 2022, resultados definitivos provinciales y tablas por radio (datos.gob.ar)",
            "vintage_en": "2022 Census, definitive provincial results and tables by census tract (datos.gob.ar)",
            "_files": ["c2022_tp_est_c1.xlsx", *[f"{c}.zip" for c in ZIPS]],
            "provinces": provinces,
            "departments": departments,
            "pop_scale": {k: (round(v, 6) if v is not None else None) for k, v in scales.items()},
        }


def _provinces(path) -> dict:
    """{code: {name, pop_2010, pop_2022}} from the definitive cuadro."""
    out = {}
    for row in sheet_rows(path, 2):
        if len(row) < 4 or not str(row[0]).isdigit():
            continue
        code = str(row[0]).zfill(2)
        try:
            pop_2010 = int(float(row[2]))
            pop_2022 = int(float(row[3]))
        except ValueError:
            continue
        out[code] = {"name": row[1].strip(), "pop_2010": pop_2010, "pop_2022": pop_2022}
    if len(out) < 24:
        raise RuntimeError(f"definitive census table has {len(out)} provinces, expected 24")
    return out


def _accumulate(path, departments: dict) -> None:
    with zipfile.ZipFile(path) as z:
        name = next(n for n in z.namelist() if n.endswith("-persona.csv"))
        with z.open(name) as raw:
            text = io.TextIOWrapper(raw, encoding="utf-8-sig", newline="")
            reader = csv.DictReader(text)
            for rec in reader:
                var = rec.get("cod_variable") or ""
                if var not in KEEP:
                    continue
                try:
                    geoid = f"{int(rec['cod_prov']):02d}{int(rec['cod_dep']):03d}"
                    cat = str(int(float(rec["cod_categoria"])))
                    n = int(float(rec["cantidad"] or 0))
                except (KeyError, TypeError, ValueError):
                    continue
                row = departments.get(geoid)
                if row is None:
                    row = departments[geoid] = {"pop": 0, "age": {}, "condact": {}, "edu": {}, "industry": {}}
                if var == "PERSONA_EDADGRU":
                    row["age"][cat] = row["age"].get(cat, 0) + n
                    row["pop"] += n
                elif var == "PERSONA_CONDACT":
                    row["condact"][cat] = row["condact"].get(cat, 0) + n
                elif var == "PERSONA_NIV_ASI" and cat != "99":
                    row["edu"][cat] = row["edu"].get(cat, 0) + n
                elif var == "PERSONA_P33" and cat != "99":
                    row["industry"][cat] = row["industry"].get(cat, 0) + n
