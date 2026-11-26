"""Zonaprop's monthly market reports (Index Zonaprop): asking prices per m² and asking rents.

Hand-read from the PDF reports and kept in ``data/curated/vivienda.json`` with the report link and month of every
value. They are asking prices of listings, not deed prices, and cover only the cities and partidos Zonaprop
reports on (CABA, GBA Norte / Sur / Oeste partidos, Rosario, Gran Mendoza, Córdoba). Everything else is "sin dato".
"""

from __future__ import annotations

import json

from ..core.paths import DATA
from ..core.source import Source, SourceInfo

CURATED = DATA / "curated" / "vivienda.json"


class Zonaprop(Source):
    info = SourceInfo(
        id="zonaprop",
        title="Index Zonaprop: precios de venta y de alquiler (precios de oferta)",
        publisher="Zonaprop (Navent); recopilación propia de sus informes mensuales",
        homepage="https://www.zonaprop.com.ar/blog/category/index-zonaprop/",
        license="Cifras citadas con atribución, informe y fecha; no se reproducen textos ni gráficos.",
        description="Precio medio de oferta de departamentos en US$ por m² por ciudad o partido, y alquiler medio pedido por mes "
        "de un departamento de 2 ambientes (1 dormitorio) de unos 50 m², en pesos corrientes, según los avisos publicados en "
        "Zonaprop. Son precios de oferta, no de escritura. Solo las ciudades y partidos que cubren los informes: CABA, los "
        "partidos de GBA Norte, Sur y Oeste, Rosario, Gran Mendoza y Córdoba.",
        used_for=["Precio por m² (US$)", "Alquiler de un 2 ambientes", "Alquiler ÷ ingreso del hogar"],
    )

    def fetch(self, force=False):
        return  # hand-curated, nothing to download

    def process(self):
        doc = json.loads(CURATED.read_text())
        reps = doc["reports"]
        for g, d in doc["departments"].items():
            assert len(g) == 5 and g.isdigit(), g
            assert isinstance(d["m2_usd"], (int, float)) and d["report"] in reps and d["zone"] in doc["zones"], g
        for z, d in doc["zones"].items():
            assert d["rent"]["report"] in reps, z
        months = sorted({r["month"] for r in reps.values()})
        return {
            "vintage": f"Zonaprop, Index (precios de oferta), informes de {months[0]} a {months[-1]}",
            "vintage_en": f"Zonaprop, Index (asking prices), reports from {months[0]} to {months[-1]}",
            "_files": [],
            **doc,
        }
