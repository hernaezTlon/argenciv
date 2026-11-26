"""Instituto Geográfico Nacional layers, from the public WFS.

Provinces and departments are the official limits (including Tierra del Fuego).
The Antarctic sector and the South Atlantic islands east of 51°W are dropped
from the *hex map* in geomutil.on_playable_map; they remain in the raw download.
"""

from __future__ import annotations

from ..core.geo import geojson_lines, geojson_rings, load_geojson
from ..core.geomutil import clean_rings
from ..core.source import Source, SourceInfo

WFS = "https://wms.ign.gob.ar/geoserver/ows?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&count=20000&typeNames="

# ISO-style abbreviations for the 24 jurisdictions. IGN `in1` is the INDEC code.
ABBR = {
    "02": "CF", "06": "BA", "10": "CT", "14": "CB", "18": "CN", "22": "CC", "26": "CH",
    "30": "ER", "34": "FO", "38": "JY", "42": "LP", "46": "LR", "50": "MZ", "54": "MN",
    "58": "NQ", "62": "RN", "66": "SA", "70": "SJ", "74": "SL", "78": "SC", "82": "SF",
    "86": "SE", "90": "TM", "94": "TF",
}

LICENSE = (
    "Información geográfica pública del Instituto Geográfico Nacional (Argentina). "
    "Atribución requerida al IGN. https://www.ign.gob.ar/"
)


def _wfs(layer: str) -> str:
    return WFS + "ign:" + layer


def _points(features) -> list[dict]:
    out = []
    for f in features:
        g = f.get("geometry") or {}
        t, c = g.get("type"), g.get("coordinates")
        if t == "Point":
            pts = [c]
        elif t == "MultiPoint":
            pts = c or []
        else:
            continue
        p = f.get("properties") or {}
        for xy in pts:
            if not xy or xy[0] is None:
                continue
            out.append({"lon": float(xy[0]), "lat": float(xy[1]), "props": {k: ("" if v is None else str(v).strip()) for k, v in p.items()}})
    return out


class IgnBoundaries(Source):
    info = SourceInfo(
        id="ign_boundaries",
        title="Límites provinciales y departamentales",
        publisher="Instituto Geográfico Nacional (IGN)",
        homepage="https://wms.ign.gob.ar/geoserver/ows",
        license=LICENSE,
        description="Polígonos oficiales de las 24 jurisdicciones (23 provincias y la Ciudad Autónoma de Buenos Aires) "
        "y de los departamentos, partidos y comunas, servidos por el WFS del IGN (capas ign:provincia e ign:departamento). "
        "El mapa de hexágonos usa esos polígonos salvo el sector antártico (al sur de 60°S) y las islas del Atlántico Sur "
        "al este de 51°O (Georgias del Sur y Sándwich del Sur): incluirlas reduciría el resto del país a un margen, "
        "igual que el mapa original dejó afuera Alaska y Hawái. La isla de Tierra del Fuego, la isla de los Estados "
        "y las Malvinas quedan en el mapa.",
        used_for=["Límites provinciales", "Departamentos, partidos y comunas", "Tierra y agua"],
    )

    def fetch(self, force=False):
        self.download(_wfs("provincia"), "provincias.json", force=force)
        self.download(_wfs("departamento"), "departamentos.json", force=force)

    def process(self):
        states, counties = [], []
        for f in load_geojson(self.raw_dir / "provincias.json"):
            p = f["properties"]
            code = str(p.get("in1") or "").zfill(2)
            rings = clean_rings(geojson_rings(f["geometry"]), 0.01)
            if not rings:
                continue
            states.append({"fips": code, "abbr": ABBR.get(code, code), "name": (p.get("nam") or p.get("fna") or code).strip(), "rings": rings})
        for f in load_geojson(self.raw_dir / "departamentos.json"):
            p = f["properties"]
            geoid = str(p.get("in1") or "")
            if len(geoid) != 5 or not geoid.isdigit():
                continue
            rings = clean_rings(geojson_rings(f["geometry"]), 0.012)
            if not rings:
                continue
            counties.append({
                "geoid": geoid,
                "name": (p.get("nam") or p.get("fna") or geoid).strip(),
                "state_fips": geoid[:2],
                "rings": rings,
            })
        states.sort(key=lambda s: s["name"])
        counties.sort(key=lambda c: c["geoid"])
        return {
            "vintage": "IGN WFS ign:provincia e ign:departamento",
            "vintage_en": "IGN WFS ign:provincia and ign:departamento",
            "_files": ["provincias.json", "departamentos.json"],
            "states": states,
            "counties": counties,
        }


