"""National roads, railways, ports and airports drawn on the hex grid."""

from __future__ import annotations

import json
from collections import defaultdict

from ..core.geo import MapProjection
from ..core.hexgrid import HexGrid
from ..core.paths import WEB_DATA
from ..core.store import load_interim, write_web

REQUIRES = ["_world", "world.json", "ign_infra", "cities.json"]
PRODUCES = ["infrastructure.json"]

# Ports shown large. Names as they appear in the IGN layer; this is a zoom rule,
# not a tonnage ranking (the layer has no tonnes).
PRINCIPAL = [
    "buenos aires", "dock sud", "la plata", "bahía blanca", "bahia blanca", "quequén", "quequen",
    "rosario", "san martín", "san martin", "san lorenzo", "santa fe", "mar del plata",
    "madryn", "comodoro", "ushuaia", "río gallegos", "rio gallegos", "san nicolás", "san nicolas",
]


def norm(s: str) -> str:
    return (s or "").lower()


def land_cell(grid, owner, x, y):
    c = grid.cell_at(x, y)
    if c >= 0 and owner[c] >= 0:
        return c
    best, bd = None, 1e18
    limit = (25 * 8) ** 2
    for i, o in enumerate(owner):
        if o < 0:
            continue
        cx, cy = grid.center(*grid.col_row(i))
        d = (cx - x) ** 2 + (cy - y) ** 2
        if d < bd:
            best, bd = i, d
    if best is not None and bd <= limit:
        return best
    return None


def connect(grid, owner, a, b, out):
    """Link neighbouring hexes from a to b. Foreign land is not crossed."""
    if a == b or a < 0 or b < 0:
        return
    guard = 0
    while a != b and guard < 8:
        guard += 1
        nbrs = [j for j in grid.neighbours(a) if owner[j] != -2]
        if b in nbrs:
            out.append((a, b) if a < b else (b, a))
            return
        if not nbrs:
            return
        bx, by = grid.center(*grid.col_row(b))
        nxt = min(nbrs, key=lambda j: (grid.center(*grid.col_row(j))[0] - bx) ** 2 + (grid.center(*grid.col_row(j))[1] - by) ** 2)
        if nxt == a:
            return
        out.append((a, nxt) if a < nxt else (nxt, a))
        a = nxt


