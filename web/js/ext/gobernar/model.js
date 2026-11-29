// Gobernar: the yearly national game (2025–2050). Official opening figures are copied from nation.json
// with their vintages. Everything that changes after the first end-of-year is a game projection and is
// labelled as such. There is no official treasury or R&D series in the data: those HUD slots stay «sin dato».
// Stability is a game index derived from poverty and unemployment (formula in startingStability()). No armies.

export const START_YEAR = 2025;
export const END_YEAR = 2050;
export const SAVE_KEY = "argenciv.gobernar.v1";
export const EFFORT_KEYS = ["activity", "welfare", "culture"];
export const EFFORT_DEFAULT = { activity: 40, welfare: 40, culture: 20 };
export const BUILDINGS = ["campus", "hospital", "industry", "port", "park"];
export const BUILD_SLOTS_PER_YEAR = 1;
export const BUILD_MAX_PER_CITY = 2;
export const CITY_COUNT = 12; // largest listed cities, by census population
export const COLLAPSE_AT = 15; // game stability index; at or below, the run ends

/** Annualised rate from a total change over n years (e.g. Censo 2010–2022 +14,4% → ~1,13% a year). */
export function annualRate(total, years) {
  if (!(years > 0) || !(total > -1)) return 0;
  return (1 + total) ** (1 / years) - 1;
}

/** Game stability at the opening snapshot: 100 − 0,6×poverty% − unemployment%. Not an official index. */
export function startingStability(pobreza, unemployment) {
  return clamp(100 - 0.6 * (pobreza * 100) - unemployment * 100, 0, 100);
}

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Official opening snapshot from nation.json (and the 12 largest cities). Missing series stay null. */
export function officialSnapshot(nationFile, cities) {
  const n = nationFile?.nation || {};
  const popYears = Array.isArray(n.growth_years) && n.growth_years.length === 2 ? n.growth_years : [2010, 2022];
  const listed = [...(cities || [])].filter((c) => c.population > 0).sort((a, b) => b.population - a.population).slice(0, CITY_COUNT)
    .map((c) => ({ id: c.id, name: c.name, population: c.population, cell: c.cell }));
  return {
    population: n.population ?? null,
    popGrowth: Number.isFinite(n.growth) ? n.growth : null,
    popYears,
    pbg: n.pbg ?? null,
    pbgPc: n.pbg_pc ?? null,
    pbgYear: n.pbg_pc_year ?? null,
    gdp: n.gdp ?? null,
    gdpYear: n.gdp_year ?? null,
    act2025: n.act_2025 ?? null,
    actVintage: nationFile?.act_vintage || null,
    actVintageEn: nationFile?.act_vintage_en || null,
    pobreza: n.pobreza?.v ?? null,
    indigencia: n.indigencia?.v ?? null,
    pobrezaPeriod: n.pobreza_period || null,
    pobrezaPeriodEn: n.pobreza_period_en || null,
    pobrezaVintage: nationFile?.pobreza_vintage || null,
    pobrezaVintageEn: nationFile?.pobreza_vintage_en || null,
    unemployment: n.unemployment ?? null,
    privJobs: n.priv_jobs ?? null,
    privJobsPeriod: n.priv_jobs_period || null,
    privJobsPeriodEn: n.priv_jobs_period_en || null,
    oedeVintage: nationFile?.oede_vintage || null,
    oedeVintageEn: nationFile?.oede_vintage_en || null,
    censusVintage: nationFile?.vintage || null,
    censusVintageEn: nationFile?.vintage_en || null,
    pbgVintage: nationFile?.pbg_vintage || null,
    pbgVintageEn: nationFile?.pbg_vintage_en || null,
    gdpVintage: nationFile?.gdp_vintage || null,
    gdpVintageEn: nationFile?.gdp_vintage_en || null,
    cities: listed,
  };
}

/** Three game ambitions, with official starting figures cited. Targets are game goals, not forecasts. */
export function makeAmbitions(off) {
  const jobsTarget = off.privJobs != null ? Math.round(off.privJobs * 1.08) : null;
  const povTarget = 0.25;
  const pbgTarget = off.pbgPc != null ? off.pbgPc * 1.2 : null;
  return [
    { id: "jobs", deadline: 2040, start: off.privJobs, target: jobsTarget },
    { id: "poverty", deadline: 2042, start: off.pobreza, target: povTarget, lowerIsBetter: true },
    { id: "pbg", deadline: 2050, start: off.pbgPc, target: pbgTarget },
  ];
}

function ambitionMet(a, st) {
  if (a.target == null) return false;
  if (a.id === "jobs") return st.privJobs >= a.target;
  if (a.id === "poverty") return st.pobreza <= a.target;
  if (a.id === "pbg") return st.pbgPc >= a.target;
  return false;
}

