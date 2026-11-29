// The City View screen for Argentina: a docked dashboard (a bottom sheet on phones) with the header (and its
// city-type badge), Summary (income, poverty, housing and work, the same rows as the city panel), Districts
// (districts.json), Work (industries of residents), Resources (IGN sites in the footprint), Departments
// (counties.json) and Compare (peer cities). Every label comes from the i18n dictionary; a missing value reads
// "sin dato" / "no data". render(el, model, handlers) fills `el`.
import { esc, int, pct, usd } from "../../format.js";
import { popShort } from "./fmt.js";
import { icon } from "../../ui/icon.js";
import { css } from "../../color.js";
import { isCapital } from "../../world.js";
import { LAND } from "./model.js";
import { badgeHtml, cityDistricts, districtsHtml } from "./districts.js";
import { yieldGrid, work, housing, industries, economy, recent, poverty, growthSpan } from "../../ui/infoPanel.js";
import { sourcesFoot } from "../../ui/cityPanel.js";
import { t, NA } from "../../i18n.js";
import { money } from "../../format.js";

const TABS = [
  ["summary", "cv.tab.summary", "y-gold"],
  ["districts", "cv.tab.districts", "l-developed"],
  ["work", "cv.tab.work", "y-production"],
  ["resources", "cv.tab.resources", "resources"],
  ["departments", "cv.tab.departments", "pop"],
  ["compare", "cv.tab.compare", "layers"],
];

const na = () => `<span class="na">${esc(NA())}</span>`;
const cell = (v, f) => (v == null || !Number.isFinite(v) ? na() : esc(f(v)));