def links_of(grid, owner, proj, line):
    pts = [proj(lon, lat) for lon, lat in line]
    seq = []
    for a, b in zip(pts, pts[1:]):
        dist = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
        n = max(1, int(dist // 4))
        for i in range(n + 1):
            t = i / n
            cell = grid.cell_at(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))
            if cell >= 0 and (not seq or seq[-1] != cell):
                seq.append(cell)
    edges = []
    for a, b in zip(seq, seq[1:]):
        if owner[a] == -2 or owner[b] == -2:
            continue
        if owner[a] < 0 and owner[b] < 0:
            continue
        nbrs = grid.neighbours(a)
        if b in nbrs:
            edges.append((a, b) if a < b else (b, a))
        else:
            # Fill a short gap so a route does not break on one missed sample.
            before = len(edges)
            connect(grid, owner, a, b, edges)
            if len(edges) == before:
                pass
    return edges


def build() -> None:
    world = load_interim("_world")
    infra = load_interim("ign_infra")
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

    # The 12 rutas nacionales with the most pieces in the IGN layer are the corredores.
    counts = defaultdict(int)
    for road in infra["roads"]:
        counts[road["props"].get("rtn") or ""] += 1
    trunk = {rtn for rtn, _n in sorted(counts.items(), key=lambda kv: -kv[1])[:12] if rtn}

    road_best = {}
    for road in infra["roads"]:
        rtn = road["props"].get("rtn") or ""
        klass = 0 if rtn in trunk else 1
        name = f"RN {rtn}" if rtn else None
        for a, b in links_of(grid, owner, proj, road["line"]):
            prev = road_best.get((a, b))
            if prev is None or klass < prev[0]:
                road_best[(a, b)] = (klass, name)
    roads = [[a, b, klass, name] for (a, b), (klass, name) in sorted(road_best.items())]

    rail_pairs = set()
    for line in infra["rail"]:
        for a, b in links_of(grid, owner, proj, line["line"]):
            rail_pairs.add((a, b))
    rail = [[a, b, 0] for a, b in sorted(rail_pairs)]

    def site(lon, lat):
        x, y = proj(lon, lat)
        cell = land_cell(grid, owner, x, y)
        if cell is None:
            return None
        g = geoids[county[cell]] if 0 <= county[cell] < len(geoids) else None
        return {
            "x": round(x, 1), "y": round(y, 1), "cell": cell,
            "county": g, "cbsa": cell_city.get(cell), "state": abbr.get(owner[cell]),
        }

    ports = []
    for p in infra["ports"]:
        loc = site(p["lon"], p["lat"])
        if not loc:
            continue
        if p.get("gna") and p["gna"] not in {"Puerto", ""}:
            continue
        ports.append({"name": p["name"], "gna": p.get("gna") or "", **loc})
    principal, other = [], []
    for p in ports:
        if any(k in norm(p["name"]) for k in PRINCIPAL):
            principal.append(p)
        else:
            other.append(p)
    principal.sort(key=lambda p: p["name"])
    other.sort(key=lambda p: p["name"])
    port_rows = []
    for rank, p in enumerate(principal + other, 1):
        port_rows.append({
            "id": f"p{rank:04d}", "name": p["name"], "type": "coastal", "rank": rank,
            "tons": None, "domestic": None, "foreign": None, "imports": None, "exports": None, "year": None,
            **{k: p[k] for k in ("x", "y", "cell", "county", "cbsa", "state")},
        })

    airports = []
    for a in infra["airports"]:
        loc = site(a["lon"], a["lat"])
        if not loc:
            continue
        inter = "internacional" in norm(a.get("gna") or "") or "internacional" in norm(a.get("fna") or "")
        airports.append({
            "id": "".join(ch for ch in a["name"].upper() if ch.isalpha())[:4] or "ARPT",
            "name": a["name"], "city": a["name"], "hub": "L" if inter else "S",
            "enplanements": None, "enplanements_prev": None, "cargo_lbs": None, "year": None,
            "international": inter, **loc,
        })
    airports.sort(key=lambda a: (not a.pop("international"), a["name"]))
    # Disambiguate ids.
    seen = defaultdict(int)
    for a in airports:
        seen[a["id"]] += 1
        if seen[a["id"]] > 1:
            a["id"] = f"{a['id'][:3]}{seen[a['id']]}"

    write_web("infrastructure.json", {
        "version": 1,
        "vintage": {
            "roads": "IGN, red vial nacional (Dirección Nacional de Vialidad)",
            "rail": "IGN, red ferroviaria (Ministerio de Transporte)",
            "ports": "IGN, puertos (Ministerio de Transporte); sin toneladas",
            "airports": "IGN / ORSNA; sin pasajeros",
        },
        "vintage_en": {
            "roads": "IGN, national road network (National Roads Directorate)",
            "rail": "IGN, rail network (Ministry of Transport)",
            "ports": "IGN, ports (Ministry of Transport); no tonnage",
            "airports": "IGN / ORSNA; no passenger counts",
        },
        "rules_en": {
            "roads": "The 12 national routes with the most segments in the IGN vial_nacional layer are drawn as corridors. The other national routes get the thin line. The layer has no traffic counts.",
            "rail": "The whole IGN national rail network, one tier. It doesn't separate freight and passenger lines.",
            "ports": "Points whose type is Port are drawn. Names on the main-ports list (Buenos Aires, Rosario, Bahía Blanca, Quequén, La Plata, San Lorenzo, Mar del Plata, Madryn, Comodoro Rivadavia, Ushuaia and other waterway ports) show when zoomed out. No tonnage.",
            "airports": "IGN/ORSNA airports. The large hub is what the layer calls international. No passenger boardings.",
        },
        "sources": ["ign_infra"],
        "rules": {
            "roads": "Las 12 rutas nacionales con más tramos en la capa vial_nacional del IGN se dibujan como corredores. "
            "El resto de las rutas nacionales va en el trazo fino. No hay caudal de tránsito en la capa.",
            "rail": "Toda la línea ferroviaria nacional del IGN, un solo nivel. No distingue carga y pasajeros.",
            "ports": "Se dibujan los puntos cuyo tipo es Puerto. Los nombres de la lista de puertos principales "
            "(Buenos Aires, Rosario, Bahía Blanca, Quequén, La Plata, San Lorenzo, Mar del Plata, Madryn, "
            "Comodoro Rivadavia, Ushuaia y otros de la hidrovía) aparecen al alejar el zoom. No hay toneladas.",
            "airports": "Aeropuertos del IGN/ORSNA. El hub grande es el que la capa llama internacional. No hay pasajeros embarcados.",
        },
        "road_classes": [{"id": "trunk", "name": "Corredor nacional", "name_en": "National corridor"},
                         {"id": "national", "name": "Ruta nacional", "name_en": "National route"}],
        "rail_tiers": [{"id": "main", "name": "Línea ferroviaria", "name_en": "Rail line"}],
        "hubs": {"L": "Internacional", "M": "Nacional", "S": "Regional", "N": "Otro"},
        "hubs_en": {"L": "International", "M": "National", "S": "Regional", "N": "Other"},
        "roads": roads,
        "rail": rail,
        "ports": port_rows,
        "airports": airports,
        "trunk_routes": sorted(trunk, key=lambda s: int(s) if s.isdigit() else 9999),
    })
    print(f"    roads {len(roads)} links, rail {len(rail)}, ports {len(port_rows)}, airports {len(airports)}; corredores {sorted(trunk)}")