class IgnLand(Source):
    info = SourceInfo(
        id="ign_land",
        title="Cobertura de la tierra y áreas protegidas (IGN)",
        publisher="Instituto Geográfico Nacional (IGN), con áreas protegidas del SIB",
        homepage="https://www.ign.gob.ar/",
        license=LICENSE,
        description="Polígonos de terreno para cultivo (EA010), vegetación arbórea (EC015) y áreas protegidas "
        "(capa area_protegida, fuente SIB/IGN). No es un raster completo tipo NLCD: un hexágono sin polígono "
        "queda sin clase de cobertura. Los parques nacionales se ordenan por superficie del polígono porque "
        "esta capa no trae visitantes.",
        used_for=["Cobertura: cultivos y bosque", "Parques nacionales y otras áreas protegidas"],
    )

    FILES = {
        "cultivo": "terreno_para_cultivo_EA010",
        "bosque": "vegetacion_arborea_EC015",
        "protegida": "area_protegida",
    }

    def fetch(self, force=False):
        for layer in self.FILES.values():
            self.download(_wfs(layer), f"{layer}.json", force=force)

    def process(self):
        def rings_of(name, epsilon):
            out = []
            for f in load_geojson(self.raw_dir / f"{self.FILES[name]}.json"):
                out.extend(clean_rings(geojson_rings(f["geometry"]), epsilon))
            return out

        parks = []
        for f in load_geojson(self.raw_dir / f"{self.FILES['protegida']}.json"):
            p = f["properties"]
            rings = clean_rings(geojson_rings(f["geometry"]), 0.015)
            if not rings:
                continue
            parks.append({
                "name": (p.get("nam") or p.get("fna") or "Área protegida").strip(),
                "gna": (p.get("gna") or "").strip(),
                "rings": rings,
            })
        return {
            "vintage": "IGN WFS: terreno_para_cultivo_EA010, vegetacion_arborea_EC015, area_protegida",
            "vintage_en": "IGN WFS: terreno_para_cultivo_EA010, vegetacion_arborea_EC015, area_protegida",
            "_files": [f"{layer}.json" for layer in self.FILES.values()],
            "crop": rings_of("cultivo", 0.02),
            "forest": rings_of("bosque", 0.02),
            "parks": parks,
        }


