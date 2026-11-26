// The Almanac: what every number means and exactly where it comes from. Pages have stable ids (about, yields, …)
// so other modules can open one; titles and prose come from the dictionary (i18n/app.js, keys "pedia.*").
import { resolveTables } from "../terrain.js";
import { esc, usd, dollars, pct } from "../format.js";
import { t, num, loc, region } from "../i18n.js";
import { parseHex, luminance } from "../color.js";
import { icon, glyph } from "./icon.js";
import { ym } from "./infoPanel.js";

const COVER_ICON = { forest_deciduous: "l-forest", forest_evergreen: "l-forest", forest_mixed: "l-forest", cropland: "l-farmland", pasture: "l-farmland", urban: "l-developed" };
// Glyph colour that reads on a resource medallion (dark on light faces such as nuclear yellow or silver).
const inkOn = (hex) => {
  try { return /^#[0-9a-f]{6}$/i.test(hex || "") && luminance(parseHex(hex)) > 0.4 ? "#1c1710" : "#f8f0d8"; } catch { return "#f8f0d8"; }
};
const PAGE_IDS = ["about", "yields", "states", "data", "terrain", "lenses", "resources", "sources"];
// Old page names (links saved before the pages had ids) → ids.
const ALIAS = { "About this map": "about", "Sobre este mapa": "about", Yields: "yields", States: "states", Terrain: "terrain", Lenses: "lenses", Resources: "resources", Sources: "sources" }; // i18n-ignore

export function initPedia(data) {
  const modal = document.getElementById("pedia");
  const card = modal.querySelector(".modal-card");
  const nav = document.getElementById("pedia-nav");
  const body = document.getElementById("pedia-body");
  const srcName = (id) => data.sources?.find((s) => s.id === id)?.title || id || "";
  const n = data.nation?.nation || {};
  let restoreFocus = null;

  const h2 = (ic, fb, text) => `<h2>${icon(ic, fb, { size: 24 })}<span>${esc(text)}</span></h2>`;
  const P = (key, vars) => `<p>${t(key, vars)}</p>`; // dictionary prose may hold simple markup (<b>, <i>, <a>)

  const pages = {
    about: () => `
      ${h2("pedia", "📖", t("pedia.about"))}
      ${P("pedia.about_p1")}
      <h4>${esc(t("pedia.about_how"))}</h4>
      ${P("pedia.about_p2", { cols: data.world.grid.cols, rows: data.world.grid.rows, km: data.world.grid.radius * 2 })}
      ${P("pedia.about_p3")}
      <h4>${esc(t("pedia.about_controls"))}</h4>
      ${P("pedia.about_p4")}
      ${P("pedia.about_p5")}
      ${P("pedia.about_p6")}`,
    yields: () => `
      ${h2("y-production", "⚙️", t("pedia.yields"))}
      ${P("pedia.yields_p1")}
      <table>${data.nation.yields.map((y) => `<tr><td class="ic" style="color:${esc(y.color)}">${glyph(y, 26)}</td><td><b style="color:${esc(y.color)}">${esc(y.label)}${y.key === "gold" ? ` (${esc(t("panel.gdp"))})` : ""}</b><br>${esc(y.description)}</td></tr>`).join("")}</table>
      <h4>${esc(t("pedia.yields_work"))}</h4>
      ${P("pedia.yields_p2")}`,
    states: () => `
      ${h2("terrain", "🗺️", t("pedia.states"))}
      ${P("pedia.states_p1", { v: esc(data.nation.vintage || "") })}
      ${P("pedia.states_p2")}
      ${data.states ? "" : `<p class="muted">${esc(t("panel.no_states_json"))}</p>`}`,
    data: () => {
      const ag = (n.aglomerados || []).slice().sort((a, b) => (b.itf_median ?? -1) - (a.itf_median ?? -1));
      const zones = n.vivienda_zones || [];
      return `
      ${h2("l-income", "💵", t("pedia.data"))}
      <h4>${esc(t("pedia.data_income"))}</h4>
      ${P("pedia.data_income_p", { p: esc(loc(n, "ipcf_period")) })}
      <table class="res-table"><tr><th>${esc(t("adv.col.aglomerado"))}</th><th>${esc(t("adv.col.itf"))}</th><th>${esc(t("adv.col.ipcf"))}</th><th>${esc(t("adv.col.households"))}</th></tr>
      ${ag.map((a) => `<tr><td>${esc(a.name)}</td><td class="num">${a.itf_median == null ? esc(t("ui.na")) : dollars(a.itf_median)}</td><td class="num">${a.ipcf_median == null ? esc(t("ui.na")) : dollars(a.ipcf_median)}</td><td class="num">${a.households_sample == null ? esc(t("ui.na")) : num(a.households_sample)}</td></tr>`).join("")}</table>
      <p class="muted">${esc(t("pedia.data_regions"))}: ${Object.entries(n.eph_regions || {}).map(([k, v]) => `${esc(region(k))} ${dollars(v.household_median)}`).join(" · ")}</p>
      <h4>${esc(t("pedia.data_poverty"))}</h4>
      ${P("pedia.data_poverty_p", { p: esc(loc(n, "pobreza_period")) })}
      <h4>${esc(t("pedia.data_housing"))}</h4>
      ${P("pedia.data_housing_p")}
      <table class="res-table"><tr><th>${esc(t("adv.col.zone"))}</th><th>${esc(t("adv.col.rent"))}</th><th>${esc(t("adv.col.month"))}</th><th>${esc(t("adv.col.ratio"))}</th></tr>
      ${zones.map((z) => `<tr><td>${esc(z.name)}<br><span class="muted">${esc(z.unit)}</span></td><td class="num">${dollars(z.rent)}</td><td>${esc(ym(z.month))}</td><td class="num">${z.ratio == null ? esc(t("ui.na")) : pct(z.ratio, 0)}</td></tr>`).join("")}</table>
      <p class="muted">${esc(t("pedia.data_m2_range", { lo: usd(Math.min(...(n.vivienda || []).map((d) => d.m2_usd))), hi: usd(Math.max(...(n.vivienda || []).map((d) => d.m2_usd))), k: (n.vivienda || []).length }))}</p>
      <h4>${esc(t("pedia.data_missing"))}</h4>
      ${P("pedia.data_missing_p")}`;
    },
    terrain: () => {
      const tb = data.w?.tables || resolveTables(data.world.tables);
      const notes = data.world.tables?.notes || {};
      const hasCover = Array.isArray(data.world.cover);
      const row = (x) => `<tr><td class="nm">${x.color ? `<span class="swatch" style="background:${esc(x.color)}"></span>` : ""}${
        COVER_ICON[x.key] ? icon(COVER_ICON[x.key], "", { size: 15 }) + " " : ""}<b>${esc(x.name)}</b></td><td>${esc(x.rule || "")}</td></tr>`;
      return `
      ${h2("terrain", "🗺️", t("pedia.terrain"))}
      ${P("pedia.terrain_p1")}
      <h4>${icon("l-forest", "🌲", { size: 16 })} ${esc(t("pedia.cover"))}</h4>
      ${hasCover ? `<p>${esc(notes.cover || "")}</p><table>${tb.cover.filter((x) => x.id > 0).map(row).join("")}</table>` : `<p class="muted">${esc(t("pedia.no_cover"))}</p>`}
      <h4>${esc(t("pedia.relief"))}</h4>
      ${notes.relief ? `<p>${esc(notes.relief)}</p>` : ""}
      <table>${tb.relief.map(row).join("")}</table>
      <h4>${icon("r-hydro", "💧", { size: 16 })} ${esc(t("pedia.water"))}</h4>
      ${notes.water ? `<p>${esc(notes.water)}</p>` : ""}
      <table>${tb.water.filter((x) => x.id > 0).map(row).join("")}</table>
      <h4>${esc(t("pedia.beyond"))}</h4>
      <p class="muted">${esc(t("pedia.beyond_p"))}</p>`;
    },
    lenses: () => `
      ${h2("layers", "▤", t("pedia.lenses"))}
      ${P("pedia.lenses_p1", { v: esc(data.lenses.vintage || "") })}
      ${P("pedia.lenses_p2")}
      ${(data.lenses.groups || [{ id: null, name: "" }]).map((g) => {
        const ls = data.lenses.lenses.filter((l) => !g.id || l.group === g.id);
        if (!ls.length) return "";
        return `${g.name ? `<h3 class="grp">${icon(`g-${g.id}`, "", { size: 16 })} ${esc(g.name)}</h3>` : ""}${ls.map((l) => `
          <div class="lens-entry"><div class="le-ic">${glyph(l, 26)}</div><div>
          <h4>${esc(l.name)}</h4><p>${esc(l.description)}<br>
          <i class="le-ramp" style="background:linear-gradient(90deg, ${(l.ramp || []).map(esc).join(",")})"></i>
          <span class="muted">${esc(t("pedia.scale", { s: t(`pedia.scale_${l.scale}`), a: num(l.domain[0], Math.abs(l.domain[0]) < 10 ? 2 : 0), b: num(l.domain[1], Math.abs(l.domain[1]) < 10 ? 2 : 0), u: l.unit || "" }))}${
            l.higher_is === "good" ? ` · ${esc(t("lens.higher_good"))}` : l.higher_is === "bad" ? ` · ${esc(t("lens.higher_bad"))}` : ""}${l.source ? " · " + esc(srcName(l.source)) : ""}</span></p></div></div>`).join("")}`;
      }).join("")}`,
    resources: () => {
      const r = data.resources;
      if (!r?.types?.length) return `${h2("resources", "⛏️", t("pedia.resources"))}<p class="muted">${esc(t("pedia.no_resources"))}</p>`;
      const count = new Map();
      for (const it of r.items || []) count.set(it.type, (count.get(it.type) || 0) + 1);
      const cats = [...new Set(r.types.map((x) => x.category || "other"))];
      return `
      ${h2("resources", "⛏️", t("pedia.resources"))}
      ${P("pedia.resources_p1")}
      ${r.summary?.note ? `<p class="muted">${esc(r.summary.note)}</p>` : ""}
      ${cats.map((c) => `<h4>${esc(t(`pedia.cat_${c}`))}</h4><table class="res-table">
        <tr><th></th><th>${esc(t("pedia.type"))}</th><th>${esc(t("pedia.what_counts"))}</th><th>${esc(t("pedia.sites"))}</th></tr>
        ${r.types.filter((x) => (x.category || "other") === c).map((x) => `<tr>
          <td class="ic"><span class="res-ic" style="background:${esc(x.color || "#24384f")};color:${inkOn(x.color)}">${glyph(x, 20)}</span></td>
          <td class="nm"><b>${esc(x.name)}</b></td>
          <td>${esc(x.description || "")}<br><span class="muted">${esc(t("yr.source"))}: ${esc(srcName(x.source))}</span></td>
          <td class="num">${num(count.get(x.id) || 0)}</td></tr>`).join("")}</table>`).join("")}`;
    },
    sources: () => `
      ${h2("pedia", "📖", t("pedia.sources"))}
      ${data.sources.map((s) => `
        <h4>${esc(s.title)}</h4>
        <p>${esc(s.description)}<br>
        <span class="muted">${esc(s.publisher)} · ${esc(s.license)}${s.vintage ? " · " + esc(s.vintage) : ""} ·
        <a href="${esc(s.homepage)}" target="_blank" rel="noopener">${esc(t("pedia.homepage"))}</a></span></p>
        ${(s.files || []).length ? `<table>${s.files.map((f) => `<tr><td><code>${esc(f.url)}</code></td><td class="muted" style="white-space:nowrap">${esc((f.retrieved || "").slice(0, 10))}<br>${num((f.bytes || 0) / 1e6, 1)} MB</td></tr>`).join("")}</table>` : ""}`).join("")}`,
  };

  const show = (id) => {
    id = ALIAS[id] || id;
    if (!pages[id]) id = "about";
    body.innerHTML = pages[id]();
    body.scrollTop = 0;
    nav.querySelectorAll("button").forEach((b) => {
      const on = b.dataset.page === id;
      b.classList.toggle("active", on);
      b.setAttribute("aria-current", on ? "page" : "false");
    });
  };
  nav.innerHTML = `<div class="hd">${esc(t("ui.almanac"))}</div>` + PAGE_IDS.map((p) => `<button data-page="${p}">${esc(t(`pedia.${p}`))}</button>`).join("");
  nav.onclick = (e) => {
    const b = e.target.closest("button[data-page]");
    if (b) show(b.dataset.page);
  };
  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    if (restoreFocus && document.contains(restoreFocus)) restoreFocus.focus();
    restoreFocus = null;
  };
  modal.onclick = (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) close();
  };
  // Keep Tab inside the dialog.
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const f = [...card.querySelectorAll("button, a[href], [tabindex]:not([tabindex='-1'])")].filter((x) => x.offsetParent);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  return {
    open(page = "about") {
      if (modal.hidden) restoreFocus = document.activeElement;
      show(page);
      modal.hidden = false;
      (nav.querySelector("button.active") || card.querySelector("[data-close]"))?.focus();
    },
    close,
    get isOpen() {
      return !modal.hidden;
    },
  };
}
