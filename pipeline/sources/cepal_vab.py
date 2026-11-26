"""Provincial gross value added (VAB, the PBG proxy), constant 2004 pesos, CEPAL / Ministerio de Economía.

The annex of "Desagregación provincial del valor agregado bruto de la Argentina, base 2004"
(LC/TS.2022/196). Sheet "VABpb" is the total per jurisdiction, in millions of 2004 pesos, one
column per year. CEPAL updates the same file every year; the web page sits behind a
browser check, so the file is fetched from the DSpace REST endpoint of the same bitstream.
"""

from __future__ import annotations

import re

from ..core.source import Source, SourceInfo
from ..core.xlsx import sheet_rows

# DSpace bitstream "Jurisdiccion_52sectores.xlsx" of handle 11362/47900 (repositorio.cepal.org).
URL = "https://repositorio.cepal.org/server/api/core/bitstreams/539fcce5-8977-4061-a222-fbfd7358a35f/content"
FILE = "Jurisdiccion_52sectores.xlsx"

# Names used in the workbook → INDEC province code.
FIPS = {
    "ciudad de buenos aires": "02", "buenos aires": "06", "catamarca": "10", "cordoba": "14",
    "corrientes": "18", "chaco": "22", "chubut": "26", "entre rios": "30", "formosa": "34",
    "jujuy": "38", "la pampa": "42", "la rioja": "46", "mendoza": "50", "misiones": "54",
    "neuquen": "58", "rio negro": "62", "salta": "66", "san juan": "70", "san luis": "74",
    "santa cruz": "78", "santa fe": "82", "santiago del estero": "86", "tucuman": "90",
    "tierra del fuego": "94",
}


def _fold(s: str) -> str:
    import unicodedata

    s = unicodedata.normalize("NFKD", s or "")
    return " ".join("".join(c for c in s if not unicodedata.combining(c)).lower().split())


class CepalVab(Source):
    info = SourceInfo(
        id="cepal_vab",
        title="Desagregación provincial del valor agregado bruto de la Argentina, base 2004",
        publisher="CEPAL (Oficina en Buenos Aires) y Ministerio de Economía de la Nación",
        homepage="https://www.cepal.org/es/publicaciones/47900-desagregacion-provincial-valor-agregado-bruto-la-argentina-base-2004",
        license="Publicación de Naciones Unidas (CEPAL), reproducción permitida con mención de la fuente. "
        "Se usan solo los totales por jurisdicción, citando la fuente.",
        description="Valor agregado bruto a precios básicos de las 24 jurisdicciones, en millones de pesos de 2004 "
        "(precios constantes), 2004 en adelante. Suma el VAB nacional del INDEC salvo una parte 'no distribuida'. "
        "Los últimos dos años son preliminares. CEPAL aclara que no reemplaza el PBG de cada dirección provincial "
        "de estadística: es una estimación homogénea para comparar provincias.",
        used_for=["PBG por habitante", "Crecimiento económico real"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        rows = sheet_rows(self.raw_dir / FILE, 0)
        header = next(r for r in rows if r and any(_fold(c) == "jurisdiccion" for c in r))
        start = next(i for i, c in enumerate(header) if _fold(c) == "jurisdiccion")
        years, status = [], {}
        for c in header[start + 1:]:
            m = re.match(r"\s*(\d{4})(?:\.0)?\s*(?:\((\d)\))?", c or "")
            if not m:
                break
            y = int(m.group(1))
            years.append(y)
            status[y] = {"1": "provisorio", "2": "preliminar"}.get(m.group(2) or "", "definitivo")
        by_fips, undistributed, total = {}, None, None
        for r in rows:
            if len(r) <= start:
                continue
            name = _fold(r[start])
            vals = []
            for c in r[start + 1:start + 1 + len(years)]:
                try:
                    vals.append(float(c))
                except (TypeError, ValueError):
                    vals.append(None)
            if len(vals) != len(years):
                continue
            series = {str(y): v for y, v in zip(years, vals)}
            if name in FIPS:
                by_fips[FIPS[name]] = series
            elif name == "no distribuido":
                undistributed = series
            elif name == "total":
                total = series
        missing = sorted(set(FIPS.values()) - set(by_fips))
        if missing:
            raise RuntimeError(f"CEPAL VAB: jurisdictions missing from the workbook: {missing}")
        return {
            "vintage": f"CEPAL–MECON, VAB a precios básicos por jurisdicción {years[0]}–{years[-1]}, millones de pesos de 2004",
            "vintage_en": f"ECLAC–MECON, GVA at basic prices by jurisdiction {years[0]}–{years[-1]}, millions of 2004 pesos",
            "_files": [FILE],
            "unit": "millones de pesos de 2004",
            "years": years,
            "status": {str(k): v for k, v in status.items()},
            "provinces": by_fips,
            "undistributed": undistributed,
            "total": total,
        }
