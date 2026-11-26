// Cultura: the largest national parks and reserves in the IGN protected-areas layer (source SIB), by area.
import { section, tiles, sourcesHtml } from "../core/view.js";
import { esc } from "../core/kit.js";
import { barList } from "../core/charts.js";
import { fmtValue } from "../core/fmt.js";
import { focusPoint } from "../core/frame.js";
import { t } from "../../../i18n.js";

export async function mount(ctx) {
  const { data, el, app, link } = ctx;
  const won = app.data.wonders || (await app.loadData?.("wonders").catch(() => null)) || null;
  const list = won?.wonders || [];
  if (!list.length) {
    el.insertAdjacentHTML("beforeend", `<p class="adv-empty pad">${esc(t("ui.na"))}</p>`);
    return {};
  }
  const st = data.levels.states;
  const area = list.reduce((a, w) => a + (w.metrics?.area_km2 || 0), 0);
  const head = section(el, { title: t("adv.culture.headline") });
  head.innerHTML = tiles([
    { label: t("adv.culture.count"), value: fmtValue("int", list.length), sub: t("adv.culture.count_sub") },
    { label: t("adv.culture.area"), value: fmtValue("km2", area), sub: t("adv.culture.area_sub") },
  ]);
  const pt = (w) => ({ cells: new Set(w.cells || [w.cell]), label: w.name });
  const fly = (w) => w && focusPoint(app, w.x, w.y, Math.max(app.cam.scale, 1.6));
  for (const rule of won.rules || []) {
    const rows = list.filter((w) => w.rule === rule.id).sort((a, b) => a.rank - b.rank);
    if (!rows.length) continue;
    const s = section(el, { title: t(`adv.culture.rule_${rule.id}`), note: esc(rule.text || "") });
    barList(s, {
      rows: rows.map((w) => ({ key: `${w.rule}-${w.id}`, label: w.short || w.name, sub: st.byKey.get(w.state)?.name || w.state, value: w.metrics?.area_km2, text: fmtValue("km2", w.metrics?.area_km2), row: w, full: w.name })),
      rank: true,
      onHover: (b) => link.hover(b ? pt(b.row) : null), onClick: (b) => fly(b?.row),
    });
  }
  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["ign_land"], [esc(loc(won))]));
  return {};
}
const loc = (won) => won?.vintage?.parks || "";
