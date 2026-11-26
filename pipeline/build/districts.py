"""City districts from census industry location quotients (P33), the stand-in for QCEW.

P33 is where residents work by broad branch, not an establishment census, so a
district here is a specialisation of the people who live in the city.
"""

from __future__ import annotations

import json

from ..core.hexgrid import HexGrid
from ..core.paths import WEB_DATA
from ..core.store import load_interim, write_web

REQUIRES = ["_world", "indec_census", "cities.json"]
PRODUCES = ["districts.json"]

# (id, name, job key, color, badge label, needs coast)
CATALOG = [
    ("industrial_zone", "Zona industrial", "manufacturing", "#d9823b", "Ciudad industrial", False),
    ("commercial_hub", "Polo comercial", "commerce", "#e0b040", "Ciudad comercial", False),
    ("government_plaza", "Plaza cívica", "public_admin", "#8aa0b8", "Ciudad administrativa", False),
    ("entertainment_complex", "Paseo", "hospitality", "#d36aa8", "Ciudad turística", False),
    ("harbor", "Puerto", "transport", "#3a8ec2", "Ciudad portuaria", True),
    ("campus", "Campus", "edu_salud", "#4a7bd0", "Ciudad de educación y salud", False),
    ("aqueduct", "Energía y agua", "utilities", "#5aa88a", "Ciudad de servicios", False),
    ("granary", "Granero", "agriculture", "#8fbf4a", "Ciudad agropecuaria", False),
]
# English twins: (district name, badge label); branch names for the descriptions.
CATALOG_EN = {
    "industrial_zone": ("Industrial zone", "Industrial city"), "commercial_hub": ("Commercial hub", "Commercial city"),
    "government_plaza": ("Civic plaza", "Administrative city"), "entertainment_complex": ("Leisure quarter", "Tourist city"),
    "harbor": ("Harbour", "Port city"), "campus": ("Campus", "Education and health city"),
    "aqueduct": ("Power and water", "Utilities city"), "granary": ("Granary", "Farming city"),
}
BRANCH = {
    "manufacturing": ("la industria manufacturera", "manufacturing"), "commerce": ("el comercio", "commerce"),
    "public_admin": ("la administración pública", "public administration"), "hospitality": ("hoteles y restaurantes", "hotels and restaurants"),
    "transport": ("transporte y almacenamiento", "transport and storage"), "edu_salud": ("enseñanza y salud públicas", "public education and health"),
    "utilities": ("electricidad, gas y agua", "electricity, gas and water"), "agriculture": ("el agro", "agriculture"),
}


def build() -> None:
    world = load_interim("_world")
    census = load_interim("indec_census")
    cities = json.loads((WEB_DATA / "cities.json").read_text())
    grid = HexGrid(**world["grid"])
    owner, water = world["owner"], world["water"]

    def coastal(cells):
        for i in cells:
            for j in grid.neighbours(i):
                if water[j] != 0:  # not land
                    return True
        return False

    # National employed by branch, from the same P33 sums the cities use.
    nat = {c[2]: 0 for c in CATALOG}
    nat_emp = 0
    for city in cities:
        nat_emp += city.get("employed") or 0
        for _i, _n, key, *_ in CATALOG:
            nat[key] += city["jobs"].get(key) or 0

    out_cities = {}
    for city in cities:
        emp = city.get("employed") or 0
        if not emp or not nat_emp:
            out_cities[city["id"]] = None
            continue
        coast = coastal(city.get("footprint") or [])
        districts = []
        for did, _name, key, _color, _badge, needs_coast in CATALOG:
            if needs_coast and not coast:
                continue
            jobs = city["jobs"].get(key) or 0
            if jobs < 1000 or not nat[key]:
                continue
            share = jobs / emp
            nat_share = nat[key] / nat_emp
            lq = share / nat_share if nat_share else None
            if lq is None or lq < 1.25:
                continue
            districts.append({
                "id": did, "lq": round(lq, 2), "emp": jobs, "share": round(share, 3),
                "avg_pay": None, "sub": None, "sub_lq": None, "sub_emp": None,
                "sub_lower_bound": False, "via": "broad",
                "strength": round(jobs - jobs / lq), "suppressed": 0, "lower_bound": False,
            })
        districts.sort(key=lambda d: -d["strength"])
        districts = districts[:5]
        badge = None
        strong = [d for d in districts if d["lq"] >= 2 and d["share"] >= 0.08]
        pick = (strong or districts[:1])
        if pick:
            d = max(pick, key=lambda d: d["lq"])
            cat = next(c for c in CATALOG if c[0] == d["id"])
            cap = city.get("capital") and d["id"] == "government_plaza"
            label = "Ciudad capital" if cap else cat[4]
            lq_es = f"{d['lq']:.1f}".replace(".", ",")
            badge = {
                "id": d["id"], "label": label, "label_en": "Capital city" if cap else CATALOG_EN[d["id"]][1],
                "district": d["id"], "basis": "censo",
                "text": f"{cat[1]}: {lq_es}× la proporción nacional de ocupados en esa rama (Censo 2022, P33).",
                "text_en": f"{CATALOG_EN[d['id']][0]}: {d['lq']:.1f}× the national share of workers in that industry (2022 Census, P33).",
            }
        out_cities[city["id"]] = {
            "emp": emp, "avg_pay": None, "counties": [len(city.get("counties") or []), len(city.get("counties") or [])],
            "top": [], "districts": districts, "badge": badge,
        }

    write_web("districts.json", {
        "version": 1,
        "vintage": "Censo 2022, rama de actividad P33",
        "vintage_en": "2022 Census, industry of employment (P33)",
        "year": 2022,
        "sources": ["indec_census"],
        "rule": {
            "min_lq": 1.25, "min_jobs": 1000, "min_share": 0.01, "specialty_lq": 3.0,
            "specialty_jobs": 5000, "specialty_share": 0.005, "max_per_city": 5,
            "harbor_needs_water": True, "badge_lq": 2.0, "badge_share": 0.08,
            "text": "Un distrito aparece cuando la rama (P33) tiene cociente de localización ≥ 1,25 y al menos 1.000 ocupados. "
            "El puerto además necesita un hexágono costero. La insignia es la rama con LQ ≥ 2 y al menos 8% de los ocupados; "
            "si ninguna llega, se usa la más fuerte. P33 cuenta donde vive la gente, no donde está el establecimiento, "
            "y no separa oficios finos.",
            "text_en": "A district appears when the industry (P33) has a location quotient ≥ 1.25 and at least 1,000 workers. "
            "The harbour also needs a coastal hex. The badge is the industry with LQ ≥ 2 and at least 8% of workers; "
            "if none qualifies, the strongest one is used. P33 counts where people live, not where the workplace is, "
            "and doesn't split detailed trades.",
        },
        "catalog": [
            {"id": i, "name": n, "name_en": CATALOG_EN[i][0], "icon": "d-" + i, "color": col, "naics": [key], "own": [], "sub": {},
             "badge": {"id": i, "label": badge, "label_en": CATALOG_EN[i][1]},
             "description": f"Ocupados en {BRANCH[key][0]} (Censo 2022, P33).",
             "description_en": f"Workers in {BRANCH[key][1]} (2022 Census, P33).", "caveat": None}
            for i, n, key, col, badge, _coast in CATALOG
        ],
        "industries": {},
        "national": {"emp": nat_emp, "avg_pay": None},
        "cities": out_cities,
    })
    badges = sum(1 for v in out_cities.values() if v and v.get("badge"))
    print(f"    districts for {sum(1 for v in out_cities.values() if v)} cities, {badges} badges")
