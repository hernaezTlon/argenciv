"""The map itself: hex grid, land/water, relief, land cover, states, counties, rivers.

Also saves interim "_world" (grid + projection + per-cell state/county/water/cover)
so the other builders can drop their data onto the same hexes.
"""

from __future__ import annotations

import math
from collections import Counter

from ..core.geo import MapProjection, Shape, ShapeIndex
from ..core.hexgrid import SQRT3, HexGrid
from ..core.store import load_interim, save_interim, write_web

REQUIRES = ["ign_boundaries", "natural_earth", "etopo", "ign_land"]
PRODUCES = ["_world", "world.json"]

HEX_RADIUS_KM = 25.0
MARGIN_KM = 120.0

# Cell owner codes (besides state index >= 0)
WATER, FOREIGN = -1, -2

# --- tables (written to world.json so the frontend and Almanac read one definition) ---------

LAND, OCEAN, COAST, LAKE = range(4)
TIDAL_SEA_SHARE = 0.5  # share of ETOPO samples below 0 m that keeps a sea-centred hex as water
COAST_DEPTH_M = -200
WATER_TABLE = [
    {"id": LAND, "name": "Tierra", "name_en": "Land",
     "rule": "Al menos 4 de los 7 puntos de muestra del hexágono (centro + 6) caen dentro de los límites provinciales del IGN o de los países de Natural Earth, salvo que el centro sea mar y la media de ETOPO1 esté a nivel del mar o por debajo, o lo esté al menos la mitad de sus muestras (así las bahías y los estuarios siguen siendo agua).",
     "rule_en": "At least 4 of the hex's 7 sample points (centre + 6) fall inside IGN province outlines or Natural Earth country outlines, unless the centre is sea and the ETOPO1 mean is at or below sea level, or at least half its samples are (so bays and estuaries stay water)."},
    {"id": OCEAN, "name": "Océano", "name_en": "Ocean", "color": "#1b4266",
     "rule": "Mar de más de 200 m de profundidad que no toca tierra.", "rule_en": "Sea deeper than 200 m and not next to land."},
    {"id": COAST, "name": "Costa", "name_en": "Coast", "color": "#2d6d97",
     "rule": "Mar junto a un hexágono de tierra, o de menos de 200 m de profundidad (media de ETOPO1).",
     "rule_en": "Sea next to a land hex, or shallower than 200 m (ETOPO1 mean)."},
    {"id": LAKE, "name": "Lago", "name_en": "Lake", "color": "#3a80b0",
     "rule": "Hexágono de agua (la mayoría de sus 7 puntos fuera de tierra) con más puntos en lagos de Natural Earth 1:50m que en el mar, o por encima del nivel del mar.",
     "rule_en": "Water hex (most of its 7 sample points off land) with more Natural Earth 1:50m lake points than sea points, or above sea level."},
]

WATER_NOTE = (
    "Los límites provinciales del IGN y los contornos de países y lagos de Natural Earth 1:50m no coinciden exactamente. Un hexágono de mar "
    "cuya media de ETOPO1 está sobre el nivel del mar (y menos de la mitad de sus muestras por debajo) pasa a tierra cuando al menos 4 de sus 6 vecinos son tierra, "
    "o cuando toca tierra argentina y extranjera a la vez; toma la jurisdicción mayoritaria de los vecinos. Los embalses angostos que cubren menos de medio hexágono "
    "son tierra, y su río se dibuja encima. La elevación de un hexágono de mar es la media de sus muestras de ETOPO1 bajo el nivel del mar (su profundidad)."
)
WATER_NOTE_EN = (
    "IGN province outlines and Natural Earth 1:50m country and lake outlines don't meet exactly. A sea hex whose ETOPO1 mean is above sea level "
    "(and under half of its samples below it) becomes land when at least 4 of its 6 neighbours are land, or when it touches both Argentine and foreign land; "
    "it takes the neighbours' majority owner. Narrow reservoirs that cover less than half a hex are land, and their river is drawn through them. "
    "A sea hex's elevation is the mean of its ETOPO1 samples below sea level (its water depth)."
)

