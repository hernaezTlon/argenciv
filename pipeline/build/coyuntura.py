"""Recent-economy figures (2025–2026) for provinces, departments and the nation.

Not a builder: places.py calls these helpers. Everything here comes from two sources:

* ``indec_emae``: INDEC's monthly activity index (EMAE) by activity letter, national;
* ``oede_sipa``: OEDE/SIPA registered private jobs by province and letter (quarterly), average
  registered private wage by province (monthly) and jobs and wages by department (monthly, experimental).

The provincial activity indicator is **experimental**. It follows the shift-share method that the
Instituto Interdisciplinario de Economía Política (IIEP, UBA–CONICET) uses for its provincial
activity estimates: each province's growth is the average of INDEC's national growth by sector,
weighted by that province's share of registered private jobs in each sector,

    g_p = Σ_s w_{p,s} · (EMAE_s, period / EMAE_s, base) − 1,  w_{p,s} = jobs_{p,s} / Σ_s jobs_{p,s}.

It captures only differences in sector mix: a province whose industry grew faster than the
national industry is not seen. Public administration (letter L) has no private jobs and is left
out, as are informal jobs. It is not an official provincial GDP.
"""

from __future__ import annotations

MONTH_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
BONUS_MONTHS = {"06", "12"}  # June and December wages include the aguinaldo (half-month bonus)
# OEDE's department file still uses Tierra del Fuego's pre-2022 codes.
DEPT_CODE_FIX = {"94007": "94008", "94014": "94015"}


def month_label(ym: str) -> str:
    y, m = ym.split("-")
    return f"{MONTH_ES[int(m) - 1]} {y}"


MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def month_label_en(ym: str) -> str:
    y, m = ym.split("-")
    return f"{MONTH_EN[int(m) - 1]} {y}"


def quarter_label_en(q: str) -> str:
    y, n = q.split("-Q")
    return f"Q{n} {y}"


def ytd_label_en(emae) -> str:
    ly, lm = map(int, emae["last"].split("-"))
    return f"Jan–{MONTH_EN[lm - 1]} {ly}"


def quarter_label(q: str) -> str:
    y, n = q.split("-Q")
    return f"{n}T {y}"


def _mean(xs):
    xs = [x for x in xs if x is not None]
    return sum(xs) / len(xs) if xs else None


def _weights(emp_prov: dict, year: int):
    """Average share of each letter in the province's registered private jobs over `year`'s quarters."""
    qs = [f"{year}-Q{i}" for i in range(1, 5) if f"{year}-Q{i}" in emp_prov]
    if len(qs) < 4:
        return None
    letters = {k for q in qs for k in emp_prov[q] if k != "total"}
    avg = {k: _mean([emp_prov[q].get(k) for q in qs]) or 0 for k in letters}
    tot = sum(avg.values())
    return {k: v / tot for k, v in avg.items()} if tot else None


def _ratio(emae, letter, months_now, months_base):
    a = _mean([emae["monthly"][m].get(letter) for m in months_now if m in emae["monthly"]])
    b = _mean([emae["monthly"][m].get(letter) for m in months_base if m in emae["monthly"]])
    return a / b if a and b else None


def activity_periods(emae):
    """The two windows: full year 2025 vs 2024, and January–last month of 2026 vs the same months of 2025."""
    last = emae["last"]
    ly, lm = map(int, last.split("-"))
    full = (
        [f"2025-{m:02d}" for m in range(1, 13)],
        [f"2024-{m:02d}" for m in range(1, 13)],
        2024,
    )
    ytd = (
        [f"{ly}-{m:02d}" for m in range(1, lm + 1)],
        [f"{ly - 1}-{m:02d}" for m in range(1, lm + 1)],
        ly - 1,
    )
    return {"2025": full, str(ly): ytd}, f"ene–{MONTH_ES[lm - 1]} {ly}"


def activity(emae, emp_prov):
    """{'2025': growth, '2026': growth} for one province's (or the nation's) job mix; None when incomplete."""
    periods, _ = activity_periods(emae)
    out = {}
    for key, (now, base, wyear) in periods.items():
        w = _weights(emp_prov, wyear) if emp_prov else None
        if not w or not all(m in emae["monthly"] for m in now + base):
            out[key] = None
            continue
        tot = 0.0
        for letter, share in w.items():
            r = _ratio(emae, letter, now, base)
            if r is None:
                tot = None
                break
            tot += share * r
        out[key] = round(tot - 1, 4) if tot is not None else None
    return out


