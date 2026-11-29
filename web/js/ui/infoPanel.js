// Shared building blocks for the city and state panels (both render into #city-panel).
// Every string goes through t() (i18n/strings.js); data text through loc(). A missing value reads "sin dato" /
// "no data" (t("ui.na")), never zero or a dash.
import { compact, esc, int, money, pct, yieldValue, dollars, usd, signed as sgn } from "../format.js";
import { t, loc, num, dateLong, monthShort, EN, region } from "../i18n.js";
import { icon, glyph } from "./icon.js";

// Industry → a "district" glyph: SVG icons i-<key> from icons.js; these emoji are only the fallback.
export const DISTRICT_ICON = {
  agriculture: "🌾", mining: "⛏️", construction: "🏗️", manufacturing: "🏭", wholesale: "📦", retail: "🛍️",
  transportation: "🚢", utilities: "⚡", information: "📡", finance: "🏦", real_estate: "🏘️", professional: "🔬",
  management: "🏢", admin: "🗂️", education: "🎓", health: "🏥", arts: "🎭", accommodation: "🍽️", other: "🔧",
  public_admin: "🏛️",
};

const panelEl = () => document.getElementById("city-panel");
const NA = () => t("ui.na");
const pesos = (x) => (x == null ? NA() : dollars(x));
const perMonth = (x) => (x == null ? NA() : t("ui.per_month", { v: dollars(x) }));
const signed = (g, d = 1) => (g == null ? NA() : sgn(g, d));
const small = (s) => `<p class="muted note">${s}</p>`;
/** "oct 2026" from "2026-10". */
export const ym = (s) => (s ? `${monthShort(+s.slice(5, 7))} ${s.slice(0, 4)}` : "");
export const srcLink = (url, txt = t("ui.source")) => (url ? ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(txt)} ↗</a>` : "");
const rankNote = (rk, key, of) => (rk?.[key] ? ` <span class="muted" title="${esc(t("panel.rank_tip", { n: of }))}">${esc(t("panel.rank_of", { r: rk[key], n: of }))}</span>` : "");
const withExtra = (row, extra) => row.replace(/<\/span><\/div>$/, `${extra}</span></div>`);

// Yield tiles; `ranks` (optional) adds "#3 de 24" under each.
export function yieldGrid(nation, yields, ranks = null, rankOf = 0) {
  // A yield with no figure for this place (GDP is national-only) is left off, as on the map plates.
  return nation.yields
    .filter((y) => yields?.[y.key] != null)
    .map((y) => {
      const v = yields?.[y.key];
      const r = ranks?.[y.key];
      const label = y.key === "gold" ? t("panel.gdp") : loc(y, "label");
      return `<div class="yield-tile" title="${esc(loc(y, "label"))}: ${esc(loc(y, "description"))}">
        <div class="ico" style="color:${esc(y.color)}">${glyph(y, 20)}</div>
        <div class="val" style="color:${esc(y.color)}">${v == null ? `<span class="na">${esc(NA())}</span>` : yieldValue(y, v)}</div>
        <div class="lbl">${esc(label)}</div>
        ${r ? `<div class="rank" title="${esc(t("panel.rank_tip", { n: rankOf }))}">${esc(t("panel.rank_of", { r, n: rankOf }))}</div>` : ""}</div>`;
    })
    .join("");
}

// One "value ▲ país value" row. higherIsGood: true / false / null (neutral).
export function statRow(ic, fallback, label, v, nv, fmt, higherIsGood, tip = "") {
  let cmp = "";
  if (v != null && nv != null && nv !== 0) {
    const ratio = v / nv;
    const cls = Math.abs(ratio - 1) < 0.03 || higherIsGood == null ? "" : (higherIsGood ? ratio >= 1 : ratio <= 1) ? "good" : "bad";
    // Within 3% of the national value reads as level: no arrow, no colour (the colour uses the same band).
    const arrow = Math.abs(ratio - 1) < 0.03 ? "≈" : ratio > 1 ? "▲" : "▼";
    cmp = `<span class="cmp ${cls}">${arrow} ${esc(t("panel.country"))} ${fmt(nv)}</span>`;
  }
  const val = v == null ? `<b class="na">${esc(NA())}</b>` : `<b>${fmt(v)}</b>`;
  return `<div class="stat-row"${tip ? ` title="${esc(tip)}"` : ""}><span class="sl">${icon(ic, fallback, { size: 14 })}${esc(label)}</span><span>${val}${cmp}</span></div>`;
}

// Unemployment (census) for cities and provinces.
export const work = (o, n) => statRow("unemployment", "😐", t("panel.unemployment"), o.unemployment, n.unemployment, (x) => pct(x), false, t("panel.unemployment_tip"));

// Housing (Zonaprop asking prices). Cities: price per m², the zone's rent and rent ÷ household income, each with
// its month and report; "sin dato" where Zonaprop has no index. Provinces: the departments with a price.
export function housing(o, nation, { province = null } = {}) {
  const n = nation.nation;
  const rows = [];
  if (province) {
    const list = (n.vivienda || []).filter((d) => d.province === province);
    if (!list.length) return small(esc(t("house.none_province")));
    const max = Math.max(...list.map((d) => d.m2_usd));
    rows.push(`<div class="mini-bars">${list.map((d) => `<div class="mb-row" title="${esc(t("house.m2_tip", { m: ym(d.month) }))}">
      <span class="mb-name">${d.city ? `<button class="link" data-city="${esc(d.city)}">${esc(d.name)}</button>` : esc(d.name)}</span>
      <span class="mb-bar"><i style="width:${(d.m2_usd / max) * 100}%"></i></span><span class="mb-v">${usd(d.m2_usd)}</span></div>`).join("")}</div>`);
    rows.push(small(esc(t("house.province_note"))));
    return rows.join("");
  }
  const m = o.m2_usd, r = o.rent_2amb, q = o.rent_ratio;
  rows.push(statRow("l-home", "🏠", t("house.m2"), m?.v ?? null, null, (x) => t("house.per_m2", { v: usd(x) }), null, t("house.m2_long")));
  if (m) rows.push(small(`${esc(t("house.asking"))} · ${esc(m.market)} · ${esc(ym(m.month))}${srcLink(m.url, "Zonaprop")}`));
  rows.push(statRow("l-homeownership", "🔑", t("house.rent"), r?.v ?? null, null, perMonth, null, t("house.rent_long")));
  if (r) rows.push(small(`${esc(loc(r, "unit"))} · ${esc(loc(r, "zone"))} · ${esc(ym(r.month))}${srcLink(r.url, "Zonaprop")}`));
  rows.push(statRow(null, "⚖️", t("house.ratio"), q?.v ?? null, null, (x) => pct(x, 0), null, t("house.ratio_long")));
  if (q) rows.push(small(esc(t("house.ratio_note", { rent: dollars(q.rent), m: ym(q.month), itf: dollars(o.itf_median) }))));
  if (!m && !r) rows.push(small(esc(t("house.none_city"))));
  return rows.join("");
}

// Workforce by industry with location quotients vs. the nation ("specialisation"). limit = max rows (0 = all).
export function industries(o, nation, limit = 0) {
  const n = nation.nation;
  const total = o.employed || 1;
  const nTotal = n.employed || 1;
  let rows = Object.entries(o.jobs || {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  if (limit) rows = rows.slice(0, limit);
  if (!rows.length) return `<p class="muted">${esc(t("panel.no_industry"))}</p>`;
  const names = (EN && nation.industries_en) || nation.industries || {};
  const maxShare = rows[0][1] / total;
  return rows
    .map(([k, v]) => {
      const share = v / total;
      const nShare = (n.jobs?.[k] || 0) / nTotal;
      const lq = nShare > 0 ? share / nShare : 1;
      const tip = t("panel.lq_tip", { x: num(lq, 1) });
      const badge = lq >= 1.3 ? `<span class="lq hi" title="${esc(tip)}">×${num(lq, 1)}</span>`
        : lq <= 0.6 ? `<span class="lq lo" title="${esc(tip)}">×${num(lq, 1)}</span>` : "";
      return `<div class="ind"><span aria-hidden="true">${icon(`i-${k}`, DISTRICT_ICON[k] || "•")}</span>
        <span>${esc(names[k] || k)}${badge}</span><span class="n">${compact(v)} · ${pct(share, 0)}</span>
        <div class="bar"><i style="width:${(share / maxShare) * 100}%;background:${lq >= 1.3 ? "#9fd76a" : "#c9a45c"}"></i></div></div>`;
    })
    .join("");
}

