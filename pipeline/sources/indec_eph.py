"""Per-capita family income (IPCF) by urban agglomerate, INDEC Encuesta Permanente de Hogares.

The newest quarter of the EPH person microdata ("usu_individual") is downloaded and the
weighted median IPCF is computed per aglomerado and per province, with the income weight
PONDIH (people in households that did not report income have PONDIH = 0 and drop out, which
is how INDEC itself publishes income tables). The EPH covers the 31 urban agglomerates only,
not rural areas or smaller towns.
"""

from __future__ import annotations

import csv
import io
import zipfile

from ..core import fetch
from ..core.source import Source, SourceInfo

BASE = "https://www.indec.gob.ar/ftp/cuadros/menusuperior/eph/EPH_usu_{q}_Trim_{y}_txt.zip"
FIRST = (2026, 2)  # newest quarter known when this was written; discovery looks for later ones

# Aglomerado code → (name, province code). Two agglomerates straddle a provincial border; they are
# assigned to the province of their larger city: San Nicolás (Buenos Aires) and Viedma (Río Negro).
# EPH REGION codes.
REGIONS = {"1": "Gran Buenos Aires", "40": "Noroeste", "41": "Noreste", "42": "Cuyo", "43": "Pampeana", "44": "Patagonia"}

AGLOMERADOS = {
    2: ("Gran La Plata", "06"), 3: ("Bahía Blanca – Cerri", "06"), 4: ("Gran Rosario", "82"),
    5: ("Gran Santa Fe", "82"), 6: ("Gran Paraná", "30"), 7: ("Posadas", "54"),
    8: ("Gran Resistencia", "22"), 9: ("Comodoro Rivadavia – Rada Tilly", "26"), 10: ("Gran Mendoza", "50"),
    12: ("Corrientes", "18"), 13: ("Gran Córdoba", "14"), 14: ("Concordia", "30"), 15: ("Formosa", "34"),
    17: ("Neuquén – Plottier", "58"), 18: ("Santiago del Estero – La Banda", "86"),
    19: ("Jujuy – Palpalá", "38"), 20: ("Río Gallegos", "78"), 22: ("Gran Catamarca", "10"),
    23: ("Gran Salta", "66"), 25: ("La Rioja", "46"), 26: ("Gran San Luis", "74"), 27: ("Gran San Juan", "70"),
    29: ("Gran Tucumán – Tafí Viejo", "90"), 30: ("Santa Rosa – Toay", "42"), 31: ("Ushuaia – Río Grande", "94"),
    32: ("Ciudad Autónoma de Buenos Aires", "02"), 33: ("Partidos del GBA", "06"), 34: ("Mar del Plata", "06"),
    36: ("Río Cuarto", "14"), 38: ("San Nicolás – Villa Constitución", "06"), 91: ("Rawson – Trelew", "26"),
    93: ("Viedma – Carmen de Patagones", "62"),
}


def _quarters_from(y, q, n=6):
    """(y, q) and the n-1 quarters after it."""
    out = []
    for _ in range(n):
        out.append((y, q))
        y, q = (y + 1, 1) if q == 4 else (y, q + 1)
    return out


def wmedian(pairs):
    """Weighted median of (value, weight): the lowest value where the cumulative weight reaches half."""
    pairs = sorted(pairs)
    total = sum(w for _, w in pairs)
    if not total:
        return None
    acc = 0
    for v, w in pairs:
        acc += w
        if acc >= total / 2:
            return v
    return pairs[-1][0]


def wmean(pairs):
    total = sum(w for _, w in pairs)
    return sum(v * w for v, w in pairs) / total if total else None


