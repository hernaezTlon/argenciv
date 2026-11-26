"""Provinces, departments, cities, the nation and the lenses, from the census and the hex map.

"States" in the file format are provinces (and CABA). "Counties" are departments,
partidos and comunas. City ids are 5-digit strings because that is what the
original contract requires.
"""

from __future__ import annotations

import math
import unicodedata
from collections import Counter, defaultdict

from ..core.geo import MapProjection
from ..core.hexgrid import HexGrid
from ..core.store import load_interim, load_interim_payload, write_web
from . import coyuntura as coy

REQUIRES = ["_world", "ign_boundaries", "indec_census", "ign_infra", "indec_pbi", "cepal_vab", "indec_eph", "indec_emae", "oede_sipa", "terceros", "indec_pobreza", "zonaprop"]
PRODUCES = ["cities.json", "states.json", "nation.json", "counties.json", "lenses.json"]

HEX_AREA = 1.5 * math.sqrt(3) * 25.0 ** 2
GROWTH_MAX = 1.0
CITY_POP = 30_000

# Department name (folded) of each province's capital. CABA is the national capital, not a department.
CAPITAL_DEPT = {
    "06": "la plata", "10": "capital", "14": "capital", "18": "capital", "22": "san fernando",
    "26": "rawson", "30": "parana", "34": "formosa", "38": "dr. manuel belgrano", "42": "capital",
    "46": "capital", "50": "capital", "54": "capital", "58": "confluencia", "62": "adolfo alsina",
    "66": "capital", "70": "capital", "74": "juan martin de pueyrredon", "78": "guer aike",
    "82": "la capital", "86": "capital", "90": "capital", "94": "ushuaia",
}

JOB_KEYS = [
    "agriculture", "manufacturing", "construction", "commerce", "transport", "hospitality",
    "finance", "utilities", "public_admin", "edu_salud", "edu_salud_priv", "other_services",
]
P33 = {
    "5": "agriculture", "4": "manufacturing", "6": "construction", "3": "commerce",
    "7": "transport", "8": "hospitality", "9": "finance", "10": "utilities",
    "2": "public_admin", "12": "edu_salud", "1": "edu_salud_priv", "11": "other_services",
}
INDUSTRY_LABELS_EN = {
    "agriculture": "Agriculture, livestock, hunting, forestry and fishing",
    "manufacturing": "Manufacturing",
    "construction": "Construction",
    "commerce": "Retail and wholesale",
    "transport": "Transport and storage",
    "hospitality": "Hotels and restaurants",
    "finance": "Banking, insurance and real estate",
    "utilities": "Electricity, gas and water",
    "public_admin": "Public administration",
    "edu_salud": "Education or health (public or private not stated)",
    "edu_salud_priv": "Private education or health",
    "other_services": "Other services",
}
INDUSTRY_LABELS = {
    "agriculture": "Agropecuaria, ganadería, caza, silvicultura y pesca",
    "manufacturing": "Industria",
    "construction": "Construcción",
    "commerce": "Comercio",
    "transport": "Transporte y almacenamiento",
    "hospitality": "Hoteles y restaurantes",
    "finance": "Bancos, seguros e inmobiliarias",
    "utilities": "Electricidad, gas y agua",
    "public_admin": "Administración pública",
    "edu_salud": "Educación o salud (sin distinguir pública o privada)",
    "edu_salud_priv": "Educación o salud privada",
    "other_services": "Otros servicios",
}
YIELD_SPEC = [
    ("food", "y-food", "🌾", "Alimento", "#7fbf3f", "workers", ["agriculture"],
     "Personas ocupadas en la rama agropecuaria (Censo 2022, pregunta P33), contadas donde viven."),
    ("production", "y-production", "⚙️", "Producción", "#d9823b", "workers", ["manufacturing", "construction"],
     "Personas ocupadas en industria y construcción (Censo 2022, P33), contadas donde viven."),
    ("gold", "y-gold", "💰", "Oro", "#f2c94c", "ars", [],
     "Producto interno bruto de 2024 en pesos corrientes (INDEC, suma de los cuatro trimestres). "
     "Solo el total nacional: no hay un producto bruto geográfico provincial en la serie usada."),
    ("science", "y-science", "🔬", "Ciencia", "#4fa3e0", "workers", ["edu_salud", "edu_salud_priv"],
     "Personas ocupadas en educación o salud (Censo 2022, P33). El censo público no separa ciencia y tecnología; "
     "esta cifra es el equivalente más cercano y está contada de más respecto de un campus."),
    ("culture", "y-culture", "🎭", "Cultura", "#b07ce0", "workers", ["hospitality"],
     "Personas ocupadas en hoteles y restaurantes (Censo 2022, P33). No es el sector cultural puro: "
     "el cuestionario no trae artes por separado."),
]

YIELD_EN = {
    "food": ("Food", "People employed in agriculture (2022 Census, question P33), counted where they live."),
    "production": ("Production", "People employed in manufacturing and construction (2022 Census, P33), counted where they live."),
    "gold": ("Gold", "Gross domestic product of 2024 in current pesos (INDEC, sum of the four quarters). National total only: the series "
             "used has no provincial gross geographic product."),
    "science": ("Science", "People employed in education or health (2022 Census, P33). The public census does not separate science and "
                "technology; this is the closest equivalent and overcounts compared with a campus."),
    "culture": ("Culture", "People employed in hotels and restaurants (2022 Census, P33). It is not the cultural sector proper: the "
                "questionnaire has no separate arts category."),
}

RAMP = ["#f7f4e8", "#e4d39a", "#d39a55", "#b85a3d", "#7a2430", "#3b1020"]
RAMP_GOOD = ["#f4f7ef", "#d5e6b8", "#8fbf6a", "#3e8c4a", "#1c5c38", "#0c3320"]


