// Shared building blocks for the city and state panels (both render into #city-panel).
import { compact, esc, int, money, pct, yieldValue, dollars } from "../format.js";
import { icon, glyph } from "./icon.js";

// Industry → a "district" glyph: SVG icons i-<key> from icons.js; these emoji are only the fallback.
export const DISTRICT_ICON = {
  agriculture: "🌾", mining: "⛏️", construction: "🏗️", manufacturing: "🏭", wholesale: "📦", retail: "🛍️",
  transportation: "🚢", utilities: "⚡", information: "📡", finance: "🏦", real_estate: "🏘️", professional: "🔬",
  management: "🏢", admin: "🗂️", education: "🎓", health: "🏥", arts: "🎭", accommodation: "🍽️", other: "🔧",
  public_admin: "🏛️",
};

const panelEl = () => document.getElementById("city-panel");

// Yield tiles; `ranks` (optional) adds "#3 of 49" under each.
export function yieldGrid(nation, yields, ranks = null, rankOf = 0) {
  return nation.yields
    .map((y) => {
      const v = yields?.[y.key];
      const r = ranks?.[y.key];
      const label = y.key === "gold" ? "PBI" : y.label;
      return `<div class="yield-tile" title="${esc(y.label)}${y.key === "gold" ? " (GDP)" : ""}: ${esc(y.description || "")}">
        <div class="ico" style="color:${esc(y.color)}">${glyph(y, 20)}</div>
        <div class="val" style="color:${esc(y.color)}">${yieldValue(y, v)}</div>
        <div class="lbl">${esc(label)}</div>
        ${r ? `<div class="rank" title="Puesto entre las ${rankOf} jurisdicciones (1 = más alto)">#${r} de ${rankOf}</div>` : ""}</div>`;
    })
    .join("");
}

// One "value ▲ US value" row. higherIsGood: true / false / null (neutral).
export function statRow(ic, fallback, label, v, nv, fmt, higherIsGood) {
  let cmp = "";
  if (v != null && nv != null && nv !== 0) {
    const ratio = v / nv;
    const cls = Math.abs(ratio - 1) < 0.03 || higherIsGood == null ? "" : (higherIsGood ? ratio >= 1 : ratio <= 1) ? "good" : "bad";
    // Within 3% of the U.S. value reads as level: no arrow, no colour (the colour uses the same band).
    const arrow = Math.abs(ratio - 1) < 0.03 ? "≈" : ratio > 1 ? "▲" : "▼";
    cmp = `<span class="cmp ${cls}">${arrow} país ${fmt(nv)}</span>`;
  }
  return `<div class="stat-row"><span class="sl">${icon(ic, fallback, { size: 14 })}${esc(label)}</span><span><b>${fmt(v)}</b>${cmp}</span></div>`;
}

export function amenities(o, n) {
  return `
    ${statRow("unemployment", "😐", "Desocupación", o.unemployment, n.unemployment, (x) => pct(x), false)}
    ${statRow("l-home", "🏠", "Valor mediano de la vivienda", o.home_value, n.home_value, dollars, null)}
    ${statRow("l-homeownership", "🔑", "Alquiler mediano / mes", o.median_rent, n.median_rent, dollars, false)}
    ${statRow(null, "⚖️", "Alquiler ÷ ingreso", o.rent_burden, n.rent_burden, (x) => pct(x), false)}`;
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
  if (!rows.length) return `<p class="muted">Sin datos de rama.</p>`;
  const maxShare = rows[0][1] / total;
  return rows
    .map(([k, v]) => {
      const share = v / total;
      const nShare = (n.jobs?.[k] || 0) / nTotal;
      const lq = nShare > 0 ? share / nShare : 1;
      const tip = `La proporción de empleo en esta rama es ${lq.toFixed(1)}× la del país`;
      const badge = lq >= 1.3 ? `<span class="lq hi" title="${tip}">×${lq.toFixed(1)}</span>`
        : lq <= 0.6 ? `<span class="lq lo" title="${tip}">×${lq.toFixed(1)}</span>` : "";
      return `<div class="ind"><span aria-hidden="true">${icon(`i-${k}`, DISTRICT_ICON[k] || "•")}</span>
        <span>${esc(nation.industries?.[k] || k)}${badge}</span><span class="n">${compact(v)} · ${pct(share, 0)}</span>
        <div class="bar"><i style="width:${(share / maxShare) * 100}%;background:${lq >= 1.3 ? "#9fd76a" : "#c9a45c"}"></i></div></div>`;
    })
    .join("");
}

