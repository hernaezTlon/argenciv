// Policy events for Gobernar. Text lives in the i18n table (gov.ev.*). Effects change only the
// game projection, never an official series. ids are stable for saves and tests.
import { END_YEAR, START_YEAR } from "./model.js";

// fx values: pbg (pp of real PBG growth this year), pobreza (fraction points), jobs (fraction of formal jobs),
// unemp (fraction points), stability (game index points), soft (game meter), pop (pp of population).
const C = (id, fx) => ({ id, fx });

export const EVENTS = [
  {
    id: "inauguration",
    once: true,
    when: (st) => st.year === START_YEAR && !st.log.length,
    weight: 100,
    choices: [C("go", {})],
  },
  {
    id: "harvest",
    when: (st) => st.year % 2 === 0,
    weight: 8,
    choices: [
      C("export", { pbg: 0.008, soft: 2 }),
      C("stock", { pbg: 0.003, pobreza: -0.008, stability: 2 }),
      C("hold", { pbg: 0.002 }),
    ],
  },
  {
    id: "drought",
    when: (st) => st.year % 3 !== START_YEAR % 3,
    weight: 7,
    choices: [
      C("aid", { pbg: -0.006, pobreza: 0.006, stability: 3, welfareHint: true }),
      C("invest", { pbg: -0.01, jobs: 0.004 }),
      C("wait", { pbg: -0.012, pobreza: 0.012, stability: -4 }),
    ],
  },
  {
    id: "election",
    when: (st) => [2027, 2031, 2035, 2039, 2043, 2047].includes(st.year),
    weight: 40,
    choices: [
      C("campaign", { stability: 3, soft: 4, pbg: -0.002 }),
      C("reform", { pobreza: -0.01, jobs: 0.008, stability: -2, pbg: -0.003 }),
      C("lowkey", { stability: 1 }),
    ],
  },
  {
    id: "protest",
    when: (st) => st.pobreza > 0.22 || st.stability < 55,
    weight: 8,
    choices: [
      C("listen", { stability: 4, pobreza: -0.006, pbg: -0.004 }),
      C("jobs", { jobs: 0.01, unemployment: -0.004, pbg: -0.003, stability: 2 }),
      C("firm", { stability: -6, soft: -4 }),
    ],
  },
  {
    id: "terms",
    weight: 7,
    choices: [
      C("open", { pbg: 0.007, jobs: 0.004, pobreza: 0.004 }),
      C("buffer", { pbg: 0.002, stability: 2 }),
      C("close", { pbg: -0.004, stability: 1, soft: -2 }),
    ],
  },
  {
    id: "flood",
    weight: 5,
    choices: [
      C("rebuild", { pbg: -0.006, jobs: 0.006, stability: 3 }),
      C("prevent", { pbg: -0.008, stability: 2 }),
      C("minimal", { pbg: -0.003, pobreza: 0.008, stability: -3 }),
    ],
  },
  {
    id: "heat",
    weight: 5,
    choices: [
      C("health", { pbg: -0.003, stability: 3, pobreza: -0.002 }),
      C("energy", { pbg: -0.005, jobs: 0.003 }),
      C("endure", { stability: -3, pobreza: 0.004 }),
    ],
  },
  {
    id: "formalize",
    when: (st) => st.unemployment > 0.06,
    weight: 6,
    choices: [
      C("register", { jobs: 0.012, unemployment: -0.005, pbg: -0.002 }),
      C("inspect", { jobs: 0.006, stability: -1 }),
      C("later", {}),
    ],
  },
  {
    id: "industry",
    weight: 6,
    choices: [
      C("welcome", { pbg: 0.008, jobs: 0.01, stability: -1 }),
      C("conditions", { pbg: 0.004, jobs: 0.005, stability: 2 }),
      C("pass", { soft: 1 }),
    ],
  },
  {
    id: "youth",
    weight: 5,
    choices: [
      C("train", { jobs: 0.008, unemployment: -0.004, pbg: -0.003, pobreza: -0.004 }),
      C("hire", { jobs: 0.01, pbg: -0.004, unemployment: -0.003 }),
      C("wait", { stability: -1 }),
    ],
  },
  {
    id: "teachers",
    weight: 5,
    choices: [
      C("raise", { pbg: -0.004, stability: 3, pobreza: -0.003, soft: 2 }),
      C("talk", { stability: 1, pbg: -0.001 }),
      C("hold", { stability: -5, soft: -3 }),
    ],
  },
  {
    id: "energy",
    weight: 5,
    choices: [
      C("renew", { pbg: -0.006, jobs: 0.005, stability: 1 }),
      C("fossil", { pbg: 0.005, stability: -2, soft: -2 }),
      C("save", { pbg: -0.002, stability: 1 }),
    ],
  },
  {
    id: "mining",
    when: (st) => st.year >= 2028,
    weight: 5,
    choices: [
      C("go", { pbg: 0.01, jobs: 0.008, stability: -3, soft: -2 }),
      C("careful", { pbg: 0.005, jobs: 0.004, stability: 1 }),
      C("no", { soft: 3, pbg: -0.001 }),
    ],
  },
  {
    id: "tourism",
    weight: 5,
    choices: [
      C("promote", { pbg: 0.006, jobs: 0.006, soft: 4 }),
      C("infra", { pbg: 0.003, jobs: 0.004 }),
      C("quiet", { soft: 1 }),
    ],
  },
  {
    id: "finance",
    // A game tension, not an official debt or interest series (we have none).
    when: (st) => st.lastGrowth < 0.015 || st.year >= 2030,
    weight: 6,
    choices: [
      C("cut", { pbg: -0.004, pobreza: 0.008, stability: -2 }),
      C("hold", { pbg: -0.002, stability: -1 }),
      C("spend", { pbg: 0.003, pobreza: -0.004, stability: 2, soft: 1 }),
    ],
  },
  {
    id: "prices",
    weight: 6,
    choices: [
      C("tariffs", { pobreza: 0.004, pbg: -0.002, stability: -2 }),
      C("income", { pobreza: -0.006, pbg: -0.004, stability: 2 }),
      C("wait", { pobreza: 0.006, stability: -3 }),
    ],
  },
  {
    id: "census",
    when: (st) => st.year === 2030,
    weight: 50,
    choices: [
      C("prepare", { pbg: -0.003, soft: 3, stability: 2 }),
      C("routine", { soft: 1 }),
    ],
  },
  {
    id: "regions",
    weight: 5,
    choices: [
      C("share", { pobreza: -0.005, pbg: -0.003, stability: 3 }),
      C("capitals", { pbg: 0.004, jobs: 0.003, stability: -2 }),
      C("even", { stability: 1 }),
    ],
  },
  {
    id: "health",
    weight: 4,
    choices: [
      C("campaign", { pbg: -0.004, pobreza: -0.005, stability: 3 }),
      C("hospitals", { pbg: -0.005, stability: 2 }),
      C("minimal", { stability: -2, pobreza: 0.003 }),
    ],
  },
  {
    id: "boom",
    when: (st) => st.lastGrowth > 0.03,
    weight: 6,
    choices: [
      C("save", { stability: 2, pbg: -0.001, pobreza: -0.004 }),
      C("build", { pbg: 0.004, jobs: 0.005 }),
      C("spend", { soft: 4, pobreza: -0.006, pbg: -0.003 }),
    ],
  },
];

