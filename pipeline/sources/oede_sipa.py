"""Registered private employment and wages by province and by department (SIPA), OEDE.

The Observatorio de Empleo y Dinámica Empresarial (Secretaría de Trabajo, Ministerio de Capital
Humano) publishes, from SIPA payroll records:

* quarterly private registered jobs by province and activity letter (``provinciales_serie_empleo_trimestral_2dig_*.xlsx``);
* monthly average gross wage of private registered workers by province (``provinciales_serie_remuneraciones_mensual_2dig_*.xlsx``);
* monthly private registered jobs and average wage by department (``departamento_serie_empleo_remuneraciones_*.xlsx``),
  an "experimental" series that OEDE revises with each edition.

The file names carry a version suffix that changes with each edition, so the index page is read
first and the current links are taken from it.
"""

from __future__ import annotations

import json
import re
import unicodedata

from ..core.source import Source, SourceInfo
from ..core.xlsx import serial_date, sheet_grid, sheet_names
from ._living import stale

PAGE = "https://www.argentina.gob.ar/trabajo/estadisticas/oede-estadisticas-provinciales"
BASE = "https://www.argentina.gob.ar"
PATTERNS = {
    "employment": r"/sites/default/files/provinciales_serie_empleo_trimestral_2dig_?\d*\.xlsx",
    "wages": r"/sites/default/files/provinciales_serie_remuneraciones_mensual_2dig_?\d*\.xlsx",
    "departments": r"/sites/default/files/departamento_serie_empleo_remuneraciones_?\d*\.xlsx",
}
INDEX = "oede_index.html"
LETTERS = list("ABCDEFGHIJKMNO")  # private-sector letters in OEDE (no L, public administration; no P)

FIPS = {
    "caba": "02", "capital federal": "02", "catamarca": "10", "cordoba": "14", "corrientes": "18",
    "chaco": "22", "chubut": "26", "entre rios": "30", "formosa": "34", "jujuy": "38", "la pampa": "42",
    "la rioja": "46", "mendoza": "50", "misiones": "54", "neuquen": "58", "rio negro": "62", "salta": "66",
    "san juan": "70", "san luis": "74", "santa cruz": "78", "santa fe": "82", "santiago del estero": "86",
    "tucuman": "90", "tierra del fuego": "94",
}
# Buenos Aires comes in two parts: the 24 partidos of Greater Buenos Aires and the rest of the province.
BA_PARTS = {"partidos de gba": "06a", "gba": "06a", "gran buenos aires": "06a",
            "resto de buenos aires": "06b", "resto pcia. bs. as.": "06b", "buenos aires": "06b"}


def fold(s):
    s = unicodedata.normalize("NFKD", str(s or ""))
    return " ".join("".join(c for c in s if not unicodedata.combining(c)).lower().split())


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _quarter(label):
    """'1° Trim 2026' / '1º Trim 1996' → '2026-Q1'."""
    m = re.search(r"(\d)\D+Trim\D*(\d{4})", str(label or ""))
    return f"{m.group(2)}-Q{m.group(1)}" if m else None