// Economy rows: provincial VAB per person and real growth (CEPAL–MECON) and EPH income. A missing value reads
// "sin dato", never zero. `rk` (optional) is econ_ranks of a province; `of` the number of provinces.
const NA = "sin dato";
const pesos = (x) => (x == null ? NA : "$" + Math.round(x).toLocaleString("es-AR"));
const signed = (g, d = 1) => (g == null ? NA : `${g >= 0 ? "+" : "−"}${Math.abs(g * 100).toFixed(d)}%`);
const rankNote = (rk, key, of) => (rk?.[key] ? ` <span class="muted" title="Puesto entre ${of} jurisdicciones (1 = más alto)">#${rk[key]} de ${of}</span>` : "");

export function economy(o, n, rk = null, of = 24, { pbg = true } = {}) {
  const rows = [];
  if (pbg) {
    const yr = o.pbg_pc_year || n.pbg_pc_year;
    const idx = o.pbg_pc != null && n.pbg_pc && o !== n ? ` <span class="muted" title="Índice: país = 100">· índice ${Math.round((o.pbg_pc / n.pbg_pc) * 100)}</span>` : "";
    rows.push(statRow("y-gold", "💰", `PBG por hab.${yr ? ` ${yr} ($ de 2004)` : ""}`, o.pbg_pc, n.pbg_pc, pesos, true)
      .replace(/<\/span><\/div>$/, `${idx}${rankNote(rk, "pbg_pc", of)}</span></div>`));
    const gy = o.pbg_growth_years || n.pbg_growth_years;
    const g = `<div class="stat-row" title="${esc(o.pbg_growth_total != null ? `Variación total ${signed(o.pbg_growth_total)} en ${gy?.[0]}–${gy?.[1]}, precios constantes` : "")}">
      <span class="sl">${icon("l-growth", "📈", { size: 14 })}Crecimiento real${gy ? ` ${gy[0]}–${gy[1]}` : ""}</span>
      <span><b>${o.pbg_growth == null ? NA : `${signed(o.pbg_growth)} por año`}</b>${
        n.pbg_growth != null && o !== n ? `<span class="cmp">país ${signed(n.pbg_growth)}</span>` : ""}${rankNote(rk, "pbg_growth", of)}</span></div>`;
    rows.push(g);
  }
  const per = o.ipcf_period || n.ipcf_period;
  rows.push(statRow("l-income", "💵", `Ingreso per cápita fam.${per ? ` ${per}` : ""}`, o.ipcf_median, n.ipcf_median,
    (x) => (x == null ? NA : `${pesos(x)}/mes`), true).replace(/<\/span><\/div>$/, `${rankNote(rk, "ipcf_median", of)}</span></div>`));
  if (o.ipcf_aglomerados?.length && o !== n) {
    rows.push(`<p class="muted" style="margin:2px 0 0;font-size:11px">Mediana por persona, EPH: ${esc(o.ipcf_aglomerados.join(", "))}${o.ipcf_sample ? ` · ${o.ipcf_sample.toLocaleString("es-AR")} personas en la muestra` : ""}. Solo población urbana.</p>`);
  }
  return rows.join("");
}