FLAT, HILLS, MOUNTAINS, PEAKS = range(4)
LAND_MIN_ALT_M = -100  # ETOPO samples below this inside a land hex are treated as sea floor
RELIEF_TABLE = [
    {"id": FLAT, "name": "Llano", "name_en": "Flat", "rule": "Desvío estándar de la altura dentro del hexágono menor que 85 m.",
     "rule_en": "Elevation standard deviation inside the hex under 85 m."},
    {"id": HILLS, "name": "Colinas", "name_en": "Hills", "rule": "Desvío estándar de la altura ≥ 85 m.", "rule_en": "Elevation standard deviation ≥ 85 m."},
    {"id": MOUNTAINS, "name": "Montañas", "name_en": "Mountains", "rule": "Desvío estándar de la altura ≥ 260 m, o altura media ≥ 2.300 m.",
     "rule_en": "Elevation standard deviation ≥ 260 m, or mean elevation ≥ 2,300 m."},
    {"id": PEAKS, "name": "Cumbres", "name_en": "Peaks", "rule": "Altura media ≥ 2.700 m (alta montaña).", "rule_en": "Mean elevation ≥ 2,700 m (alpine)."},
]
RELIEF_NOTE = (
    "Sale de las muestras de ETOPO1 (cada ~9 km, unas 20 por hexágono) con altura ≥ −100 m, para que las bahías y el fondo del mar no cuenten; "
    "si ninguna califica se usan todas. Los hexágonos de agua son siempre llanos."
)
RELIEF_NOTE_EN = (
    "From ETOPO1 samples (~9 km apart, about 20 per hex) with altitude ≥ −100 m, so bays and sea floor don't "
    "count; all samples are used if none qualify. Water hexes are always flat."
)