// --- header --------------------------------------------------------------------------------------------------------
function header(m) {
  const c = m.city, n = m.nation.nation;
  const col = css(m.stateRGB);
  const chips = m.states.map((s) => (s.index >= 0
    ? `<button class="chip" data-state="${s.index}" title="${esc(t("panel.open", { name: s.name }))}">${esc(s.abbr)}</button>`
    : `<span class="chip">${esc(s.abbr)}</span>`)).join("");
  const rank = c.ranks?.population;
  return `
  <div class="sheet-grip cv-grip" aria-hidden="true"></div>
  <header class="cv-head" style="--sc:${col}">
    <div class="cv-ribbon" aria-hidden="true"></div>
    <button class="icon-btn cv-close" data-close aria-label="${esc(t("cv.close_aria"))}" title="${esc(t("cv.close"))}">${icon("close", "✕", { size: 13 })}</button>
    <div class="cv-kind">${esc(t("cv.kind"))}</div>
    <div class="cv-title">
      <div class="cv-crest" aria-hidden="true"><span>${esc(popShort(c.population))}</span></div>
      <div class="cv-tt">
        <h2 class="cv-name" tabindex="-1">${isCapital(c) ? `<span class="cv-cap" title="${esc(t("panel.capital"))}">★</span> ` : ""}${esc(c.name)}</h2>
        <div class="cv-full">${esc(c.full || "")}</div>
        <div class="cv-typeslot" data-ctype></div>
        ${chips ? `<div class="chips">${chips}</div>` : ""}
      </div>
    </div>
    <div class="cv-headline">
      <div class="cv-big"><span class="lbl">${icon("pop", "👥", { size: 13 })} ${esc(t("fld.population"))}</span><b>${int(c.population)}</b>${growthSpan(c, n)}</div>
      <div class="cv-big"><span class="lbl">${icon("l-income", "💵", { size: 13 })} ${esc(t("fld.ipcf_median"))}</span><b>${c.ipcf_median == null ? na() : esc(money(c.ipcf_median))}</b>
        <span class="cv-sub">${esc(t("adv.per_month"))}${c.ipcf_aglomerados?.length ? " · " + t("panel.aglo_head", { a: c.ipcf_aglomerados.join(", ") }) : ""}</span></div>
    </div>
    ${rank != null ? `<div class="cv-ranks"><div class="cv-rank ${rank <= 10 ? "gold" : rank <= 50 ? "silver" : "bronze"}" title="${esc(t("cv.rank_tip", { r: rank, n: m.N }))}">
      <span class="cv-medal">#${rank}</span><span class="cv-rank-l">${esc(t("fld.population"))}</span></div></div>` : ""}
  </header>
  <nav class="cv-tabs" aria-label="${esc(t("cv.sections"))}">
    ${TABS.map(([id, key, ic]) => `<button type="button" data-tab="${id}">${icon(ic, "•", { size: 14 })}<span>${esc(t(key))}</span></button>`).join("")}
  </nav>`;
}

const sec = (id, ic, fb, title, body) => `
  <section class="cv-sec" id="cv-${id}" data-sec="${id}" aria-labelledby="cv-h-${id}">
    <h3 id="cv-h-${id}">${icon(ic, fb, { size: 15 })}${esc(title)}</h3>${body}
  </section>`;

// --- summary -------------------------------------------------------------------------------------------------------
function summary(m) {
  const c = m.city, nation = m.nation, n = nation.nation;
  const multi = m.tiles.length > 1;
  const tilesNote = multi
    ? t("cv.tiles_note", { n: m.tiles.length, people: popShort(m.residentsSum) })
    : t("cv.tiles_one", { km: popShort(m.hexArea) });
  return sec("summary", "y-gold", "💰", t("cv.tab.summary"), `
    <div class="yield-grid">${yieldGrid(nation, c.yields)}</div>
    <h4 class="cv-h4">${esc(t("panel.s_income"))}</h4>${economy(c, n, null, 0, { pbg: false, place: c.name })}${recent(c, n)}
    ${"pobreza" in c ? `<h4 class="cv-h4">${esc(t("panel.s_poverty"))}</h4>${poverty(c, n, { place: c.name })}` : ""}
    <h4 class="cv-h4">${esc(t("panel.s_housing"))}</h4>${work(c, n)}${housing(c, nation)}
    <div class="cv-legend-tiles">${tileLegend(m)}<p>${esc(tilesNote)}</p></div>`);
}

function tileLegend(m) {
  const counts = new Map();
  for (const x of m.tiles) if (x.land) counts.set(x.land.key, (counts.get(x.land.key) || 0) + 1);
  return `<div class="cv-tl">${LAND.filter((g) => counts.has(g.key)).map((g) =>
    `<span class="cv-tl-i"><i style="background:${esc(m.landColor(g.key))}"></i>${esc(g.label)} <small>${counts.get(g.key)}</small></span>`).join("")}</div>`;
}

// --- work, resources -----------------------------------------------------------------------------------------------
const workSec = (m) => sec("work", "y-production", "⚙️", t("cv.tab.work"), `${industries(m.city, m.nation)}<p class="muted cv-note">${esc(t("panel.lq_foot"))}</p>`);

function resourcesSec(m) {
  const rows = m.sites.map((s, k) => `<button type="button" class="cv-site" data-site="${k}">
      ${icon(s.type?.icon, s.type?.emoji || "•", { size: 16 })}<span>${esc(s.item.name || s.type?.name || "")}</span>
      <small class="muted">${esc(s.item.detail || s.type?.name || "")}</small></button>`).join("");
  return sec("resources", "resources", "⛏️", t("cv.tab.resources"), rows
    ? `<p class="muted cv-note">${esc(t("cv.sites_note", { n: m.sites.length }))}</p><div class="cv-sites">${rows}</div>`
    : `<p class="muted cv-note">${esc(t("cv.no_sites"))}</p>`);
}

// --- departments ---------------------------------------------------------------------------------------------------
export function countiesTable(m, data) {
  if (!data) return `<p class="muted cv-note">${esc(NA())}</p>`;
  const col = Object.fromEntries(data.columns.map((k, j) => [k, j]));
  const ids = new Set(m.city.counties || []);
  const rows = data.rows.filter((r) => ids.has(r[col.geoid])).sort((a, b) => (b[col.population] || 0) - (a[col.population] || 0));
  if (!rows.length) return `<p class="muted cv-note">${esc(NA())}</p>`;
  return `<table class="cv-table"><thead><tr><th>${esc(t("adv.lv.county"))}</th><th>${esc(t("fld.population"))}</th>
    <th>${esc(t("fld.unemployment"))}</th><th>${esc(t("fld.bachelors"))}</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td>${esc(r[col.name])}</td><td>${cell(r[col.population], int)}</td><td>${cell(r[col.unemployment], pct)}</td><td>${cell(r[col.bachelors], pct)}</td></tr>`).join("")}
    </tbody></table><p class="muted cv-note">${esc(t("cv.depts_note"))}</p>`;
}

// --- compare -------------------------------------------------------------------------------------------------------
export function compareTable(m) {
  const list = [m.city, ...m.peers];
  const v = (o, k) => (o[k] && typeof o[k] === "object" ? o[k].v : o[k]);
  return `<table class="cv-table"><thead><tr><th>${esc(t("adv.lv.metro"))}</th><th>${esc(t("fld.population"))}</th><th>${esc(t("adv.col.ipcf"))}</th>
    <th>${esc(t("fld.pobreza"))}</th><th>${esc(t("fld.unemployment"))}</th><th>${esc(t("fld.m2_usd"))}</th></tr></thead><tbody>
    ${list.map((o, k) => `<tr${k === 0 ? ' class="me"' : ""}><td>${k === 0 ? `<b>${esc(o.name)}</b>` : `<button type="button" class="link" data-peer="${esc(o.id)}">${esc(o.name)}</button>`}</td>
      <td>${cell(o.population, int)}</td><td>${cell(o.ipcf_median, money)}</td><td>${cell(v(o, "pobreza"), pct)}</td><td>${cell(o.unemployment, pct)}</td><td>${cell(v(o, "m2_usd"), usd)}</td></tr>`).join("")}
    </tbody></table><p class="muted cv-note">${esc(t("cv.peers_note"))}</p>`;
}

