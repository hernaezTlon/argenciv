// City districts from districts.json (Censo 2022, industry of employment P33): each district is an industry the
// city's workers are concentrated in (location quotient vs the national share). Names come localized from the
// data (name / name_en); short plaque labels and all UI text come from the i18n dictionary.
import { esc, int, pct } from "../../format.js";
import { icon } from "../../ui/icon.js";
import { hasIcon } from "../../icons.js";
import { t, tOr, num } from "../../i18n.js";

// Icons the district catalog names (d-*) are not drawn yet; until they are, a near icon from the set stands in.
const FALLBACK = {
  campus: ["y-science", "🎓"], commercial_hub: ["i-finance", "💰"], industrial_zone: ["i-manufacturing", "🏭"],
  harbor: ["i-transportation", "⚓"], theater_square: ["i-arts", "🎭"], entertainment_complex: ["i-accommodation", "🎡"],
  aerodrome: ["i-transportation", "✈️"], government_plaza: ["i-public_admin", "🏛"], aqueduct: ["i-utilities", "💧"],
  granary: ["y-food", "🌾"],
};

const catCache = new WeakMap();
function catalog(ddata) {
  let m = catCache.get(ddata);
  if (!m) catCache.set(ddata, (m = new Map((ddata?.catalog || []).map((c) => [c.id, c]))));
  return m;
}

export function iconFor(id, cat) {
  if (cat?.icon && hasIcon(cat.icon)) return cat.icon;
  const f = FALLBACK[id]?.[0];
  return f && hasIcon(f) ? f : null;
}

/** The city's districts (strongest first) with their catalog entry, short plaque label and icon. */
export function cityDistricts(ddata, _unused, id) {
  const cat = catalog(ddata);
  const row = ddata?.cities?.[id] || null;
  return (row?.districts || []).map((d) => {
    const c = cat.get(d.id) || {};
    return {
      ...d, name: c.name || d.id, color: c.color || "#5a6a7a", icon: iconFor(d.id, c), emoji: FALLBACK[d.id]?.[1] || "◆",
      cat: c, short: tOr(`dist.short.${d.id}`, c.name || d.id), mapLq: d.lq,
    };
  });
}

/** The city-type badge; undefined while districts.json is loading, null when there is none. */
export function badgeOf(ddata, id) {
  if (!ddata) return ddata;
  const row = ddata.cities?.[id];
  if (!row) return null;
  if (!row.badge) return { label: t("dist.diverse"), text: t("dist.diverse_text"), color: "#6a7484", icon: null, district: null };
  const c = catalog(ddata).get(row.badge.district) || {};
  return { ...row.badge, color: c.color || "#6a7484", icon: iconFor(row.badge.district, c), emoji: FALLBACK[row.badge.district]?.[1] };
}

export function badgeHtml(m, ddata) {
  const b = badgeOf(ddata, m.city.id);
  if (!b) return "";
  return `<span class="cv-type${b.district ? "" : " plain"}" style="--tc:${esc(b.color)}" title="${esc(t("dist.badge_tip", { text: b.text || b.label }))}">
    <span class="cv-type-ic">${icon(b.icon, b.emoji || "◆", { size: 13 })}</span>${esc(b.label)}</span>`;
}

export function districtsHtml(m, ddata) {
  if (ddata === undefined) return `<p class="muted cv-note">${esc(t("dist.loading"))}</p>`;
  if (!ddata) return `<p class="muted cv-note">${esc(t("ui.na"))}</p>`;
  const row = ddata.cities?.[m.city.id];
  const list = cityDistricts(ddata, null, m.city.id);
  const lead = row ? `<p class="cv-lead">${esc(t("dist.lead", { jobs: int(row.emp), name: m.city.name }))}</p>` : "";
  const cards = list.map((d) => `
    <div class="cv-district" style="--dc:${esc(d.color)}">
      <div class="cv-d-head"><span class="cv-med" style="--bg:${esc(d.color)}">${icon(d.icon, d.emoji, { size: 18 })}</span>
        <b>${esc(d.name)}</b><span class="cv-lq hi" title="${esc(t("dist.lq_tip", { v: num(d.lq, 2) }))}">×${num(d.lq, 1)}</span></div>
      <p class="muted">${esc(d.cat.description || "")}</p>
      <div class="cv-d-stats"><div><span>${esc(t("dist.workers"))}</span><b>${int(d.emp)}</b></div>
        <div><span>${esc(t("dist.share"))}</span><b>${pct(d.share)}</b></div></div>
    </div>`).join("");
  const none = row && !list.length ? `<p class="muted cv-note">${esc(t("dist.none"))}</p>` : "";
  return `${lead}${cards}${none}
    <div class="cv-schematic"><p>${esc(t("dist.schematic"))}</p>
    <p class="muted">${esc(ddata.rule?.text || "")} ${esc(t("dist.pay_note"))}</p></div>`;
}
