import { css } from "../color.js";
import { esc } from "../format.js";
import { t, loc } from "../i18n.js";
import { isCapital } from "../world.js";
import { yieldGrid, work, housing, industries, gdpRow, popLine, growthSpan, showPanel, hidePanel, economy, recent, poverty } from "./infoPanel.js";

/** The sources line shared by the city and province panels. */
export function sourcesFoot(nation, keys) {
  const parts = keys.map(([k, field]) => (nation[field] ? `${t(k)}: ${loc(nation, field)}` : "")).filter(Boolean);
  return `${esc(t("panel.sources"))}: ${esc(parts.join("; "))}.`;
}

/**
 * ctx: {w, nation, onClose, onPedia, onState(stateIndex), onCity(city)}
 */
export function openCityPanel(city, ctx) {
  const { w, nation } = ctx;
  const n = nation.nation;
  const owner = city.cell != null ? w.raw.owner[city.cell] : -1;
  const col = css(w.stateColor[owner] || [190, 190, 190]);

  // The city's provinces as links to their panels.
  const states = (city.states || [])
    .map((abbr) => ({ abbr, i: w.raw.states.findIndex((s) => s.abbr === abbr) }))
    .map(({ abbr, i }) => (i >= 0 && ctx.onState
      ? `<button class="chip" data-state="${i}" title="${esc(t("panel.open", { name: w.raw.states[i].name }))}">${esc(abbr)}</button>`
      : `<span class="chip">${esc(abbr)}</span>`))
    .join("");

  const growth = growthSpan(city, n);

  showPanel({
    kind: "city",
    stripe: col,
    title: city.name,
    titleHtml: `${isCapital(city) ? `<span class="cap" title="${esc(t("panel.capital"))}">★</span> ` : ""}${esc(city.name)}`,
    sub: `${esc(city.full || "")}${states ? `<div class="chips">${states}</div>` : ""}`,
    headExtra: popLine(city, growth),
    sections: [
      { title: t("panel.s_yields"), html: `<div class="yield-grid">${yieldGrid(nation, city.yields)}</div>` },
      { title: t("panel.s_income"), html: economy(city, n, null, 0, { pbg: false, place: city.name }) + recent(city, n) },
      "pobreza" in city && { title: t("panel.s_poverty"), html: poverty(city, n, { place: city.name }) },
      { title: t("panel.s_housing"), html: work(city, n) + housing(city, nation) + gdpRow(city) },
      { title: t("panel.s_industries"), html: industries(city, nation) },
    ],
    foot: `${sourcesFoot(nation, [["panel.src_census", "vintage"], ["panel.src_income", "ipcf_vintage"], ["panel.src_wages", "oede_vintage"],
      ["panel.src_poverty", "pobreza_vintage"], ["panel.src_housing", "vivienda_vintage"]])} ${esc(t("panel.lq_foot"))}`,
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => ctx.onState(+b.dataset.state)));
    },
  });
}

export const closeCityPanel = hidePanel;
