// Gobernar UI: HUD, right-hand dock, and start / how-to / report / end cards.
import { BUILDINGS, COLLAPSE_AT, END_YEAR, START_YEAR, scoreBreakdown } from "./model.js";
import { eventById } from "./events.js";
import { dec, esc, int, money, pct, popShort, signed } from "../../format.js";
import { EN, loc, t } from "../../i18n.js";

function vin(es, en) {
  const s = EN ? (en || es) : es;
  return s || t("gov.src.missing");
}

function cityName(st, id) {
  const c = st.official.cities.find((x) => x.id === id);
  return c ? loc(c, "name") : id;
}

function typName(type) {
  return t(`gov.build.${type}`);
}

function signedPts(n, d = 1) {
  if (!Number.isFinite(n) || Math.abs(n) < 1e-12) return "0";
  const sign = n > 0 ? "+" : "−";
  return sign + dec(Math.abs(n), d);
}

function deltaClass(n) {
  if (!Number.isFinite(n) || Math.abs(n) < 1e-12) return "";
  return n > 0 ? "gov-delta-pos" : "gov-delta-neg";
}

function srcPop(off) {
  if (off.population == null) return t("gov.src.missing");
  const years = Array.isArray(off.popYears) ? off.popYears.join("–") : "";
  return t("gov.src.pop", {
    pop: int(off.population),
    vintage: vin(off.censusVintage, off.censusVintageEn),
    years,
    growth: off.popGrowth != null ? pct(off.popGrowth, 1) : t("gov.src.missing"),
  });
}

function srcPbg(off) {
  if (off.pbg == null && off.pbgPc == null) return t("gov.src.missing");
  return t("gov.src.pbg", {
    pbg: money(off.pbg),
    pc: dec(off.pbgPc, 1),
    vintage: vin(off.pbgVintage, off.pbgVintageEn),
  });
}

function srcGdp(off) {
  if (off.gdp == null) return t("gov.src.missing");
  return t("gov.src.gdp", { vintage: vin(off.gdpVintage, off.gdpVintageEn) });
}

function cell(id, label, value, sub, title, na = false) {
  return `<div class="gov-cell gov-src" data-id="${esc(id)}" title="${esc(title || "")}">
    <span class="lbl">${esc(label)}</span>
    <span class="val${na ? " na" : ""}">${value}</span>
    ${sub ? `<span class="sub">${sub}</span>` : ""}
  </div>`;
}

function hudHtml(st) {
  const off = st.official;
  const yearSub = st.ended === "collapse"
    ? esc(t("gov.end.collapse"))
    : st.ended === "score"
      ? esc(t("gov.end.title"))
      : `${START_YEAR}–${END_YEAR}`;
  const treasury = cell("treasury", t("gov.hud.treasury"), esc(t("ui.na")), "", t("gov.src.treasury"), true);
  const researchTitle = t("gov.src.research", { n: st.projects });
  const research = cell(
    "research",
    t("gov.hud.research"),
    esc(t("ui.na")),
    esc(`${st.projects}/6 · ${t("gov.hud.game")}`),
    researchTitle,
    true,
  );
  const stab = cell(
    "stability",
    t("gov.hud.stability"),
    esc(dec(st.stability, 0)),
    esc(t("gov.hud.game")),
    t("gov.src.stability"),
  );
  const gdp = cell(
    "gdp",
    t("gov.hud.gdp"),
    off.gdp == null ? esc(t("ui.na")) : esc(money(off.gdp)),
    off.gdp == null ? "" : esc(vin(off.gdpVintage, off.gdpVintageEn)),
    srcGdp(off),
    off.gdp == null,
  );
  const opening = !(st.log && st.log.length);
  const proj = t(opening ? "gov.hud.opening" : "gov.hud.projection");
  const pbgVal = st.pbgPc == null ? t("ui.na") : dec(st.pbgPc, 0);
  const pbg = cell(
    "pbg",
    t("gov.hud.pbg"),
    esc(pbgVal),
    esc(proj),
    srcPbg(off),
    st.pbgPc == null,
  );
  const pop = cell(
    "pop",
    t("gov.hud.pop"),
    st.pop == null ? esc(t("ui.na")) : esc(popShort(st.pop)),
    esc(proj),
    srcPop(off),
    st.pop == null,
  );
  const year = cell("year", t("gov.hud.year"), esc(String(st.year)), yearSub, "", false);
  return year + treasury + research + stab + gdp + pbg + pop;
}