export function newGame(nationFile, cities, { seed } = {}) {
  const official = officialSnapshot(nationFile, cities);
  const seedN = (seed >>> 0) || ((Math.random() * 0xffffffff) >>> 0) || 1;
  const st = {
    v: 1,
    year: START_YEAR,
    seed: seedN,
    rngN: seedN,
    official,
    pop: official.population,
    pbg: official.pbg,
    pbgPc: official.pbgPc,
    lastGrowth: official.act2025 ?? 0.02,
    pobreza: official.pobreza,
    indigencia: official.indigencia,
    unemployment: official.unemployment,
    privJobs: official.privJobs,
    stability: startingStability(official.pobreza ?? 0.3, official.unemployment ?? 0.08),
    soft: 50, // game culture / soft-power meter; not an official series
    effort: { ...EFFORT_DEFAULT },
    buildings: [], // {cityId, type, year}
    queued: null, // {cityId, type} to complete at the end of this year
    projects: 0, // game capabilities completed (0–6)
    ambitions: makeAmbitions(official),
    log: [],
    event: null, // current pending event {id, year} or null
    eventChoice: null,
    ended: null, // "score" | "collapse" | null
    skipReports: false,
  };
  return st;
}

export function effortSum(e) {
  return EFFORT_KEYS.reduce((s, k) => s + (e[k] || 0), 0);
}

export function setEffort(st, key, value) {
  const v = Math.max(0, Math.min(100, Math.round(value / 5) * 5));
  const e = { ...st.effort };
  const others = EFFORT_KEYS.filter((k) => k !== key);
  const rest = 100 - v;
  const prevRest = others.reduce((s, k) => s + e[k], 0) || 1;
  e[key] = v;
  let acc = 0;
  others.forEach((k, i) => {
    if (i === others.length - 1) e[k] = rest - acc;
    else {
      e[k] = Math.round((e[k] / prevRest) * rest / 5) * 5;
      acc += e[k];
    }
  });
  // keep them in 0–100
  others.forEach((k) => { e[k] = Math.max(0, Math.min(100, e[k])); });
  const drift = 100 - effortSum(e);
  if (drift) e[others[others.length - 1]] = Math.max(0, e[others[others.length - 1]] + drift);
  st.effort = e;
  return st;
}

export function canQueue(st, cityId, type) {
  if (st.queued) return false;
  if (!BUILDINGS.includes(type)) return false;
  if (!st.official.cities.some((c) => c.id === cityId)) return false;
  const here = st.buildings.filter((b) => b.cityId === cityId);
  if (here.length >= BUILD_MAX_PER_CITY) return false;
  if (here.some((b) => b.type === type)) return false;
  return true;
}

export function queueBuilding(st, cityId, type) {
  if (!canQueue(st, cityId, type)) return false;
  st.queued = { cityId, type };
  return true;
}

export function clearQueue(st) {
  st.queued = null;
}

function rngOf(st) {
  const r = mulberry32(st.rngN);
  const n = r();
  st.rngN = (st.rngN + 0x9e3779b9) >>> 0;
  return n;
}

