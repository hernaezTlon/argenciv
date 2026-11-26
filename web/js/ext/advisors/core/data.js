// The advisors' data model for Argentina: three map "levels" (provincias, ciudades, departamentos) of rows with
// typed fields, plus the links between rows and the hex map (row → highlight, cell → row). Built once from app.data.
//
//   level = {id, label, noun, rows: [row], fields: [field], field(key), value(row, key),
//            highlight(rows, opts) → app.state.highlight, rowAtCell(cell) → row | null, focus(row), byKey: Map}
//   row   = {key, name, sub, level, ref, v: {fieldKey: value}}
//   field = {key, label, format, unit, higher_is, source, description, lens?, group}
// Every label and description comes from the i18n dictionary (fld.<key>, fld.<key>.u, fld.<key>.d), so a field reads
// in one language only. A value the sources do not have is null and shows as "sin dato" / "no data", never 0.
import { fin, ratio } from "./util.js";
import { frameBox } from "./frame.js";
import { t, tOr, loc } from "../../../i18n.js";

export const LAND_KEYS = ["forest", "crop", "developed"];
export const LAND_COLOR = { forest: "#3f7a3a", crop: "#d2c457", developed: "#9a8f9e" };
export const landLabel = (k) => t(`fld.${k}`);

// Department measures rolled up to provinces and cities as population-weighted means (shares of people).
const ROLLUP = ["unemployment", "bachelors", "elders", "agriculture"];
// Lenses that show the same measure on the map.
const LENS = {
  population: "density", density: "density", growth: "growth", unemployment: "unemployment", bachelors: "bachelors", elders: "elders",
  agriculture: "agriculture", health_per_10k: "health", forest: "forest", crop: "crop", pbg_pc: "pbg_pc", pbg_growth: "pbg_growth",
  ipcf_median: "ipcf", itf_median: "itf", m2_usd: "m2_usd", pobreza: "pobreza", indigencia: "indigencia", act_2025: "act_2025",
  act_ytd: "act_ytd", wage_priv: "wage_prov", wage_dept: "wage_dept", wage_dept_jobs_yoy: "jobs_dept",
};