function effortRow(key, value) {
  return `<div class="gov-row">
    <label for="gov-eff-${key}" title="${esc(t(`gov.effort.${key}_tip`))}">${esc(t(`gov.effort.${key}`))}</label>
    <input id="gov-eff-${key}" type="range" min="0" max="100" step="5" value="${value}" data-act="effort" data-key="${key}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}">
    <span class="pts">${esc(t("gov.effort.points", { n: value }))}</span>
  </div>`;
}

function eventBlockSafe(st) {
  const ev = st.event && eventById(st.event.id);
  if (!ev) return "";
  const choices = ev.choices.map((ch) => {
    const pressed = st.eventChoice === ch.id;
    return `<button type="button" class="gov-choice" data-act="choice" data-id="${esc(ch.id)}" aria-pressed="${pressed ? "true" : "false"}">${esc(t(`gov.ev.${ev.id}.${ch.id}`))}</button>`;
  }).join("");
  return `<section class="gov-ev" id="gov-event">
    <h3>${esc(t("gov.ev.title", { year: st.year }))}</h3>
    <p class="body"><b>${esc(t(`gov.ev.${ev.id}.title`))}</b> — ${esc(t(`gov.ev.${ev.id}.body`))}</p>
    <div class="gov-choices">${choices}</div>
    ${ev.choices.length > 1 && !st.eventChoice ? `<p class="gov-hint">${esc(t("gov.ev.pick"))}</p>` : ""}
  </section>`;
}

function buildBlock(st) {
  const cities = st.official.cities || [];
  const cityOpts = cities.map((c) => `<option value="${esc(c.id)}">${esc(loc(c, "name"))}</option>`).join("");
  const typOpts = BUILDINGS.map((ty) => `<option value="${esc(ty)}" title="${esc(t(`gov.build.${ty}_tip`))}">${esc(typName(ty))}</option>`).join("");
  const queued = st.queued
    ? `<p class="gov-hint" id="gov-queued">${esc(t("gov.build.queued", { type: typName(st.queued.type), city: cityName(st, st.queued.cityId), year: st.year }))}</p>
       <button type="button" class="gov-btn ghost" data-act="clear-queue">${esc(t("gov.build.clear"))}</button>`
    : `<div class="gov-build-form">
        <label>${esc(t("gov.build.city"))}<select id="gov-city" ${st.ended ? "disabled" : ""}>${cityOpts}</select></label>
        <label>${esc(t("gov.build.type"))}<select id="gov-type" ${st.ended ? "disabled" : ""}>${typOpts}</select></label>
      </div>
      <button type="button" class="gov-btn ghost" data-act="queue" ${st.ended ? "disabled" : ""}>${esc(t("gov.build.queue"))}</button>`;
  const works = st.buildings.length
    ? `<ul class="gov-works">${st.buildings.map((b) => `<li>${esc(typName(b.type))} · ${esc(cityName(st, b.cityId))} · ${b.year}</li>`).join("")}</ul>`
    : `<p class="gov-hint">${esc(t("gov.build.empty"))}</p>`;
  return `<section id="gov-build">
    <h3>${esc(t("gov.build.title"))}</h3>
    <p class="gov-game">${esc(t("gov.build.game"))}</p>
    ${queued}
    <h3 style="margin-top:10px">${esc(t("gov.build.done"))}</h3>
    ${works}
  </section>`;
}

