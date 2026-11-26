import { css } from "../color.js";
import { esc } from "../format.js";
import { isCapital } from "../world.js";
import { yieldGrid, amenities, industries, gdpRow, popLine, growthSpan, showPanel, hidePanel, economy, recent, poverty } from "./infoPanel.js";

/**
 * ctx: {w, nation, onClose, onPedia, onState(stateIndex)}
 */
export function openCityPanel(city, ctx) {
  const { w, nation } = ctx;
  const n = nation.nation;
  const owner = city.cell != null ? w.raw.owner[city.cell] : -1;
  const col = css(w.stateColor[owner] || [190, 190, 190]);

  // The city's states as links to their state panels.
  const states = (city.states || [])
    .map((abbr) => ({ abbr, i: w.raw.states.findIndex((s) => s.abbr === abbr) }))
    .map(({ abbr, i }) => (i >= 0 && ctx.onState
      ? `<button class="chip" data-state="${i}" title="Abrir ${esc(w.raw.states[i].name)}">${esc(abbr)}</button>`
      : `<span class="chip">${esc(abbr)}</span>`))
    .join("");

  const growth = growthSpan(city, n);

  showPanel({
    kind: "city",
    stripe: col,
    title: city.name,
    titleHtml: `${isCapital(city) ? `<span class="cap" title="Capital del país">★</span> ` : ""}${esc(city.name)}`,
    sub: `${esc(city.full || "")}${states ? `<div class="chips">${states}</div>` : ""}`,
    headExtra: popLine(city, growth),
    sections: [
      { title: "Rendimientos", html: `<div class="yield-grid">${yieldGrid(nation, city.yields)}</div>` },
      { title: "Ingreso", html: economy(city, n, null, 0, { pbg: false }) + recent(city, n) },
      "pobreza" in city && { title: "Pobreza e indigencia (INDEC)", html: poverty(city, n) },
      { title: "Trabajo y vivienda", html: amenities(city, n) + gdpRow(city) },
      { title: "Dónde trabaja la gente", html: industries(city, nation) },
    ],
    foot: `Fuente: ${esc(nation.vintage)}${nation.gdp_vintage ? `. PBI: ${esc(nation.gdp_vintage)}` : ""}${
      nation.ipcf_vintage ? `. Ingreso: ${esc(nation.ipcf_vintage)}, aglomerado urbano` : ""}${
      nation.oede_vintage ? `. Salarios y empleo: ${esc(nation.oede_vintage)}` : ""}${
      nation.pobreza_vintage ? `. Pobreza: ${esc(nation.pobreza_vintage)}` : ""}.
      El ×N verde es la proporción de esa rama respecto del país.`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => ctx.onState(+b.dataset.state)));
    },
  });
}

export const closeCityPanel = hidePanel;