// Economy rows: provincial VAB per person and real growth (CEPAL–MECON) and EPH income. `rk` (optional) is
// econ_ranks of a province; `of` the number of provinces.
export function economy(o, n, rk = null, of = 24, { pbg = true, place = null } = {}) {
  const rows = [];
  if (pbg) {
    const yr = o.pbg_pc_year || n.pbg_pc_year;
    const idx = o.pbg_pc != null && n.pbg_pc && o !== n ? ` <span class="muted" title="${esc(t("panel.index_tip"))}">· ${esc(t("panel.index", { v: Math.round((o.pbg_pc / n.pbg_pc) * 100) }))}</span>` : "";
    rows.push(withExtra(statRow("y-gold", "💰", yr ? t("panel.pbg_pc_year", { y: yr }) : t("panel.pbg_pc"), o.pbg_pc, n.pbg_pc, pesos, true, t("panel.pbg_tip")),
      `${idx}${rankNote(rk, "pbg_pc", of)}`));
    const gy = o.pbg_growth_years || n.pbg_growth_years;
    const span = gy ? `${gy[0]}–${gy[1]}` : "";
    const tip = o.pbg_growth_total != null ? t("panel.growth_total_tip", { v: signed(o.pbg_growth_total), span }) : "";
    rows.push(`<div class="stat-row" title="${esc(tip)}">
      <span class="sl">${icon("l-growth", "📈", { size: 14 })}${esc(t("panel.real_growth", { span }))}</span>
      <span><b${o.pbg_growth == null ? ' class="na"' : ""}>${o.pbg_growth == null ? esc(NA()) : esc(t("panel.per_year", { v: signed(o.pbg_growth) }))}</b>${
        n.pbg_growth != null && o !== n ? `<span class="cmp">${esc(t("panel.country"))} ${signed(n.pbg_growth)}</span>` : ""}${rankNote(rk, "pbg_growth", of)}</span></div>`);
  }
  const per = loc(o, "ipcf_period") || loc(n, "ipcf_period");
  // A city or district takes the EPH figure of the whole aglomerado it sits in: say so in the row itself.
  const aglo = place && o.ipcf_aglomerados?.length ? o.ipcf_aglomerados.join(", ") : null;
  if (aglo) rows.push(`<p class="aglo-head">${esc(t("panel.aglo_head", { a: aglo }))}</p>`);
  rows.push(withExtra(statRow("l-income", "💵", t("panel.ipcf", { p: per }), o.ipcf_median, n.ipcf_median, perMonth, true, t("panel.ipcf_tip")),
    rankNote(rk, "ipcf_median", of)));
  rows.push(statRow("l-income", "🏘️", t("panel.itf", { p: per }), o.itf_median, n.itf_median, perMonth, true, t("panel.itf_tip")));
  if (aglo) rows.push(small(esc(t("panel.aglo_not_local", { place, a: aglo }))));
  if (o !== n) {
    if (o.ipcf_aglomerados?.length) {
      rows.push(small(esc(t("panel.eph_note", { a: o.ipcf_aglomerados.join(", "), n: o.ipcf_sample ? num(o.ipcf_sample) : "–", h: o.itf_sample ? num(o.itf_sample) : "–" }))));
    } else rows.push(small(esc(t("panel.eph_none"))));
  }
  return rows.join("");
}