function ambBlock(st) {
  const off = st.official;
  const items = st.ambitions.map((a) => {
    let desc = "";
    if (a.id === "jobs") {
      desc = t("gov.amb.jobs", { start: int(a.start), vintage: vin(off.oedeVintage, off.oedeVintageEn) });
    } else if (a.id === "poverty") {
      desc = t("gov.amb.poverty", { start: pct(a.start, 1), vintage: vin(off.pobrezaVintage, off.pobrezaVintageEn) });
    } else {
      desc = t("gov.amb.pbg", { start: dec(a.start, 1), vintage: vin(off.pbgVintage, off.pbgVintageEn) });
    }
    const when = a.met
      ? t("gov.amb.met", { year: a.metYear })
      : (st.ended && !a.met ? t("gov.amb.missed") : t("gov.amb.deadline", { year: a.deadline }));
    return `<li class="${a.met ? "met" : ""}" data-amb="${esc(a.id)}"><span class="when">${esc(when)}</span><p>${esc(desc)}</p></li>`;
  }).join("");
  return `<section id="gov-ambitions"><h3>${esc(t("gov.amb.title"))}</h3><ul class="gov-amb">${items}</ul></section>`;
}

function moreBlock(st) {
  const off = st.official;
  const povTitle = t("gov.src.poverty", { v: off.pobreza != null ? pct(off.pobreza, 1) : t("ui.na"), vintage: vin(off.pobrezaVintage, off.pobrezaVintageEn) });
  const unTitle = t("gov.src.unemp", { v: off.unemployment != null ? pct(off.unemployment, 1) : t("ui.na") });
  const jobTitle = t("gov.src.jobs", { v: off.privJobs != null ? int(off.privJobs) : t("ui.na"), vintage: vin(off.oedeVintage, off.oedeVintageEn) });
  return `<section id="gov-more">
    <h3>${esc(t("gov.more.title"))}</h3>
    <div class="gov-stats">
      <div class="gov-stat gov-src" title="${esc(povTitle)}"><span class="lbl">${esc(t("gov.more.poverty"))}</span><b>${esc(st.pobreza != null ? pct(st.pobreza, 1) : t("ui.na"))}</b></div>
      <div class="gov-stat gov-src" title="${esc(unTitle)}"><span class="lbl">${esc(t("gov.more.unemp"))}</span><b>${esc(st.unemployment != null ? pct(st.unemployment, 1) : t("ui.na"))}</b></div>
      <div class="gov-stat gov-src" title="${esc(jobTitle)}"><span class="lbl">${esc(t("gov.more.jobs"))}</span><b>${esc(st.privJobs != null ? int(st.privJobs) : t("ui.na"))}</b></div>
    </div>
    <p class="gov-game gov-src" style="margin-top:8px" title="${esc(t("gov.soft_tip"))}">${esc(t("gov.soft"))}: ${esc(dec(st.soft, 0))}</p>
  </section>`;
}

function dockHtml(st) {
  const canEnd = !st.ended && (!st.event || st.eventChoice);
  return `
    <div class="gov-head">
      <p class="gov-kicker">${esc(t("gov.btn"))}</p>
      <h2>${esc(String(st.year))}</h2>
      <div class="gov-actions">
        <button type="button" class="gov-btn ghost" data-act="explore" title="${esc(t("gov.explore_tip"))}">${esc(t("gov.explore"))}</button>
        <button type="button" class="gov-btn ghost" data-act="howto">${esc(t("gov.howto_link"))}</button>
        <button type="button" class="gov-btn ghost" data-act="resign">${esc(t("gov.resign"))}</button>
      </div>
    </div>
    ${eventBlockSafe(st)}
    <section>
      <button type="button" class="gov-btn primary" id="gov-endyear" data-act="endyear" ${canEnd ? "" : "disabled"}>${esc(t("gov.endyear"))}</button>
    </section>
    <section id="gov-effort">
      <h3>${esc(t("gov.effort.title"))}</h3>
      <p class="gov-game">${esc(t("gov.effort.hint"))}</p>
      ${effortRow("activity", st.effort.activity)}
      ${effortRow("welfare", st.effort.welfare)}
      ${effortRow("culture", st.effort.culture)}
    </section>
    ${buildBlock(st)}
    ${ambBlock(st)}
    ${moreBlock(st)}
  `;
}