// 2025–2026 rows: experimental activity (EMAE × SIPA job mix), registered private jobs and wages (OEDE–SIPA).
// Provinces and the nation carry act_*, priv_jobs*, wage_priv*; cities carry wage_dept* from their department.
const pctRow = (ic, fb, label, v, nv, tip = "", rk = null, key = "", of = 24, isNation = false) =>
  `<div class="stat-row"${tip ? ` title="${esc(tip)}"` : ""}><span class="sl">${icon(ic, fb, { size: 14 })}${esc(label)}</span>
    <span><b>${signed(v)}</b>${nv != null && !isNation ? `<span class="cmp">país ${signed(nv)}</span>` : ""}${rankNote(rk, key, of)}</span></div>`;

export function recent(o, n, rk = null, of = 24) {
  const isNation = o === n;
  const rows = [];
  if ("act_2025" in o) {
    const exp = "Experimental: crecimiento nacional de cada rama (INDEC, EMAE) ponderado por el peso de la rama en el empleo privado registrado de la provincia (OEDE–SIPA), método del IIEP (UBA–CONICET). Refleja solo la mezcla de sectores; no es un PBG oficial.";
    rows.push(pctRow("l-growth", "🏭", "Actividad 2025 (exp.)", o.act_2025, n.act_2025, exp, rk, "act_2025", of, isNation));
    rows.push(pctRow("l-growth", "⚙️", `Actividad ${o.act_ytd_label || n.act_ytd_label || ""} (exp.)`, o.act_ytd, n.act_ytd, exp, rk, "act_ytd", of, isNation));
    rows.push(pctRow("pop", "👷", `Empleo privado registrado ${o.priv_jobs_period || ""}, interanual`, o.priv_jobs_yoy, n.priv_jobs_yoy,
      `${o.priv_jobs != null ? o.priv_jobs.toLocaleString("es-AR") + " puestos asalariados privados; " : ""}variación contra el mismo trimestre del año anterior (OEDE–SIPA).`,
      rk, "priv_jobs_yoy", of, isNation));
    const idx = o.wage_priv_index != null && !isNation ? ` <span class="muted" title="Índice: país = 100">· índice ${o.wage_priv_index}</span>` : "";
    rows.push(statRow("l-income", "🧾", `Salario formal privado ${o.wage_priv_period || ""}`, o.wage_priv, isNation ? null : n.wage_priv,
      (x) => (x == null ? NA : `${pesos(x)}/mes`), true).replace(/<\/span><\/div>$/, `${idx}${rankNote(rk, "wage_priv", of)}</span></div>`));
  }
  if ("wage_dept" in o) {
    rows.push(statRow("l-income", "🧾", `Salario formal privado del depto. ${o.wage_dept_period || ""}`, o.wage_dept, n.wage_priv_dept_month,
      (x) => (x == null ? NA : `${pesos(x)}/mes`), true));
    rows.push(pctRow("pop", "👷", "Empleo privado registrado, interanual", o.wage_dept_jobs_yoy, null,
      o.wage_dept_jobs != null ? `${o.wage_dept_jobs.toLocaleString("es-AR")} puestos asalariados privados en el departamento` : ""));
    rows.push(`<p class="muted" style="margin:2px 0 0;font-size:11px">Serie experimental de OEDE–SIPA por departamento: asalariados registrados del sector privado, pesos corrientes, remuneración bruta.${
      o.wage_dept != null && n.wage_priv_dept_month ? " La comparación es con el promedio del país del mismo mes." : ""}</p>`);
  }
  return rows.join("");
}

