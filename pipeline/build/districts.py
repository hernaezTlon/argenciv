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
            label = "Ciudad capital" if city.get("capital") and d["id"] == "government_plaza" else cat[4]
            badge = {
                "id": d["id"], "label": label, "district": d["id"], "basis": "censo",
                "text": f"{cat[1]}: {d['lq']:.1f}× la proporción nacional de ocupados en esa rama (Censo 2022, P33).",
            }
        out_cities[city["id"]] = {
            "emp": emp, "avg_pay": None, "counties": [len(city.get("counties") or []), len(city.get("counties") or [])],
            "top": [], "districts": districts, "badge": badge,
        }

    write_web("districts.json", {
        "version": 1,
        "vintage": "Censo 2022, rama de actividad P33",
        "year": 2022,
        "sources": ["indec_census"],
        "rule": {
            "min_lq": 1.25, "min_jobs": 1000, "min_share": 0.01, "specialty_lq": 3.0,
            "specialty_jobs": 5000, "specialty_share": 0.005, "max_per_city": 5,
            "harbor_needs_water": True, "badge_lq": 2.0, "badge_share": 0.08,
            "text": "Un distrito aparece cuando la rama (P33) tiene cociente de localización ≥ 1,25 y al menos 1.000 ocupados. "
            "El puerto además necesita un hexágono costero. La insignia es la rama con LQ ≥ 2 y al menos 8% de los ocupados; "
            "si ninguna llega, se usa la más fuerte. P33 cuenta donde vive la gente, no donde está el establecimiento, "
            "y no separa oficios finos: no es el QCEW del mapa de Estados Unidos.",
        },
        "catalog": [
            {"id": i, "name": n, "icon": "d-" + i, "color": col, "naics": [key], "own": [], "sub": {},
             "badge": {"id": i, "label": badge}, "description": f"Ocupados en {key} (Censo 2022, P33).", "caveat": None}
            for i, n, key, col, badge, _coast in CATALOG
        ],
        "industries": {},
        "national": {"emp": nat_emp, "avg_pay": None},
        "cities": out_cities,
    })
    badges = sum(1 for v in out_cities.values() if v and v.get("badge"))
    print(f"    districts for {sum(1 for v in out_cities.values() if v)} cities, {badges} badges")
