"""Power plants and named mines, from the IGN layers, onto the hex map.

The energy layer has no megawatts and the mine layer has no production, so
`value` stays null. The icon is still the real site.
"""

from __future__ import annotations

from collections import defaultdict

from ..core.geo import MapProjection
from ..core.hexgrid import HexGrid
from ..core.store import load_interim, write_web

REQUIRES = ["_world", "world.json", "ign_infra", "cities.json"]
PRODUCES = ["resources.json"]


def plant_type(gna: str, fna: str) -> str:
    t = f"{gna} {fna}".lower()
    if "nuclear" in t:
        return "nuclear"
    if "eól" in t or "eol" in t:
        return "wind"
    if "solar" in t or "fotovolta" in t:
        return "solar"
    if "hidro" in t or "hidr" in t:
        return "hydro"
    if "térm" in t or "term" in t or "usina" in t:
        return "thermal"
    return "power_other"


def mine_type(name: str, gna: str) -> str:
    t = f"{name} {gna}".lower()
    if "litio" in t or gna.lower() == "salar":
        return "lithium"
    if "uran" in t:
        return "uranium"
    if "oro" in t or "gold" in t:
        return "gold"
    if "plata" in t:
        return "silver"
    if "cobre" in t:
        return "copper"
    if "hierro" in t:
        return "iron"
    return "mine"


TYPES = [
    ("nuclear", "Central nuclear", "energy", "☢️", "r-nuclear", "#e8d44d", "MW"),
    ("hydro", "Central hidroeléctrica", "energy", "💧", "r-hydro", "#3a8ec2", "MW"),
    ("wind", "Parque eólico", "energy", "🌬️", "r-wind", "#7ec8e3", "MW"),
    ("solar", "Parque solar", "energy", "☀️", "r-solar", "#f0c14a", "MW"),
    ("thermal", "Central térmica", "energy", "🔥", "r-gas_plant", "#e07a3d", "MW"),
    ("power_other", "Central (tecnología no indicada)", "energy", "⚡", "r-gas_plant", "#c4b8a4", "MW"),
    ("lithium", "Litio o salar", "mineral", "🧂", "r-rare_earths", "#d7efe8", "sitio"),
    ("uranium", "Uranio", "mineral", "☢️", "r-uranium", "#b7d48a", "sitio"),
    ("gold", "Oro", "mineral", "🥇", "r-gold", "#e6c15a", "sitio"),
    ("silver", "Plata", "mineral", "🥈", "r-silver", "#d5dde6", "sitio"),
    ("copper", "Cobre", "mineral", "🔶", "r-copper", "#c47a45", "sitio"),
    ("iron", "Hierro", "mineral", "⛏️", "r-iron", "#8d8f99", "sitio"),
    ("mine", "Mina", "mineral", "⛏️", "r-iron", "#a89880", "sitio"),
]


def land_cell(grid, owner, x, y):
    c = grid.cell_at(x, y)
    if 0 <= c and owner[c] >= 0:
        return c
    best, bd = None, 1e18
    limit = (25 * 6) ** 2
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


def build() -> None:
    import json
    from ..core.paths import WEB_DATA

    world = load_interim("_world")
    infra = load_interim("ign_infra")
    cities = json.loads((WEB_DATA / "cities.json").read_text())
    proj = MapProjection(**world["projection"])
    grid = HexGrid(**world["grid"])
    owner, county, geoids = world["owner"], world["county"], world["counties"]
    states = json.loads((WEB_DATA / "world.json").read_text())["states"]
    abbr = {i: s["abbr"] for i, s in enumerate(states)}

    cell_city = {}
    for c in cities:
        for cell in c.get("footprint") or []:
            cell_city.setdefault(cell, c["id"])

    def place(lon, lat):
        x, y = proj(lon, lat)
        cell = land_cell(grid, owner, x, y)
        if cell is None:
            return None
        g = geoids[county[cell]] if county[cell] >= 0 else None
        return {
            "x": round(x, 1), "y": round(y, 1), "cell": cell,
            "state": abbr.get(owner[cell]),
            "cbsa": cell_city.get(cell),
        }

    items = []
    for p in infra["plants"]:
        loc = place(p["lon"], p["lat"])
        if not loc:
            continue
        items.append({
            "type": plant_type(p["gna"], p["fna"]),
            "name": p["name"] or "Central",
            "value": None,
            "detail": p["gna"] or "Central, capa de energía del IGN (sin MW)",
            **loc,
        })
    for m in infra["mines"]:
        loc = place(m["lon"], m["lat"])
        if not loc:
            continue
        items.append({
            "type": mine_type(m["name"], m["gna"]),
            "name": m["name"],
            "value": None,
            "detail": m["gna"],
            **loc,
        })

    used = {it["type"] for it in items}
    types = []
    notes = {
        "nuclear": "Cada central cuyo nombre en el IGN dice nuclear. La capa no trae potencia: el valor queda vacío, no cero.",
        "hydro": "Centrales hidroeléctricas, hidráulicas y pequeños aprovechamientos. Sin MW en la capa.",
        "wind": "Parques eólicos del IGN. Sin MW en la capa.",
        "solar": "Parques solares del IGN. Sin MW en la capa.",
        "thermal": "Centrales térmicas y termoeléctricas. En la Argentina casi todas queman gas, pero la capa no lo dice.",
        "power_other": "Centrales eléctricas sin tecnología en el nombre. No se las cuenta como gas.",
        "lithium": "Salares y minas cuyo nombre menciona litio. Sin producción.",
        "uranium": "Minas cuyo nombre menciona uranio.",
        "gold": "Minas cuyo nombre menciona oro.",
        "silver": "Minas cuyo nombre menciona plata.",
        "copper": "Minas cuyo nombre menciona cobre.",
        "iron": "Minas cuyo nombre menciona hierro.",
        "mine": "El resto de las minas, yacimientos y borateras con nombre en el IGN. Las canteras sin nombre no entran.",
    }
    for tid, name, cat, emoji, icon, color, unit in TYPES:
        if tid not in used:
            continue
        types.append({
            "id": tid, "name": name, "category": cat, "emoji": emoji, "icon": icon, "color": color,
            "unit": unit, "description": notes[tid], "source": "ign_infra",
        })

    national = {}
    by_state = defaultdict(dict)
    counts = defaultdict(lambda: [0, 0.0])
    state_counts = defaultdict(lambda: defaultdict(lambda: [0, 0.0]))
    for it in items:
        counts[it["type"]][0] += 1
        if it["state"]:
            state_counts[it["state"]][it["type"]][0] += 1
    for t in types:
        national[t["id"]] = {"count": counts[t["id"]][0], "value": 0, "unit": t["unit"]}
    states = {}
    for st, rows in state_counts.items():
        states[st] = {tid: {"count": pair[0], "value": 0, "unit": next(t["unit"] for t in types if t["id"] == tid)} for tid, pair in rows.items()}

    write_web("resources.json", {
        "types": types,
        "items": items,
        "summary": {
            "note": "Solo sitios de la capa del IGN. El valor es 0 porque la capa no publica MW ni producción: no es una capacidad real.",
            "national": national,
            "states": states,
        },
    })
    print(f"    {len(items)} resource sites, {len(types)} types")
