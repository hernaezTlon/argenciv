// The panel for one departamento, partido or comuna (counties.json, Censo 2022 and IGN layers).
// The figures are the district's own. EPH income and poverty only exist per aglomerado: when the district sits in
// a map city, the panel shows that city's aglomerado figure under a heading that names the aglomerado; otherwise
// it reads "sin dato". Nothing here is estimated.
import { css } from "../color.js";
import { esc, int, pct } from "../format.js";
import { num, t } from "../i18n.js";
import { showPanel, statRow, economy, poverty } from "./infoPanel.js";
import { sourcesFoot } from "./cityPanel.js";

/** A counties.json row as an object. */
export function countyRecord(data, k) {
  const r = data.rows[k];
  if (!r) return null;
  const o = Object.fromEntries(data.columns.map((c, j) => [c, r[j]]));
  o.index = k;
  return o;
}

/** "Comuna", "Partido" or "Departamento", from the province (CABA has comunas, Buenos Aires partidos). */
export const countyKind = (rec) => t(rec.state === "CF" ? "county.comuna" : rec.state === "BA" ? "county.partido" : "county.departamento");

/**
 * rec: countyRecord(); ctx: {w, nation, cities, cityById, onClose, onPedia, onState(idx), onCity(city)}
 */
export function openCountyPanel(rec, ctx) {
  const { w, nation } = ctx;
  const n = nation.nation;
  const sIdx = w.raw.states.findIndex((s) => s.abbr === rec.state);
  const st = w.raw.states[sIdx];
  const city = rec.cbsa ? ctx.cityById.get(rec.cbsa) || null : null;
  const NA = t("ui.na");
  const f = (x, fmt) => (x == null ? null : fmt(x));
  const rows = [
    statRow("unemployment", "😐", t("panel.unemployment"), rec.unemployment, n.unemployment, (x) => pct(x), false, t("panel.unemployment_tip")),
    statRow("l-bachelors", "🎓", t("county.bachelors"), rec.bachelors, null, (x) => pct(x), null),
    statRow("l-elders", "👵", t("county.elders"), rec.elders, null, (x) => pct(x), null),
    statRow("l-agriculture", "🌾", t("county.agriculture"), rec.agriculture, null, (x) => pct(x), null),
    statRow("l-density", "🏘️", t("county.density"), rec.density, null, (x) => t("county.per_km2", { v: num(x, 1) }), null),
  ].join("");

  // Income and poverty: the aglomerado's, through the map city, labelled as such. Wages only when the city is
  // this district alone (OEDE publishes them per department).
  const placeName = rec.name;
  const income = city
    ? economy(city, n, null, 0, { pbg: false, place: placeName })
    : `${statRow("l-income", "💵", t("county.income"), null, null, String, null)}<p class="muted note">${esc(t("county.no_eph"))}</p>`;
  const pov = city && "pobreza" in city ? poverty(city, n, { place: placeName })
    : `${statRow("l-poverty", "🏚️", t("pov.poverty"), null, null, String, null)}<p class="muted note">${esc(t("county.no_eph"))}</p>`;

  const chips = [
    st ? `<button class="chip" data-state="${sIdx}" title="${esc(t("panel.open", { name: st.name }))}">${esc(st.name)}</button>` : "",
    city ? `<button class="chip" data-city="${esc(city.id)}" title="${esc(t("panel.open", { name: city.name }))}">${esc(t("county.in_city", { c: city.name }))}</button>` : "",
  ].join("");

  showPanel({
    kind: "county",
    kindLabel: countyKind(rec),
    stripe: css(w.stateColor[sIdx] || [190, 190, 190]),
    title: rec.name,
    sub: `${esc(t("panel.indec_code", { c: rec.geoid }))}<div class="chips">${chips}</div>`,
    headExtra: `<div class="cp-pop">${t("county.pop_line", { p: `<b>${rec.population == null ? esc(NA) : int(rec.population)}</b>` })}</div>`,
    sections: [
      { title: t("county.s_census"), html: rows + `<p class="muted note">${esc(t("county.census_note"))}</p>` },
      { title: t("panel.s_income"), html: income },
      { title: t("panel.s_poverty"), html: pov },
    ],
    foot: sourcesFoot(nation, [["panel.src_census", "vintage"], ["panel.src_income", "ipcf_vintage"], ["panel.src_poverty", "pobreza_vintage"]]),
    onClose: ctx.onClose,
    onPedia: ctx.onPedia,
    wire(panel) {
      panel.querySelectorAll("[data-state]").forEach((b) => (b.onclick = () => ctx.onState(+b.dataset.state)));
      panel.querySelectorAll("[data-city]").forEach((b) => (b.onclick = () => { const c = ctx.cityById.get(b.dataset.city); if (c) ctx.onCity(c); }));
    },
  });
}
