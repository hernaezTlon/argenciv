// Gente: where people live, how the provinces grew between the 2010 and 2022 censuses, and how old they are.
import { section, tiles, sourcesHtml, segmented } from "../core/view.js";
import { rankBars, levelTable, lensBtn, esc } from "../core/kit.js";
import { fmtValue } from "../core/fmt.js";
import { t } from "../../../i18n.js";

export function mount(ctx) {
  const { data, el } = ctx;
  const n = data.nat;
  const st = data.levels.states, metros = data.levels.metros, dep = data.levels.counties;
  const big = metros.rows.filter((r) => r.v.population >= 100000).length;
  const head = section(el, { title: t("adv.people.headline") });
  head.innerHTML = tiles([
    { label: t("fld.population"), value: fmtValue("int", n.population), sub: t("adv.census_2022") },
    { label: t("adv.people.growth", { a: n.growth_years?.[0] ?? "", b: n.growth_years?.[1] ?? "" }), value: fmtValue("signed", n.growth), sub: t("adv.between_censuses") },
    { label: t("adv.people.cities_100k"), value: fmtValue("int", big), sub: t("adv.people.cities_100k_sub") },
    { label: t("adv.lv.counties"), value: fmtValue("int", dep?.rows.length), sub: t("adv.people.depts_sub") },
  ]);

  const p = section(el, { title: t("adv.people.where_title"), note: esc(t("adv.people.where_note")) });
  lensBtn(ctx, p, "density");
  const host = document.createElement("div");
  let lv = "states";
  segmented(p, { label: t("adv.level"), value: lv, options: [{ value: "states", label: t("adv.lv.states") }, { value: "metros", label: t("adv.lv.metros") }],
    onChange: (v) => { lv = v; draw(); } });
  p.appendChild(host);
  function draw() {
    host.innerHTML = "";
    rankBars(ctx, host, lv === "states" ? st : metros, "population", { n: lv === "states" ? 24 : 15, rank: true });
  }
  draw();

  const g = section(el, { title: t("adv.people.growth_title"), note: esc(t("adv.people.growth_note")) });
  lensBtn(ctx, g, "growth");
  rankBars(ctx, g, st, "growth", { n: 24, diverging: false });
  g.insertAdjacentHTML("beforeend", `<p class="adv-note">${esc(t("adv.people.growth_cities"))}</p>`);

  if (dep) {
    const e = section(el, { title: t("adv.people.elders_title"), note: esc(t("fld.elders.d")) });
    lensBtn(ctx, e, "elders");
    rankBars(ctx, e, st, "elders", { n: 24 });
    rankBars(ctx, e, dep, "elders", { n: 10, title: t("adv.people.elders_depts"), filter: (r) => r.v.population >= 20000 });
    rankBars(ctx, e, dep, "elders", { n: 10, asc: true, title: t("adv.people.young_depts"), filter: (r) => r.v.population >= 20000 });
  }

  const tb = section(el, { title: t("adv.all_provinces") });
  levelTable(ctx, tb, st, ["name", "population", "growth", "density", "elders"], { sort: { key: "population", dir: "desc" } });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["indec_census", "ign_boundaries"], [esc(t("adv.people.care_area"))]));
  return {};
}
