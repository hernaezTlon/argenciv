import { css } from "../color.js";
import { esc, popShort } from "../format.js";
import { isCapital } from "../world.js";
import { yieldGrid, amenities, industries, gdpRow, popLine, growthSpan, showPanel, economy, recent, terceros, poverty } from "./infoPanel.js";

/**
 * Opens the panel for state `idx` (index into world.json states / states.json).
 * ctx: {w, nation, states (states.json or null), cities, onClose, onPedia, onCity(city)}
 */
export function openStatePanel(idx, ctx) {
  const { w, nation } = ctx;
  const n = nation.nation;
  const geo = w.raw.states[idx] || {};
  // states.json is in the same order as world.json states; fall back to matching by fips.
  let st = ctx.states?.[idx];
  if (st && geo.fips && st.fips && st.fips !== geo.fips) st = ctx.states.find((s) => s.fips === geo.fips);
  st = st || { ...geo };
  const name = st.name || geo.name || "Provincia";
  const abbr = st.abbr || geo.abbr || "";
  const count = ctx.states?.length || w.raw.states.length;

  const cities = (ctx.cities || []).filter((c) => (c.states || []).includes(abbr)).slice(0, 8);
  const cityRows = cities.length
    ? `<div class="city-list">${cities
        .map((c) => {
          const multi = (c.states || []).length > 1 ? `<span class="muted"> · ${esc(c.states.join("–"))}</span>` : "";
          return `<button class="city-row" data-city="${esc(c.id)}" title="${esc(c.full || c.name)}">
            <span class="cr-name">${isCapital(c) ? "★ " : ""}${esc(c.name)}${multi}</span>
            <span class="cr-pop">${popShort(c.population)}</span><span class="cr-go" aria-hidden="true">›</span></button>`;
        })
        .join("")}</div>`
    : `<p class="muted">No hay ciudades de esta provincia en los datos.</p>`;

  const hasEcon = st.population != null || st.yields;
  showPanel({
    kind: "state",
    stripe: css(w.stateColor[idx] || [190, 190, 190]),
    title: name,
    sub: `${esc(abbr)}${geo.fips ? ` · FIPS ${esc(geo.fips)}` : ""}`,
    headExtra: hasEcon ? popLine(st, growthSpan(st, n)) : "",
    sections: [
      st.yields && { title: "Rendimientos · puesto entre provincias", html: `<div class="yield-grid">${yieldGrid(nation, st.yields, st.ranks, count)}</div>` },
      hasEcon && { title: "Economía", html: economy(st, n, st.econ_ranks, count) },
      hasEcon && "act_2025" in st && { title: "Coyuntura 2025–2026", html: recent(st, n, st.econ_ranks, count) },
      "pobreza_aglomerados" in st && { title: "Pobreza e indigencia (INDEC)", html: poverty(st, n) },
      st.terceros && { title: "Estimaciones y proyecciones privadas", html: terceros(st, nation) },
      hasEcon && { title: "Trabajo y vivienda", html: amenities(st, n) + gdpRow(st) },
      st.jobs && { title: "Principales ramas · dónde trabaja la gente", html: industries(st, nation, 8) },
      { title: "Ciudades más grandes", html: cityRows },
      !hasEcon && { title: "Datos", html: `<p class="muted">Faltan las estadísticas provinciales en esta versión de los datos (no está states.json).</p>` },
    ],
    foot: `Fuente: ${esc(nation.vintage)}${nation.gdp_vintage ? `; PBI: ${esc(nation.gdp_vintage)}` : ""}${
      nation.pbg_vintage ? `; PBG: ${esc(nation.pbg_vintage)}` : ""}${nation.ipcf_vintage ? `; ingreso: ${esc(nation.ipcf_vintage)}` : ""}${
      nation.act_vintage ? `; actividad (experimental): ${esc(nation.act_vintage)}` : ""}${nation.oede_vintage ? `; empleo y salarios: ${esc(nation.oede_vintage)}` : ""}${nation.pobreza_vintage ? `; pobreza: ${esc(nation.pobreza_vintage)}` : ""}. Puestos entre las ${count} jurisdicciones (1 = más alto).`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-city]").forEach((b) => {
        b.onclick = () => {
          const c = ctx.cities.find((x) => x.id === b.dataset.city);
          if (c) ctx.onCity(c);
        };
      });
    },
  });
}