// 2025–2026 rows: experimental activity (EMAE × SIPA job mix), registered private jobs and wages (OEDE–SIPA).
// Provinces and the nation carry act_*, priv_jobs*, wage_priv*; cities carry wage_dept* from their department.
const pctRow = (ic, fb, label, v, nv, tip = "", rk = null, key = "", of = 24, isNation = false) =>
  `<div class="stat-row"${tip ? ` title="${esc(tip)}"` : ""}><span class="sl">${icon(ic, fb, { size: 14 })}${esc(label)}</span>
    <span><b${v == null ? ' class="na"' : ""}>${v == null ? esc(NA()) : signed(v)}</b>${nv != null && !isNation ? `<span class="cmp">${esc(t("panel.country"))} ${signed(nv)}</span>` : ""}${rankNote(rk, key, of)}</span></div>`;

export function recent(o, n, rk = null, of = 24) {
  const isNation = o === n;
  const rows = [];
  if ("act_2025" in o) {
    const exp = t("panel.act_tip");
    rows.push(pctRow("l-growth", "🏭", t("panel.act_2025"), o.act_2025, n.act_2025, exp, rk, "act_2025", of, isNation));
    rows.push(pctRow("l-growth", "⚙️", t("panel.act_ytd", { p: loc(o, "act_ytd_label") || loc(n, "act_ytd_label") }), o.act_ytd, n.act_ytd, exp, rk, "act_ytd", of, isNation));
    rows.push(pctRow("pop", "👷", t("panel.priv_jobs", { p: loc(o, "priv_jobs_period") }), o.priv_jobs_yoy, n.priv_jobs_yoy,
      t("panel.priv_jobs_tip", { n: o.priv_jobs != null ? num(o.priv_jobs) : NA() }), rk, "priv_jobs_yoy", of, isNation));
    const idx = o.wage_priv_index != null && !isNation ? ` <span class="muted" title="${esc(t("panel.index_tip"))}">· ${esc(t("panel.index", { v: o.wage_priv_index }))}</span>` : "";
    rows.push(withExtra(statRow("l-income", "🧾", t("panel.wage_priv", { p: loc(o, "wage_priv_period") }), o.wage_priv, isNation ? null : n.wage_priv, perMonth, true),
      `${idx}${rankNote(rk, "wage_priv", of)}`));
  }
  if ("wage_dept" in o) {
    rows.push(statRow("l-income", "🧾", t("panel.wage_dept", { p: loc(o, "wage_dept_period") }), o.wage_dept, n.wage_priv_dept_month, perMonth, true));
    rows.push(pctRow("pop", "👷", t("panel.dept_jobs"), o.wage_dept_jobs_yoy, null,
      o.wage_dept_jobs != null ? t("panel.dept_jobs_tip", { n: num(o.wage_dept_jobs) }) : ""));
    rows.push(small(esc(t("panel.dept_note")) + (o.wage_dept != null && n.wage_priv_dept_month ? " " + esc(t("panel.dept_note_cmp")) : "")));
  }
  return rows.join("");
}