class OedeSipa(Source):
    info = SourceInfo(
        id="oede_sipa",
        title="Empleo y remuneraciones de los asalariados registrados del sector privado, por provincia y departamento",
        publisher="Secretaría de Trabajo, Empleo y Seguridad Social (Ministerio de Capital Humano), OEDE, en base a SIPA",
        homepage=PAGE,
        license="CC BY 4.0 (contenidos de argentina.gob.ar). Se cita a la Secretaría de Trabajo, OEDE, en base a SIPA.",
        description="Puestos de trabajo asalariados registrados del sector privado por provincia y rama (trimestral), "
        "remuneración bruta promedio por todo concepto por provincia (mensual, pesos corrientes) y empleo y "
        "remuneración media por departamento (mensual, serie experimental que OEDE revisa en cada edición). "
        "Solo empleo formal privado: no incluye empleo público, monotributo ni informal.",
        used_for=["Salario formal privado", "Empleo privado registrado", "Pesos de cada rama en la actividad provincial"],
    )

    def _links(self):
        html = (self.raw_dir / INDEX).read_text(errors="replace")
        out = {}
        for key, pat in PATTERNS.items():
            found = re.findall(pat, html)
            if not found:
                raise RuntimeError(f"OEDE page: no link for {key} ({pat})")
            out[key] = found[0]
        return out

    def fetch(self, force=False):
        if self.offline:
            return
        self.download(PAGE, INDEX, force=force or stale(self.id, INDEX, ))
        for _key, path in self._links().items():
            self.download(BASE + path, path.rsplit("/", 1)[-1], force=force, expect_binary=True)

    # ------------------------------------------------------------------ processing

    def _employment(self, path):
        """{prov: {quarter: {letter: jobs, 'total': jobs}}}, Buenos Aires summed from its two parts."""
        out = {}
        for name in sheet_names(path):
            key = fold(name)
            code = FIPS.get(key) or BA_PARTS.get(key)
            if not code:
                continue
            grid = sheet_grid(path, name)
            head = next(r for r in grid if r and any(_quarter(c) for c in r))
            cols = {i: _quarter(c) for i, c in enumerate(head) if _quarter(c)}
            series = {}
            for r in grid:
                if not r:
                    continue
                tag = str(r[0] or "").strip()
                label = fold(r[1] if len(r) > 1 else "")
                k = tag if tag in LETTERS else ("total" if label == "total" else None)
                if not k:
                    continue
                for i, q in cols.items():
                    v = num(r[i]) if i < len(r) else None
                    if v is not None:
                        series.setdefault(q, {})[k] = v
            out[code] = series
        if "06a" in out and "06b" in out:
            ba = {}
            for q in set(out["06a"]) & set(out["06b"]):
                ba[q] = {k: out["06a"][q].get(k, 0) + out["06b"][q].get(k, 0)
                         for k in set(out["06a"][q]) | set(out["06b"][q])}
            out["06"] = ba
        return out

    def _wages(self, path):
        """{row key: {YYYY-MM: pesos}} from the 'Total' sheet (one row per province, BA in two parts)."""
        grid = sheet_grid(path, "Total")
        head = next(r for r in grid if r and fold(r[0]) == "provincia")
        cols = {i: serial_date(c) for i, c in enumerate(head) if i > 0 and serial_date(c)}
        out = {}
        for r in grid:
            if not r or not r[0]:
                continue
            key = fold(r[0])
            code = {"gran buenos aires": "06a", "buenos aires": "06b", "total": "AR"}.get(key) or FIPS.get(key)
            if not code:
                continue
            out[code] = {m: num(r[i]) for i, m in cols.items() if i < len(r) and num(r[i]) is not None}
        return out

    def _departments(self, path):
        """{code: {"name", "province", "jobs": {YYYY-MM: n}, "wage": {YYYY-MM: pesos}}} from tables T1–T12."""
        out = {}
        for name in sheet_names(path):
            if not re.fullmatch(r"T\d+", name):
                continue
            grid = sheet_grid(path, name)
            title = fold(grid[0][0] if grid and grid[0] else "")
            kind = "wage" if "remuneracion" in title else "jobs" if "empleo" in title else None
            if not kind:
                continue
            head = next(r for r in grid if r and fold(r[0]) == "departamento")
            cols = {i: serial_date(c) for i, c in enumerate(head) if i > 2 and serial_date(c)}
            for r in grid:
                if not r or len(r) < 3 or not r[1] or not re.fullmatch(r"\d{5}", str(r[1]).strip()):
                    continue
                code = str(r[1]).strip()
                d = out.setdefault(code, {"name": r[0], "province": r[2], "jobs": {}, "wage": {}})
                for i, m in cols.items():
                    v = num(r[i]) if i < len(r) else None
                    if v is not None:
                        d[kind][m] = v
        return out

    def process(self):
        links = self._links()
        files = {k: p.rsplit("/", 1)[-1] for k, p in links.items()}
        emp = self._employment(self.raw_dir / files["employment"])
        wages = self._wages(self.raw_dir / files["wages"])
        depts = self._departments(self.raw_dir / files["departments"])
        q_last = max(q for s in emp.values() for q in s)
        m_wage = max(m for s in wages.values() for m in s)
        m_dept = max(m for d in depts.values() for m in d["wage"])
        return {
            "vintage": f"OEDE (Secretaría de Trabajo) en base a SIPA: empleo por provincia hasta {q_last}, "
                       f"remuneración por provincia hasta {m_wage}, por departamento hasta {m_dept}",
            "vintage_en": f"OEDE (Labour Secretariat) from SIPA: jobs by province to {q_last}, "
                          f"pay by province to {m_wage}, by department to {m_dept}",
            "_files": sorted(files.values()),
            "employment": emp,
            "wages": wages,
            "departments": depts,
            "last_quarter": q_last,
            "last_wage_month": m_wage,
            "last_dept_month": m_dept,
        }
