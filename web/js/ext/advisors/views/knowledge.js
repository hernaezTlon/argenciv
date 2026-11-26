// Conocimiento: completed university by province, city and department (Censo 2022), and health facilities (IGN).
import { section, tiles, sourcesHtml } from "../core/view.js";
import { rankBars, levelTable, lensBtn, esc } from "../core/kit.js";
import { fmtValue } from "../core/fmt.js";
import { t } from "../../../i18n.js";

export function mount(ctx) {
  const { data, el } = ctx;
  const n = data.nat;
  const st = data.levels.states, metros = data.levels.metros, dep = data.levels.counties;
  const sci = (data.nation.yields || []).find((y) => y.key === "science");
  const head = section(el, { title: t("adv.knowledge.headline") });
  head.innerHTML = tiles([
    { label: t("adv.knowledge.science_workers"), value: fmtValue("int", n.yields?.science), sub: sci ? sci.label : "" },
    { label: t("adv.knowledge.science_share"), value: fmtValue("pct", n.yields?.science / n.employed), sub: t("adv.census_2022") },
  ]);

  const b = section(el, { title: t("adv.knowledge.uni_title"), note: esc(t("fld.bachelors.d")) });
  lensBtn(ctx, b, "bachelors");
  rankBars(ctx, b, st, "bachelors", { n: 24 });
  rankBars(ctx, b, metros, "bachelors", { n: 12, title: t("adv.knowledge.uni_cities"), filter: (r) => r.v.population >= 100000 });
  if (dep) rankBars(ctx, b, dep, "bachelors", { n: 12, title: t("adv.knowledge.uni_depts") });

  if (dep) {
    const h = section(el, { title: t("adv.knowledge.health_title"), note: esc(t("fld.health_per_10k.d")) });
    lensBtn(ctx, h, "health");
    rankBars(ctx, h, dep, "health_per_10k", { n: 12, filter: (r) => r.v.population >= 20000 });
  }

  const tb = section(el, { title: t("adv.knowledge.cities_table") });
  levelTable(ctx, tb, metros, ["name", "population", "bachelors"], { rows: metros.rows.filter((r) => r.v.population >= 50000), sort: { key: "bachelors", dir: "desc" } });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["indec_census", "ign_infra"], [esc(t("adv.knowledge.care_uni")), esc(t("adv.knowledge.care_health"))]));
  return {};
}