// Third-party estimates and projections (data/curated/estimaciones.json), shown apart from the official series.
// Each row: value or "sin dato", who published it, when, the period, and a link. Values are percentages.
const pctTxt = (v) => (v == null ? NA : `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`);
const fecha = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} de ${["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][m - 1]} de ${y}`;
};
const link = (url, txt = "fuente") => (url ? ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${txt} ↗</a>` : "");

export function terceros(st, nation) {
  const meta = nation.terceros || [];
  const byId = Object.fromEntries((st.terceros || []).map((r) => [r.id, r]));
  const rows = meta.map((m) => {
    const r = byId[m.id] || {};
    const val = r.text ? r.text : pctTxt(r.v);
    const approx = m.approx && r.v != null ? "≈ " : "";
    const nat = m.nation != null ? `<span class="cmp">país ${pctTxt(m.nation)}</span>` : "";
    const who = m.group === "official" || m.group === "local" || m.group === "projection"
      ? (r.src ? `${r.year ? `año ${r.year}` : r.period ? esc(r.period) : ""} · ${esc(r.src)}${link(r.url)}`
        : m.group === "official" ? "sin PBG provincial publicado y verificado para esta provincia"
        : m.group === "projection" ? "sin proyección publicada localizada para esta provincia" : "sin indicador local publicado localizado para esta provincia")
      : `${esc(m.institution)}, ${fecha(m.published)} · ${esc(m.period)}${link(m.source_url)}`;
    const tag = m.group === "official" ? "oficial provincial, no comparable" : r.kind || (m.kind === "proyección" ? "proyección" : "estimación de terceros");
    return `<div class="stat-row" title="${esc(m.method || "")}"><span class="sl">${icon("l-growth", "🔎", { size: 14 })}${esc(m.label)}</span>
      <span><b>${approx}${val}</b>${nat}</span></div>
      <p class="muted" style="margin:0 0 6px 20px;font-size:11px">${tag} · ${who}${r.note ? ` · ${esc(r.note)}` : ""}</p>`;
  });
  rows.push(`<p class="muted" style="margin:4px 0 0;font-size:11px">${esc(nation.terceros_notice || "")} Recopilado el ${fecha(nation.terceros_compiled)}. Pasá el cursor sobre cada fila para ver el método.</p>`);
  return rows.join("");
}

export const gdpRow = (o) =>
  o.gdp != null
    ? `<div class="stat-row"><span class="sl">${icon("y-gold", "💰", { size: 14 })}PBI${o.gdp_year ? ` (${o.gdp_year})` : ""}</span><span><b>${money(o.gdp)}</b>${
        o.population ? `<span class="cmp">${money(o.gdp / o.population)} por persona</span>` : ""}</span></div>`
    : "";

// " · ▲ 3.4% since 2021" from growth / growth_years (cities and states), compared with the U.S. in the tooltip.
// Empty when growth is missing (null means "not measured", never zero).
export function growthSpan(o, n = null) {
  if (!Number.isFinite(o?.growth)) return "";
  const yrs = Array.isArray(o.growth_years) && o.growth_years.length === 2 ? o.growth_years : null;
  const p = (g) => `${g >= 0 ? "+" : "−"}${Math.abs(g * 100).toFixed(1)}%`;
  const period = yrs ? `${yrs[0]}–${yrs[1]}` : "los últimos años";
  const us = Number.isFinite(n?.growth) ? ` (país ${p(n.growth)})` : "";
  const tip = `Variación de la población ${period}, censos nacionales: ${p(o.growth)}${us}`;
  const cls = o.growth >= 0 ? "good" : "bad";
  return ` · <span class="growth ${cls}" title="${esc(tip)}">${o.growth >= 0 ? "▲" : "▼"} ${Math.abs(o.growth * 100).toFixed(1)}%${
    yrs ? ` <span class="since">desde ${yrs[0]}</span>` : ""}</span>`;
}

export const popLine = (o, extra = "") =>
  `<div class="cp-pop">${icon("pop", "👥", { size: 16 })} <b>${int(o.population)}</b> habitantes · ${int(o.employed)} ocupados${extra}</div>`;

/**
 * Fill and show the panel.
 * spec: {kind: "city"|"state", stripe, title, sub, headExtra, sections: [{title, html}], foot, onClose, onPedia, wire(panel)}
 */
export function showPanel(spec) {
  const panel = panelEl();
  panel.dataset.kind = spec.kind;
  panel.setAttribute("aria-label", `${spec.kind === "state" ? "Provincia" : "Ciudad"}: ${spec.title}`);
  panel.innerHTML = `
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="cp-head">
      <div class="stripe" style="background:${spec.stripe}"></div>
      <button class="icon-btn cp-close" aria-label="Cerrar panel (Esc)" title="Cerrar (Esc)">${icon("close", "✕", { size: 13 })}</button>
      <div class="cp-kind">${spec.kind === "state" ? "Provincia" : "Ciudad"}</div>
      <h2 class="cp-name">${spec.titleHtml ?? esc(spec.title)}</h2>
      ${spec.sub ? `<div class="cp-full">${spec.sub}</div>` : ""}
      ${spec.headExtra || ""}
    </div>
    ${spec.sections.filter(Boolean).map((s) => `<section class="cp-section"><h3>${s.title}</h3>${s.html}</section>`).join("")}
    <div class="cp-foot">${spec.foot || ""} <a href="#" data-pedia>Almanac ›</a></div>`;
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
const pp1 = (c) => (c?.v == null ? NA : `${(c.v * 100).toLocaleString("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`);
const cvTag = (c) => (c?.flag ? ` <span class="muted" title="Coeficiente de variación ${String(c.cv).replace(".", ",")}%. INDEC: de 16% a 25%, tomar con cuidado; más de 25%, no confiable.">(CV ${String(c.cv).replace(".", ",")}%: ${esc(c.flag)})</span>` : "");
const povRow = (label, emoji, c, nat) =>
  `<div class="stat-row"><span class="sl">${icon("l-poverty", emoji, { size: 14 })}${esc(label)}</span><span><b>${pp1(c)}</b>${cvTag(c)}${
    nat ? `<span class="cmp">país ${pp1(nat)}</span>` : ""}</span></div>`;
const small = (t) => `<p class="muted" style="margin:2px 0 6px 20px;font-size:11px">${t}</p>`;

export function poverty(o, n) {
  if (!n?.pobreza) return "";
  const per = esc(n.pobreza_period || "");
  const rows = [];
  if (Array.isArray(o.pobreza_aglomerados)) {
    if (!o.pobreza_aglomerados.length) {
      rows.push(povRow("Pobreza", "🏚️", null, n.pobreza), small("Sin dato: la EPH no tiene aglomerados en esta provincia."));
    }
    for (const a of o.pobreza_aglomerados) {
      rows.push(povRow(`Pobreza · ${a.name}`, "🏚️", a.pobreza, n.pobreza), povRow(`Indigencia · ${a.name}`, "🥣", a.indigencia, n.indigencia));
    }
    const r = o.pobreza_region;
    if (r) rows.push(povRow(`Pobreza · región ${r.name}`, "🗺️", r.pobreza, null) + povRow(`Indigencia · región ${r.name}`, "🗺️", r.indigencia, null));
    const regs = Object.entries(n.pobreza_regions || {}).map(([k, v]) => `${esc(k)} ${pp1(v.pobreza)} / ${pp1(v.indigencia)}`).join(" · ");
    rows.push(small(`Total 31 aglomerados: pobreza ${pp1(n.pobreza)}, indigencia ${pp1(n.indigencia)}. Regiones (pobreza / indigencia): ${regs}.`));
  } else {
    rows.push(povRow("Pobreza", "🏚️", o.pobreza, n.pobreza), povRow("Indigencia", "🥣", o.indigencia, n.indigencia));
    rows.push(small(o.pobreza_aglomerado ? `Aglomerado ${esc(o.pobreza_aglomerado)}.` : "Sin dato: la ciudad no está en ninguno de los 31 aglomerados de la EPH."));
  }
  rows.push(small(`Porcentaje de personas bajo la línea de pobreza e indigencia, INDEC, EPH, ${per}. Solo población urbana; INDEC no publica un dato por provincia. «País» es el total de los 31 aglomerados.`));
  return rows.join("");
}