URBAN_MIN_PCT = 30
# id, key, name, colour, NLCD codes, rule. Ids are fixed by docs/DATA_CONTRACTS.md.
COVER = [
    (1, "forest_deciduous", "Bosque caducifolio", "#4f7a35", [], "Reservado: la capa de vegetación del IGN no separa caducifolios."),
    (2, "forest_evergreen", "Bosque", "#2f5a3a", [], "Polígono de vegetación arbórea del IGN, al norte de 28°S o al oeste de 68°O."),
    (3, "forest_mixed", "Bosque mixto", "#43703f", [], "Polígono de vegetación arbórea del IGN en el resto del país."),
    (4, "scrub", "Monte y estepa", "#c9b07a", [], "Sin capa equivalente en esta versión."),
    (5, "grassland", "Pastizal", "#a9b35a", [], "Sin capa equivalente en esta versión."),
    (6, "pasture", "Pasturas", "#8fb04e", [], "Sin capa equivalente en esta versión."),
    (7, "cropland", "Cultivo", "#c2b84e", [], "El polígono de terreno para cultivo del IGN es la clase mayoritaria de las muestras."),
    (8, "wetland", "Humedal", "#4f8a6e", [], "Sin capa equivalente en esta versión."),
    (9, "urban", "Urbano", "#8a8378", [], f"Al menos el {URBAN_MIN_PCT}% de las muestras cae en un área urbana de Natural Earth."),
    (10, "barren", "Suelo desnudo", "#bfae95", [], "Sin capa equivalente en esta versión."),
    (11, "ice", "Hielo y nieve", "#e8eef2", [], "La muestra más alta de ETOPO1 llega a 4.500 m, o a 1.800 m al sur de 46°S (hielos patagónicos)."),
]
COVER_EN = {
    1: ("Deciduous forest", "Reserved: the IGN vegetation layer does not separate deciduous trees."),
    2: ("Forest", "IGN tree-cover polygon, north of 28°S or west of 68°W."),
    3: ("Mixed forest", "IGN tree-cover polygon in the rest of the country."),
    4: ("Scrub and steppe", "No equivalent layer in this version."),
    5: ("Grassland", "No equivalent layer in this version."),
    6: ("Pasture", "No equivalent layer in this version."),
    7: ("Cropland", "The IGN cropland polygon is the majority class of the samples."),
    8: ("Wetland", "No equivalent layer in this version."),
    9: ("Urban", f"At least {URBAN_MIN_PCT}% of the samples fall in a Natural Earth urban area."),
    10: ("Bare ground", "No equivalent layer in this version."),
    11: ("Ice and snow", "The highest ETOPO1 sample reaches 4,500 m, or 1,800 m south of 46°S (Patagonian ice fields)."),
}
COVER_NOTE = (
    "No hay un raster nacional de cobertura del suelo en abierto que esta versión haya podido bajar sin clave. "
    "La cobertura sale de los polígonos del IGN (cultivo y vegetación arbórea) y de las áreas urbanas de Natural Earth, "
    "muestreados cada 8 km dentro del hexágono. Donde no hay polígono, la clase queda en 0 (desconocida) y el dibujo "
    "usa solo el relieve. El hielo es una regla de altura de ETOPO1, no un inventario de glaciares."
)
COVER_NOTE_EN = (
    "No open national land-cover raster could be downloaded without a key for this version. Cover comes from IGN polygons "
    "(cropland and tree cover) and Natural Earth urban areas, sampled every 8 km inside the hex. Where there is no polygon the class is 0 "
    "(unknown) and the drawing uses relief only. Ice is an ETOPO1 altitude rule, not a glacier inventory."
)
# Groups competing for the dominant cover (urban is decided by its threshold first).
GROUPS = {
    "forest": (41, 42, 43), "scrub": (52,), "grassland": (71, 21), "pasture": (81,), "cropland": (82,),
    "wetland": (90, 95), "barren": (31,), "ice": (12,),
}
FOREST_ID = {41: 1, 42: 2, 43: 3}
GROUP_ID = {"scrub": 4, "grassland": 5, "pasture": 6, "cropland": 7, "wetland": 8, "barren": 10, "ice": 11}
URBAN_ID = 9
PCT = {
    "forest": (41, 42, 43), "crop": (82,), "pasture": (81,), "grass": (71, 21), "shrub": (52,),
    "wetland": (90, 95), "developed": (22, 23, 24),
}
NLCD_STEP_KM = 2.0


def classify_relief(mean: float, std: float) -> int:
    if mean >= 2700:
        return PEAKS
    if std >= 260 or mean >= 2300:
        return MOUNTAINS
    if std >= 85:
        return HILLS
    return FLAT


def is_valley_floor(samples: list) -> bool:
    """True when the lower 60% of a hex's land samples is flat lowland (within 60 m, under 400 m): the hex is mostly
    valley floor even if a range at its edge makes the whole hex's spread look hilly or mountainous."""
    if len(samples) < 6:
        return False
    v = sorted(samples)
    lo = v[: max(3, int(len(v) * 0.6))]
    return lo[-1] < 400 and lo[-1] - lo[0] < 60


def dominant_cover(counts: Counter, land: int) -> int:
    """Cover id for a hex from its NLCD class counts (land = points that are not water or no-data)."""
    if not land:
        return 0
    if round(100 * sum(counts[c] for c in (22, 23, 24)) / land) >= URBAN_MIN_PCT:  # same rounding as pct.developed
        return URBAN_ID
    best, best_n = None, 0
    for g, codes in GROUPS.items():  # dict order breaks ties
        n = sum(counts[c] for c in codes)
        if n > best_n:
            best, best_n = g, n
    if best is None:
        return 0  # only developed land below the urban threshold
    if best == "forest":
        return FOREST_ID[max((41, 42, 43), key=lambda c: counts[c])]
    return GROUP_ID[best]


def simplify(points: list[tuple[float, float]], min_km: float) -> list[tuple[float, float]]:
    out = [points[0]]
    for p in points[1:-1]:
        if math.dist(p, out[-1]) >= min_km:
            out.append(p)
    out.append(points[-1])
    return out