function pick(st, roll) {
  const seen = new Set(st.log.map((l) => l.event?.id).filter(Boolean));
  const recent = st.log.slice(-3).map((l) => l.event?.id);
  const avail = EVENTS.filter((ev) => {
    if (ev.once && seen.has(ev.id)) return false;
    if (recent.includes(ev.id)) return false;
    if (ev.when && !ev.when(st)) return false;
    return true;
  });
  if (!avail.length) return null;
  const total = avail.reduce((s, ev) => s + (ev.weight || 1), 0);
  let x = roll * total;
  for (const ev of avail) {
    x -= ev.weight || 1;
    if (x <= 0) return ev;
  }
  return avail[avail.length - 1];
}

/** Roll this year's event (or null). Mutates st.event. */
export function rollEvent(st, roll) {
  if (st.ended) return null;
  const ev = pick(st, roll);
  st.event = ev ? { id: ev.id } : null;
  st.eventChoice = ev && ev.choices.length === 1 ? ev.choices[0].id : null;
  return ev;
}

export function eventById(id) {
  return EVENTS.find((e) => e.id === id) || null;
}

export function applyChoice(st, choiceId) {
  const ev = st.event && eventById(st.event.id);
  if (!ev) return {};
  const ch = ev.choices.find((c) => c.id === choiceId) || ev.choices[0];
  st.eventChoice = ch.id;
  return { ...(ch.fx || {}) };
}

export function eventChoiceCount(st) {
  const ev = st.event && eventById(st.event.id);
  return ev ? ev.choices.length : 0;
}
