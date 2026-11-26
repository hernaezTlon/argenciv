import { css } from "../color.js";
import { esc, popShort } from "../format.js";
import { t } from "../i18n.js";
import { isCapital } from "../world.js";
import { yieldGrid, work, housing, industries, gdpRow, popLine, growthSpan, showPanel, economy, recent, terceros, poverty } from "./infoPanel.js";
import { sourcesFoot } from "./cityPanel.js";

/**
 * Opens the panel for province `idx` (index into world.json states / states.json).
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
  const name = st.name || geo.name || t("panel.province");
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
    : `<p class="muted">${esc(t("panel.no_cities"))}</p>`;

  const hasEcon = st.population != null || st.yields;
  showPanel({
    kind: "state",
    stripe: css(w.stateColor[idx] || [190, 190, 190]),
    title: name,
    sub: `${esc(abbr)}${geo.fips ? ` · ${esc(t("panel.indec_code", { c: geo.fips }))}` : ""}`,
    headExtra: hasEcon ? popLine(st, growthSpan(st, n)) : "",
    sections: [
      st.yields && { title: t("panel.s_yields_rank"), html: `<div class="yield-grid">${yieldGrid(nation, st.yields, st.ranks, count)}</div>` },
      hasEcon && { title: t("panel.s_economy"), html: economy(st, n, st.econ_ranks, count) },
      hasEcon && "act_2025" in st && { title: t("panel.s_recent"), html: recent(st, n, st.econ_ranks, count) },
      "pobreza_aglomerados" in st && { title: t("panel.s_poverty"), html: poverty(st, n) },
      st.terceros && { title: t("panel.s_terceros"), html: terceros(st, nation) },
      hasEcon && { title: t("panel.s_housing"), html: work(st, n) + housing(st, nation, { province: st.fips || geo.fips }) + gdpRow(st) },
      st.jobs && { title: t("panel.s_top_industries"), html: industries(st, nation, 8) },
      { title: t("panel.s_cities"), html: cityRows },
      !hasEcon && { title: t("panel.s_data"), html: `<p class="muted">${esc(t("panel.no_states_json"))}</p>` },
    ],
    foot: `${sourcesFoot(nation, [["panel.src_census", "vintage"], ["panel.src_pbg", "pbg_vintage"], ["panel.src_income", "ipcf_vintage"],
      ["panel.src_activity", "act_vintage"], ["panel.src_wages", "oede_vintage"], ["panel.src_poverty", "pobreza_vintage"], ["panel.src_housing", "vivienda_vintage"]])} ${esc(t("panel.rank_foot", { n: count }))}`,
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
