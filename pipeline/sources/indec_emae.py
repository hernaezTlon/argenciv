"""INDEC EMAE (Estimador Mensual de Actividad Económica) by activity letter, base 2004.

Two copies of the same INDEC series are fetched:

* INDEC's own workbook ``sh_emae_actividad_base2004.xls`` (sheet "Tabla Letras"), which is the
  newest. It is an old binary .xls, so it is read only when the optional ``xlrd`` package is
  installed;
* the official series API (apis.datos.gob.ar, series ``11.3_*_2004_M_*``), plain JSON, which can
  lag INDEC by a couple of months and is used when xlrd is missing.

Both are monthly volume indices (2004 = 100), original (not seasonally adjusted) series.
"""

from __future__ import annotations

import json

from ..core.source import Source, SourceInfo
from ._living import stale

XLS_URL = "https://www.indec.gob.ar/ftp/cuadros/economia/sh_emae_actividad_base2004.xls"
XLS = "sh_emae_actividad_base2004.xls"
# Letter → series id in the API (monthly, original).
API_IDS = {
    "A": "11.3_ISOM_2004_M_39", "B": "11.3_VIPAA_2004_M_5", "C": "11.3_ISD_2004_M_26",
    "D": "11.3_VMASD_2004_M_23", "E": "11.3_ITC_2004_M_21", "F": "11.3_VMATC_2004_M_12",
    "G": "11.3_AGCS_2004_M_41", "H": "11.3_P_2004_M_20", "I": "11.3_EMC_2004_M_25",
    "J": "11.3_IM_2004_M_25", "K": "11.3_SEGA_2004_M_48", "L": "11.3_C_2004_M_60",
    "M": "11.3_CMMR_2004_M_10", "N": "11.3_HR_2004_M_24", "O": "11.3_TAC_2004_M_60",
}
API_URL = ("https://apis.datos.gob.ar/series/api/series/?ids=" + ",".join(API_IDS.values())
           + "&format=json&start_date=2022-01-01&limit=1000")
API = "emae_letras_api.json"
MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre",
          "octubre", "noviembre", "diciembre"]
LETTER_NAMES = {
    "A": "Agro", "B": "Pesca", "C": "Minas y canteras (incluye petróleo y gas)", "D": "Industria",
    "E": "Electricidad, gas y agua", "F": "Construcción", "G": "Comercio", "H": "Hoteles y restaurantes",
    "I": "Transporte y comunicaciones", "J": "Intermediación financiera", "K": "Inmobiliarias y servicios a empresas",
    "L": "Administración pública", "M": "Enseñanza", "N": "Salud", "O": "Otros servicios",
}


def _from_xls(path):
    import xlrd  # optional; see the module docstring

    sheet = xlrd.open_workbook(str(path)).sheet_by_name("Tabla Letras")
    header = sheet.row_values(2)
    cols = {}
    for i, h in enumerate(header):
        h = str(h).strip()
        if len(h) > 2 and h[0] in API_IDS and h[1:].lstrip().startswith("-"):
            cols[h[0]] = i
    out, year = {}, None
    for r in range(sheet.nrows):
        row = sheet.row_values(r)
        if isinstance(row[0], float):
            year = int(row[0])
        m = str(row[1]).strip().lower()
        if year is None or m not in MONTHS:
            continue
        key = f"{year}-{MONTHS.index(m) + 1:02d}"
        vals = {L: row[i] for L, i in cols.items() if isinstance(row[i], float)}
        if len(vals) == len(cols):
            out[key] = vals
    return out


def _from_api(path):
    doc = json.loads(path.read_text())
    letters = list(API_IDS)  # same order as ids
    out = {}
    for row in doc["data"]:
        date, vals = row[0], row[1:]
        if any(v is None for v in vals):
            continue
        out[date[:7]] = dict(zip(letters, vals))
    return out


class IndecEmae(Source):
    info = SourceInfo(
        id="indec_emae",
        title="Estimador Mensual de Actividad Económica (EMAE) por rama, base 2004",
        publisher="INDEC (también difundido por la API de series de tiempo de datos.gob.ar)",
        homepage="https://www.indec.gob.ar/indec/web/Nivel4-Tema-3-9-48",
        license="CC BY-SA 4.0 (INDEC). Se cita al Instituto Nacional de Estadística y Censos.",
        description="Índices de volumen mensuales por letra de actividad (A agro … O otros servicios), 2004 = 100, "
        "serie original. Es la parte nacional del indicador experimental de actividad provincial.",
        used_for=["Actividad 2025 y 2026 (experimental)"],
    )

    def fetch(self, force=False):
        if self.offline:
            return
        self.download(XLS_URL, XLS, force=force or stale(self.id, XLS), expect_binary=True)
        self.download(API_URL, API, force=force or stale(self.id, API))

    def process(self):
        series, used = None, None
        try:
            series, used = _from_xls(self.raw_dir / XLS), XLS
        except ImportError:
            pass
        api = _from_api(self.raw_dir / API)
        if not series or (max(api) > max(series)):
            series, used = api, API
        months = sorted(series)
        return {
            "vintage": f"INDEC, EMAE por rama, base 2004, hasta {months[-1]}",
            "vintage_en": f"INDEC, EMAE by industry, base 2004, to {months[-1]}",
            "_files": [used],
            "last": months[-1],
            "letters": LETTER_NAMES,
            "monthly": {m: series[m] for m in months if m >= "2022-01"},
        }