def national_employment(oede):
    """Sum of the 24 provinces (Buenos Aires counted once)."""
    nat = {}
    for code, series in oede["employment"].items():
        if len(code) != 2:
            continue
        for q, row in series.items():
            d = nat.setdefault(q, {})
            for k, v in row.items():
                d[k] = d.get(k, 0) + v
    return nat


def jobs_yoy(series, q):
    y, n = q.split("-Q")
    prev = f"{int(y) - 1}-Q{n}"
    a = (series.get(q) or {}).get("total")
    b = (series.get(prev) or {}).get("total")
    return (round(a / b - 1, 4) if a and b else None), a


def wage_month(oede):
    """Latest month without aguinaldo in the provincial wage file."""
    months = sorted({m for s in oede["wages"].values() for m in s})
    return next(m for m in reversed(months) if m[5:] not in BONUS_MONTHS)


def province_wages(oede):
    """{fips: pesos, 'AR': pesos} for the latest non-bonus month. Buenos Aires = jobs-weighted mean of its two parts."""
    m = wage_month(oede)
    w = {k: s.get(m) for k, s in oede["wages"].items()}
    q = oede["last_quarter"]
    ja = (oede["employment"].get("06a", {}).get(q) or {}).get("total")
    jb = (oede["employment"].get("06b", {}).get(q) or {}).get("total")
    if w.get("06a") and w.get("06b") and ja and jb:
        w["06"] = (w["06a"] * ja + w["06b"] * jb) / (ja + jb)
    return {k: (round(v) if v else None) for k, v in w.items() if len(k) == 2}, m


def department_rows(oede):
    """{geoid: {'wage', 'jobs', 'jobs_yoy'}} for the latest month of the department file."""
    m = oede["last_dept_month"]
    prev = f"{int(m[:4]) - 1}{m[4:]}"
    out = {}
    for code, d in oede["departments"].items():
        wage, jobs, jobs0 = d["wage"].get(m), d["jobs"].get(m), d["jobs"].get(prev)
        out[DEPT_CODE_FIX.get(code, code)] = {
            "wage": round(wage) if wage else None,
            "jobs": int(jobs) if jobs else None,
            "jobs_yoy": round(jobs / jobs0 - 1, 4) if jobs and jobs0 else None,
        }
    return out, m


def state_fields(code, emae, oede, prov_wages, wage_m):
    emp = oede["employment"].get(code) if code else national_employment(oede)
    act = activity(emae, emp)
    _, ytd_label = activity_periods(emae)
    yoy, jobs = jobs_yoy(emp or {}, oede["last_quarter"])
    wage = prov_wages.get(code or "AR")
    nat = prov_wages.get("AR")
    return {
        "act_2025": act.get("2025"),
        "act_ytd": next((v for k, v in act.items() if k != "2025"), None),
        "act_ytd_label": ytd_label,
        "act_ytd_label_en": ytd_label_en(emae),
        "priv_jobs": int(jobs) if jobs else None,
        "priv_jobs_yoy": yoy,
        "priv_jobs_period": quarter_label(oede["last_quarter"]),
        "priv_jobs_period_en": quarter_label_en(oede["last_quarter"]),
        "wage_priv": wage,
        "wage_priv_index": round(100 * wage / nat) if wage and nat else None,
        "wage_priv_period": month_label(wage_m),
        "wage_priv_period_en": month_label_en(wage_m),
    }


def city_fields(counties, dept_rows, dept_m):
    """Department wage and jobs for a city: its one department, or (CABA) the city-wide 02000 row."""
    rows = [dept_rows.get(g) for g in counties]
    if counties and all(g.startswith("02") for g in counties):
        rows = [dept_rows.get("02000")]
    rows = [r for r in rows if r and r["wage"] and r["jobs"]]
    if not rows:
        return {"wage_dept": None, "wage_dept_jobs": None, "wage_dept_jobs_yoy": None, "wage_dept_period": None,
                "wage_dept_period_en": None}
    jobs = sum(r["jobs"] for r in rows)
    yoys = [r for r in rows if r["jobs_yoy"] is not None]
    return {
        "wage_dept": round(sum(r["wage"] * r["jobs"] for r in rows) / jobs),
        "wage_dept_jobs": jobs,
        "wage_dept_jobs_yoy": round(sum(r["jobs_yoy"] * r["jobs"] for r in yoys) / sum(r["jobs"] for r in yoys), 4) if yoys else None,
        "wage_dept_period": month_label(dept_m),
        "wage_dept_period_en": month_label_en(dept_m),
    }