export function buildData(app) {
  const { cities = [], states = [], nation = {}, counties, resources, sources = [] } = app.data;
  const w = app.w;
  const grid = w.grid;
  const owner = w.raw.owner;
  const countyOf = w.raw.county || [];
  const n = grid.size;

  // --- cell indexes ---------------------------------------------------------------------------------------------
  const stateCells = new Map();
  const countyCells = new Map();
  for (let i = 0; i < n; i++) {
    const o = owner[i];
    if (!(o >= 0)) continue;
    if (!stateCells.has(o)) stateCells.set(o, []);
    stateCells.get(o).push(i);
    const c = countyOf[i];
    if (c >= 0) {
      if (!countyCells.has(c)) countyCells.set(c, []);
      countyCells.get(c).push(i);
    }
  }
  const cellMetro = new Map();
  for (let k = cities.length - 1; k >= 0; k--) for (const cell of cities[k].footprint || []) cellMetro.set(cell, cities[k]);
  for (const c of cities) if (c.cell != null) cellMetro.set(c.cell, c);

  const srcById = new Map(sources.map((s) => [s.id, s]));
  const nat = nation.nation || {};
  const lensOk = (k) => (LENS[k] && app.lensById?.get(LENS[k]) ? LENS[k] : null);

  const F = (key, format, o = {}) => ({
    key, format, label: t(`fld.${key}`), unit: tOr(`fld.${key}.u`, ""), description: tOr(`fld.${key}.d`, ""),
    higher_is: o.higher_is || "neutral", source: o.source || "", group: o.group || "economy", lens: o.lens === undefined ? lensOk(key) : o.lens,
  });

  // --- department rows and roll-ups -----------------------------------------------------------------------------
  const cRows = [];
  const roll = { states: new Map(), metros: new Map() };
  if (counties) {
    const col = Object.fromEntries(counties.columns.map((k, j) => [k, j]));
    counties.rows.forEach((r, i) => cRows.push({ r, i }));
    const add = (map, key, r) => {
      if (key == null) return;
      let a = map.get(key);
      if (!a) map.set(key, (a = { pop: 0, land: 0, s: {}, wt: {} }));
      const pop = r[col.population];
      if (fin(pop)) a.pop += pop;
      if (fin(r[col.land_km2])) a.land += r[col.land_km2];
      for (const k of ROLLUP) {
        const v = r[col[k]];
        if (fin(v) && fin(pop) && pop > 0) { a.s[k] = (a.s[k] || 0) + v * pop; a.wt[k] = (a.wt[k] || 0) + pop; }
      }
    };
    for (const { r } of cRows) {
      add(roll.states, r[col.state], r);
      add(roll.metros, r[col.cbsa], r);
    }
  }
  const rolled = (map, key) => {
    const a = map.get(key);
    const out = { land_km2: null, density: null };
    for (const k of ROLLUP) out[k] = null;
    if (!a) return out;
    out.land_km2 = a.land || null;
    out.density = a.land > 0 ? a.pop / a.land : null;
    for (const k of ROLLUP) out[k] = a.wt[k] ? a.s[k] / a.wt[k] : null;
    return out;
  };

  // --- provinces ------------------------------------------------------------------------------------------------
  const stateRows = (Array.isArray(states) ? states : []).map((s, idx) => {
    const r = rolled(roll.states, s.abbr);
    return {
      key: s.abbr, name: s.name, sub: s.abbr, level: "states", ref: idx,
      v: {
        name: s.name, region: regionOf(s),
        population: s.population ?? null, growth: s.growth ?? null, employed: s.employed ?? null,
        unemployment: s.unemployment ?? r.unemployment,
        pbg_pc: s.pbg_pc ?? null, pbg_growth: s.pbg_growth ?? null, act_2025: s.act_2025 ?? null, act_ytd: s.act_ytd ?? null,
        priv_jobs: s.priv_jobs ?? null, priv_jobs_yoy: s.priv_jobs_yoy ?? null, wage_priv: s.wage_priv ?? null,
        ipcf_median: s.ipcf_median ?? null, itf_median: s.itf_median ?? null,
        pobreza_reg: s.pobreza_region?.pobreza?.v ?? null,
        land_km2: r.land_km2, density: r.density, bachelors: r.bachelors, elders: r.elders, agriculture: r.agriculture,
        ...Object.fromEntries(LAND_KEYS.map((k) => [k, s.land?.[k] ?? null])),
      },
    };
  });
  const states_ = makeLevel({
    id: "states", label: t("adv.lv.states"), noun: t("adv.lv.state"),
    rows: stateRows,
    fields: [
      F("name", "text", { group: "name" }), F("region", "text", { group: "name" }),
      F("population", "int", { source: "indec_census", group: "people" }), F("growth", "signed", { source: "indec_census", group: "people" }),
      F("density", "float", { source: "indec_census", group: "people" }), F("elders", "pct", { source: "indec_census", group: "people" }),
      F("pbg_pc", "ars", { source: "cepal_vab", higher_is: "good" }), F("pbg_growth", "signed", { source: "cepal_vab", higher_is: "good" }),
      F("act_2025", "signed", { source: "indec_emae", higher_is: "good" }), F("act_ytd", "signed", { source: "indec_emae", higher_is: "good" }),
      F("priv_jobs", "int", { source: "oede_sipa" }), F("priv_jobs_yoy", "signed", { source: "oede_sipa", higher_is: "good" }),
      F("wage_priv", "ars", { source: "oede_sipa", higher_is: "good" }),
      F("employed", "int", { source: "indec_census" }), F("unemployment", "pct", { source: "indec_census", higher_is: "bad", group: "prosperity" }),
      F("ipcf_median", "ars", { source: "indec_eph", higher_is: "good", group: "prosperity" }), F("itf_median", "ars", { source: "indec_eph", higher_is: "good", group: "prosperity" }),
      F("pobreza_reg", "pct", { source: "indec_pobreza", higher_is: "bad", group: "prosperity", lens: null }),
      F("bachelors", "pct", { source: "indec_census", higher_is: "good", group: "knowledge" }), F("agriculture", "pct", { source: "indec_census", group: "economy" }),
      F("land_km2", "km2", { source: "ign_boundaries", group: "land" }),
      ...LAND_KEYS.map((k) => F(k, "pct", { source: k === "developed" ? "natural_earth" : "ign_land", group: "land" })),
    ],
    highlight: (rows) => ({ states: new Set(rows.map((r) => r.ref)) }),
    rowAtCell: (cell) => (owner[cell] >= 0 ? stateRows[owner[cell]] || null : null),
    focus: (row) => app.selectState(row.ref, { fly: true }),
    cellsOf: (row) => stateCells.get(row.ref) || [],
  });

  // --- cities ---------------------------------------------------------------------------------------------------
  const metroRows = cities.map((c) => {
    const r = rolled(roll.metros, c.id);
    return {
      key: c.id, name: c.name, sub: (c.states || []).join("–"), level: "metros", ref: c,
      v: {
        name: c.name, states: (c.states || []).join("–"),
        population: c.population ?? null, employed: c.employed ?? null, unemployment: c.unemployment ?? r.unemployment,
        ipcf_median: c.ipcf_median ?? null, itf_median: c.itf_median ?? null,
        pobreza: c.pobreza?.v ?? null, indigencia: c.indigencia?.v ?? null,
        wage_dept: c.wage_dept ?? null, wage_dept_jobs_yoy: c.wage_dept_jobs_yoy ?? null,
        m2_usd: c.m2_usd?.v ?? null, rent_2amb: c.rent_2amb?.v ?? null, rent_ratio: c.rent_ratio?.v ?? null,
        land_km2: r.land_km2, density: r.density, bachelors: r.bachelors, elders: r.elders, agriculture: r.agriculture,
      },
    };
  });
  const metroByCity = new Map(metroRows.map((r) => [r.ref, r]));
  const metros = makeLevel({
    id: "metros", label: t("adv.lv.metros"), noun: t("adv.lv.metro"),
    rows: metroRows,
    fields: [
      F("name", "text", { group: "name" }), F("states", "text", { group: "name" }),
      F("population", "int", { source: "indec_census", group: "people" }), F("density", "float", { source: "indec_census", group: "people" }),
      F("elders", "pct", { source: "indec_census", group: "people" }),
      F("employed", "int", { source: "indec_census" }), F("unemployment", "pct", { source: "indec_census", higher_is: "bad", group: "prosperity" }),
      F("wage_dept", "ars", { source: "oede_sipa", higher_is: "good" }), F("wage_dept_jobs_yoy", "signed", { source: "oede_sipa", higher_is: "good" }),
      F("ipcf_median", "ars", { source: "indec_eph", higher_is: "good", group: "prosperity" }), F("itf_median", "ars", { source: "indec_eph", higher_is: "good", group: "prosperity" }),
      F("pobreza", "pct", { source: "indec_pobreza", higher_is: "bad", group: "prosperity" }), F("indigencia", "pct", { source: "indec_pobreza", higher_is: "bad", group: "prosperity" }),
      F("m2_usd", "usd", { source: "zonaprop", group: "prosperity" }), F("rent_2amb", "ars", { source: "zonaprop", group: "prosperity" }),
      F("rent_ratio", "pct", { source: "zonaprop", higher_is: "bad", group: "prosperity" }),
      F("bachelors", "pct", { source: "indec_census", higher_is: "good", group: "knowledge" }), F("agriculture", "pct", { source: "indec_census" }),
      F("land_km2", "km2", { source: "ign_boundaries", group: "land" }),
    ],
    highlight: (rows, o = {}) => {
      const cells = new Set();
      for (const r of rows) for (const c of r.ref.footprint || [r.ref.cell]) cells.add(c);
      return { cells, cities: rows.length <= (o.ringMax ?? 30) ? new Set(rows.map((r) => r.key)) : undefined };
    },
    rowAtCell: (cell) => { const c = cellMetro.get(cell); return c ? metroByCity.get(c) : null; },
    focus: (row) => app.selectCity(row.ref, { fly: true }),
    cellsOf: (row) => row.ref.footprint || [row.ref.cell],
  });

  // --- departments ----------------------------------------------------------------------------------------------
  let counties_ = null;
  if (counties) {
    const cols = counties.columns;
    const cityName = new Map(cities.map((c) => [c.id, c.name]));
    const countyRows = cRows.map(({ r, i }) => {
      const v = {};
      cols.forEach((k, j) => (v[k] = r[j]));
      v.metro = v.cbsa ? cityName.get(v.cbsa) || null : null;
      return { key: v.geoid, name: v.name, full: v.name, sub: v.state, level: "counties", ref: i, v };
    });
    const worldIdx = new Map((w.raw.counties || []).map((c, k) => [c.geoid, k]));
    for (const row of countyRows) row.ref = worldIdx.get(row.key) ?? row.ref;
    const rowByWorld = new Map(countyRows.map((r) => [r.ref, r]));
    const cellsOfRow = (r) => countyCells.get(r.ref) || (Number.isInteger(r.v.cell) ? [r.v.cell] : []);
    const SRC = Object.fromEntries(counties.fields.map((f) => [f.key, f.source]));
    const HI = Object.fromEntries(counties.fields.map((f) => [f.key, f.higher_is]));
    const GROUP = { population: "people", density: "people", elders: "people", unemployment: "prosperity", bachelors: "knowledge", health_per_10k: "knowledge", land_km2: "land", forest: "land", crop: "land", developed: "land" };
    const fields = [F("name", "text", { group: "name" }), F("state", "text", { group: "name" }), F("metro", "text", { group: "name" }),
      ...counties.fields.filter((f) => !["geoid", "name", "state", "cbsa", "cell", "pasture"].includes(f.key))
        .map((f) => F(f.key, f.format, { source: SRC[f.key], higher_is: HI[f.key], group: GROUP[f.key] || "economy" }))];
    counties_ = makeLevel({
      id: "counties", label: t("adv.lv.counties"), noun: t("adv.lv.county"),
      rows: countyRows, fields,
      highlight: (rows) => {
        const cells = new Set();
        for (const r of rows) for (const c of cellsOfRow(r)) cells.add(c);
        return { cells };
      },
      rowAtCell: (cell) => (countyOf[cell] >= 0 ? rowByWorld.get(countyOf[cell]) || null : null),
      focus: (row) => {
        let cells = cellsOfRow(row);
        if (!cells.length && row.v.cbsa) cells = cities.find((c) => c.id === row.v.cbsa)?.footprint || [];
        if (!cells.length) return;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const c of cells) {
          const x = grid.cx(c), y = grid.cy(c);
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        const R = grid.R * 6;
        frameBox(app, { x0: x0 - R, y0: y0 - R, x1: x1 + R, y1: y1 + R }, { pad: 24, maxScale: 2.4 });
      },
      cellsOf: (row) => cellsOfRow(row),
    });
  }

  // --- INDEC aglomerados (EPH): not a map level, but each one points at its largest city on the map --------------
  const cityById = new Map(cities.map((c) => [c.id, c]));
  const aglomerados = (nat.aglomerados || []).map((a) => ({
    key: `ag${a.code}`, code: a.code, name: a.name, province: a.province, region: a.region,
    pobreza: a.pobreza?.v ?? null, pobreza_cv: a.pobreza?.cv ?? null, pobreza_flag: a.pobreza?.flag ?? null,
    indigencia: a.indigencia?.v ?? null, indigencia_cv: a.indigencia?.cv ?? null, indigencia_flag: a.indigencia?.flag ?? null,
    poor_thousands: a.poor_thousands ?? null, ipcf_median: a.ipcf_median ?? null, itf_median: a.itf_median ?? null,
    sample: a.sample ?? null, households_sample: a.households_sample ?? null,
    city: a.city ? metroByCity.get(cityById.get(a.city)) || null : null,
  }));

  const items = resources?.items || [];
  const typeById = new Map((resources?.types || []).map((x) => [x.id, x]));
  return {
    app, nation, nat,
    levels: { states: states_, metros, counties: counties_ },
    stateCells, countyCells, cellMetro, metroByCity, aglomerados,
    items, typeById,
    source: (id) => srcById.get(id) || null,
  };
}