class IgnInfra(Source):
    info = SourceInfo(
        id="ign_infra",
        title="Energía, transporte, salud y minería (IGN)",
        publisher="Instituto Geográfico Nacional, con datos de Energía, Transporte, Vialidad Nacional, ORSNA y Salud",
        homepage="https://www.ign.gob.ar/",
        license=LICENSE,
        description="Centrales (fdc IGN/Secretaría de Gobierno de Energía), red vial nacional (Dirección Nacional de Vialidad), "
        "ferrocarriles y puertos (Ministerio de Transporte), aeropuertos (IGN/ORSNA), establecimientos de salud "
        "y puntos de extracción minera. La capa de energía no publica potencia en MW, y la de puertos no publica toneladas.",
        used_for=[
            "Centrales eléctricas",
            "Rutas nacionales",
            "Ferrocarriles",
            "Puertos",
            "Aeropuertos",
            "Establecimientos de salud",
            "Minas, salares y yacimientos con nombre",
        ],
    )

    LAYERS = [
        "puntos_de_energia_AD010",
        "vial_nacional",
        "lineas_de_transporte_ferroviario_AN010",
        "puntos_de_puertos_y_muelles_BB005",
        "puntos_de_transporte_aereo_GB005",
        "salud_020801",
        "puntos_de_extraccion_AA010",
    ]

    def fetch(self, force=False):
        for layer in self.LAYERS:
            self.download(_wfs(layer), f"{layer}.json", force=force)

    def process(self):
        def feats(layer):
            return load_geojson(self.raw_dir / f"{layer}.json")

        def lines(layer, epsilon=0.015):
            out = []
            for f in feats(layer):
                p = f["properties"]
                for line in geojson_lines(f["geometry"]):
                    simp = clean_line(line, epsilon)
                    if len(simp) >= 2:
                        out.append({"props": {k: ("" if v is None else str(v).strip()) for k, v in p.items()}, "line": simp})
            return out

        mines = []
        keep_gna = {"Mina", "Yacimiento", "Minera", "Salar", "Boratera", "Azufrera", "Salinera"}
        for row in _points(feats("puntos_de_extraccion_AA010")):
            gna = row["props"].get("gna") or ""
            nam = row["props"].get("nam") or ""
            if gna not in keep_gna or not nam:
                continue
            mines.append({"lon": row["lon"], "lat": row["lat"], "name": nam, "gna": gna, "fna": row["props"].get("fna") or nam})

        return {
            "vintage": "IGN WFS: energía, vialidad nacional, ferrocarril, puertos, aeropuertos, salud, extracción",
            "vintage_en": "IGN WFS: energy, national roads, railways, ports, airports, health, mining",
            "_files": [f"{layer}.json" for layer in self.LAYERS],
            "plants": [
                {"lon": r["lon"], "lat": r["lat"], "name": (r["props"].get("nam") or r["props"].get("fna") or "Central").replace("\n", " ").strip(),
                 "gna": r["props"].get("gna") or "", "fna": (r["props"].get("fna") or "").replace("\n", " ")}
                for r in _points(feats("puntos_de_energia_AD010"))
            ],
            "roads": lines("vial_nacional"),
            "rail": lines("lineas_de_transporte_ferroviario_AN010"),
            "ports": [
                {"lon": r["lon"], "lat": r["lat"], "name": (r["props"].get("nam") or r["props"].get("fna") or "Puerto").strip(),
                 "gna": r["props"].get("gna") or ""}
                for r in _points(feats("puntos_de_puertos_y_muelles_BB005"))
            ],
            "airports": [
                {"lon": r["lon"], "lat": r["lat"], "name": (r["props"].get("nam") or r["props"].get("fna") or "Aeropuerto").strip(),
                 "gna": r["props"].get("gna") or "", "fna": r["props"].get("fna") or ""}
                for r in _points(feats("puntos_de_transporte_aereo_GB005"))
            ],
            "health": [{"lon": r["lon"], "lat": r["lat"], "name": (r["props"].get("nam") or r["props"].get("fna") or "Establecimiento").strip(),
                        "gna": r["props"].get("gna") or ""} for r in _points(feats("salud_020801"))],
            "mines": mines,
        }


def clean_line(line, epsilon: float) -> list[list[float]]:
    """Simplify a lon/lat line. Douglas–Peucker does not need the line to be closed."""
    from ..core.geomutil import simplify

    pts = [(float(x), float(y)) for x, y in line if x is not None]
    simp = simplify(pts, epsilon) if len(pts) >= 3 else pts
    # Drop a line that lies entirely in the Antarctic sector or the far South Atlantic.
    if not simp:
        return []
    max_lat = max(p[1] for p in simp)
    min_lon = min(p[0] for p in simp)
    if max_lat < -59.0 or min_lon > -51.0:
        return []
    return [[round(x, 5), round(y, 5)] for x, y in simp]