function startCard(saveYear) {
  return `<div class="gov-card" id="gov-start" role="dialog" aria-labelledby="gov-start-title">
    <h2 id="gov-start-title">${esc(t("gov.start.title"))}</h2>
    <p>${esc(t("gov.start.lead"))}</p>
    <p>${esc(t("gov.start.note"))}</p>
    <div class="gov-actions">
      ${saveYear != null ? `<button type="button" class="gov-btn" id="gov-continue" data-act="continue">${esc(t("gov.start.continue", { year: saveYear }))}</button>` : ""}
      <button type="button" class="gov-btn ${saveYear != null ? "ghost" : ""}" id="gov-start-new" data-act="new">${esc(t("gov.start.new"))}</button>
      <button type="button" class="gov-btn ghost" id="gov-start-how" data-act="howto">${esc(t("gov.start.howto"))}</button>
    </div>
  </div>`;
}

function howCard() {
  return `<div class="gov-card gov-how" id="gov-how" role="dialog" aria-labelledby="gov-how-title">
    <h2 id="gov-how-title">${esc(t("gov.how.title"))}</h2>
    <p>${t("gov.how.p1")}</p>
    <p>${t("gov.how.p2")}</p>
    <p>${t("gov.how.p3")}</p>
    <p>${t("gov.how.p4")}</p>
    <p>${t("gov.how.p5")}</p>
    <div class="gov-actions">
      <button type="button" class="gov-btn" id="gov-how-close" data-act="how-close">${esc(t("gov.how.close"))}</button>
    </div>
  </div>`;
}

function reportCard(st, report) {
  if (!report) return "";
  const row = (label, value, d, cls = "") =>
    `<div class="gov-stat"><span class="lbl">${esc(label)}</span><b>${esc(value)}${d ? ` <span class="${deltaClass(cls === 0 ? 0 : cls)}">${esc(d)}</span>` : ""}</b></div>`;
  const ev = report.event && eventById(report.event.id);
  const evLine = ev
    ? `<p>${esc(t("gov.report.event", { event: t(`gov.ev.${ev.id}.title`), choice: t(`gov.ev.${ev.id}.${report.event.choice}`) }))}</p>`
    : "";
  const built = report.building
    ? `<p>${esc(t("gov.report.built", { type: typName(report.building.type), city: cityName(st, report.building.cityId) }))}</p>`
    : "";
  const newly = st.ambitions.filter((a) => a.metYear === report.year);
  const amb = newly.map((a) => `<p>${esc(t("gov.report.ambition", { name: t(`gov.amb.short.${a.id}`) }))}</p>`).join("");
  const next = st.ended ? t("gov.report.final") : t("gov.report.continue", { year: st.year });
  return `<div class="gov-card" id="gov-report" role="dialog" aria-labelledby="gov-report-title">
    <h2 id="gov-report-title">${esc(t("gov.report.title", { year: report.year }))}</h2>
    <p class="gov-game">${esc(t("gov.report.game"))}</p>
    <div class="gov-report-grid">
      ${row(t("gov.report.pop"), popShort(st.pop), signed(report.pop / (st.pop - report.pop || st.pop)))}
      ${row(t("gov.report.pbg"), dec(st.pbgPc, 0), signed(report.pbgPc / (st.pbgPc - report.pbgPc || st.pbgPc)))}
      ${row(t("gov.report.growth"), signed(report.g), "")}
      ${row(t("gov.report.poverty"), pct(st.pobreza, 1), signedPts(report.pobreza * 100))}
      ${row(t("gov.report.jobs"), int(st.privJobs), signed(report.privJobs / (st.privJobs - report.privJobs || st.privJobs)))}
      ${row(t("gov.report.stab"), dec(st.stability, 0), signedPts(report.stability, 1))}
    </div>
    ${evLine}${built}${amb}
    <div class="gov-actions">
      <button type="button" class="gov-btn" id="gov-report-go" data-act="report-go">${esc(next)}</button>
    </div>
  </div>`;
}