// The EPH region of a province (the region named on its poverty block), in the page language.
function regionOf(s) {
  const r = s.pobreza_region?.name;
  return r ? tOr(`region.${r}`, r) : null;
}

function makeLevel(def) {
  const fieldByKey = new Map(def.fields.map((f) => [f.key, f]));
  const byKey = new Map(def.rows.map((r) => [r.key, r]));
  return {
    ...def,
    byKey,
    field: (k) => fieldByKey.get(k) || null,
    value: (row, k) => row.v[k] ?? null,
    numericFields: () => def.fields.filter((f) => f.format !== "text"),
    /** Numeric fields that have a value in at least one row (fields null everywhere are left out of pickers). */
    usableFields: () => def.fields.filter((f) => f.format !== "text" && def.rows.some((r) => fin(r.v[f.key]))),
  };
}

/** The highlight for a set of rows of one level, with defaults (gold outline, other land dimmed when asked). */
export function rowsHighlight(level, rows, opts = {}) {
  if (!level || !rows || !rows.length) return null;
  const one = rows.length === 1 ? rows[0] : null;
  const label = opts.label ?? (one ? (one.level === "states" ? one.name : `${one.full || one.name}${one.sub ? `, ${one.sub}` : ""}`) : "");
  return { ...level.highlight(rows, opts), dimOthers: !!opts.dim, color: opts.color, label };
}

export { ratio, loc };
