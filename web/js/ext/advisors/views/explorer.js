// Explorador: pick a level (provincias, ciudades, departamentos) and any column that has data; see the ranking,
// the full table, and the map lens when one exists. Columns that are empty everywhere are not offered.
import { section, sourcesHtml, segmented, selectBox } from "../core/view.js";
import { rankBars, levelTable, lensBtn, esc } from "../core/kit.js";
import { t } from "../../../i18n.js";

export function mount(ctx) {
  const { data, el } = ctx;
  const levels = ["states", "metros", "counties"].map((k) => data.levels[k]).filter(Boolean);
  let lv = levels.find((l) => l.id === ctx.params.level) || levels[0];
  let key = ctx.params.field && lv.field(ctx.params.field) ? ctx.params.field : "population";
  const ctl = section(el, { title: t("adv.explorer.pick"), note: esc(t("adv.explorer.note")) });
  segmented(ctl, { label: t("adv.level"), value: lv.id, options: levels.map((l) => ({ value: l.id, label: l.label })),
    onChange: (v) => { lv = data.levels[v]; if (!lv.field(key) || !lv.usableFields().some((f) => f.key === key)) key = "population"; drawPicker(); draw(); } });
  const pickHost = document.createElement("div");
  ctl.appendChild(pickHost);
  function drawPicker() {
    pickHost.innerHTML = "";
    const fs = lv.usableFields();
    selectBox(pickHost, {
      label: t("adv.explorer.column"), value: key,
      options: fs.map((f) => ({ value: f.key, label: f.label, group: t(`grp.${f.group}`) })),
      onChange: (v) => { key = v; draw(); },
    });
  }
  const out = document.createElement("div");
  el.appendChild(out);
  function draw() {
    out.innerHTML = "";
    const f = lv.field(key);
    const s = section(out, { title: f.label, note: esc([f.unit, f.description].filter(Boolean).join(" · ")) });
    lensBtn(ctx, s, f.lens);
    const have = lv.rows.filter((r) => Number.isFinite(r.v[key])).length;
    s.insertAdjacentHTML("beforeend", `<p class="adv-note">${esc(t(have === lv.rows.length ? "adv.explorer.coverage_all" : "adv.explorer.coverage", { n: have, of: lv.rows.length, lv: lv.label.toLowerCase() }))}</p>`);
    rankBars(ctx, s, lv, key, { n: 10, title: t("adv.explorer.top") });
    rankBars(ctx, s, lv, key, { n: 10, asc: true, title: t("adv.explorer.bottom") });
    const tb = section(out, { title: t("adv.explorer.table") });
    const keys = ["name", key, ...(key !== "population" && lv.field("population") ? ["population"] : [])];
    levelTable(ctx, tb, lv, keys, { sort: { key, dir: "desc" } });
    out.insertAdjacentHTML("beforeend", sourcesHtml(data, [f.source].filter(Boolean)));
  }
  drawPicker();
  draw();
  return {};
}
