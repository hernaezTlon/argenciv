"""National GDP, current pesos, from the official series-tiempo API."""

import json

from ..core.source import Source, SourceInfo

# INDEC via Subsecretaría de Programación Macroeconómica. Quarterly, millions of current pesos.
SERIES = "166.2_PPIB_0_0_3"
URL = f"https://apis.datos.gob.ar/series/api/series/?ids={SERIES}&format=json&start_date=2015-01-01"


class IndecPbi(Source):
    info = SourceInfo(
        id="indec_pbi",
        title="Producto interno bruto a precios corrientes",
        publisher="INDEC, difundido por la Subsecretaría de Programación Macroeconómica (datos.gob.ar)",
        homepage="https://apis.datos.gob.ar/series/api/",
        license="CC BY-SA 4.0 (INDEC). La serie se redistribuye con atribución.",
        description="PIB trimestral en millones de pesos corrientes, serie 166.2_PPIB_0_0_3 "
        "(Ingreso nacional, ahorro nacional y préstamo neto, base 2004). El Oro del país es la suma de los cuatro "
        "trimestres de 2024, pasada a pesos. No hay un PBG provincial en esta serie, así que el Oro de provincias "
        "y ciudades queda vacío.",
        used_for=["Oro (PIB) nacional"],
    )

    def fetch(self, force=False):
        self.download(URL, "pib.json", force=force)

    def process(self):
        doc = json.loads((self.raw_dir / "pib.json").read_text())
        by_year: dict[int, list[float]] = {}
        for date, value in doc["data"]:
            if value is None:
                continue
            year = int(date[:4])
            by_year.setdefault(year, []).append(float(value))
        year = 2024
        quarters = by_year.get(year) or []
        if len(quarters) != 4:
            raise RuntimeError(f"expected 4 quarters of GDP for {year}, got {len(quarters)}")
        # Millions of pesos → pesos. 2024 is about 2.3e15, inside the exact integer range.
        pesos = int(round(sum(quarters) * 1_000_000))
        return {
            "vintage": f"INDEC PIB trimestral {year}, millones de pesos corrientes, serie {SERIES}",
            "vintage_en": f"INDEC quarterly GDP {year}, millions of current pesos, series {SERIES}",
            "_files": ["pib.json"],
            "year": year,
            "pesos": pesos,
            "millions": round(sum(quarters), 3),
            "quarters": quarters,
        }