# --- third-party estimates (data/curated/estimaciones.json via the "terceros" source) ---------------------------

SERIES_META = ("id", "group", "label", "short", "institution", "published", "period", "kind", "unit", "method",
               "source_url", "source_note", "approx", "nation", "nation_src", "lens",
               "label_en", "short_en", "institution_en", "period_en", "kind_en", "unit_en", "method_en", "source_note_en",
               "nation_src_en")


def terceros_meta(doc):
    """Series descriptions for nation.json (no per-province values)."""
    return [{k: s.get(k) for k in SERIES_META} for s in doc["series"]]


def terceros_state(doc, code):
    """One entry per series for a province; v None (sin dato) when the series does not cover it."""
    out = []
    for s in doc["series"]:
        row = s["values"].get(code) or {}
        out.append({
            "id": s["id"], "v": row.get("v"), "text": row.get("text"), "note": row.get("note"),
            "year": row.get("year"), "period": row.get("period"), "src": row.get("src"), "url": row.get("url"),
            "kind": row.get("kind"),
            **{f"{k}_en": row.get(f"{k}_en") for k in ("text", "note", "period", "src", "kind")},
        })
    return out


MONTH_LONG = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre",
              "noviembre", "diciembre"]


def fecha(iso: str) -> str:
    """'2026-11-01' → '1 de noviembre de 2026'."""
    y, m, d = map(int, iso.split("-"))
    return f"{d} de {MONTH_LONG[m - 1]} de {y}"


# --- INDEC poverty and indigence by aglomerado ----------------------------------------------------------------

def _pov_cell(c):
    return {"v": round(c["persons"] / 100, 4), "cv": c.get("persons_cv"), "flag": c.get("persons_flag")} if c else None


def poverty_city(pob, aglo):
    """Poverty and indigence (share of persons) of the city's EPH aglomerado; None outside the 31 aglomerados."""
    a = pob["aglomerados"].get(aglo or "")
    if not a:
        return {"pobreza": None, "indigencia": None, "pobreza_aglomerado": None, "pobreza_period": pob["period"],
                "pobreza_period_en": pob["period_en"]}
    return {"pobreza": _pov_cell(a["pobreza"]), "indigencia": _pov_cell(a["indigencia"]),
            "pobreza_aglomerado": a["name"], "pobreza_period": pob["period"], "pobreza_period_en": pob["period_en"]}


def poverty_state(pob, code):
    """The province's aglomerados (INDEC does not publish a provincial figure) and its EPH region."""
    region = pob["region_of_province"].get(code)
    reg = pob["regions"].get(region) or {}
    return {
        "pobreza_aglomerados": [
            {"code": c, "name": a["name"], "pobreza": _pov_cell(a["pobreza"]), "indigencia": _pov_cell(a["indigencia"])}
            for c, a in pob["aglomerados"].items() if a["province"] == code
        ],
        "pobreza_region": {"name": region, "pobreza": _pov_cell(reg.get("pobreza")), "indigencia": _pov_cell(reg.get("indigencia"))}
        if region else None,
        "pobreza_period": pob["period"],
        "pobreza_period_en": pob["period_en"],
    }


def poverty_nation(pob):
    return {
        "pobreza": _pov_cell(pob["total"]["pobreza"]), "indigencia": _pov_cell(pob["total"]["indigencia"]),
        "pobreza_period": pob["period"],
        "pobreza_period_en": pob["period_en"],
        "pobreza_regions": {k: {"pobreza": _pov_cell(v["pobreza"]), "indigencia": _pov_cell(v["indigencia"])}
                            for k, v in pob["regions"].items()},
        "pobreza_interior": {"pobreza": _pov_cell(pob["interior"]["pobreza"]), "indigencia": _pov_cell(pob["interior"]["indigencia"])},
    }