def fold(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    return " ".join(s.lower().split())


def jobs_of(industry: dict | None) -> dict:
    if not industry:
        return {k: None for k in JOB_KEYS}
    out = {k: 0 for k in JOB_KEYS}
    for code, n in industry.items():
        key = P33.get(str(code))
        if key:
            out[key] += int(n)
    return out


def yields_of(jobs: dict, gold=None) -> dict:
    out = {}
    for key, _icon, _em, _lab, _col, _unit, industries, _desc in YIELD_SPEC:
        if key == "gold":
            out[key] = gold
            continue
        if all(jobs.get(i) is None for i in industries):
            out[key] = None
        else:
            out[key] = sum(jobs.get(i) or 0 for i in industries)
    return out


def rate(num, den):
    if not den:
        return None
    return round(num / den, 4)


def condact_rate(row):
    c = row.get("condact") or {}
    emp, un = int(c.get("1") or 0), int(c.get("2") or 0)
    return emp, rate(un, emp + un)


def bachelors(row):
    edu = row.get("edu") or {}
    total = sum(int(v) for v in edu.values())
    top = sum(int(edu.get(k) or 0) for k in ("13", "14", "15"))
    return rate(top, total)


def elders(row):
    age = row.get("age") or {}
    total = sum(int(v) for v in age.values())
    return rate(int(age.get("3") or 0), total)


def growth(a, b):
    if not a or not b:
        return None
    g = b / a - 1
    if abs(g) > GROWTH_MAX:
        return None
    return round(g, 4)


def rank_map(items, value):
    """{item: rank or None}. 1 = highest. Ties keep a total order but equal values are allowed."""
    present = [(it, value(it)) for it in items]
    ranked = sorted((it for it, v in present if v is not None), key=lambda it: (-value(it), str(getattr(it, "id", it))))
    # items are dicts
    ranked = sorted((it for it, v in present if v is not None), key=lambda it: (-(value(it) or 0), str(it.get("id") or it.get("fips") or "")))
    out = {id(it): None for it, _ in present}
    order = {}
    for n, it in enumerate(ranked, 1):
        order[id(it)] = n
    return order


def apply_ranks(rows, specs):
    """specs: list of (rank_key, getter). Mutates row['ranks']."""
    for row in rows:
        row["ranks"] = {}
    for key, getter in specs:
        order = {}
        present = [(row, getter(row)) for row in rows if getter(row) is not None]
        present.sort(key=lambda t: (-t[1], str(t[0].get("id") or t[0].get("fips"))))
        for n, (row, _) in enumerate(present, 1):
            order[id(row)] = n
        for row in rows:
            row["ranks"][key] = order.get(id(row))


def econ(pop, employed, unemp, jobs, gold=None, growth_v=None, years=None):
    return {
        "population": pop,
        "employed": employed,
        "yields": yields_of(jobs, gold),
        "jobs": jobs,
        "unemployment": unemp,
        "gdp": gold,
        "gdp_year": 2024 if gold is not None else None,
        "growth": growth_v,
        "growth_years": years,
    }


# --- economy: CEPAL provincial VAB (constant 2004 pesos) and EPH income ----------------------------------------
# Per person: VAB of the census year ÷ Censo 2022 population, so numerator and denominator are the same year.
PBG_PC_YEAR = 2022
# Real growth: average annual rate over the last ten years of the CEPAL series (the last two are preliminary).
PBG_GROWTH_SPAN = 10

# Departments (folded name, by province code) that make up each EPH aglomerado, for city panels.
# Only the departments that hold the agglomerate; a city outside these shows "sin dato".
GBA_PARTIDOS = [
    "almirante brown", "avellaneda", "berazategui", "esteban echeverria", "ezeiza", "florencio varela",
    "general san martin", "hurlingham", "ituzaingo", "jose c. paz", "la matanza", "lanus", "lomas de zamora",
    "malvinas argentinas", "merlo", "moreno", "moron", "quilmes", "san fernando", "san isidro", "san miguel",
    "tigre", "tres de febrero", "vicente lopez",
]
AGLO_DEPTS = {
    2: [("06", "la plata"), ("06", "berisso"), ("06", "ensenada")],
    3: [("06", "bahia blanca")],
    4: [("82", "rosario")],
    5: [("82", "la capital")],
    6: [("30", "parana")],
    7: [("54", "capital")],
    8: [("22", "san fernando")],
    9: [("26", "escalante")],
    10: [("50", d) for d in ("capital", "godoy cruz", "guaymallen", "las heras", "lujan de cuyo", "maipu")],
    12: [("18", "capital")],
    13: [("14", "capital")],
    14: [("30", "concordia")],
    15: [("34", "formosa")],
    17: [("58", "confluencia")],
    18: [("86", "capital"), ("86", "banda")],
    19: [("38", "dr. manuel belgrano"), ("38", "palpala")],
    20: [("78", "guer aike")],
    22: [("10", "capital"), ("10", "valle viejo"), ("10", "fray mamerto esquiu")],
    23: [("66", "capital")],
    25: [("46", "capital")],
    26: [("74", "juan martin de pueyrredon")],
    27: [("70", d) for d in ("capital", "rawson", "rivadavia", "chimbas", "santa lucia")],
    29: [("90", d) for d in ("capital", "yerba buena", "tafi viejo", "cruz alta", "lules")],
    30: [("42", "capital"), ("42", "toay")],
    31: [("94", "ushuaia"), ("94", "rio grande")],
    33: [("06", d) for d in GBA_PARTIDOS],
    34: [("06", "general pueyrredon")],
    36: [("14", "rio cuarto")],
    38: [("06", "san nicolas"), ("82", "constitucion")],
    91: [("26", "rawson")],
    93: [("62", "adolfo alsina"), ("06", "patagones")],
}


def vab_econ(vab, code, pop):
    """{pbg_* fields} for one province (or the nation when code is None) from the CEPAL interim."""
    years = vab["years"]
    series = vab["provinces"].get(code) if code else {
        y: sum(v[y] for v in vab["provinces"].values()) for y in map(str, years)}
    last = years[-1]
    first = last - PBG_GROWTH_SPAN
    out = {"pbg": None, "pbg_pc": None, "pbg_pc_year": None, "pbg_growth": None, "pbg_growth_total": None,
           "pbg_growth_years": None}
    if not series:
        return out
    v_pc = series.get(str(PBG_PC_YEAR))
    if v_pc and pop:
        out.update(pbg=round(v_pc * 1e6), pbg_pc=round(v_pc * 1e6 / pop, 1), pbg_pc_year=PBG_PC_YEAR)
    a, b = series.get(str(first)), series.get(str(last))
    if a and b:
        out.update(pbg_growth=round((b / a) ** (1 / PBG_GROWTH_SPAN) - 1, 5), pbg_growth_total=round(b / a - 1, 4),
                   pbg_growth_years=[first, last])
    return out


def eph_econ(row, period, period_en=None):
    """EPH income of an aglomerado, a province (pooled aglomerados) or the nation: per-capita family income (IPCF,
    per person) and total family income (ITF, per household), weighted medians."""
    if not row:
        return {"ipcf_median": None, "ipcf_mean": None, "ipcf_period": None, "ipcf_period_en": None, "ipcf_sample": None,
                "ipcf_aglomerados": None, "itf_median": None, "itf_sample": None}
    return {"ipcf_median": row["median"], "ipcf_mean": row["mean"], "ipcf_period": period, "ipcf_period_en": period_en,
            "ipcf_sample": row["sample"],
            "ipcf_aglomerados": row.get("aglomerados") or ([row["name"]] if row.get("name") else None),
            "itf_median": row.get("household_median"), "itf_sample": row.get("households_sample")}


ZONE_EN = {"mza": "Mendoza (Greater Mendoza)", "cba": "Córdoba (city)"}
UNIT_EN = {"2 ambientes": "2-room flat (1 bedroom)", "1 dormitorio": "1-bedroom flat"}


def housing_fields(viv, geoid, itf):
    """Zonaprop asking prices for a department (CABA: 02000): price per m² (US$) and the zone's 2-room rent, plus
    rent ÷ household income when the zone has a rent for the EPH quarter (2Q 2026, May report) and the city an
    EPH household income. None where Zonaprop does not report."""
    d = viv["departments"].get(geoid)
    if not d:
        return {"m2_usd": None, "rent_2amb": None, "rent_ratio": None}
    reps = viv["reports"]
    z = viv["zones"][d["zone"]]
    r = z["rent"]
    q2 = z.get("rent_q2_2026")
    ratio = round(q2["v"] / itf, 4) if q2 and itf else None
    return {
        "m2_usd": {"v": d["m2_usd"], "month": reps[d["report"]]["month"], "url": reps[d["report"]]["url"],
                   "market": reps[d["report"]]["market"]},
        "rent_2amb": {"v": r["v"], "month": reps[r["report"]]["month"], "url": reps[r["report"]]["url"], "zone": z["name"],
                      "zone_en": ZONE_EN.get(d["zone"], z["name"]), "unit": r["unit"], "unit_en": UNIT_EN.get(r["unit"], r["unit"])},
        "rent_ratio": {"v": ratio, "rent": q2["v"], "month": reps[q2["report"]]["month"], "url": reps[q2["report"]]["url"]}
        if ratio is not None else None,
    }


def add(a, b):
    """Sum two job dicts. None + None stays None; a number plus None is the number."""
    out = {}
    for k in JOB_KEYS:
        x, y = a.get(k), b.get(k)
        if x is None and y is None:
            out[k] = None
        else:
            out[k] = (x or 0) + (y or 0)
    return out


def centroid(rings, proj):
    sx = sy = n = 0
    for ring in rings:
        for lon, lat in ring:
            x, y = proj(lon, lat)
            sx += x
            sy += y
            n += 1
    if not n:
        return None
    return sx / n, sy / n


def nearest_land(grid, owner, x, y, prefer_owner=None):
    best, bd = None, 1e18
    for i, o in enumerate(owner):
        if o < 0:
            continue
        if prefer_owner is not None and o != prefer_owner:
            continue
        cx, cy = grid.center(*grid.col_row(i))
        d = (cx - x) ** 2 + (cy - y) ** 2
        if d < bd:
            best, bd = i, d
    return best


def build() -> None:
    world = load_interim("_world")
    bounds = load_interim("ign_boundaries")
    census = load_interim("indec_census")
    infra = load_interim("ign_infra")
    pbi = load_interim("indec_pbi")
    vab = load_interim("cepal_vab")
    eph = load_interim("indec_eph")
    emae = load_interim("indec_emae")
    oede = load_interim("oede_sipa")
    terceros = load_interim("terceros")
    pob = load_interim("indec_pobreza")
    viv = load_interim("zonaprop")
    prov_wages, wage_m = coy.province_wages(oede)
    dept_rows, dept_m = coy.department_rows(oede)
    # Department geoid → EPH aglomerado code (via the folded department name).
    aglo_of_dept = {}
    by_prov_name = {(c["state_fips"], fold(c["name"])): c["geoid"] for c in bounds["counties"]}
    for code, depts_ in AGLO_DEPTS.items():
        for prov_code, dname in depts_:
            g = by_prov_name.get((prov_code, dname))
            if g is None:
                print(f"    ! EPH aglomerado {code}: department {dname!r} ({prov_code}) not found")
            else:
                aglo_of_dept[g] = str(code)
    proj = MapProjection(**world["projection"])
    grid = HexGrid(**world["grid"])
    owner, county = world["owner"], world["county"]
    geoids = world["counties"]
    fips = world["states"]
    state_index = {code: i for i, code in enumerate(fips)}
    county_index = {g: i for i, g in enumerate(geoids)}
    by_geoid = {c["geoid"]: c for c in bounds["counties"]}
    depts = census["departments"]
    provinces = census["provinces"]
    scale = census["pop_scale"]

    def dept_pop(geoid):
        row = depts.get(geoid)
        if not row:
            return None
        s = scale.get(geoid[:2])
        if not s:
            return row["pop"] or None
        return max(1, int(round(row["pop"] * s))) if row["pop"] else None

    # Health sites → department, via the hex under the point.
    health = Counter()
    for h in infra["health"]:
        x, y = proj(h["lon"], h["lat"])
        cell = grid.cell_at(x, y)
        if cell < 0 or owner[cell] < 0:
            continue
        g = geoids[county[cell]] if county[cell] >= 0 else None
        if g:
            health[g] += 1

    # Hexes of each department and each province.
    dept_cells = defaultdict(list)
    prov_cells = defaultdict(list)
    for i, o in enumerate(owner):
        if o < 0:
            continue
        prov_cells[fips[o]].append(i)
        if county[i] >= 0:
            dept_cells[geoids[county[i]]].append(i)

    # --- counties.json rows, in world order -------------------------------------------------------
    county_rows_raw = []
    for g in geoids:
        meta = by_geoid.get(g, {"name": g, "state_fips": g[:2]})
        row = depts.get(g) or {}
        pop = dept_pop(g)
        cells = dept_cells.get(g) or []
        area = round(len(cells) * HEX_AREA, 1) if cells else None
        if area is None:
            centre = centroid(meta.get("rings") or [], proj)
            area = round(HEX_AREA, 1)
        else:
            centre = None
        emp, unemp = condact_rate(row) if row else (None, None)
        jobs = jobs_of(row.get("industry"))
        abbr = next((s["abbr"] for s in bounds["states"] if s["fips"] == meta["state_fips"]), meta["state_fips"])
        land_forest = land_share(world, cells, "forest")
        county_rows_raw.append({
            "geoid": g, "name": meta["name"], "state": abbr, "state_fips": meta["state_fips"],
            "population": pop, "land_km2": area,
            "density": round(pop / area, 1) if pop and area else None,
            "unemployment": unemp, "bachelors": bachelors(row) if row else None,
            "elders": elders(row) if row else None,
            "agriculture": rate((jobs.get("agriculture") or 0), emp) if emp else None,
            "health_per_10k": round(health[g] / pop * 10000, 2) if pop and health[g] else (0 if pop is not None else None),
            "forest": land_forest, "crop": land_share(world, cells, "crop"),
            "pasture": land_share(world, cells, "pasture"), "developed": land_share(world, cells, "developed"),
            "employed": emp, "jobs": jobs, "cells": cells, "centre": centre,
        })

    # --- cities: CABA + departments over the threshold or a provincial capital --------------------
    taken = set()
    cities = []

    def claim(cell, prov_i):
        if cell is None:
            return None
        if cell not in taken and owner[cell] >= 0:
            taken.add(cell)
            return cell
        # Spread banners that would stack (the conurbano is many partidos per hex),
        # but only a couple of hexes, so La Plata does not jump to the pampa.
        seen = {cell}
        ring = [cell]
        for _ in range(3):
            nxt = []
            for i in ring:
                for j in grid.neighbours(i):
                    if j in seen or owner[j] != prov_i:
                        continue
                    seen.add(j)
                    if j not in taken:
                        taken.add(j)
                        return j
                    nxt.append(j)
            ring = nxt
        taken.add(cell)
        return cell

    # CABA
    caba_i = state_index.get("02")
    caba_cells = prov_cells.get("02") or []
    if caba_i is not None and caba_cells:
        cx = sum(grid.center(*grid.col_row(i))[0] for i in caba_cells) / len(caba_cells)
        cy = sum(grid.center(*grid.col_row(i))[1] for i in caba_cells) / len(caba_cells)
        cell = claim(nearest_land(grid, owner, cx, cy, caba_i), caba_i)
        comunas = [g for g in geoids if g.startswith("02")]
        jobs = {k: 0 for k in JOB_KEYS}
        emp = un_n = 0
        have_jobs = False
        for g in comunas:
            row = depts.get(g)
            if not row:
                continue
            jobs = add(jobs, jobs_of(row.get("industry")))
            e, _u = condact_rate(row)
            emp += e or 0
            un_n += int((row.get("condact") or {}).get("2") or 0)
            have_jobs = True
        prov = provinces["02"]
        gth = growth(prov["pop_2010"], prov["pop_2022"])
        city = {
            "id": "02000", "name": "Buenos Aires", "full": "Ciudad Autónoma de Buenos Aires",
            "states": ["CF"], "metro": True, "capital": True,
            "x": round(cx, 1), "y": round(cy, 1), "cell": cell,
            "counties": sorted(comunas), "footprint": sorted(caba_cells),
            **econ(prov["pop_2022"], emp or None, rate(un_n, emp + un_n) if emp + un_n else None,
                   jobs if have_jobs else {k: None for k in JOB_KEYS}, None, None, None),
        }
        city.update(eph_econ(eph["aglomerados"].get("32"), eph["period"], eph["period_en"]))
        city.update(housing_fields(viv, "02000", city.get("itf_median")))
        city.update(coy.city_fields(city["counties"], dept_rows, dept_m))
        city.update(coy.poverty_city(pob, "32"))
        if cell not in city["footprint"]:
            city["footprint"] = sorted(set(city["footprint"]) | {cell})
        cities.append(city)

    name_by_fips = {s["fips"]: s for s in bounds["states"]}
    for raw in county_rows_raw:
        if raw["state_fips"] == "02":
            continue
        folded = fold(raw["name"])
        is_capital = CAPITAL_DEPT.get(raw["state_fips"]) == folded
        pop = raw["population"]
        if not pop or (pop < CITY_POP and not is_capital):
            continue
        prov_i = state_index.get(raw["state_fips"])
        cells = list(raw["cells"])
        if cells:
            cx = sum(grid.center(*grid.col_row(i))[0] for i in cells) / len(cells)
            cy = sum(grid.center(*grid.col_row(i))[1] for i in cells) / len(cells)
            cell = cells[0]
            # Prefer the hex closest to the centroid.
            cell = min(cells, key=lambda i: (grid.center(*grid.col_row(i))[0] - cx) ** 2 + (grid.center(*grid.col_row(i))[1] - cy) ** 2)
        else:
            centre = raw["centre"] or (0, 0)
            cx, cy = centre
            cell = nearest_land(grid, owner, cx, cy, prov_i)
        cell = claim(cell, prov_i if prov_i is not None else -1)
        if cell is None:
            continue
        if not cells:
            cells = [cell]
        prov_name = name_by_fips.get(raw["state_fips"], {}).get("name") or raw["state"]
        display = prov_name if folded in {"capital", "la capital"} else raw["name"]
        abbr = raw["state"]
        cities.append({
            "id": raw["geoid"], "name": display,
            "full": f"{raw['name']}, {prov_name}",
            "states": [abbr], "metro": pop >= 50_000 or is_capital, "capital": False,
            "x": round(grid.center(*grid.col_row(cell))[0], 1),
            "y": round(grid.center(*grid.col_row(cell))[1], 1),
            "cell": cell, "counties": [raw["geoid"]],
            "footprint": sorted(set(cells) | {cell}),
            **econ(pop, raw["employed"], raw["unemployment"], raw["jobs"], None, None, None),
            **eph_econ(eph["aglomerados"].get(aglo_of_dept.get(raw["geoid"], "")), eph["period"], eph["period_en"]),
            **housing_fields(viv, raw["geoid"], (eph["aglomerados"].get(aglo_of_dept.get(raw["geoid"], "")) or {}).get("household_median")),
            **coy.city_fields([raw["geoid"]], dept_rows, dept_m),
            **coy.poverty_city(pob, aglo_of_dept.get(raw["geoid"])),
        })

    cities.sort(key=lambda c: -c["population"])
    apply_ranks(cities, [
        ("population", lambda c: c["population"]),
        ("gdp", lambda c: c["gdp"]),
        ("gdp_per_capita", lambda c: c["gdp"] / c["population"] if c.get("gdp") and c.get("population") else None),
        ("growth", lambda c: c["growth"]),
        *[(y[0], lambda c, k=y[0]: c["yields"][k]) for y in YIELD_SPEC],
    ])
    ids = [c["id"] for c in cities]
    for c in cities:
        others = sorted((abs(math.log(c["population"] / o["population"])), o["id"]) for o in cities if o["id"] != c["id"])
        c["peers"] = [i for _, i in others[:5]]
        c["pop_series"] = None

    # --- states ----------------------------------------------------------------------------------------------------
    states_out = []
    for code in fips:
        meta = name_by_fips[code]
        prov = provinces.get(code)
        member = [r for r in county_rows_raw if r["state_fips"] == code]
        jobs = {k: None for k in JOB_KEYS}
        emp = un_n = 0
        any_row = False
        for r in member:
            if r["employed"] is None and all(v is None for v in r["jobs"].values()):
                continue
            any_row = True
            jobs = add(jobs, r["jobs"])
            emp += r["employed"] or 0
            # recover unemployed count from the rate when we still have the raw condact
            raw = depts.get(r["geoid"]) or {}
            un_n += int((raw.get("condact") or {}).get("2") or 0)
        pop = prov["pop_2022"] if prov else None
        gth = growth(prov["pop_2010"], prov["pop_2022"]) if prov else None
        cells = prov_cells.get(code) or []
        if cells:
            lx = sum(grid.center(*grid.col_row(i))[0] for i in cells) / len(cells)
            ly = sum(grid.center(*grid.col_row(i))[1] for i in cells) / len(cells)
            label = {"x": round(lx, 1), "y": round(ly, 1), "angle": 0, "size": round(max(14, min(110, 8 * math.sqrt(len(cells)))), 1)}
        else:
            label = None
        covered = [i for i in cells if world["cover"][i] > 0]
        use = covered or cells
        land = {k: round(sum(world["pct"][k][i] for i in use) / len(use) / 100, 4) if use else 0 for k in world["pct"]} if use else None
        states_out.append({
            "fips": code, "abbr": meta["abbr"], "name": meta["name"],
            **econ(pop, emp or None, rate(un_n, emp + un_n) if any_row and emp + un_n else None,
                   jobs if any_row else {k: None for k in JOB_KEYS}, None, gth, [2010, 2022] if gth is not None else None),
            "label": label, "land": land, "energy": None,
            **vab_econ(vab, code, pop),
            **eph_econ(eph["provinces"].get(code), eph["period"], eph["period_en"]),
            **coy.state_fields(code, emae, oede, prov_wages, wage_m),
            "terceros": coy.terceros_state(terceros, code),
            **coy.poverty_state(pob, code),
        })
    ECON_RANK_KEYS = ("pbg_pc", "pbg_growth", "ipcf_median", "act_2025", "act_ytd", "priv_jobs_yoy", "wage_priv")
    apply_ranks(states_out, [(y[0], lambda s, k=y[0]: s["yields"][k]) for y in YIELD_SPEC])
    # Economy ranks live apart from "ranks", whose keys the data contract fixes to the yields.
    for key in ECON_RANK_KEYS:
        have = sorted((s for s in states_out if s[key] is not None), key=lambda s: -s[key])
        for n_, s in enumerate(have, 1):
            s.setdefault("econ_ranks", {})[key] = n_
    for s in states_out:
        s.setdefault("econ_ranks", {})
        for key in ECON_RANK_KEYS:
            s["econ_ranks"].setdefault(key, None)

    # --- nation ----------------------------------------------------------------------------------------------------
    nat_jobs = {k: 0 for k in JOB_KEYS}
    nat_emp = nat_un = 0
    for s in states_out:
        nat_jobs = add(nat_jobs, s["jobs"])
        nat_emp += s["employed"] or 0
        # unemployed reconstructed below from provinces' rates is lossy; sum condact instead
    for row in depts.values():
        nat_un += int((row.get("condact") or {}).get("2") or 0)
    nat_pop = sum(p["pop_2022"] for p in provinces.values())
    nat_2010 = sum(p["pop_2010"] for p in provinces.values())
    nat_g = growth(nat_2010, nat_pop)
    nation_econ = econ(nat_pop, nat_emp or None, rate(nat_un, nat_emp + nat_un) if nat_emp + nat_un else None,
                       nat_jobs, pbi["pesos"], nat_g, [2010, 2022])
    # Nation = sum of the 24 jurisdictions (the small "no distribuido" VAB is left out, so provinces average to it).
    nation_econ.update(vab_econ(vab, None, nat_pop))
    nation_econ.update(coy.state_fields(None, emae, oede, prov_wages, wage_m))
    nation_econ.update(coy.poverty_nation(pob))
    # National average wage in the department file's month, so city panels compare like with like (pesos of the same month).
    nation_econ["wage_priv_dept_month"] = round(oede["wages"]["AR"][dept_m]) if oede["wages"].get("AR", {}).get(dept_m) else None
    nation_econ.update(eph_econ({**eph["nation"], "aglomerados": ["31 aglomerados urbanos"]}, eph["period"], eph["period_en"]))
    nation_econ["eph_regions"] = eph["regions"]
    nation_econ["eph_aglomerados"] = {c: {"name": a["name"], "province": a["province"], "ipcf_median": a["median"],
                                          "itf_median": a["household_median"], "sample": a["sample"],
                                          "households_sample": a["households_sample"]} for c, a in eph["aglomerados"].items()}
    # The 31 EPH aglomerados in one list: poverty (INDEC, semester), EPH income (quarter) and the biggest map city
    # inside each, so the advisors can rank and link them. Region: GBA for CABA and the Partidos del GBA.
    city_of_aglo = {}
    for c in sorted(cities, key=lambda c: -(c.get("population") or 0)):
        a = c.get("pobreza_aglomerado")
        if a and a not in city_of_aglo:
            city_of_aglo[a] = c["id"]
    aglos = []
    for code, a in sorted(pob["aglomerados"].items(), key=lambda kv: int(kv[0])):
        e = eph["aglomerados"].get(code) or {}
        pv, iv = a.get("pobreza") or {}, a.get("indigencia") or {}
        gba = code in ("32", "33")
        aglos.append({
            "code": code, "name": a["name"], "province": a["province"],
            "region": "Gran Buenos Aires" if gba else pob["region_of_province"].get(a["province"]),
            "pobreza": {"v": round(pv["persons"] / 100, 4), "cv": pv.get("persons_cv"), "flag": pv.get("persons_flag")} if pv.get("persons") is not None else None,
            "indigencia": {"v": round(iv["persons"] / 100, 4), "cv": iv.get("persons_cv"), "flag": iv.get("persons_flag")} if iv.get("persons") is not None else None,
            "poor_thousands": pv.get("persons_thousands"),
            "ipcf_median": e.get("median"), "itf_median": e.get("household_median"),
            "sample": e.get("sample"), "households_sample": e.get("households_sample"),
            "city": city_of_aglo.get(a["name"]),
        })
    nation_econ["aglomerados"] = aglos
    # Zonaprop housing in one place for the advisors and the province panels: the departments with an asking
    # price per m² (US$) and the zones with a rent; rent ÷ income only where the zone has a May 2026 rent (the
    # EPH quarter) and an EPH aglomerado covers it (CABA → CABA; GBA zones → Partidos del GBA; Rosario → Gran Rosario).
    reps = viv["reports"]
    city_ids = {c["id"] for c in cities}
    nation_econ["vivienda"] = [
        {"geoid": g, "name": d["name"], "province": g[:2], "zone": d["zone"], "m2_usd": d["m2_usd"],
         "month": reps[d["report"]]["month"], "url": reps[d["report"]]["url"], "city": g if g in city_ids else None}
        for g, d in sorted(viv["departments"].items(), key=lambda kv: -kv[1]["m2_usd"])
    ]
    zone_aglo = {"caba": "32", "norte": "33", "sur": "33", "oeste": "33", "rsa": "4", "mza": "10", "cba": "13"}
    zones_out = []
    for k, z in viv["zones"].items():
        a = eph["aglomerados"].get(zone_aglo.get(k, ""), {})
        q2 = z.get("rent_q2_2026")
        itf = a.get("household_median")
        zones_out.append({
            "key": k, "name": z["name"], "name_en": ZONE_EN.get(k, z["name"]),
            "rent": z["rent"]["v"], "unit": z["rent"]["unit"], "unit_en": UNIT_EN.get(z["rent"]["unit"], z["rent"]["unit"]),
            "month": reps[z["rent"]["report"]]["month"], "url": reps[z["rent"]["report"]]["url"],
            "rent_q2": q2["v"] if q2 else None, "rent_q2_url": reps[q2["report"]]["url"] if q2 else None,
            "aglomerado": a.get("name"), "itf_median": itf,
            "ratio": round(q2["v"] / itf, 4) if q2 and itf else None,
        })
    nation_econ["vivienda_zones"] = zones_out
    yields_meta = [
        {"key": k, "icon": icon, "emoji": em, "label": lab, "color": col, "unit": unit, "industries": inds, "description": desc,
         "label_en": YIELD_EN[k][0], "description_en": YIELD_EN[k][1]}
        for k, icon, em, lab, col, unit, inds, desc in YIELD_SPEC
    ]
    write_web("nation.json", {
        "vintage": "Censo Nacional 2022",
        "year": 2022,
        "gdp_vintage": f"INDEC, PIB {pbi['year']} en pesos corrientes (serie 166.2)",
        "pbg_vintage": f"CEPAL–MECON, VAB provincial a precios de 2004 ({vab['years'][0]}–{vab['years'][-1]}; "
                       f"{', '.join(y for y, st in vab['status'].items() if st != 'definitivo')} preliminares)",
        "ipcf_vintage": load_interim_payload("indec_eph").get("vintage"),
        "ipcf_vintage_en": load_interim("indec_eph").get("vintage_en"),
        "vintage_en": "2022 National Census",
        "gdp_vintage_en": f"INDEC, GDP {pbi['year']} in current pesos (series 166.2)",
        "pbg_vintage_en": f"ECLAC–MECON, provincial GVA at 2004 prices ({vab['years'][0]}–{vab['years'][-1]}; "
                          f"{', '.join(y for y, st in vab['status'].items() if st != 'definitivo')} preliminary)",
        "act_vintage_en": load_interim("indec_emae").get("vintage_en") + "; industry weights: OEDE–SIPA",
        "oede_vintage_en": load_interim("oede_sipa").get("vintage_en"),
        "pobreza_vintage_en": load_interim("indec_pobreza").get("vintage_en"),
        "vivienda_vintage": load_interim_payload("zonaprop").get("vintage"),
        "vivienda_vintage_en": load_interim("zonaprop").get("vintage_en"),
        "vivienda_method": viv["method"],
        "vivienda_method_en": viv["method_en"],
        "wage_dept_period_en": coy.month_label_en(dept_m),
        "terceros_notice_en": terceros.get("notice_en"),
        "industries_en": INDUSTRY_LABELS_EN,
        "act_vintage": load_interim_payload("indec_emae").get("vintage") + "; pesos por rama: OEDE–SIPA",
        "oede_vintage": load_interim_payload("oede_sipa").get("vintage"),
        "pobreza_vintage": load_interim_payload("indec_pobreza").get("vintage"),
        "wage_dept_period": coy.month_label(dept_m),
        "terceros_notice": terceros["notice"],
        "terceros_compiled": terceros["compiled"],
        "terceros": coy.terceros_meta(terceros),
        "nation": nation_econ,
        "yields": yields_meta,
        "industries": INDUSTRY_LABELS,
    })
    write_web("states.json", [{k: v for k, v in s.items()} for s in states_out])

    city_out = []
    for c in cities:
        city_out.append({k: v for k, v in c.items()})
    write_web("cities.json", city_out)

    # county → city id
    city_of = {}
    for c in cities:
        for g in c["counties"]:
            city_of[g] = c["id"]

    fields = [
        ("geoid", "Código", "text", "", "neutral", "ign_boundaries", "Código INDEC de departamento, partido o comuna, el mismo que usa el IGN."),
        ("name", "Departamento", "text", "", "neutral", "ign_boundaries", "Nombre oficial en la capa departamental del IGN."),
        ("state", "Provincia", "text", "", "neutral", "ign_boundaries", "Sigla de la provincia."),
        ("population", "Población", "int", "personas", "neutral", "indec_census", "Censo 2022. Los radios se escalan para que la provincia cierre con el total definitivo."),
        ("land_km2", "Superficie en el mapa", "km2", "km²", "neutral", "ign_boundaries", "Hexágonos de 25 km del departamento × su superficie. No es el catastro."),
        ("density", "Densidad", "float", "personas / km²", "neutral", "indec_census", "Población ÷ superficie en el mapa."),
        ("unemployment", "Desocupación", "pct", "", "bad", "indec_census", "Desocupados ÷ (ocupados + desocupados), Censo 2022, condición de actividad."),
        ("bachelors", "Universidad completa", "pct", "", "good", "indec_census", "Universitario completo o posgrado ÷ personas con nivel de instrucción conocido (NIV_ASI). No está recortado a 25 años o más."),
        ("elders", "65 años y más", "pct", "", "neutral", "indec_census", "Grupo de edad 3 del Censo 2022."),
        ("agriculture", "Agro en el empleo", "pct", "", "neutral", "indec_census", "Ocupados en la rama agropecuaria ÷ ocupados (P33)."),
        ("health_per_10k", "Establecimientos de salud", "float", "por 10.000 hab.", "neutral", "ign_infra", "Puntos de la capa de salud del IGN en los hexágonos del departamento, por 10.000 habitantes. No es la dotación de camas."),
        ("forest", "Bosque", "pct", "", "neutral", "ign_land", "Parte de las muestras del hexágono sobre vegetación arbórea del IGN."),
        ("crop", "Cultivo", "pct", "", "neutral", "ign_land", "Parte de las muestras del hexágono sobre terreno para cultivo del IGN."),
        ("pasture", "Pasturas", "pct", "", "neutral", "ign_land", "Sin capa de pasturas en esta versión: queda vacío o en cero."),
        ("developed", "Urbano", "pct", "", "neutral", "natural_earth", "Parte de las muestras del hexágono sobre áreas urbanas de Natural Earth."),
        ("cbsa", "Ciudad", "text", "", "neutral", "indec_census", "Id de la ciudad del mapa a la que pertenece el departamento, o vacío."),
        ("cell", "Hexágono", "int", "", "neutral", "ign_boundaries", "Hexágono representativo, para centrar el mapa."),
    ]
    # English twins of each field's label, unit and description (the front end swaps them in on English pages).
    FIELDS_EN = {
        "geoid": ("Code", "", "INDEC code of the department, partido or comuna, the same one IGN uses."),
        "name": ("Department", "", "Official name in the IGN department layer."),
        "state": ("Province", "", "Province code."),
        "population": ("Population", "people", "2022 Census. Census radios are scaled so the province matches the definitive total."),
        "land_km2": ("Area on the map", "km²", "The department's 25 km hexes × their area. Not the land registry."),
        "density": ("Density", "people / km²", "Population ÷ area on the map."),
        "unemployment": ("Unemployment", "", "Unemployed ÷ (employed + unemployed), 2022 Census, activity status."),
        "bachelors": ("Completed university", "", "Completed university or postgraduate ÷ people with a known education level (NIV_ASI). Not limited to ages 25 and over."),
        "elders": ("Aged 65 and over", "", "Age group 3 of the 2022 Census."),
        "agriculture": ("Farm share of jobs", "", "Workers in farming ÷ all workers (P33)."),
        "health_per_10k": ("Health facilities", "per 10,000 people", "Points of the IGN health layer in the department's hexes, per 10,000 people. Not the number of beds."),
        "forest": ("Forest", "", "Share of the hex's samples on IGN tree cover."),
        "crop": ("Cropland", "", "Share of the hex's samples on IGN cropland."),
        "pasture": ("Pasture", "", "No pasture layer in this version: left empty or zero."),
        "developed": ("Urban", "", "Share of the hex's samples on Natural Earth urban areas."),
        "cbsa": ("City", "", "Id of the map city the department belongs to, or empty."),
        "cell": ("Hex", "", "Representative hex, to centre the map."),
    }
    columns = [f[0] for f in fields]
    rows = []
    for raw in county_rows_raw:
        cells = raw["cells"]
        if cells:
            centre_cell = cells[len(cells) // 2]
        else:
            centre_cell = nearest_land(grid, owner, *(raw["centre"] or (0, 0)), state_index.get(raw["state_fips"]))
        rec = {
            "geoid": raw["geoid"], "name": raw["name"], "state": raw["state"],
            "population": raw["population"], "land_km2": raw["land_km2"], "density": raw["density"],
            "unemployment": raw["unemployment"], "bachelors": raw["bachelors"], "elders": raw["elders"],
            "agriculture": raw["agriculture"], "health_per_10k": raw["health_per_10k"],
            "forest": raw["forest"], "crop": raw["crop"], "pasture": raw["pasture"], "developed": raw["developed"],
            "cbsa": city_of.get(raw["geoid"]), "cell": centre_cell,
        }
        rows.append([rec[k] for k in columns])
    write_web("counties.json", {
        "vintage": "Censo 2022 y capas IGN",
        "vintage_en": "2022 Census and IGN layers",
        "fields": [{"key": k, "label": lab, "format": fmt, "unit": unit, "higher_is": hi, "source": src, "description": desc,
                    "label_en": FIELDS_EN[k][0], "unit_en": FIELDS_EN[k][1], "description_en": FIELDS_EN[k][2]}
                   for k, lab, fmt, unit, hi, src, desc in fields],
        "columns": columns,
        "rows": rows,
    })

    # --- lenses: one value per hex --------------------------------------------------------------------------------
    n = grid.size
    dens = [None] * n
    unem = [None] * n
    bach = [None] * n
    grow = [None] * n
    elder = [None] * n
    agro = [None] * n
    hlth = [None] * n
    pbg_pc_l = [None] * n
    pbg_g_l = [None] * n
    ipcf_l = [None] * n
    act25_l = [None] * n
    actytd_l = [None] * n
    wprov_l = [None] * n
    wdept_l = [None] * n
    jdept_l = [None] * n
    pob_l = [None] * n
    itf_l = [None] * n
    m2_l = [None] * n
    ind_l = [None] * n
    pct = lambda v: round(v * 100, 2) if v is not None else None  # noqa: E731  percent: can be negative
    st_by_fips = {s["fips"]: s for s in states_out}
    by_g = {r["geoid"]: r for r in county_rows_raw}
    gth_by_fips = {s["fips"]: s["growth"] for s in states_out}
    for i, o in enumerate(owner):
        if o < 0:
            continue
        grow[i] = gth_by_fips.get(fips[o])
        st_ = st_by_fips.get(fips[o]) or {}
        pbg_pc_l[i] = st_.get("pbg_pc")
        pbg_g_l[i] = round(st_["pbg_growth"] * 100, 2) if st_.get("pbg_growth") is not None else None  # percent: can be negative
        ipcf_l[i] = st_.get("ipcf_median")
        act25_l[i] = pct(st_.get("act_2025"))
        actytd_l[i] = pct(st_.get("act_ytd"))
        wprov_l[i] = st_.get("wage_priv")
        if fips[o] == "02":
            drow = dept_rows.get("02000") or {}
        else:
            drow = dept_rows.get(geoids[county[i]]) if county[i] >= 0 else None
            drow = drow or {}
        wdept_l[i] = drow.get("wage")
        jdept_l[i] = pct(drow.get("jobs_yoy"))
        ag = "32" if fips[o] == "02" else (aglo_of_dept.get(geoids[county[i]]) if county[i] >= 0 else None)
        pa = pob["aglomerados"].get(ag or "")
        if pa:
            pob_l[i] = round(pa["pobreza"]["persons"] / 100, 4)
        ea = eph["aglomerados"].get(ag or "")
        itf_l[i] = ea["household_median"] if ea else None
        vd = viv["departments"].get("02000" if fips[o] == "02" else (geoids[county[i]] if county[i] >= 0 else ""))
        m2_l[i] = vd["m2_usd"] if vd else None
        if pa:
            ind_l[i] = round(pa["indigencia"]["persons"] / 100, 4) if pa.get("indigencia") else None
        if county[i] < 0:
            continue
        raw = by_g[geoids[county[i]]]
        if raw["population"] and raw["land_km2"]:
            dens[i] = round(raw["population"] / raw["land_km2"], 1)
        unem[i] = raw["unemployment"]
        bach[i] = raw["bachelors"]
        elder[i] = raw["elders"]
        agro[i] = raw["agriculture"]
        hlth[i] = raw["health_per_10k"]
    forest_l = [round(world["pct"]["forest"][i] / 100, 4) if owner[i] >= 0 else None for i in range(n)]
    crop_l = [round(world["pct"]["crop"][i] / 100, 4) if owner[i] >= 0 else None for i in range(n)]

    lenses = [
        lens("density", "people", "Población", "l-people", "👥", "personas / km²", "float", "log", dens, "neutral", "indec_census",
             "Habitantes del departamento ÷ superficie de sus hexágonos. El mismo valor en todos los hexágonos del departamento.", RAMP),
        lens("unemployment", "work", "Desocupación", "l-poverty", "😐", "parte de la PEA", "pct", "linear", unem, "bad", "indec_census",
             "Desocupados ÷ (ocupados + desocupados), Censo 2022.", RAMP),
        lens("bachelors", "knowledge", "Universidad completa", "l-degree", "🎓", "parte", "pct", "linear", bach, "good", "indec_census",
             "Universitario completo o posgrado sobre quienes tienen nivel de instrucción conocido.", RAMP_GOOD),
        lens("growth", "people", "Crecimiento 2010–2022", "l-growth", "📈", "variación", "pct", "linear", grow, "neutral", "indec_census",
             "Variación de la población provincial entre los censos de 2010 y 2022. Es el mismo valor en toda la provincia.", RAMP_GOOD),
        lens("elders", "people", "65 años y más", "l-age", "👴", "parte", "pct", "linear", elder, "neutral", "indec_census",
             "Proporción del grupo de 65 años y más, Censo 2022.", RAMP),
        lens("agriculture", "work", "Empleo agropecuario", "l-farmland", "🌾", "parte de los ocupados", "pct", "linear", agro, "neutral", "indec_census",
             "Ocupados en la rama agropecuaria ÷ ocupados (P33).", RAMP_GOOD),
        lens("health", "services", "Establecimientos de salud", "l-amenities", "🏥", "por 10.000 hab.", "float", "linear", hlth, "neutral", "ign_infra",
             "Establecimientos de la capa de salud del IGN por 10.000 habitantes del departamento. No mide camas ni calidad.", RAMP_GOOD),
        lens("forest", "land", "Bosque", "l-forest", "🌲", "parte del hexágono", "pct", "linear", forest_l, "neutral", "ign_land",
             "Muestras del hexágono que caen en vegetación arbórea del IGN.", RAMP_GOOD),
        lens("crop", "land", "Cultivo", "l-farmland", "🌽", "parte del hexágono", "pct", "linear", crop_l, "neutral", "ign_land",
             "Muestras del hexágono que caen en terreno para cultivo del IGN.", RAMP_GOOD),
    ]
    g0, g1 = nation_econ["pbg_growth_years"] or (None, None)
    lenses += [
        lens("pbg_pc", "economy", "PBG por habitante", "y-gold", "💰", "pesos de 2004 / hab.", "ars", "log", pbg_pc_l, "good", "cepal_vab",
             f"Valor agregado bruto provincial de {PBG_PC_YEAR} (CEPAL–MECON, pesos constantes de 2004) ÷ población del Censo {PBG_PC_YEAR}. "
             "Es el mismo valor en toda la provincia. Sirve para comparar provincias, no es un precio de hoy.", RAMP_GOOD),
        lens("pbg_growth", "economy", f"Crecimiento económico {g0}–{g1}", "l-growth", "📈", "% por año", "float", "linear", pbg_g_l, "good", "cepal_vab",
             f"Tasa anual promedio de variación del valor agregado bruto provincial a precios constantes de 2004, {g0}–{g1} "
             f"(CEPAL–MECON; {', '.join(y for y, st in vab['status'].items() if st != 'definitivo')} preliminares). Es el mismo valor en toda la provincia.", RAMP_GOOD),
        lens("ipcf", "economy", "Ingreso per cápita familiar", "l-income", "💵", f"pesos / mes, {eph['period']}", "ars", "linear", ipcf_l, "good", "indec_eph",
             f"Mediana del ingreso per cápita familiar de las personas de los aglomerados urbanos de la provincia (INDEC, EPH {eph['period']}, "
             "pesos corrientes, ponderador PONDIH). No cubre zonas rurales. Es el mismo valor en toda la provincia.", RAMP_GOOD),
    ]
    ytd_label = nation_econ["act_ytd_label"]
    pp = pob["period"]
    lenses += [
        lens("itf", "economy", "Ingreso mediano por hogar", "l-income", "🏠", f"pesos / mes, {eph['period']}", "ars", "linear", itf_l, "good", "indec_eph",
             f"Mediana del ingreso total familiar de los hogares del aglomerado urbano (INDEC, EPH {eph['period']}, pesos corrientes, "
             "ponderador PONDIH). Solo los departamentos de los 31 aglomerados tienen dato; el resto, sin dato.", RAMP_GOOD),
        lens("m2_usd", "economy", "Precio de departamentos por m²", "l-home", "🏢", "US$ por m², precio de oferta", "float", "linear", m2_l, "neutral",
             "zonaprop",
             "Precio medio pedido de departamentos en dólares por m² (Index Zonaprop, avisos publicados; no son precios de escritura). "
             "Solo CABA, los partidos de GBA Norte, Sur y Oeste, Rosario, Gran Mendoza y Córdoba; el resto, sin dato.", RAMP),
        lens("pobreza", "economy", "Pobreza", "l-poverty", "🏚️", f"% de personas, {pp}", "pct", "linear", pob_l, "bad", "indec_pobreza",
             f"Porcentaje de personas por debajo de la línea de pobreza en el aglomerado urbano de la EPH (INDEC, {pp}). Solo los departamentos "
             f"de los 31 aglomerados tienen dato; el resto, sin dato. Total de los 31 aglomerados: {pob['total']['pobreza']['persons']:.1f}%. "
             "INDEC advierte que los valores con coeficiente de variación de 16% a 25% deben tomarse con cuidado y por encima de 25% no son confiables.", RAMP),
        lens("indigencia", "economy", "Indigencia", "l-poverty", "🥣", f"% de personas, {pp}", "pct", "linear", ind_l, "bad", "indec_pobreza",
             f"Porcentaje de personas por debajo de la línea de indigencia en el aglomerado urbano de la EPH (INDEC, {pp}). Solo los 31 "
             f"aglomerados; el resto, sin dato. Total: {pob['total']['indigencia']['persons']:.1f}%. Muchos aglomerados tienen coeficientes de "
             "variación altos (ver el panel).", RAMP),
    ]
    lenses += [
        lens("act_2025", "recent", "Actividad 2025 (experimental)", "l-growth", "🏭", "% vs. 2024", "float", "linear", act25_l, "good", "indec_emae",
             "Experimental. Crecimiento 2025 de la actividad nacional de cada rama (INDEC, EMAE) ponderado por el peso de esa rama en el empleo "
             "privado registrado de la provincia en 2024 (OEDE–SIPA), como en el método del IIEP (UBA–CONICET). Solo refleja la mezcla de "
             "sectores de cada provincia, no su desempeño propio; no incluye sector público ni empleo informal. No es un PBG oficial.", RAMP_GOOD),
        lens("act_ytd", "recent", f"Actividad {ytd_label} (experimental)", "l-growth", "⚙️", "% vs. mismo período del año anterior", "float", "linear",
             actytd_l, "good", "indec_emae",
             f"Experimental. Igual que la capa de 2025, para {ytd_label} contra los mismos meses del año anterior, con los pesos del empleo "
             "privado registrado de ese año anterior. Último dato del EMAE: " + coy.month_label(emae["last"]) + ".", RAMP_GOOD),
        lens("wage_prov", "recent", "Salario formal privado por provincia", "l-income", "🧾", f"pesos / mes, {coy.month_label(wage_m)}", "ars", "linear",
             wprov_l, "good", "oede_sipa",
             f"Remuneración bruta promedio por todo concepto de los asalariados registrados del sector privado, {coy.month_label(wage_m)} "
             "(OEDE en base a SIPA, pesos corrientes; se usa el último mes sin aguinaldo). Es el mismo valor en toda la provincia. "
             "Buenos Aires combina partidos del GBA y resto de la provincia ponderados por empleo.", RAMP_GOOD),
        lens("wage_dept", "recent", "Salario formal privado por departamento (experimental)", "l-income", "🏷️", f"pesos / mes, {coy.month_label(dept_m)}",
             "ars", "log", wdept_l, "good", "oede_sipa",
             f"Remuneración media de los asalariados registrados del sector privado por departamento, {coy.month_label(dept_m)} "
             "(OEDE en base a SIPA, serie experimental que OEDE revisa en cada edición; los puestos se asignan al departamento del "
             "empleador). CABA es un solo valor para toda la ciudad. Los departamentos sin dato no se publican.", RAMP_GOOD),
        lens("jobs_dept", "recent", "Empleo privado registrado, var. interanual (experimental)", "l-growth", "👷", f"% {coy.month_label(dept_m)} vs. un año antes",
             "float", "linear", jdept_l, "good", "oede_sipa",
             f"Variación de los puestos asalariados registrados privados del departamento entre {coy.month_label(dept_m)} y el mismo mes del año "
             "anterior (OEDE en base a SIPA, serie experimental). CABA es un solo valor para toda la ciudad.", RAMP_GOOD),
    ]
    # Third-party estimates: one lens per series that covers most provinces; values in percent.
    t_lenses = []
    for ser in terceros["series"]:
        if not ser.get("lens"):
            continue
        vals_ = [None] * n
        for i, o in enumerate(owner):
            if o >= 0:
                vals_[i] = (ser["values"].get(fips[o]) or {}).get("v")
        src_ = ser.get("source_url") or ""
        desc = (f"{'Oficial de cada provincia, no comparable' if ser['group'] == 'official' else 'Estimación de terceros, no oficial'}. "
                f"{ser['institution']} ({coy.fecha(ser['published'])}). {ser['period'].capitalize()}. {ser['method']}"
                f"{' ' + ser['source_note'] if ser.get('source_note') else ''}{' Fuente: ' + src_ if src_ else ''}")
        t_lenses.append(lens(f"t_{ser['id']}", "terceros", ser["label"], "l-growth", "🔎", ser["unit"], "float", "linear",
                             vals_, "good", "terceros", desc, RAMP_GOOD))
    lenses += t_lenses
    # English twins of every lens text (web/js/i18n.js shows one language at a time).
    ppe, epe = pob["period_en"], eph["period_en"]
    wme, dme = coy.month_label_en(wage_m), coy.month_label_en(dept_m)
    ytde = nation_econ["act_ytd_label_en"]
    prelim = ", ".join(y for y, st in vab["status"].items() if st != "definitivo")
    LENS_EN = {
        "density": ("Population", "people / km²", "Department residents ÷ the area of its hexes. The same value on every hex of the department."),
        "unemployment": ("Unemployment", "share of the labour force", "Unemployed ÷ (employed + unemployed), 2022 Census."),
        "bachelors": ("University degree", "share", "Completed university or postgraduate degree among people whose education level is known."),
        "growth": ("Growth 2010–2022", "change", "Change in the provincial population between the 2010 and 2022 censuses. The same value across the whole province."),
        "elders": ("Aged 65 and over", "share", "Share of people aged 65 and over, 2022 Census."),
        "agriculture": ("Farm employment", "share of the employed", "Employed in agriculture ÷ employed (P33)."),
        "health": ("Health facilities", "per 10,000 people", "Facilities in the IGN health layer per 10,000 residents of the department. It does not measure beds or quality."),
        "forest": ("Forest", "share of the hex", "Samples of the hex that fall on IGN tree cover."),
        "crop": ("Cropland", "share of the hex", "Samples of the hex that fall on IGN cropland."),
        "pbg_pc": ("GDP per person", "2004 pesos / person", f"Provincial gross value added in {PBG_PC_YEAR} (ECLAC–MECON, constant 2004 pesos) ÷ {PBG_PC_YEAR} Census population. "
                   "The same value across the whole province. Good for comparing provinces; it is not today's price level."),
        "pbg_growth": (f"Economic growth {g0}–{g1}", "% per year", f"Average annual change in provincial gross value added at constant 2004 prices, {g0}–{g1} "
                       f"(ECLAC–MECON; {prelim} preliminary). The same value across the whole province."),
        "ipcf": ("Per-capita family income", f"pesos / month, {epe}", f"Median per-capita family income of the people in the province's urban aglomerados (INDEC, EPH {epe}, "
                 "current pesos, weight PONDIH). Rural areas are not covered. The same value across the whole province."),
        "itf": ("Median household income", f"pesos / month, {epe}", f"Median total family income of the households of the urban aglomerado (INDEC, EPH {epe}, current pesos, "
                "weight PONDIH). Only the departments of the 31 aglomerados have a value; the rest show no data."),
        "m2_usd": ("Flat prices per m²", "US$ per m², asking price", "Average asking price of flats in US dollars per m² (Index Zonaprop, published listings; not deed prices). "
                   "Only CABA, the partidos of GBA Norte, Sur and Oeste, Rosario, Gran Mendoza and Córdoba; the rest show no data."),
        "pobreza": ("Poverty", f"% of people, {ppe}", f"Share of people below the poverty line in the EPH urban aglomerado (INDEC, {ppe}). Only the departments of the "
                    f"31 aglomerados have a value; the rest show no data. Total of the 31 aglomerados: {pob['total']['pobreza']['persons']:.1f}%. "
                    "INDEC advises reading values with a coefficient of variation of 16% to 25% with care, and treating those above 25% as unreliable."),
        "indigencia": ("Indigence", f"% of people, {ppe}", f"Share of people below the indigence line in the EPH urban aglomerado (INDEC, {ppe}). Only the 31 "
                       f"aglomerados; the rest show no data. Total: {pob['total']['indigencia']['persons']:.1f}%. Many aglomerados have high coefficients of "
                       "variation (see the panel)."),
        "act_2025": ("Activity 2025 (experimental)", "% vs. 2024", "Experimental. 2025 growth of national activity in each industry (INDEC, EMAE) weighted by that "
                     "industry's share of the province's registered private jobs in 2024 (OEDE–SIPA), as in the IIEP (UBA–CONICET) method. It only "
                     "reflects each province's industry mix, not how its own firms did; it leaves out the public sector and informal work. It is not an official GDP."),
        "act_ytd": (f"Activity {ytde} (experimental)", "% vs. the same period a year earlier", f"Experimental. Like the 2025 layer, for {ytde} against the same months "
                    "of the year before, with that earlier year's registered private job weights. Latest EMAE month: " + coy.month_label_en(emae["last"]) + "."),
        "wage_prov": ("Formal private wage by province", f"pesos / month, {wme}", f"Average gross pay of registered private-sector employees, {wme} (OEDE from SIPA, "
                      "current pesos; the latest month without the aguinaldo bonus). The same value across the whole province. Buenos Aires combines "
                      "the GBA partidos and the rest of the province weighted by jobs."),
        "wage_dept": ("Formal private wage by department (experimental)", f"pesos / month, {dme}", f"Average pay of registered private-sector employees by department, {dme} "
                      "(OEDE from SIPA, an experimental series OEDE revises each edition; jobs are placed in the employer's department). CABA is one value "
                      "for the whole city. Departments OEDE does not publish show no data."),
        "jobs_dept": ("Registered private jobs, year on year (experimental)", f"% {dme} vs. a year earlier", f"Change in registered private wage jobs in the "
                      f"department between {dme} and the same month a year earlier (OEDE from SIPA, experimental series). CABA is one value for the whole city."),
    }
    for ser in terceros["series"]:
        if ser.get("lens"):
            src_ = ser.get("source_url") or ""
            LENS_EN[f"t_{ser['id']}"] = (ser["label_en"], ser["unit_en"],
                f"{'Official from each province, not comparable' if ser['group'] == 'official' else 'Third-party estimate, not official'}. "
                f"{ser['institution_en']} ({ser['published']}). {ser['period_en'][:1].upper() + ser['period_en'][1:]}. {ser['method_en']}"
                f"{' ' + ser['source_note_en'] if ser.get('source_note_en') else ''}{' Source: ' + src_ if src_ else ''}")
    for l in lenses:
        name_en, unit_en, desc_en = LENS_EN[l["id"]]
        l.update(name_en=name_en, unit_en=unit_en, description_en=desc_en)
    write_web("lenses.json", {
        "vintage": "Censo 2022, IGN, Natural Earth, CEPAL–MECON (VAB provincial), INDEC EPH y EMAE, OEDE–SIPA, Zonaprop",
        "vintage_en": "2022 Census, IGN, Natural Earth, ECLAC–MECON (provincial GVA), INDEC EPH and EMAE, OEDE–SIPA, Zonaprop",
        "groups": [
            {"id": "people", "name": "Gente", "name_en": "People"},
            {"id": "work", "name": "Trabajo", "name_en": "Work"},
            {"id": "knowledge", "name": "Conocimiento", "name_en": "Knowledge"},
            {"id": "services", "name": "Servicios", "name_en": "Services"},
            {"id": "land", "name": "Tierra", "name_en": "Land"},
            {"id": "economy", "name": "Economía", "name_en": "Economy", "icon": "g-prosperity"},
            {"id": "recent", "name": "Coyuntura 2025–2026", "name_en": "Recent conditions 2025–2026", "icon": "g-prosperity"},
            {"id": "terceros", "name": "Estimaciones y proyecciones privadas", "name_en": "Private estimates and projections", "icon": "g-prosperity"},
        ],
        "lenses": lenses,
    })
    print(f"    {len(cities)} cities, {len(states_out)} provinces, {len(rows)} departments")


def land_share(world, cells, key):
    if not cells:
        return None
    return round(sum(world["pct"][key][i] for i in cells) / len(cells) / 100, 4)


def lens(lid, group, name, icon, emoji, unit, fmt, scale, values, higher, source, description, ramp):
    present = [v for v in values if isinstance(v, (int, float))]
    if not present:
        domain = [0, 1]
    else:
        s = sorted(present)
        lo = s[max(0, int(len(s) * 0.02))]
        hi = s[min(len(s) - 1, int(len(s) * 0.98))]
        if scale == "log":
            lo = max(lo, 0.1)
        if hi <= lo:
            hi = lo + 1
        domain = [round(lo, 4), round(hi, 4)]
    return {
        "id": lid, "group": group, "name": name, "icon": icon, "emoji": emoji, "unit": unit,
        "format": fmt, "scale": scale, "domain": domain, "ramp": ramp, "higher_is": higher,
        "source": source, "description": description, "values": values,
    }
