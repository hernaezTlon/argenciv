// Prosperidad: EPH income, INDEC poverty by aglomerado and region, Zonaprop housing asking prices, rent ÷ income,
// and census unemployment. Every figure carries its source and period; absent figures read "sin dato".
import { section, tiles, sourcesHtml, segmented } from "../core/view.js";
import { rankBars, levelTable, lensBtn, esc, fin } from "../core/kit.js";
import { barList } from "../core/charts.js";
import { createTable } from "../core/table.js";
import { fmtValue, fmtCell, pct, usd, dollars } from "../core/fmt.js";
import { rowsHighlight } from "../core/data.js";
import { t, loc, region, NA, monthShort } from "../../../i18n.js";

const ym = (s) => { const m = /^(\d{4})-(\d{2})$/.exec(s || ""); return m ? `${monthShort(+m[2])} ${m[1]}` : s || NA(); };

const cvTag = (flag) => (flag === "no confiable" ? ` ⚠ ${t("pov.tag_unreliable")}` : flag ? ` · ${t("pov.tag_care")}` : "");

export function mount(ctx) {
  const { data, el, link } = ctx;
  const n = data.nat;
  const metros = data.levels.metros, st = data.levels.states;
  const ags = data.aglomerados;
  const hoverCity = (r) => link.hover(r?.city ? rowsHighlight(metros, [r.city], { label: r.name }) : null);
  const openCity = (r) => r?.city && metros.focus(r.city);

  // --- headline -------------------------------------------------------------------------------------------------
  const head = section(el, { title: t("adv.prosperity.headline") });
  head.innerHTML = tiles([
    { label: t("fld.ipcf_median"), value: fmtValue("ars", n.ipcf_median), sub: t("adv.per_month_period", { p: loc(n, "ipcf_period") || "" }) },
    { label: t("fld.itf_median"), value: fmtValue("ars", n.itf_median), sub: t("adv.per_month_period", { p: loc(n, "ipcf_period") || "" }) },
    { label: t("fld.pobreza"), value: fmtValue("pct", n.pobreza?.v), sub: loc(n, "pobreza_period") || "" },
    { label: t("fld.indigencia"), value: fmtValue("pct", n.indigencia?.v), sub: loc(n, "pobreza_period") || "" },
    { label: t("fld.unemployment"), value: fmtValue("pct", n.unemployment), sub: t("adv.census_2022") },
  ]);

  // --- poverty by aglomerado ------------------------------------------------------------------------------------
  const pov = section(el, { title: t("adv.prosperity.pov_title", { p: loc(n, "pobreza_period") || "" }), note: esc(t("adv.prosperity.pov_note")) });
  lensBtn(ctx, pov, "pobreza");
  let povKey = "pobreza";
  const povHost = document.createElement("div");
  segmented(pov, {
    label: t("adv.prosperity.measure"), value: povKey,
    options: [{ value: "pobreza", label: t("fld.pobreza") }, { value: "indigencia", label: t("fld.indigencia") }],
    onChange: (v) => { povKey = v; drawPov(); },
  });
  pov.appendChild(povHost);
  function drawPov() {
    povHost.innerHTML = "";
    const nv = povKey === "pobreza" ? n.pobreza?.v : n.indigencia?.v;
    const rows = ags.filter((a) => fin(a[povKey])).sort((a, b) => b[povKey] - a[povKey]);
    barList(povHost, {
      rows: rows.map((a) => ({
        key: a.key, label: a.name, sub: a.region ? region(a.region) : "", value: a[povKey],
        text: `${pct(a[povKey])}${cvTag(a[`${povKey}_flag`])}`, tone: a[povKey] > nv ? "bad" : "good", row: a,
        full: `${a.name} · CV ${fmtValue("float", a[`${povKey}_cv`])}%`,
      })),
      rank: true,
      onHover: (b) => hoverCity(b?.row), onClick: (b) => openCity(b?.row),
    });
    povHost.insertAdjacentHTML("beforeend", `<p class="adv-note">${esc(t("adv.prosperity.country_line", { v: pct(nv) }))}</p>`);
  }
  drawPov();

  // --- poverty by region ----------------------------------------------------------------------------------------
  const reg = section(el, { title: t("adv.prosperity.region_title") });
  const regions = Object.entries(n.pobreza_regions || {}).map(([name, o]) => ({ key: name, label: region(name), value: o.pobreza?.v ?? null, text: pct(o.pobreza?.v) }))
    .filter((r) => fin(r.value)).sort((a, b) => b.value - a.value);
  barList(reg, { rows: regions });

  // --- income by aglomerado -------------------------------------------------------------------------------------
  const inc = section(el, { title: t("adv.prosperity.income_title", { p: loc(n, "ipcf_period") || "" }), note: esc(t("adv.prosperity.income_note")) });
  lensBtn(ctx, inc, "ipcf");
  createTable(inc, {
    columns: [
      { key: "name", label: t("adv.col.aglomerado"), align: "l", width: "minmax(0,1.8fr)", value: (r) => r.name, text: (r) => r.name },
      { key: "ipcf", label: t("adv.col.ipcf"), title: t("fld.ipcf_median.d"), value: (r) => r.ipcf_median, text: (r) => fmtCell("ars", r.ipcf_median) },
      { key: "itf", label: t("adv.col.itf"), title: t("fld.itf_median.d"), value: (r) => r.itf_median, text: (r) => fmtCell("ars", r.itf_median) },
      { key: "hh", label: t("adv.col.households"), title: t("adv.col.households_tip"), value: (r) => r.households_sample, text: (r) => fmtCell("int", r.households_sample) },
    ],
    rows: ags, sort: { key: "ipcf", dir: "desc" }, maxHeight: 300, caption: t("adv.prosperity.income_title", { p: "" }),
    search: t("adv.search_in", { lv: t("adv.lv.aglomerados") }),
    onHover: hoverCity, onClick: openCity,
  });
  const regInc = Object.entries(n.eph_regions || {}).map(([name, o]) => ({ key: name, label: region(name), value: o.median, text: dollars(o.median) })).sort((a, b) => b.value - a.value);
  if (regInc.length) {
    inc.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">${esc(t("adv.prosperity.income_regions"))}</h4>`);
    barList(inc, { rows: regInc });
  }

  // --- housing (Zonaprop asking prices) -------------------------------------------------------------------------
  const viv = n.vivienda || [];
  const hous = section(el, { title: t("adv.prosperity.m2_title"), note: esc(loc(data.nation, "vivienda_method") || t("adv.prosperity.m2_note")) });
  lensBtn(ctx, hous, "m2_usd");
  const vrows = viv.filter((v) => fin(v.m2_usd)).sort((a, b) => b.m2_usd - a.m2_usd);
  const cityOf = (v) => (v.city ? metros.byKey.get(v.city) || null : null);
  barList(hous, {
    rows: vrows.map((v) => ({ key: v.geoid, label: v.name, sub: ym(v.month), value: v.m2_usd, text: usd(v.m2_usd), row: v })),
    onHover: (b) => { const c = b && cityOf(b.row); link.hover(c ? rowsHighlight(metros, [c], { label: b.row.name }) : null); },
    onClick: (b) => { const c = b && cityOf(b.row); if (c) metros.focus(c); },
  });
  hous.insertAdjacentHTML("beforeend", `<p class="adv-note">${esc(t("adv.prosperity.m2_coverage", { n: vrows.length }))}</p>`);

  // --- rent ÷ household income ----------------------------------------------------------------------------------
  const zones = n.vivienda_zones || [];
  const rent = section(el, { title: t("adv.prosperity.rent_title"), note: esc(t("adv.prosperity.rent_note")) });
  createTable(rent, {
    columns: [
      { key: "zone", label: t("adv.col.zone"), align: "l", width: "minmax(0,1.6fr)", value: (z) => z.name, text: (z) => z.name, tip: (z) => z.unit },
      { key: "rent", label: t("adv.col.rent"), title: t("adv.col.rent_tip"), value: (z) => z.rent, text: (z) => fmtCell("ars", z.rent) },
      { key: "month", label: t("adv.col.month"), value: (z) => z.month, text: (z) => ym(z.month) },
      { key: "ratio", label: t("adv.col.ratio"), title: t("adv.col.ratio_tip"), value: (z) => z.ratio, text: (z) => (fin(z.ratio) ? pct(z.ratio) : NA()) },
    ],
    rows: zones, sort: { key: "ratio", dir: "desc" }, maxHeight: 260, caption: t("adv.prosperity.rent_title"),
  });
  const withRatio = zones.filter((z) => fin(z.ratio));
  if (withRatio.length) {
    barList(rent, { rows: withRatio.sort((a, b) => b.ratio - a.ratio).map((z) => ({ key: z.key, label: z.name, sub: z.aglomerado ? `EPH: ${z.aglomerado}` : "", value: z.ratio, text: pct(z.ratio), tone: z.ratio > 0.3 ? "bad" : null })) });
  }
  const noRatio = zones.filter((z) => !fin(z.ratio)).map((z) => z.name);
  if (noRatio.length) rent.insertAdjacentHTML("beforeend", `<p class="adv-note">${esc(t("adv.prosperity.rent_missing", { list: noRatio.join(", ") }))}</p>`);

  // --- unemployment ---------------------------------------------------------------------------------------------
  const un = section(el, { title: t("adv.prosperity.unemp_title"), note: esc(t("adv.prosperity.unemp_note")) });
  lensBtn(ctx, un, "unemployment");
  rankBars(ctx, un, st, "unemployment", { n: 24, avg: n.unemployment });

  const tb = section(el, { title: t("adv.prosperity.cities_title") });
  levelTable(ctx, tb, metros, ["name", "population", "ipcf_median", "pobreza", "m2_usd", "unemployment"], {
    rows: metros.rows.filter((r) => r.v.population >= 100000), sort: { key: "population", dir: "desc" },
  });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["indec_eph", "indec_pobreza", "zonaprop", "indec_census"], [
    esc(t("adv.prosperity.care_cv")), esc(t("adv.prosperity.care_asking")), esc(t("adv.prosperity.care_currency")), esc(t("adv.prosperity.care_census")),
  ]));
  return {};
}
