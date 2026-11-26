"""Third-party provincial estimates and projections, and each province's own latest PBG.

These figures are not downloaded: they are read by hand from reports, statistical releases and
press notes, and kept in ``data/curated/estimaciones.json`` (in git) with the institution, the
publication date, the period, the method and a link for every value. They are shown in the site as
cited third-party figures, apart from the official national series, and anything not found is
left out ("sin dato").
"""

from __future__ import annotations

import json

from ..core.paths import DATA
from ..core.source import Source, SourceInfo

CURATED = DATA / "curated" / "estimaciones.json"
KINDS = {"estimación", "proyección", "oficial provincial"}
GROUPS = {"private", "official", "projection", "local"}


class Terceros(Source):
    info = SourceInfo(
        id="terceros",
        title="Estimaciones y proyecciones provinciales de terceros, y PBG de las oficinas provinciales de estadística",
        publisher="Varias instituciones (IIEP UBA–CONICET, Equilibra, J. Aranguiz, FMyA, IEF–UNC, Bolsa de Comercio de Santa Fe, "
        "oficinas provinciales de estadística, BCRA); recopilación propia",
        homepage="https://github.com/hernaezTlon/argenciv/blob/main/data/curated/estimaciones.json",
        license="Cifras de terceros citadas con atribución, fuente y fecha (no se reproducen textos ni gráficos). "
        "El PBG de la Provincia de Buenos Aires es CC BY 4.0; el resto, según cada publicador.",
        description="Valores por provincia leídos de informes y notas de prensa, con período, método y enlace. "
        "Son estimaciones de terceros y no se mezclan con las series oficiales nacionales. "
        "El PBG provincial oficial usa la metodología de cada provincia y no es comparable entre provincias.",
        used_for=["Estimaciones y proyecciones privadas", "PBG oficial de cada provincia"],
    )

    def fetch(self, force=False):
        return  # hand-curated, nothing to download

    def process(self):
        doc = json.loads(CURATED.read_text())
        for s in doc["series"]:
            assert s["group"] in GROUPS, s["id"]
            assert s["kind"] in KINDS, s["id"]
            assert s.get("source_url") or s["group"] in {"local", "official", "projection"}, s["id"]
            for code, row in s["values"].items():
                assert len(code) == 2 and code.isdigit(), (s["id"], code)
                assert row.get("v") is None or isinstance(row["v"], (int, float)), (s["id"], code)
        return {
            "vintage": f"Recopilación propia de estimaciones de terceros, {doc['compiled']}",
            "vintage_en": f"Hand-compiled third-party estimates, {doc['compiled']}",
            "_files": [],
            **doc,
        }