class IndecEph(Source):
    info = SourceInfo(
        id="indec_eph",
        title="Encuesta Permanente de Hogares, base usuarios (microdatos de personas)",
        publisher="INDEC",
        homepage="https://www.indec.gob.ar/indec/web/Institucional-Indec-BasesDeDatos",
        license="CC BY-SA 4.0 (INDEC). Se cita al Instituto Nacional de Estadística y Censos.",
        description="Ingreso per cápita familiar (IPCF) de cada persona, en pesos corrientes del trimestre, con el "
        "ponderador de ingresos PONDIH. La mediana se calcula por aglomerado y, juntando sus aglomerados, por provincia. "
        "Solo 31 aglomerados urbanos: no incluye población rural ni ciudades chicas.",
        used_for=["Ingreso per cápita familiar"],
    )

    def _file(self, y, q):
        return f"EPH_usu_{q}_Trim_{y}_txt.zip"

    def _cached(self):
        have = [(y, q) for y in range(2016, 2100) for q in range(1, 5) if (self.raw_dir / self._file(y, q)).exists()]
        return max(have) if have else None

    def fetch(self, force=False):
        newest = None
        if self.offline:
            newest = self._cached()
        else:
            for y, q in _quarters_from(*FIRST):
                url = BASE.format(q=q, y=y)
                try:
                    self.download(url, self._file(y, q), force=force, expect_binary=True)
                except Exception:
                    if (y, q) == FIRST:
                        raise
                    self.discard(self._file(y, q))
                    break
                newest = (y, q)
        if newest is None:
            raise fetch.OfflineError("no EPH quarter cached")

    def process(self):
        y, q = self._cached()
        name = self._file(y, q)
        with zipfile.ZipFile(self.raw_dir / name) as z:
            member = next(n for n in z.namelist() if "individual" in n.lower() and n.lower().endswith(".txt"))
            reader = csv.DictReader(io.TextIOWrapper(z.open(member), encoding="latin-1"), delimiter=";")
            by_aglo: dict[int, list] = {}
            hh_aglo: dict[int, list] = {}  # total family income (ITF) per household, once per household
            by_region: dict[str, list] = {}
            hh_region: dict[str, list] = {}
            seen = set()
            for row in reader:
                w = int(row["PONDIH"] or 0)
                if w <= 0:
                    continue
                ag = int(row["AGLOMERADO"])
                reg = REGIONS.get(str(row.get("REGION", "")).strip())
                ipcf = float((row["IPCF"] or "0").replace(",", "."))
                by_aglo.setdefault(ag, []).append((ipcf, w))
                if reg:
                    by_region.setdefault(reg, []).append((ipcf, w))
                key = (row["CODUSU"], row["NRO_HOGAR"])
                if key not in seen:
                    seen.add(key)
                    itf = float((row["ITF"] or "0").replace(",", "."))
                    hh_aglo.setdefault(ag, []).append((itf, w))
                    if reg:
                        hh_region.setdefault(reg, []).append((itf, w))
        unknown = sorted(set(by_aglo) - set(AGLOMERADOS))
        if unknown:
            raise RuntimeError(f"EPH: aglomerado codes without a province: {unknown}")
        aglos = {}
        by_prov: dict[str, list] = {}
        hh_prov: dict[str, list] = {}
        for code, pairs in sorted(by_aglo.items()):
            nm, prov = AGLOMERADOS[code]
            aglos[str(code)] = {
                "name": nm, "province": prov, "sample": len(pairs), "people": sum(w for _, w in pairs),
                "median": round(wmedian(pairs), 2), "mean": round(wmean(pairs), 2),
                "household_median": round(wmedian(hh_aglo[code]), 2), "households_sample": len(hh_aglo[code]),
            }
            by_prov.setdefault(prov, []).extend(pairs)
            hh_prov.setdefault(prov, []).extend(hh_aglo[code])
        provinces = {
            p: {"median": round(wmedian(v), 2), "mean": round(wmean(v), 2), "sample": len(v),
                "household_median": round(wmedian(hh_prov[p]), 2), "households_sample": len(hh_prov[p]),
                "people": sum(w for _, w in v),
                "aglomerados": [a["name"] for a in aglos.values() if a["province"] == p]}
            for p, v in sorted(by_prov.items())
        }
        allp = [x for v in by_aglo.values() for x in v]
        allh = [x for v in hh_aglo.values() for x in v]
        regions = {r: {"median": round(wmedian(v), 2), "household_median": round(wmedian(hh_region[r]), 2), "sample": len(v)}
                   for r, v in sorted(by_region.items())}
        return {
            "vintage": f"INDEC, EPH {q}.º trimestre {y}, ingreso per cápita familiar (pesos corrientes)",
            "vintage_en": f"INDEC, EPH Q{q} {y}, per-capita family income (current pesos)",
            "_files": [name],
            "year": y,
            "quarter": q,
            "period": f"{q}T {y}",
            "period_en": f"Q{q} {y}",
            "unit": "pesos corrientes por mes",
            "aglomerados": aglos,
            "provinces": provinces,
            "nation": {"median": round(wmedian(allp), 2), "mean": round(wmean(allp), 2), "sample": len(allp),
                       "people": sum(w for _, w in allp), "household_median": round(wmedian(allh), 2),
                       "households_sample": len(allh)},
            "regions": regions,
        }
