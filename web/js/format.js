// Number formatting in the page language (see i18n.js): es-AR uses a decimal comma and "mil / M / bill.",
// English a decimal point and K / M / B / T. Pesos read "$" in Spanish and "ARS" in English (so "$" is never
// mistaken for US dollars); US dollars read "US$" in both.
import { EN, num, numMax, t } from "./i18n.js";

const dash = () => t("ui.na_short");
const bad = (n) => n == null || Number.isNaN(n) || !Number.isFinite(+n);

// [divisor, Spanish suffix, English suffix]
const UNITS = [[1e12, " bill.", "T"], [1e9, " mil M", "B"], [1e6, " M", "M"], [1e3, " mil", "K"]]; // i18n-ignore

export function compact(n) {
  if (bad(n)) return dash();
  const a = Math.abs(n);
  for (const [d, es, en] of UNITS) {
    if (a >= d) {
      const v = n / d;
      const dec = Math.abs(v) >= 100 ? 0 : 1;
      return numMax(v, dec) + (EN ? en : es);
    }
  }
  return num(Math.round(n), 0);
}

const PESO = () => (EN ? "ARS " : "$");
export const dollars = (n) => (bad(n) ? dash() : (n < 0 ? "−" : "") + PESO() + num(Math.round(Math.abs(n)), 0));
export const usd = (n) => (bad(n) ? dash() : (EN ? "US$" : "US$ ") + num(Math.round(n), 0));
export const int = (n) => (bad(n) ? dash() : num(Math.round(n), 0));
export const pct = (x, d = 1) => (bad(x) ? dash() : num(x * 100, d) + "%");
/** A percentage given as a percent (7.5 → "7,5%"). */
export const pct100 = (x, d = 1) => (bad(x) ? dash() : num(x, d) + "%");
export const signed = (x, d = 1) => (bad(x) ? dash() : `${x >= 0 ? "+" : "−"}${num(Math.abs(x * 100), d)}%`);
export const dec = (x, d = 1) => (bad(x) ? dash() : num(x, d));

export const money = (n) => (bad(n) ? dash() : (n < 0 ? "−" : "") + PESO() + compact(Math.abs(n)));

export function yieldValue(y, v) {
  return y.unit === "usd" || y.unit === "ars" ? money(v) : compact(v);
}

export function popShort(n) {
  if (bad(n)) return dash();
  if (n >= 1e7) return num(Math.round(n / 1e6), 0) + (EN ? "M" : " M");
  if (n >= 1e6) return num(n / 1e6, 1) + (EN ? "M" : " M");
  return num(Math.round(n / 1e3), 0) + (EN ? "K" : " mil");
}

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