// Third-party estimates and projections (data/curated/estimaciones.json), shown apart from the official series.
// Each row: value or "sin dato", who published it, when, the period, and a link. Values are percentages.
const pctTxt = (v) => (v == null ? NA() : `${v >= 0 ? "+" : "−"}${num(Math.abs(v), 1)}%`);

export function terceros(st, nation) {
  const meta = nation.terceros || [];
  const byId = Object.fromEntries((st.terceros || []).map((r) => [r.id, r]));
  // Sources that publish nothing for this place are left out (listed by name below) instead of a row of "sin dato".
  const without = meta.filter((m) => { const r = byId[m.id] || {}; return !loc(r, "text") && r.v == null; });
  const rows = meta.filter((m) => !without.includes(m)).map((m) => {
    const r = byId[m.id] || {};
    const val = loc(r, "text") || pctTxt(r.v);
    const approx = m.approx && r.v != null ? "≈ " : "";
    const nat = m.nation != null ? `<span class="cmp">${esc(t("panel.country"))} ${pctTxt(m.nation)}</span>` : "";
    const who = m.group === "official" || m.group === "local" || m.group === "projection"
      ? (loc(r, "src") ? `${r.year ? esc(t("est.year", { y: r.year })) : loc(r, "period") ? esc(loc(r, "period")) : ""} · ${esc(loc(r, "src"))}${srcLink(r.url)}`
        : esc(t(m.group === "official" ? "est.no_official" : m.group === "projection" ? "est.no_projection" : "est.no_local")))
      : `${esc(loc(m, "institution"))}, ${esc(dateLong(m.published))} · ${esc(loc(m, "period"))}${srcLink(m.source_url)}`;
    const tag = m.group === "official" ? t("est.official_tag") : loc(r, "kind") || t((m.kind_es ?? m.kind) === "proyección" ? "est.projection" : "est.third_party");
    const isNa = !loc(r, "text") && r.v == null;
    return `<div class="stat-row" title="${esc(loc(m, "method"))}"><span class="sl">${icon("l-growth", "🔎", { size: 14 })}${esc(loc(m, "label"))}</span>
      <span><b${isNa ? ' class="na"' : ""}>${approx}${val}</b>${nat}</span></div>
      ${small(`${esc(tag)} · ${who}${loc(r, "note") ? ` · ${esc(loc(r, "note"))}` : ""}`)}`;
  });
  if (without.length && st !== nation.nation) rows.push(small(esc(t("est.not_covered", { list: without.map((m) => loc(m, "label")).join("; ") }))));
  rows.push(small(`${esc(loc(nation, "terceros_notice"))} ${esc(t("est.compiled", { d: dateLong(nation.terceros_compiled) }))}`));
  return rows.join("");
}

