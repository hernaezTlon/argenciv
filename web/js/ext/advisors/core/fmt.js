// Number formatting for the advisor kit, built on web/js/format.js (locale-aware: es-AR or en).
// Field formats: int | ars (pesos) | money (compact pesos) | usd (US dollars) | pct (0..1) | signed (signed %) |
// ratio (×4.2) | float | km2 | text. Missing values read as the dictionary's short "no data".
import { compact, dollars, int, money, pct, usd, signed, dec } from "../../../format.js";
import { t, num } from "../../../i18n.js";
import { fin } from "./util.js";

export { compact, dollars, int, money, pct, usd };

const dash = () => t("ui.na");
export const signedPct = (g, d = 1) => (fin(g) ? signed(g, d) : dash());

/** Counts with a compact suffix above 10,000 (in the page language). */
export function count3(n) {
  if (!fin(n)) return dash();
  return Math.abs(n) >= 1e4 ? compact(n) : int(n);
}

/** Full-ish text for a value in a given format (tables, tooltips). */
export function fmtValue(format, v) {
  if (format === "text") return v == null || v === "" ? dash() : String(v);
  if (!fin(v)) return dash();
  switch (format) {
    case "int": case "count": return Math.abs(v) >= 1e6 ? compact(v) : int(v);
    case "ars": return Math.abs(v) >= 1e6 ? money(v) : dollars(v);
    case "money": return money(v);
    case "usd": return usd(v);
    case "pct": return pct(v);
    case "signed": return signedPct(v);
    case "ratio": return `×${num(v, 1)}`;
    case "km2": return `${int(v)} km²`;
    case "float": return Math.abs(v) >= 100 ? int(v) : dec(v, Math.abs(v) >= 10 ? 1 : 2);
    default: return Math.abs(v) >= 1e4 ? compact(v) : Math.abs(v) >= 100 ? int(v) : dec(v, 2);
  }
}

/** Compact text for a table cell. */
export function fmtCell(format, v) {
  if (format === "text") return v == null || v === "" ? dash() : String(v);
  if (!fin(v)) return dash();
  const a = Math.abs(v);
  switch (format) {
    case "int": case "count": return a >= 1e4 ? compact(v) : int(v);
    case "ars": return money(v);
    case "km2": return a >= 1e5 ? `${compact(v)} km²` : `${int(v)} km²`;
    case "float": return a >= 1e4 ? compact(v) : fmtValue(format, v);
    default: return fmtValue(format, v);
  }
}

/** Short text for axis ticks. */
export function fmtShort(format, v) {
  if (!fin(v)) return dash();
  switch (format) {
    case "ars": case "money": return money(v);
    case "usd": return usd(v);
    case "pct": return `${num(v * 100, Math.abs(v) < 0.1 && v !== 0 ? 1 : 0)}%`;
    case "signed": return signedPct(v);
    case "ratio": return `×${num(v, 1)}`;
    default: return Math.abs(v) >= 1000 ? compact(v) : num(+v.toPrecision(3), Math.abs(v) < 10 ? 1 : 0);
  }
}
