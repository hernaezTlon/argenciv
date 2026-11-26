"""National parks and the largest other protected areas, ranked by polygon area.

The IGN / SIB layer does not publish visitors, so area is the rule instead of
the visitor ranking the US map uses.
"""

from __future__ import annotations

import json

from ..core.geo import MapProjection, Shape
from ..core.hexgrid import HexGrid
from ..core.paths import WEB_DATA
from ..core.store import load_interim, write_web

REQUIRES = ["_world", "world.json", "ign_land", "cities.json"]
PRODUCES = ["wonders.json"]


def area_of(rings_xy) -> float:
    total = 0.0
    for ring in rings_xy:
        a = 0.0
        for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
            a += x1 * y2 - x2 * y1
        total += abs(a) / 2
    return total


def build() -> None:
    world = load_interim("_world")
    land = load_interim("ign_land")
    doc = json.loads((WEB_DATA / "world.json").read_text())
    cities = json.loads((WEB_DATA / "cities.json").read_text())
    proj = MapProjection(**world["projection"])
    grid = HexGrid(**world["grid"])
    owner, county, geoids = world["owner"], world["county"], world["counties"]
    abbr = {i: s["abbr"] for i, s in enumerate(doc["states"])}
    cell_city = {}
    for c in cities:
        for cell in c.get("footprint") or []:
            cell_city.setdefault(cell, c["id"])

    prepared = []
    for park in land["parks"]:
        xy = [[proj(lon, lat) for lon, lat in ring] for ring in park["rings"]]
        km2 = area_of(xy)
        if km2 < 1:
            continue
        shape = Shape(xy)
        cells = []
        for i, o in enumerate(owner):
            if o < 0:
                continue
            if shape.contains(*grid.center(*grid.col_row(i))):
                cells.append(i)
        if not cells:
            continue
        cx, cy = grid.center(*grid.col_row(cells[0]))
        # Anchor on the hex nearest the polygon's vertex average, among covered hexes.
        sx = sum(p[0] for ring in xy for p in ring) / sum(len(ring) for ring in xy)
        sy = sum(p[1] for ring in xy for p in ring) / sum(len(ring) for ring in xy)
        anchor = min(cells, key=lambda i: (grid.center(*grid.col_row(i))[0] - sx) ** 2 + (grid.center(*grid.col_row(i))[1] - sy) ** 2)
        ax, ay = grid.center(*grid.col_row(anchor))
        g = geoids[county[anchor]] if county[anchor] >= 0 else None
        kind = "natural"
        gna = park["gna"]
        if "Monumento" in gna:
            kind = "monument"
        elif "Reserva" in gna:
            kind = "recreation"
        prepared.append({
            "name": park["name"], "gna": gna, "kind": kind, "km2": km2,
            "cells": cells, "x": round(ax, 1), "y": round(ay, 1), "cell": anchor,
            "county": g, "cbsa": cell_city.get(anchor), "state": abbr.get(owner[anchor]),
        })

    def take(gna, n, rule):
        rows = [p for p in prepared if p["gna"] == gna]
        rows.sort(key=lambda p: -p["km2"])
        return rows[:n], rule

    national, _ = take("Parque Nacional", 15, "national_park")
    other = [p for p in prepared if p["gna"] in {"Reserva Nacional", "Monumento Natural"}]
    other.sort(key=lambda p: -p["km2"])
    other = other[:5]

    wonders = []
    for rank, p in enumerate(national, 1):
        wonders.append(wonder(p, "national_park", rank, "natural"))
    for rank, p in enumerate(other, 1):
        wonders.append(wonder(p, "park_unit", rank, p["kind"]))

    write_web("wonders.json", {
        "version": 1,
        "vintage": {"parks": "IGN / SIB, capa area_protegida; ordenados por superficie, no por visitantes"},
        "vintage_en": {"parks": "IGN / SIB, area_protegida layer; ranked by area, not by visitors"},
        "sources": ["ign_land"],
        "rules": [
            {
                "id": "national_park", "kind": "natural", "kinds": ["natural"],
                "year": None,
                "text": "Los 15 parques nacionales de mayor superficie en la capa de áreas protegidas del IGN (fuente SIB). "
                "La capa no trae visitantes, así que el orden es el área del polígono.",
                "text_en": "The 15 largest national parks in the IGN protected-areas layer (source: SIB). The layer has no visitor counts, so they are ranked by polygon area.",
            },
            {
                "id": "park_unit", "kind": "natural", "kinds": ["natural", "recreation", "monument"],
                "year": None,
                "text": "Las 5 reservas nacionales o monumentos naturales de mayor superficie en la misma capa.",
                "text_en": "The 5 largest national reserves or natural monuments in the same layer.",
            },
        ],
        "national": {},
        "wonders": wonders,
    })
    print(f"    {len(wonders)} wonders")


UNIT_EN = {"Parque Nacional": "National park", "Reserva Nacional": "National reserve", "Monumento Natural": "Natural monument",
           "Reserva Natural": "Nature reserve", "Reserva Natural Silvestre": "Wildlife reserve", "Reserva Natural Estricta": "Strict nature reserve"}


def wonder(p, rule, rank, kind):
    slug = "".join(ch.lower() if ch.isalnum() else "-" for ch in p["name"]).strip("-")
    return {
        "id": f"apn-{slug[:48]}",
        "name": p["name"] if p["name"].lower().startswith("parque") or p["name"].lower().startswith("reserva") or p["name"].lower().startswith("monumento") else f"{p['gna']} {p['name']}",
        "short": p["name"],
        "kind": kind,
        "rule": rule,
        "rank": rank,
        "metrics": {"visits": None, "year": None, "area_km2": round(p["km2"], 1), "unit_type": p["gna"],
                    "unit_type_en": UNIT_EN.get(p["gna"], p["gna"])},
        "x": p["x"], "y": p["y"], "cell": p["cell"], "cells": p["cells"],
        "county": p["county"], "cbsa": p["cbsa"], "state": p["state"], "curated": False,
    }