export const gdpRow = (o) =>
  o.gdp != null
    ? `<div class="stat-row"><span class="sl">${icon("y-gold", "💰", { size: 14 })}${esc(t("panel.gdp"))}${o.gdp_year ? ` (${o.gdp_year})` : ""}</span><span><b>${money(o.gdp)}</b>${
        o.population ? `<span class="cmp">${esc(t("panel.per_person", { v: money(o.gdp / o.population) }))}</span>` : ""}</span></div>`
    : "";

// " · ▲ 3,4% desde 2010" from growth / growth_years (cities and states), compared with the country in the tooltip.
// Empty when growth is missing (null means "not measured", never zero).
export function growthSpan(o, n = null) {
  if (!Number.isFinite(o?.growth)) return "";
  const yrs = Array.isArray(o.growth_years) && o.growth_years.length === 2 ? o.growth_years : null;
  const p = (g) => sgn(g, 1);
  const period = yrs ? `${yrs[0]}–${yrs[1]}` : "";
  const tip = t("panel.pop_growth_tip", { span: period, v: p(o.growth) }) + (Number.isFinite(n?.growth) ? ` (${t("panel.country")} ${p(n.growth)})` : "");
  const cls = o.growth >= 0 ? "good" : "bad";
  return ` · <span class="growth ${cls}" title="${esc(tip)}">${o.growth >= 0 ? "▲" : "▼"} ${num(Math.abs(o.growth * 100), 1)}%${
    yrs ? ` <span class="since">${esc(t("panel.since", { y: yrs[0] }))}</span>` : ""}</span>`;
}

export const popLine = (o, extra = "") =>
  `<div class="cp-pop">${icon("pop", "👥", { size: 16 })} ${t("panel.pop_line", { p: `<b>${int(o.population)}</b>`, e: int(o.employed) })}${extra}</div>`;

/**
 * Fill and show the panel.
 * spec: {kind: "city"|"state", stripe, title, sub, headExtra, sections: [{title, html}], foot, onClose, onPedia, wire(panel)}
 */
export function showPanel(spec) {
  const panel = panelEl();
  panel.dataset.kind = spec.kind;
  const kindLabel = spec.kindLabel || t(spec.kind === "state" ? "panel.province" : "panel.city");
  panel.setAttribute("aria-label", `${kindLabel}: ${spec.title}`);
  panel.innerHTML = `
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="cp-head">
      <div class="stripe" style="background:${spec.stripe}"></div>
      <button class="icon-btn cp-close" aria-label="${esc(t("panel.close_aria"))}" title="${esc(t("panel.close_title"))}">${icon("close", "✕", { size: 13 })}</button>
      <div class="cp-kind">${esc(kindLabel)}</div>
      <h2 class="cp-name">${spec.titleHtml ?? esc(spec.title)}</h2>
      ${spec.sub ? `<div class="cp-full">${spec.sub}</div>` : ""}
      ${spec.headExtra || ""}
    </div>
    ${spec.sections.filter(Boolean).map((s) => `<section class="cp-section"><h3>${s.title}</h3>${s.html}</section>`).join("")}
    <div class="cp-foot">${spec.foot || ""} <a href="#" data-pedia>${esc(t("ui.almanac"))} ›</a></div>`;
  panel.hidden = false;
  panel.scrollTop = 0;
  panel.classList.remove("dragging-sheet");
  panel.style.transform = "";
  document.body.classList.add("panel-open");
  panel.querySelector(".cp-close").onclick = spec.onClose;
  panel.querySelector("[data-pedia]").onclick = (e) => {
    e.preventDefault();
    spec.onPedia?.();
  };
  spec.wire?.(panel);
}

