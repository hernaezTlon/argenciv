// Comercio: the IGN transport layers on the map: national routes, rail, ports and airports. The layers carry no
// traffic, tonnage or passenger counts, so the view counts and lists; it does not rank by volume.
import { section, tiles, sourcesHtml } from "../core/view.js";
import { esc } from "../core/kit.js";
import { barList } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { fmtValue } from "../core/fmt.js";
import { focusPoint } from "../core/frame.js";
import { t } from "../../../i18n.js";

export async function mount(ctx) {
  const { data, el, app, link } = ctx;
  const inf = app.data.infrastructure || (await app.loadData?.("infrastructure").catch(() => null)) || null;
  if (!inf) {
    el.insertAdjacentHTML("beforeend", `<p class="adv-empty pad">${esc(t("ui.na"))}</p>`);
    return {};
  }
  const st = data.levels.states;
  const ports = inf.ports || [], airports = inf.airports || [];
  const routes = new Set((inf.roads || []).map((r) => r[3]).filter(Boolean));
  const hubName = (k) => inf.hubs?.[k] || k;
  const head = section(el, { title: t("adv.commerce.headline") });
  head.innerHTML = tiles([
    { label: t("adv.commerce.routes"), value: fmtValue("int", routes.size), sub: t("adv.commerce.trunk", { n: (inf.trunk_routes || []).length }) },
    { label: t("adv.commerce.rail"), value: fmtValue("int", (inf.rail || []).length), sub: t("adv.commerce.rail_sub") },
    { label: t("adv.commerce.ports"), value: fmtValue("int", ports.length), sub: t("adv.commerce.no_tons") },
    { label: t("adv.commerce.airports"), value: fmtValue("int", airports.length), sub: t("adv.commerce.no_pax") },
  ]);
  const pt = (o) => ({ cells: new Set([o.cell]), label: o.name });
  const fly = (o) => o && focusPoint(app, o.x, o.y, Math.max(app.cam.scale, 1.6));

  const tr = section(el, { title: t("adv.commerce.trunk_title"), note: esc(inf.rules?.roads || "") });
  tr.insertAdjacentHTML("beforeend", `<p class="adv-chips-static">${(inf.trunk_routes || []).map((r) => `<span class="adv-tag">RN ${esc(r)}</span>`).join(" ")}</p>`);

  const a = section(el, { title: t("adv.commerce.airports_title"), note: esc(inf.rules?.airports || "") });
  createTable(a, {
    columns: [
      { key: "name", label: t("adv.col.airport"), align: "l", width: "minmax(0,2fr)", value: (r) => r.name, text: (r) => r.name },
      { key: "hub", label: t("adv.col.kind"), value: (r) => hubName(r.hub), text: (r) => hubName(r.hub) },
      { key: "state", label: t("fld.states"), value: (r) => r.state, text: (r) => r.state || "" },
    ],
    rows: airports.map((r) => ({ ...r, key: r.id })), sort: { key: "hub", dir: "asc" }, maxHeight: 280,
    search: t("adv.search_in", { lv: t("adv.commerce.airports").toLowerCase() }),
    onHover: (r) => link.hover(r ? pt(r) : null), onClick: fly,
  });

  const p = section(el, { title: t("adv.commerce.ports_title"), note: esc(inf.rules?.ports || "") });
  const byState = new Map();
  for (const x of ports) byState.set(x.state, (byState.get(x.state) || 0) + 1);
  barList(p, {
    rows: [...byState].sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ key: k, label: st.byKey.get(k)?.name || k, value: v, text: fmtValue("int", v), row: st.byKey.get(k) })),
    onHover: (b) => link.hover(b?.row ? { ...st.highlight([b.row]), label: b.row.name } : null),
    onClick: (b) => b?.row && st.focus(b.row),
  });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["ign_infra"], [esc(t("adv.commerce.care_volume"))]));
  return {};
}
