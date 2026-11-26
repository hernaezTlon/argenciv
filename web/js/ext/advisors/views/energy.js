// Energía y recursos: power plants and mines in the IGN layers, counted by type and province. The layers publish no
// capacity (MW) or output, so nothing is summed in MW: the counts are the data.
import { section, tiles, sourcesHtml } from "../core/view.js";
import { esc } from "../core/kit.js";
import { barList } from "../core/charts.js";
import { fmtValue } from "../core/fmt.js";
import { t } from "../../../i18n.js";

export function mount(ctx) {
  const { data, el, app, link } = ctx;
  const res = app.data.resources;
  const types = res?.types || [];
  const items = data.items;
  if (!types.length) {
    el.insertAdjacentHTML("beforeend", `<p class="adv-empty pad">${esc(t("ui.na"))}</p>`);
    return {};
  }
  ctx.setShowResources(true);
  const st = data.levels.states;
  const count = (f) => items.filter(f).length;
  const cat = (c) => types.filter((x) => x.category === c);
  const head = section(el, { title: t("adv.energy.headline") });
  head.innerHTML = tiles([
    { label: t("adv.energy.power"), value: fmtValue("int", count((i) => data.typeById.get(i.type)?.category === "energy")), sub: t("adv.energy.sites") },
    { label: t("adv.energy.mines"), value: fmtValue("int", count((i) => data.typeById.get(i.type)?.category === "mineral")), sub: t("adv.energy.sites") },
  ]);

  let picked = null;
  const setFilter = (id) => {
    picked = picked === id ? null : id;
    ctx.setResourceFilter(picked ? { types: new Set([picked]) } : null);
    drawStates();
  };
  for (const c of ["energy", "mineral"]) {
    const s = section(el, { title: t(`adv.energy.cat_${c}`), note: esc(t("adv.energy.click_type")) });
    barList(s, {
      rows: cat(c).map((ty) => ({ key: ty.id, label: ty.name, value: count((i) => i.type === ty.id), text: fmtValue("int", count((i) => i.type === ty.id)), color: ty.color, icon: ty.emoji, full: ty.description }))
        .sort((a, b) => b.value - a.value),
      onClick: (b) => b && setFilter(b.key),
    });
  }
  const byState = section(el, { title: t("adv.energy.by_state") });
  const host = document.createElement("div");
  byState.appendChild(host);
  function drawStates() {
    host.innerHTML = "";
    const m = new Map();
    for (const i of items) if (!picked || i.type === picked) m.set(i.state, (m.get(i.state) || 0) + 1);
    if (picked) host.insertAdjacentHTML("beforeend", `<p class="adv-note">${esc(t("adv.energy.only", { name: data.typeById.get(picked)?.name || picked }))}</p>`);
    barList(host, {
      rows: [...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ key: k, label: st.byKey.get(k)?.name || k, value: v, text: fmtValue("int", v), row: st.byKey.get(k) })),
      onHover: (b) => link.hover(b?.row ? { ...st.highlight([b.row]), label: b.row.name } : null),
      onClick: (b) => b?.row && st.focus(b.row),
    });
  }
  drawStates();
  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["ign_infra"], [esc(res.summary?.note || "")]));
  return {};
}