export function hidePanel() {
  const panel = panelEl();
  panel.hidden = true;
  panel.innerHTML = "";
  delete panel.dataset.kind;
  document.body.classList.remove("panel-open");
}

// Bottom-sheet swipe-down to close (mobile). Installed once.
export function installSheetSwipe(onClose) {
  const panel = panelEl();
  let start = null;
  panel.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !matchMedia("(max-width: 700px)").matches) return;
    // Only from the grip/head, or anywhere while the sheet is scrolled to the top.
    const fromHead = e.target.closest(".sheet-grip, .cp-head");
    if (!fromHead && panel.scrollTop > 0) return;
    if (e.target.closest("button, a, input")) return;
    start = { y: e.clientY, id: e.pointerId, dy: 0, head: !!fromHead };
  });
  panel.addEventListener("pointermove", (e) => {
    if (!start || e.pointerId !== start.id) return;
    start.dy = Math.max(0, e.clientY - start.y);
    if (start.dy > 6 && (start.head || panel.scrollTop <= 0)) {
      panel.classList.add("dragging-sheet");
      panel.style.transform = `translateY(${start.dy}px)`;
    }
  });
  const end = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dy = start.dy;
    start = null;
    panel.classList.remove("dragging-sheet");
    panel.style.transform = "";
    if (dy > 80) onClose();
  };
  panel.addEventListener("pointerup", end);
  panel.addEventListener("pointercancel", end);
}

// INDEC poverty and indigence (share of persons, EPH aglomerados). o: city or state; n: nation totals.
// "11,1% · país 32,3%" plus a small tag when INDEC flags the estimate (CV 16–25%: con cuidado; over 25%: no confiable).
const pp1 = (c) => (c?.v == null ? NA() : `${num(c.v * 100, 1)}%`);
export const cvTag = (c) => (c?.flag ? ` <span class="est-tag ${c.flag === "no confiable" ? "bad" : ""}" title="${esc(t("pov.cv_tip", { cv: num(c.cv, 1) }))}">${
  esc(t(c.flag === "no confiable" ? "pov.tag_unreliable" : "pov.tag_care"))}</span>` : "");
export const povValue = (c, nat) => `<b${c?.v == null ? ' class="na"' : ""}>${pp1(c)}</b>${nat ? `<span class="cmp">· ${esc(t("panel.country"))} ${pp1(nat)}</span>` : ""}${cvTag(c)}`;
const povRow = (label, emoji, c, nat) =>
  `<div class="stat-row"><span class="sl">${icon("l-poverty", emoji, { size: 14 })}${esc(label)}</span><span>${povValue(c, nat)}</span></div>`;

export function poverty(o, n, { place = null } = {}) {
  if (!n?.pobreza) return "";
  const per = loc(n, "pobreza_period");
  const rows = [];
  if (Array.isArray(o.pobreza_aglomerados)) {
    if (!o.pobreza_aglomerados.length) {
      rows.push(povRow(t("pov.poverty"), "🏚️", null, n.pobreza), small(esc(t("pov.no_aglo_province"))));
    }
    for (const a of o.pobreza_aglomerados) {
      rows.push(povRow(`${t("pov.poverty")} · ${a.name}`, "🏚️", a.pobreza, n.pobreza), povRow(`${t("pov.indigence")} · ${a.name}`, "🥣", a.indigencia, n.indigencia));
    }
    const r = o.pobreza_region;
    if (r) rows.push(povRow(t("pov.region_poverty", { r: region(r.name) }), "🗺️", r.pobreza, null) + povRow(t("pov.region_indigence", { r: region(r.name) }), "🗺️", r.indigencia, null));
  } else {
    const a = o.pobreza_aglomerado;
    if (a && place) rows.push(`<p class="aglo-head">${esc(t("panel.aglo_head", { a }))}</p>`);
    rows.push(povRow(t("pov.poverty"), "🏚️", o.pobreza, n.pobreza), povRow(t("pov.indigence"), "🥣", o.indigencia, n.indigencia));
    rows.push(small(esc(a ? (place ? t("pov.aglo_not_local", { place, a }) : t("pov.aglo", { a })) : t("pov.no_aglo_city"))));
  }
  rows.push(small(esc(t("pov.note", { p: per }))));
  return rows.join("");
}