def clip_segment(p, q, w, h):
    """Liang–Barsky: the part of segment p→q inside [0,w]×[0,h], or None."""
    (x0, y0), (x1, y1) = p, q
    dx, dy = x1 - x0, y1 - y0
    t0, t1 = 0.0, 1.0
    for pk, qk in ((-dx, x0), (dx, w - x0), (-dy, y0), (dy, h - y0)):
        if pk == 0:
            if qk < 0:
                return None
            continue
        t = qk / pk
        if pk < 0:
            t0 = max(t0, t)
        else:
            t1 = min(t1, t)
        if t0 > t1:
            return None
    return (x0 + t0 * dx, y0 + t0 * dy), (x0 + t1 * dx, y0 + t1 * dy)


def clip_polyline(pts, w, h) -> list[list[tuple[float, float]]]:
    """Split a polyline into the pieces that lie inside the map rectangle."""
    pieces, cur = [], []
    for p, q in zip(pts, pts[1:]):
        seg = clip_segment(p, q, w, h)
        if seg is None:
            if len(cur) >= 2:
                pieces.append(cur)
            cur = []
            continue
        a, b = seg
        if cur and math.dist(cur[-1], a) < 1e-9:
            cur.append(b)
        else:
            if len(cur) >= 2:
                pieces.append(cur)
            cur = [a, b]
        if b != q:  # left the map inside this segment
            pieces.append(cur)
            cur = []
    if len(cur) >= 2:
        pieces.append(cur)
    return pieces


def land_runs(pts, is_land, step: float = 2.0) -> list[list[tuple[float, float]]]:
    """Split a projected polyline (densified every `step` km) into the runs whose points satisfy is_land."""
    runs, cur = [], []
    for k, (p, q) in enumerate(zip(pts, pts[1:])):
        n = max(1, math.ceil(math.dist(p, q) / step))
        for j in range(0 if k == 0 else 1, n + 1):
            t = j / n
            pt = (p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]))
            if is_land(pt):
                cur.append(pt)
            else:
                if len(cur) >= 2:
                    runs.append(cur)
                cur = []
    if len(cur) >= 2:
        runs.append(cur)
    return runs


def join_lines(lines: list[list[tuple[float, float]]], tol: float = 0.5) -> list[list[tuple[float, float]]]:
    """Greedily join polylines whose ends meet (within `tol` km), reversing pieces as needed."""
    lines = [list(l) for l in lines]
    joined = True
    while joined:
        joined = False
        for a in range(len(lines)):
            for b in range(len(lines)):
                if a == b or not lines[a] or not lines[b]:
                    continue
                la, lb = lines[a], lines[b]
                for la2, lb2 in ((la, lb), (la, lb[::-1]), (la[::-1], lb), (la[::-1], lb[::-1])):
                    if math.dist(la2[-1], lb2[0]) <= tol:
                        lines[a] = la2 + lb2[1:]
                        lines[b] = []
                        joined = True
                        break
        lines = [l for l in lines if l]
    return lines