// --- shell ---------------------------------------------------------------------------------------------------------
export function goToSection(el, id) {
  const s = el?.querySelector(`[data-sec="${id}"]`) || (id === "citizens" || id === "economy" ? el?.querySelector('[data-sec="summary"]') : null);
  if (!s) return false;
  const align = () => {
    const nav = el.querySelector(".cv-tabs");
    el.scrollTop = Math.max(0, s.offsetTop - (nav?.offsetHeight || 0) - 4);
    el.onscroll?.();
  };
  align();
  setTimeout(align, 400);
  return true;
}

export function render(el, m, h) {
  el.classList.add("cv-dock");
  el.style.setProperty("--sc", css(m.stateRGB));
  const foot = `<footer class="cv-foot"><p>${sourcesFoot(m.nation, [["panel.src_census", "vintage"], ["panel.src_income", "ipcf_vintage"], ["panel.src_wages", "oede_vintage"],
    ["panel.src_poverty", "pobreza_vintage"], ["panel.src_housing", "vivienda_vintage"]])}</p>
    <p><a href="#" data-pedia>${esc(t("cv.pedia"))}</a></p></footer>`;
  el.innerHTML = header(m) + summary(m)
    + sec("districts", "l-developed", "🏙", t("cv.tab.districts"), `<div data-districts>${districtsHtml(m, undefined)}</div>`)
    + workSec(m) + resourcesSec(m)
    + sec("departments", "pop", "👥", t("cv.tab.departments"), `<div data-counties><p class="muted cv-note">${esc(t("cv.loading"))}</p></div>`)
    + sec("compare", "layers", "▤", t("cv.tab.compare"), `<div data-compare>${compareTable(m)}</div>`)
    + foot;
  el.scrollTop = 0;

  el.querySelector("[data-close]").onclick = () => h.onClose();
  el.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => h.onState(+b.dataset.state)));
  el.querySelector("[data-pedia]").onclick = (e) => { e.preventDefault(); h.onPedia(); };
  el.querySelectorAll("[data-site]").forEach((b) => {
    const s = m.sites[+b.dataset.site];
    b.onclick = () => h.onSite(s);
    b.onmouseenter = b.onfocus = () => h.onSiteHover(s);
    b.onmouseleave = b.onblur = () => h.onSiteHover(null);
  });
  el.querySelector("[data-compare]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-peer]");
    if (b) h.onPeer(b.dataset.peer);
  });

  const nav = el.querySelector(".cv-tabs");
  const tabs = [...el.querySelectorAll("[data-tab]")];
  const secs = tabs.map((x) => el.querySelector(`[data-sec="${x.dataset.tab}"]`));
  tabs.forEach((x, k) => (x.onclick = () => {
    el.scrollTo({ top: secs[k].offsetTop - nav.offsetHeight - 4, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }));
  const spy = () => {
    const y = el.scrollTop + nav.offsetHeight + 24;
    let k = 0;
    secs.forEach((s, j) => { if (s.offsetTop <= y) k = j; });
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) k = secs.length - 1;
    tabs.forEach((x, j) => x.classList.toggle("on", j === k));
  };
  el.onscroll = spy;
  spy();

  const dHost = el.querySelector("[data-districts]");
  const typeSlot = el.querySelector("[data-ctype]");
  Promise.resolve(h.loadData?.("districts")).then((dd) => {
    if (!dHost.isConnected) return;
    dHost.innerHTML = districtsHtml(m, dd ?? null);
    typeSlot.innerHTML = badgeHtml(m, dd ?? null);
    h.onDistricts?.(dd ? cityDistricts(dd, null, m.city.id) : []);
  }, () => { if (dHost.isConnected) dHost.innerHTML = districtsHtml(m, null); });

  const host = el.querySelector("[data-counties]");
  Promise.resolve(h.loadCounties()).then((data) => {
    if (host.isConnected) host.innerHTML = countiesTable(m, data);
  }, () => { if (host.isConnected) host.innerHTML = `<p class="muted cv-note">${esc(NA())}</p>`; });
}
