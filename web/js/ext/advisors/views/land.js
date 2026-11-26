// Tierra: what covers the hexes (IGN tree cover and cropland, Natural Earth urban areas) and the farm share of jobs.
import { section, sourcesHtml, segmented } from "../core/view.js";
import { rankBars, levelTable, lensBtn, esc } from "../core/kit.js";
import { LAND_KEYS, landLabel } from "../core/data.js";
import { t } from "../../../i18n.js";

const LENS = { forest: "forest", crop: "crop", developed: null };

export function mount(ctx) {
  const { data, el } = ctx;
  const st = data.levels.states, dep = data.levels.counties;
  const s = section(el, { title: t("adv.land.cover_title"), note: esc(t("adv.land.cover_note")) });
  let key = "crop";
  const lensHost = document.createElement("div"), host = document.createElement("div");
  segmented(s, { label: t("adv.land.cover"), value: key, options: LAND_KEYS.map((k) => ({ value: k, label: landLabel(k) })), onChange: (v) => { key = v; draw(); } });
  s.append(lensHost, host);
  function draw() {
    lensHost.innerHTML = ""; host.innerHTML = "";
    lensBtn(ctx, lensHost, LENS[key]);
    host.insertAdjacentHTML("beforeend", `<p class="adv-note">${esc(t(`fld.${key}.d`))}</p>`);
    rankBars(ctx, host, st, key, { n: 24 });
  }
  draw();

  const a = section(el, { title: t("adv.land.agri_title"), note: esc(t("fld.agriculture.d")) });
  lensBtn(ctx, a, "agriculture");
  rankBars(ctx, a, st, "agriculture", { n: 24 });
  if (dep) rankBars(ctx, a, dep, "agriculture", { n: 12, title: t("adv.land.agri_depts"), filter: (r) => r.v.population >= 5000 });

  const tb = section(el, { title: t("adv.all_provinces") });
  levelTable(ctx, tb, st, ["name", "land_km2", ...LAND_KEYS, "agriculture"], { sort: { key: "land_km2", dir: "desc" } });

  el.insertAdjacentHTML("beforeend", sourcesHtml(data, ["ign_land", "natural_earth", "indec_census"], [esc(t("adv.land.care_samples")), esc(t("adv.land.care_pasture"))]));
  return {};
}
