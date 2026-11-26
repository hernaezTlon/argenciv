// Hover tooltips for the map-art layers (HTML strings; every data value is escaped). Each says where the point
// comes from and what the layer does not carry (the IGN layers have no tonnage, passengers or visitor counts).
import { esc, int } from "../../format.js";
import { t } from "../../i18n.js";

const muted = (s) => `<span class="muted">${s}</span>`;

export const tips = {
  port(p, m) {
    return [
      `<b>${esc(p.name)}</b> ${muted(esc(p.state || ""))}`,
      esc(t("layers.port")),
      muted(esc(m.data.infrastructure?.rules?.ports || t("layers.port_note"))),
    ].join("<br>");
  },
  airport(a, m) {
    const hubs = m.data.infrastructure?.hubs || {};
    return [
      `<b>${esc(a.id)} · ${esc(a.name)}</b> ${muted(esc(a.state || ""))}`,
      esc(t("layers.airport_kind", { k: hubs[a.hub] || a.hub || "" })),
      muted(esc(m.data.infrastructure?.rules?.airports || t("layers.airport_note"))),
    ].join("<br>");
  },
  wonder(x, m) {
    const k = t(`layers.wonder_${x.kind}`);
    const rule = m.data.wonders?.rules?.find((r) => r.id === x.rule);
    const mt = x.metrics || {};
    const lines = [`<b>${esc(x.name)}</b> ${muted(esc(x.state || ""))}`];
    lines.push(`${esc(k)}${mt.unit_type ? ` · ${esc(mt.unit_type)}` : ""} · ${esc(t("layers.rank_area", { r: x.rank }))}`);
    if (mt.area_km2 != null) lines.push(`${int(mt.area_km2)} km²`);
    if (rule?.text) lines.push(muted(esc(rule.text)));
    return lines.join("<br>");
  },
};
