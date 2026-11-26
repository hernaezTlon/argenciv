"""ETOPO1 relief for the Argentina window, the same NOAA ERDDAP grid the US map samples."""

import csv

from ..core.source import Source, SourceInfo

STRIDE = 5
LAT, LON = (-58, -18), (-78, -50)
URL = (
    "https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.csv"
    f"?altitude%5B({LAT[0]}):{STRIDE}:({LAT[1]})%5D%5B({LON[0]}):{STRIDE}:({LON[1]})%5D"
)
FILE = f"etopo_lat{LAT[0]}_{LAT[1]}_lon{LON[0]}_{LON[1]}_stride{STRIDE}.csv"


class Etopo(Source):
    info = SourceInfo(
        id="etopo",
        title="ETOPO1, modelo global de relieve",
        publisher="NOAA National Centers for Environmental Information (vía ERDDAP)",
        homepage="https://www.ncei.noaa.gov/products/etopo-global-relief-model",
        license="Dominio público (obra del Gobierno de los EE. UU.)",
        description="Altura del terreno y profundidad del mar, cada ~9 km, en la ventana que cubre el continente, "
        "Tierra del Fuego, las Malvinas y un margen de países vecinos. El relieve del hexágono (llano, colinas, "
        "montaña, cumbres) sale de la media y el desvío de esas muestras. Es la misma grilla ETOPO1 que usa usaciv.",
        used_for=["Relieve", "Profundidad del mar", "Hielo por altura"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        lat, lon, alt = [], [], []
        with open(self.raw_dir / FILE, newline="") as f:
            rows = csv.reader(f)
            next(rows), next(rows)
            for la, lo, al in rows:
                if al == "NaN":
                    continue
                lat.append(round(float(la), 4))
                lon.append(round(float(lo), 4))
                alt.append(int(float(al)))
        return {
            "vintage": "ETOPO1, 1 arc-minute, muestreado cada ~9 km",
            "vintage_en": "ETOPO1, 1 arc-minute, sampled every ~9 km",
            "_files": [FILE],
            "lat": lat,
            "lon": lon,
            "alt": alt,
        }