/** Apply one year. `eventFx` is {pbg, pobreza, jobs, unemp, stability, soft, pop} from the chosen event, already in pp or fractions as documented in events.js. */
export function endYear(st, eventFx = {}) {
  if (st.ended) return st;
  const year = st.year;
  const e = st.effort;
  const act = ((e.activity ?? 0) - 34) / 33; // 0 ≈ even split
  const wel = ((e.welfare ?? 0) - 33) / 33;
  const cul = ((e.culture ?? 0) - 20) / 30;

  const built = st.queued ? { ...st.queued, year } : null;
  if (built) {
    st.buildings.push(built);
    st.queued = null;
  }
  const kinds = new Set(st.buildings.map((b) => b.type));
  let bPbg = 0, bPov = 0, bJobs = 0, bStab = 0, bSoft = 0;
  if (kinds.has("industry")) { bPbg += 0.0015; bJobs += 0.0012; bStab -= 0.3; }
  if (kinds.has("port")) { bPbg += 0.0012; }
  if (kinds.has("campus")) { bPov -= 0.0008; bJobs += 0.0006; }
  if (kinds.has("hospital")) { bPov -= 0.0008; bStab += 0.5; }
  if (kinds.has("park")) { bStab += 0.4; bSoft += 1; }
  // game capabilities: every 3 finished buildings counts as one project (max 6)
  st.projects = Math.min(6, Math.floor(st.buildings.length / 3) + (kinds.size >= 4 ? 1 : 0));

  const popYears = st.official.popYears;
  const popSpan = (popYears?.[1] ?? 2022) - (popYears?.[0] ?? 2010);
  const popRate = st.official.popGrowth != null ? annualRate(st.official.popGrowth, popSpan) : 0.01;
  const popFx = (eventFx.pop || 0);
  // Population follows the 2010–2022 census annualised rate, plus small event shocks. No extra invented growth.
  const newPop = st.pop * (1 + popRate + popFx);

  const targetG = 0.018;
  const effortG = 0.008 * act - 0.004 * wel;
  const evG = eventFx.pbg || 0;
  const g = clamp(0.4 * st.lastGrowth + 0.6 * targetG + effortG + bPbg + evG, -0.035, 0.055);
  const newPbg = st.pbg * (1 + g);
  const newPc = newPbg / newPop;

  const evPov = eventFx.pobreza || 0;
  const newPov = clamp(st.pobreza - 0.005 * wel - 0.12 * Math.max(g, 0) + 0.15 * Math.max(-g, 0) + bPov + evPov, 0.12, 0.55);
  const evUn = eventFx.unemp || 0;
  const newUn = clamp(st.unemployment - 0.003 * wel - 0.08 * g + evUn, 0.04, 0.2);
  const evJobs = eventFx.jobs || 0;
  const newJobs = st.privJobs * (1 + 0.0015 * wel + 0.09 * g + bJobs + evJobs);

  const evSt = eventFx.stability || 0;
  const evSoft = eventFx.soft || 0;
  let newSoft = clamp(st.soft + 1.4 * cul + bSoft + evSoft - 0.15, 0, 100);
  const stabFromPov = startingStability(newPov, newUn);
  let newStab = clamp(0.55 * stabFromPov + 0.35 * st.stability + 0.08 * (newSoft - 50) + bStab + evSt - (act > 1.3 ? 1.2 : 0), 0, 100);
  if (newPov > 0.36) newStab = clamp(newStab - 3, 0, 100);
  if (newPov > 0.42) newStab = clamp(newStab - 5, 0, 100);
  if (newSoft < 25) newStab = clamp(newStab - 2, 0, 100);

  const delta = {
    year,
    g,
    pop: newPop - st.pop,
    pbg: newPbg - st.pbg,
    pbgPc: newPc - st.pbgPc,
    pobreza: newPov - st.pobreza,
    unemployment: newUn - st.unemployment,
    privJobs: newJobs - st.privJobs,
    stability: newStab - st.stability,
    soft: newSoft - st.soft,
    building: built,
    event: st.event ? { id: st.event.id, choice: st.eventChoice } : null,
  };

  const oldPov = st.pobreza;
  st.pop = newPop;
  st.pbg = newPbg;
  st.pbgPc = newPc;
  st.lastGrowth = g;
  st.pobreza = newPov;
  st.indigencia = clamp((st.indigencia ?? 0.075) * (newPov / (oldPov || newPov)), 0.02, 0.25);
  st.unemployment = newUn;
  st.privJobs = newJobs;
  st.stability = newStab;
  st.soft = newSoft;
  st.log.push(delta);
  st.event = null;
  st.eventChoice = null;

  for (const a of st.ambitions) {
    if (!a.met && year <= a.deadline && ambitionMet(a, st)) {
      a.met = true;
      a.metYear = year;
    }
  }

  if (st.stability <= COLLAPSE_AT) {
    st.ended = "collapse";
  } else if (year >= END_YEAR) {
    st.ended = "score";
  } else {
    st.year = year + 1;
  }
  return { state: st, report: delta };
}

export function scoreBreakdown(st) {
  const off = st.official;
  const met = st.ambitions.filter((a) => a.met).length;
  const ambition = met * 100;
  const povPts = off.pobreza != null ? clamp((off.pobreza - st.pobreza) / 0.15, -1, 1) * 80 : 0;
  const pbgPts = off.pbgPc ? clamp((st.pbgPc / off.pbgPc - 1) / 0.25, -1, 1) * 80 : 0;
  const jobPts = off.privJobs ? clamp((st.privJobs / off.privJobs - 1) / 0.12, -1, 1) * 60 : 0;
  const stabPts = (st.stability - 50) / 50 * 40;
  const buildPts = st.buildings.length * 8 + st.projects * 10;
  const parts = [
    { id: "ambitions", pts: ambition },
    { id: "poverty", pts: povPts },
    { id: "pbg", pts: pbgPts },
    { id: "jobs", pts: jobPts },
    { id: "stability", pts: stabPts },
    { id: "buildings", pts: buildPts },
  ];
  if (st.ended === "collapse") parts.push({ id: "collapse", pts: -80 });
  const total = Math.round(parts.reduce((s, p) => s + p.pts, 0));
  return { total, parts: parts.map((p) => ({ ...p, pts: Math.round(p.pts) })), met };
}

export function saveGame(st) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(st));
    return true;
  } catch {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const st = JSON.parse(raw);
    if (!st || st.v !== 1 || !st.official) return null;
    return st;
  } catch {
    return null;
  }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* private mode */ }
}

export function hasSave() {
  return !!loadGame();
}

export function roll(st) {
  const r = mulberry32(st.rngN || 1)();
  st.rngN = (st.rngN + 0x9e3779b9) >>> 0;
  return r;
}

export { clamp, rngOf, ambitionMet, mulberry32 };