def hex_lattice(radius: float, step: float) -> list[tuple[float, float]]:
    """Offsets of a square lattice (spacing `step`) that fall inside a pointy-top hex."""
    half_w = SQRT3 / 2 * radius
    n = int(radius // step) + 1
    out = []
    for iy in range(-n, n + 1):
        for ix in range(-n, n + 1):
            x, y = (ix + 0.5) * step, (iy + 0.5) * step
            if abs(x) <= half_w and abs(y) <= radius - abs(x) / SQRT3:
                out.append((x, y))
    return out


def majority(values: list, centre) -> object:
    """Most common value; ties go to `centre` if it is among the tied, else to the first seen."""
    counts = Counter(values)
    top = max(counts.values())
    tied = [v for v in counts if counts[v] == top]
    return centre if centre in tied else tied[0]


def build() -> None:
    bounds = load_interim("ign_boundaries")
    ne = load_interim("natural_earth")
    etopo = load_interim("etopo")

    states = sorted(bounds["states"], key=lambda s: s["name"])
    counties = sorted(bounds["counties"], key=lambda c: c["geoid"])

    # Projection: fit the lower-48 with a margin.
    probe = MapProjection(0, 0, 0)
    xs, ys = [], []
    for s in states:
        for ring in s["rings"]:
            for lon, lat in ring:
                x, y = probe._albers(lon, lat)
                xs.append(x)
                ys.append(y)
    proj = MapProjection(min(xs), max(ys), MARGIN_KM)
    width = max(xs) - min(xs) + 2 * MARGIN_KM
    height = max(ys) - min(ys) + 2 * MARGIN_KM
    grid = HexGrid.covering(width, height, HEX_RADIUS_KM)
    print(f"    grid {grid.cols}×{grid.rows} = {grid.size} hexes of {HEX_RADIUS_KM:g} km")

    def shape(rings):
        return Shape([[proj(lon, lat) for lon, lat in r] for r in rings])

    state_idx = ShapeIndex([shape(s["rings"]) for s in states])
    county_idx = ShapeIndex([shape(c["rings"]) for c in counties], cell_km=60)
    foreign_idx = ShapeIndex([shape(c["rings"]) for c in ne["countries"]], cell_km=200)
    lake_idx = ShapeIndex([shape(l["rings"]) for l in ne["lakes"]])

    # --- elevation statistics per hex (land samples and all samples) -----------------------------
    stats_all = [[0, 0.0, 0.0] for _ in range(grid.size)]
    stats_land = [[0, 0.0, 0.0] for _ in range(grid.size)]
    samples_land = [[] for _ in range(grid.size)]  # land altitudes, for the peak height and the valley-floor test
    below_sea = [0] * grid.size  # ETOPO samples below 0 m ...
    below_sum = [0.0] * grid.size  # ... and their altitude sum
    for lat, lon, alt in zip(etopo["lat"], etopo["lon"], etopo["alt"]):
        i = grid.cell_at(*proj(lon, lat))
        if i < 0:
            continue
        if alt < 0:
            below_sea[i] += 1
            below_sum[i] += alt
        for st in (stats_all[i], stats_land[i]) if alt >= LAND_MIN_ALT_M else (stats_all[i],):
            st[0] += 1
            st[1] += alt
            st[2] += alt * alt
        if alt >= LAND_MIN_ALT_M:
            samples_land[i].append(alt)

    def sea_share(i):
        return below_sea[i] / stats_all[i][0] if stats_all[i][0] else 0.0

    def mean_std(st):
        n, s1, s2 = st
        if not n:
            return None, None
        m = s1 / n
        return m, math.sqrt(max(0.0, s2 / n - m * m))

    # --- ownership: majority of 7 sample points --------------------------------------------------
    # The centre plus six points 60% of the way to each corner. Each point is lake, a state, foreign
    # land or other water; the majority decides (the centre breaks ties). All seven also give an
    # area-weighted county mix for lenses.
    offsets = [(0.0, 0.0)] + [
        (0.6 * HEX_RADIUS_KM * math.cos(math.radians(60 * k - 30)), 0.6 * HEX_RADIUS_KM * math.sin(math.radians(60 * k - 30)))
        for k in range(6)
    ]
    owner = [WATER] * grid.size
    water = [OCEAN] * grid.size
    for i in range(grid.size):
        cx, cy = grid.center(*grid.col_row(i))
        kinds = []
        for dx, dy in offsets:
            x, y = cx + dx, cy + dy
            if lake_idx.locate(x, y) >= 0:
                kinds.append("lake")
            elif (s := state_idx.locate(x, y)) >= 0:
                kinds.append(s)
            elif foreign_idx.locate(x, y) >= 0:
                kinds.append(FOREIGN)
            else:
                kinds.append("sea")
        land = [k for k in kinds if not isinstance(k, str)]
        m_all, _ = mean_std(stats_all[i])
        # Tidal bays (Chesapeake, Mobile, Biscayne, Puget Sound) are narrower than half a hex; keep them
        # water when the centre is sea and the hex is mostly at or below sea level in ETOPO1.
        tidal = kinds[0] == "sea" and m_all is not None and (m_all <= 0 or sea_share(i) >= TIDAL_SEA_SHARE)
        if len(land) * 2 > len(kinds) and not tidal:
            us = [k for k in land if k >= 0]
            n_foreign = len(land) - len(us)
            if len(us) > n_foreign or (len(us) == n_foreign and kinds[0] != FOREIGN):
                owner[i] = majority(us, kinds[0])
            else:
                owner[i] = FOREIGN
            water[i] = LAND
        else:
            wet = [k for k in kinds if isinstance(k, str)]
            # Points in neither the lake nor the land outlines are usually sea, but next to a lake they are
            # mostly gaps between the two datasets' shorelines, so a lake hex needs only to be above sea level.
            above_sea = m_all is not None and m_all > 0
            lakeish = "lake" in wet and (above_sea or majority(wet, kinds[0] if kinds[0] in wet else "lake") == "lake")
            water[i] = LAKE if lakeish else OCEAN

    # Sliver fix: Census (1:20M) and Natural Earth (1:50m) outlines don't meet exactly, leaving water hexes
    # on land along the 49th parallel and the Rio Grande. A non-lake water hex whose ETOPO mean is above sea
    # level becomes land if at least 4 of its neighbours are land, or if it touches both US and foreign land.
    # It takes its land neighbours' majority owner.
    slivers = []
    for i in range(grid.size):
        if water[i] != OCEAN:
            continue
        m, _ = mean_std(stats_all[i])
        land_nb = [owner[j] for j in grid.neighbours(i) if water[j] == LAND]
        border = FOREIGN in land_nb and any(o >= 0 for o in land_nb)
        if m is not None and m > 0 and sea_share(i) < TIDAL_SEA_SHARE and (len(land_nb) >= 4 or border):
            slivers.append((i, Counter(land_nb).most_common(1)[0][0]))
    for i, o in slivers:
        owner[i], water[i] = o, LAND
    print(f"    {len(slivers)} sliver water hexes turned into land: {[i for i, _ in slivers]}")

    # --- counties for US cells -------------------------------------------------------------------
    county = [-1] * grid.size
    county_samples: list[list[int]] = [[] for _ in range(grid.size)]
    for i in range(grid.size):
        if owner[i] >= 0:
            cx, cy = grid.center(*grid.col_row(i))
            county_samples[i] = [county_idx.locate(cx + dx, cy + dy) for dx, dy in offsets]
    # Hexes whose seven points all miss the county polygons (e.g. reclaimed slivers) borrow the most
    # common county of their same-state neighbours for the centre sample.
    borrowed = 0
    for i in range(grid.size):
        smp = county_samples[i]
        if smp and max(smp) < 0:
            nb = [k for j in grid.neighbours(i) if owner[j] == owner[i] for k in county_samples[j] if k >= 0]
            if nb:
                smp[0] = Counter(nb).most_common(1)[0][0]
                borrowed += 1
    # The hex's county must lie in its owner state (majority ownership can differ from the centre point):
    # the centre if it does, else the most common in-state sample, else any sample. county_samples keep
    # every point, so lenses still area-weight across state lines.
    county_state = [c["state_fips"] for c in counties]
    off_state = 0
    for i, smp in enumerate(county_samples):
        valid = [k for k in smp if k >= 0]
        if not valid:
            continue
        same = [k for k in valid if county_state[k] == states[owner[i]]["fips"]]
        pool = same or valid
        county[i] = smp[0] if smp[0] in pool else Counter(pool).most_common(1)[0][0]
        off_state += not same
    print(f"    {borrowed} hexes borrowed a neighbour's department; {off_state} have no department in their own province")

    # A jurisdiction smaller than a hex (CABA) can lose every sample to the river or to
    # the neighbouring province. Pin it to the hex under its centroid so it stays on the map.
    owned = {o for o in owner if o >= 0}
    for si, state in enumerate(states):
        if si in owned:
            continue
        sx = sy = n = 0
        for ring in state["rings"]:
            for lon, lat in ring:
                x, y = proj(lon, lat)
                sx += x
                sy += y
                n += 1
        if not n:
            continue
        cell = grid.cell_at(sx / n, sy / n)
        if cell < 0:
            continue
        owner[cell] = si
        water[cell] = LAND
        same = [k for k, c in enumerate(counties) if c["state_fips"] == state["fips"]]
        county[cell] = same[0] if same else county[cell]
        print(f"    pinned {state['name']} to hex {cell}")

    # --- elevation, water depth classes and relief -------------------------------------------------
    elev = [0] * grid.size
    relief = [FLAT] * grid.size
    elev_max = [0] * grid.size  # highest land sample (m): snow on high ranges whose mean is held down by valleys
    valley_floor = 0
    no_elev = 0
    for i in range(grid.size):
        if water[i] == LAND:
            m, sd = mean_std(stats_land[i])
            if m is None:
                m, sd = mean_std(stats_all[i])
                m = None if m is None else max(m, 0.0)
            if m is None:
                no_elev += 1
                continue  # elev 0, flat
            elev[i] = round(m)
            relief[i] = classify_relief(max(m, 0.0), sd)
            if relief[i] in (HILLS, MOUNTAINS) and is_valley_floor(samples_land[i]):
                relief[i] -= 1  # mostly flat lowland with a range at one edge (the Central Valley's rim)
                valley_floor += 1
            if samples_land[i]:
                elev_max[i] = max(0, round(max(samples_land[i])))
        else:
            m, _ = mean_std(stats_all[i])
            if m is None:
                no_elev += 1
                elev[i] = -4000  # outside the elevation window: assume deep ocean
            elif water[i] != LAKE and below_sea[i]:
                elev[i] = round(below_sum[i] / below_sea[i])  # sea: mean depth of the samples under water
            else:
                elev[i] = min(round(m), 0)
            if water[i] == OCEAN:
                near_land = any(water[j] == LAND for j in grid.neighbours(i))
                water[i] = COAST if near_land or elev[i] > COAST_DEPTH_M else OCEAN
    print(f"    {no_elev} hexes without elevation samples; {valley_floor} valley-floor hexes eased one relief class")

    # --- land cover from IGN polygons + Natural Earth urban areas --------------------------------
    # Not a full raster: a sample that hits no polygon stays "unknown" (cover 0). Ice is an
    # elevation rule on top (Andes above 4,500 m, or the southern ice fields).
    landcover = load_interim("ign_land")
    lattice = hex_lattice(HEX_RADIUS_KM, 8.0)

    def index_rings(rings, cell_km=80):
        shapes = []
        for ring in rings:
            if len(ring) < 3:
                continue
            shapes.append(Shape([[proj(lon, lat) for lon, lat in ring]]))
        return ShapeIndex(shapes, cell_km=cell_km)

    urban_idx = index_rings(ne.get("urban") or [], 40)
    crop_idx = index_rings(landcover["crop"], 60)
    forest_idx = index_rings(landcover["forest"], 60)
    cover = [0] * grid.size
    pct = {k: [0] * grid.size for k in PCT}
    no_cover = 0
    for i in range(grid.size):
        if owner[i] < 0:
            continue
        cx, cy = grid.center(*grid.col_row(i))
        counts: Counter = Counter()
        for ox, oy in lattice:
            x, y = cx + ox, cy + oy
            if urban_idx.locate(x, y) >= 0:
                counts["urban"] += 1
            elif crop_idx.locate(x, y) >= 0:
                counts["crop"] += 1
            elif forest_idx.locate(x, y) >= 0:
                counts["forest"] += 1
            else:
                counts["none"] += 1
        land = sum(counts[k] for k in ("urban", "crop", "forest"))
        if not land:
            no_cover += 1
            continue
        total = land + counts["none"]
        pct["developed"][i] = round(100 * counts["urban"] / total)
        pct["crop"][i] = round(100 * counts["crop"] / total)
        pct["forest"][i] = round(100 * counts["forest"] / total)
        if pct["developed"][i] >= URBAN_MIN_PCT:
            cover[i] = URBAN_ID
        elif counts["crop"] >= counts["forest"] and counts["crop"]:
            cover[i] = 7
        elif counts["forest"]:
            # The IGN tree layer does not split deciduous and evergreen. The yungas and the
            # NE subtropical forest are mapped as evergreen; the rest as mixed.
            lon, lat = proj.inverse(cx, cy)
            cover[i] = 2 if lat > -28 or lon < -68 else 3
        if samples_land[i] and max(samples_land[i]) >= 4500:
            cover[i] = 11
        elif samples_land[i] and max(samples_land[i]) >= 1800 and proj.inverse(cx, cy)[1] < -46:
            cover[i] = 11
    print(f"    {len(lattice)} land-cover samples per hex; {no_cover} Argentine hexes with no IGN/urban polygon")

    # --- rivers ----------------------------------------------------------------------------------
    # Lake centerlines are kept only where they cross land hexes (reservoirs narrower than half a hex,
    # e.g. Lake Sakakawea or Lake Mead), so rivers don't stop in the middle of land; over water hexes they go.
    def on_land(pt):
        c = grid.cell_at(*pt)
        return c >= 0 and water[c] == LAND

    by_river: dict[tuple, list] = {}
    for r in ne["rivers"]:
        if r["rank"] > 8:
            continue
        line = [proj(lon, lat) for lon, lat in r["line"]]
        if (r.get("featurecla") or "").startswith("Lake Centerline"):
            parts = [run for p in clip_polyline(line, width, height) for run in land_runs(p, on_land)]
        else:
            parts = clip_polyline(line, width, height)
        by_river.setdefault((r["name"], r["rank"]), []).extend(parts)
    rivers = []
    for (name, rank), parts in by_river.items():
        for piece in join_lines(parts):
            if sum(math.dist(a, b) for a, b in zip(piece, piece[1:])) < 1.0:
                continue  # a corner clipped down to nothing
            pts = simplify(piece, 4.0)
            if len(pts) >= 2:
                rivers.append({"name": name, "rank": rank, "pts": [round(v, 1) for p in pts for v in p]})

    cover_table = [{"id": 0, "key": "none", "name": "Sin clase", "name_en": "None", "rule": "Agua, tierra extranjera o sin polígono de cobertura.",
                    "rule_en": "Water, foreign land, or no cover polygon."}] + [
        {"id": cid, "key": key, "name": name, "name_en": COVER_EN[cid][0], "color": color, "nlcd": codes, "rule": rule, "rule_en": COVER_EN[cid][1]}
        for cid, key, name, color, codes, rule in COVER
    ]
    tables = {
        "water": WATER_TABLE,
        "relief": RELIEF_TABLE,
        "cover": cover_table,
        "notes": {"water": WATER_NOTE, "relief": RELIEF_NOTE, "cover": COVER_NOTE},
        "notes_en": {"water": WATER_NOTE_EN, "relief": RELIEF_NOTE_EN, "cover": COVER_NOTE_EN},
    }
    states_out = [{"fips": s["fips"], "abbr": s["abbr"], "name": s["name"]} for s in states]
    write_web(
        "world.json",
        {
            "version": 2,
            "grid": grid.to_dict(),
            "width": round(width, 1),
            "height": round(height, 1),
            "margin": MARGIN_KM,
            "owner": owner,
            "county": county,
            "elev": elev,
            "elev_max": elev_max,
            "water": water,
            "relief": relief,
            "cover": cover,
            "pct": pct,
            "tables": tables,
            "states": states_out,
            "counties": [{"geoid": c["geoid"], "name": c["name"]} for c in counties],
            "rivers": rivers,
        },
    )
    save_interim(
        "_world",
        {
            "grid": grid.to_dict(),
            "projection": proj.to_dict(),
            "owner": owner,
            "county": county,
            "county_samples": county_samples,
            "states": [s["fips"] for s in states],
            "counties": [c["geoid"] for c in counties],
            "water": water,
            "cover": cover,
            "pct": pct,
        },
    )
