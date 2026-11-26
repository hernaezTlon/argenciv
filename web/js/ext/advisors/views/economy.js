// Economía: national output, provincial GDP per person and growth, activity, formal private jobs and wages.
import { section, tiles, sourcesHtml } from "../core/view.js";
import { rankBars, levelTable, lensBtn, noteHtml, esc } from "../core/kit.js";
import { fmtValue, money } from "../core/fmt.js";
import { t, loc } from "../../../i18n.js";

export function mount(ctx) {
  const { data, el } = ctx;
  const n = data.nat, nation = data.nation;
  const st = data.levels.states;
  const head = section(el, { title: t("adv.economy.headline") });
  head.innerHTML = tiles([
    { label: t("adv.economy.gdp", { y: n.gdp_year ?? "" }), value: money(n.gdp), sub: t("adv.economy.gdp_sub") },
    { label: t("fld.pbg_pc"), value: fmtValue("ars", n.pbg_pc), sub: t("adv.year", { y: n.pbg_pc_year ?? "" }) },
    { label: t("fld.act_2025"), value: fmtValue("signed", n.act_2025), sub: "EMAE" },
    { label: t("adv.economy.act_ytd", { p: loc(n, "act_ytd_label") || "" }), value: fmtValue("signed", n.act_ytd), sub: "EMAE" },
    { label: t("adv.economy.jobs", { p: loc(n, "priv_jobs_period") || "" }), value: fmtValue("int", n.priv_jobs), sub: t("adv.vs_year_ago", { v: fmtValue("signed", n.priv_jobs_yoy) }) },
    { label: t("adv.economy.wage", { p: loc(n, "wage_priv_period") || "" }), value: fmtValue("ars", n.wage_priv), sub: t("adv.per_month") },
  ]);

  const a = section(el, { title: t("adv.economy.pbg_title"), note: esc(t("adv.economy.pbg_note")) });
  lensBtn(ctx, a, "pbg_pc");
  rankBars(ctx, a, st, "pbg_pc", { n: 24, avg: n.pbg_pc });

  const g = section(el, { title: t("adv.economy.growth_title", { a: n.pbg_growth_years?.[0] ?? "", b: n.pbg_growth_years?.[1] ?? "" }), note: esc(t("adv.economy.growth_note")) });
  lensBtn(ctx, g, "pbg_growth");
  rankBars(ctx, g, st, "pbg_growth", { n: 24 });

  const act = section(el, { title: t("adv.economy.act_title"), note: esc(t("adv.economy.act_note")) });
  lensBtn(ctx, act, "act_2025");
  rankBars(ctx, act, st, "act_2025", { n: 24 });

  const j = section(el, { title: t("adv.economy.jobs_title", { p: loc(n, "priv_jobs_period") || "" }), note: esc(t("adv.economy.jobs_note")) });
  rankBars(ctx, j, st, "priv_jobs_yoy", { n: 24 });

  const w = section(el, { title: t("adv.economy.wage_title", { p: loc(n, "wage_priv_period") || "" }) });
  lensBtn(ctx, w, "wage_prov");
  rankBars(ctx, w, st, "wage_priv", { n: 24, avg: n.wage_priv });

  const tb = section(el, { title: t("adv.all_provinces") });
  levelTable(ctx, tb, st, ["name", "pbg_pc", "pbg_growth", "act_2025", "priv_jobs_yoy", "wage_priv"], { sort: { key: "pbg_pc", dir: "desc" } });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["indec_pbi", "cepal_vab", "indec_emae", "oede_sipa"], [
    esc(t("adv.economy.care_pbg")), esc(t("adv.economy.care_city")), esc(t("adv.economy.care_formal")),
  ]));
  return {};
}
