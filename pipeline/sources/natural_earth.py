"""Natural Earth, the same public-domain layers the original US map uses, clipped to Argentina."""

from ..core.geo import bbox_intersects, geojson_lines, geojson_rings, load_geojson
from ..core.source import Source, SourceInfo

TAG = "v5.1.2"
BASE = f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{TAG}/geojson"
# Mainland, Tierra del Fuego, Malvinas, and a margin into the neighbours.
BBOX = (-78.0, -58.0, -50.0, -18.0)


class NaturalEarth(Source):
    info = SourceInfo(
        id="natural_earth",
        title="Natural Earth 1:50m y áreas urbanas 1:10m",
        publisher="Natural Earth",
        homepage="https://www.naturalearthdata.com/",
        license="Dominio público",
        description="Países vecinos (Chile, Bolivia, Paraguay, Brasil, Uruguay), lagos, ríos y áreas urbanas. "
        f"Archivos fijados al release {TAG} de natural-earth-vector, los mismos que usa usaciv. "
        "Los límites de la Argentina en el mapa son los del IGN, no estos.",
        used_for=["Tierra extranjera", "Lagos", "Ríos", "Áreas urbanas"],
    )

    FILES = [
        "ne_50m_admin_0_countries",
        "ne_50m_lakes",
        "ne_50m_rivers_lake_centerlines",
        "ne_10m_urban_areas",
    ]

    def _path(self, name):
        return f"{TAG}/{name}.geojson"

    def fetch(self, force=False):
        for name in self.FILES:
            self.download(f"{BASE}/{name}.geojson", self._path(name), force=force)

    def _features(self, name):
        return load_geojson(self.raw_dir / self._path(name))

    def process(self):
        countries = []
        for f in self._features("ne_50m_admin_0_countries"):
            if f["properties"].get("ADM0_A3") == "ARG":
                continue
            rings = [r for r in geojson_rings(f["geometry"]) if bbox_intersects(r, BBOX)]
            if rings:
                countries.append({"name": f["properties"].get("ADMIN") or f["properties"].get("NAME"), "rings": rings})
        lakes = []
        for f in self._features("ne_50m_lakes"):
            rings = geojson_rings(f["geometry"])
            if rings and bbox_intersects(rings[0], BBOX):
                lakes.append({"name": f["properties"].get("name"), "rings": rings})
        rivers = []
        for f in self._features("ne_50m_rivers_lake_centerlines"):
            p = f["properties"]
            for line in geojson_lines(f["geometry"]):
                if bbox_intersects(line, BBOX):
                    rivers.append({
                        "name": p.get("name"),
                        "rank": int(p.get("scalerank") or 10),
                        "featurecla": p.get("featurecla"),
                        "line": line,
                    })
        urban = []
        for f in self._features("ne_10m_urban_areas"):
            rings = [r for r in geojson_rings(f["geometry"]) if bbox_intersects(r, BBOX)]
            urban.extend(rings)
        return {
            "vintage": f"Natural Earth {TAG}",
            "vintage_en": f"Natural Earth {TAG}",
            "_files": [self._path(n) for n in self.FILES],
            "countries": countries,
            "lakes": lakes,
            "rivers": rivers,
            "urban": urban,
        }