function endCard(st) {
  const score = scoreBreakdown(st);
  const collapse = st.ended === "collapse";
  const title = collapse ? t("gov.end.collapse") : t("gov.end.title");
  const body = collapse ? `<p>${esc(t("gov.end.collapse_body", { n: COLLAPSE_AT }))}</p>` : "";
  const parts = score.parts.map((p) =>
    `<li><span>${esc(t(`gov.score.${p.id}`))}</span><b>${signedPts(p.pts, 0)}</b></li>`).join("");
  const ambs = ambBlock(st);
  return `<div class="gov-card" id="gov-end" role="dialog" aria-labelledby="gov-end-title">
    <h2 id="gov-end-title">${esc(title)}</h2>
    ${body}
    <p>${esc(t("gov.end.score"))}</p>
    <ul class="gov-score">${parts}<li class="total"><span>${esc(t("gov.end.score"))}</span><b>${int(score.total)}</b></li></ul>
    ${ambs}
    <div class="gov-actions">
      <button type="button" class="gov-btn" id="gov-again" data-act="again">${esc(t("gov.end.again"))}</button>
      <button type="button" class="gov-btn ghost" data-act="explore">${esc(t("gov.end.map"))}</button>
    </div>
  </div>`;
}

function overlayHtml(ctl) {
  const v = ctl.view;
  if (v === "howto") return howCard();
  if (v === "start") return startCard(ctl.saveYear);
  if (v === "report") return reportCard(ctl.st, ctl.report);
  if (v === "end") return endCard(ctl.st);
  return "";
}

export function ensureDom() {
  let hud = document.getElementById("gov-hud");
  if (!hud) {
    hud = document.createElement("div");
    hud.id = "gov-hud";
    hud.hidden = true;
    hud.setAttribute("role", "region");
    hud.setAttribute("aria-label", t("gov.btn"));
    document.body.appendChild(hud);
  }
  let ov = document.getElementById("gov-overlay");
  if (!ov) {
    ov = document.createElement("div");
    ov.id = "gov-overlay";
    ov.hidden = true;
    document.body.appendChild(ov);
  }
  return { hud, ov };
}

export function render(app, ctl) {
  const { hud, ov } = ensureDom();
  const playing = ctl.view === "play" || ctl.view === "report" || ctl.view === "howto" || ctl.view === "end";
  const st = ctl.st;
  if (st && (ctl.view !== "start" || playing)) {
    hud.hidden = ctl.view === "start";
    if (!hud.hidden) {
      hud.innerHTML = hudHtml(st);
      hud.setAttribute("aria-label", t("gov.btn"));
    }
  } else {
    hud.hidden = true;
  }

  const ovHtml = overlayHtml(ctl);
  ov.hidden = !ovHtml;
  if (ovHtml) ov.innerHTML = ovHtml;

  const dockOn = st && ctl.view !== "start";
  if (dockOn) {
    const dock = app.ui.dock("right", { width: 390, label: t("gov.btn") });
    dock.classList.add("gov-dock");
    dock.id = "gov-dock";
    const keep = ctl.view === "play" ? dock.scrollTop : 0;
    dock.innerHTML = dockHtml(st);
    dock.scrollTop = keep;
  } else {
    const el = document.getElementById("gov-dock");
    if (el && !el.hidden) app.ui.undock("right");
  }

  const btn = document.getElementById("btn-gobernar");
  if (btn) btn.setAttribute("aria-pressed", app.mode === "gobernar" ? "true" : "false");
}

export function bind(app, ctl, root) {
  const onClick = (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn || !root.contains(btn) && !document.getElementById("gov-overlay")?.contains(btn) && btn.id !== "btn-gobernar") {
      // still handle overlay, which is outside the dock
    }
    const actEl = e.target.closest("[data-act]");
    if (!actEl) return;
    const act = actEl.dataset.act;
    if (act === "effort") return;
    e.preventDefault();
    if (act === "choice") ctl.choose(actEl.dataset.id);
    else if (act === "endyear") ctl.endYear();
    else if (act === "queue") {
      const city = document.getElementById("gov-city")?.value;
      const typ = document.getElementById("gov-type")?.value;
      ctl.queue(city, typ);
    } else if (act === "clear-queue") ctl.clearQueue();
    else if (act === "explore") ctl.leave();
    else if (act === "howto") ctl.showHowTo();
    else if (act === "how-close") ctl.hideHowTo();
    else if (act === "new" || act === "again") ctl.startNew();
    else if (act === "continue") ctl.continueGame();
    else if (act === "resign") ctl.resign();
    else if (act === "report-go") ctl.dismissReport();
  };
  const onInput = (e) => {
    const el = e.target.closest("[data-act=effort]");
    if (!el) return;
    ctl.setEffort(el.dataset.key, +el.value);
  };
  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
}
