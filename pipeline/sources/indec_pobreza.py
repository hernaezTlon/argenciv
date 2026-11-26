"""INDEC: incidence of poverty and indigence in the 31 EPH urban aglomerados (semester).

INDEC publishes the tables of each semester's report as ``cuadros_informe_pobreza_MM_YY.xls``
(March for the second semester of the previous year, September for the first semester). The
pipeline starts at the 1st semester of 2026 (``09_26``) and keeps the newest edition that exists.

Read: sheets "Cuadro 4.1" (poverty) and "Cuadro 4.2" (indigence), share of persons and of households
below the line, with INDEC's coefficient of variation (CV). INDEC says CVs of 16–25% should be read
with care and above 25% are not reliable; both flags are kept. The workbook is an old binary .xls,
so this source needs the optional ``xlrd`` package.
"""

from __future__ import annotations

import unicodedata

from ..core.source import Source, SourceInfo
from .indec_eph import AGLOMERADOS

BASE = "https://www.indec.gob.ar/ftp/cuadros/sociedad/cuadros_informe_pobreza_{m:02d}_{y:02d}.xls"
FIRST = (2026, 9)  # (year, publication month): 1st semester 2026


def fold(s):
    s = unicodedata.normalize("NFKD", str(s or ""))
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return " ".join(s.replace("–", "-").replace(" - ", " ").replace("-", " ").split())


# EPH code by folded aglomerado name, as INDEC writes them in the tables.
CODE_BY_NAME = {fold(nm): code for code, (nm, _p) in AGLOMERADOS.items()}
CODE_BY_NAME[fold("Salta")] = 23
CODE_BY_NAME[fold("Corrientes")] = 12
REGIONS = {"gran buenos aires": "Gran Buenos Aires", "cuyo": "Cuyo", "noreste": "Noreste", "noroeste": "Noroeste",
           "pampeana": "Pampeana", "patagonia": "Patagonia"}
REGION_OF_PROV = {
    "02": "Gran Buenos Aires", "06": "Pampeana", "10": "Noroeste", "14": "Pampeana", "18": "Noreste", "22": "Noreste",
    "26": "Patagonia", "30": "Pampeana", "34": "Noreste", "38": "Noroeste", "42": "Pampeana", "46": "Noroeste",
    "50": "Cuyo", "54": "Noreste", "58": "Patagonia", "62": "Patagonia", "66": "Noroeste", "70": "Cuyo",
    "74": "Cuyo", "78": "Patagonia", "82": "Pampeana", "86": "Noroeste", "90": "Noroeste", "94": "Patagonia",
}


def _editions():
    y, m = FIRST
    for _ in range(8):
        yield y, m
        y, m = (y + 1, 3) if m == 9 else (y, 9)


def _semester(y, m):
    return f"{'2.º' if m == 3 else '1.er'} semestre {y - 1 if m == 3 else y}"


def _semester_en(y, m):
    return f"{'2nd' if m == 3 else '1st'} half of {y - 1 if m == 3 else y}"


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _flag(cv):
    return None if cv is None else "no confiable" if cv > 25 else "con cuidado" if cv >= 16 else None


class IndecPobreza(Source):
    info = SourceInfo(
        id="indec_pobreza",
        title="Incidencia de la pobreza y la indigencia en 31 aglomerados urbanos (EPH)",
        publisher="INDEC, Dirección de la Encuesta Permanente de Hogares",
        homepage="https://www.indec.gob.ar/indec/web/Nivel4-Tema-4-46-152",
        license="CC BY-SA 4.0 (INDEC). Se cita al Instituto Nacional de Estadística y Censos.",
        description="Porcentaje de personas y de hogares por debajo de la línea de pobreza y de indigencia, por "
        "aglomerado urbano, región y total de los 31 aglomerados, con su coeficiente de variación. Solo población urbana.",
        used_for=["Pobreza", "Indigencia"],
    )

    @staticmethod
    def _file(y, m):
        return f"cuadros_informe_pobreza_{m:02d}_{y % 100:02d}.xls"

    def _cached(self):
        have = [e for e in _editions() if (self.raw_dir / self._file(*e)).exists()]
        return have[-1] if have else None

    def fetch(self, force=False):
        if self.offline:
            return
        for e in _editions():
            try:
                self.download(BASE.format(m=e[1], y=e[0] % 100), self._file(*e), force=force, expect_binary=True)
            except Exception:
                if e == FIRST:
                    raise
                self.discard(self._file(*e))
                break

    def _table(self, sheet):
        aglos, regions, total, interior = {}, {}, None, None
        for r in range(sheet.nrows):
            row = sheet.row_values(r)
            name = fold(row[0])
            if not name or len(row) < 8:
                continue
            p, cv = _num(row[6]), _num(row[7])
            h, hcv = _num(row[2]), _num(row[3])
            if p is None:
                continue
            cell = {"persons": p, "persons_cv": cv, "persons_flag": _flag(cv), "households": h, "households_cv": hcv,
                    "persons_thousands": _num(row[5])}
            if name.startswith("total 31"):
                total = cell
            elif name.startswith("aglomerados del interior"):
                interior = cell
            elif name in REGIONS:
                regions[REGIONS[name]] = cell
            elif name in ("partidos del gba",):
                aglos["33"] = cell
            elif name in CODE_BY_NAME:
                aglos[str(CODE_BY_NAME[name])] = cell
        return aglos, regions, total, interior

    def process(self):
        import xlrd  # optional dependency, see the module docstring

        e = self._cached()
        if e is None:
            raise RuntimeError("no INDEC poverty table cached")
        book = xlrd.open_workbook(str(self.raw_dir / self._file(*e)))
        pa, pr, pt, pi = self._table(book.sheet_by_name("Cuadro 4.1"))
        ia, ir, it, ii = self._table(book.sheet_by_name("Cuadro 4.2"))
        missing = sorted(set(map(str, AGLOMERADOS)) - set(pa))
        if missing:
            raise RuntimeError(f"INDEC poverty: aglomerados not found in Cuadro 4.1: {missing}")
        period = _semester(*e)
        period_en = _semester_en(*e)
        return {
            "vintage": f"INDEC, EPH, incidencia de la pobreza y la indigencia, {period}",
            "vintage_en": f"INDEC, EPH, incidence of poverty and indigence, {period_en}",
            "_files": [self._file(*e)],
            "period": period,
            "period_en": period_en,
            "aglomerados": {c: {"name": AGLOMERADOS[int(c)][0], "province": AGLOMERADOS[int(c)][1],
                                "pobreza": pa[c], "indigencia": ia.get(c)} for c in sorted(pa, key=int)},
            "regions": {k: {"pobreza": pr[k], "indigencia": ir.get(k)} for k in pr},
            "region_of_province": REGION_OF_PROV,
            "total": {"pobreza": pt, "indigencia": it},
            "interior": {"pobreza": pi, "indigencia": ii},
        }
