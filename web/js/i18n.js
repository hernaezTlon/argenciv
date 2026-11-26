// Language and locale. One language per page load: Spanish (default) or English, from ?lang=, then localStorage,
// then the browser language. Every UI string goes through t(key, vars) and the dictionary in i18n/strings.js;
// numbers and dates use the language's locale (es-AR: 7,5% · 478 mil · 1.234; en: 7.5% · 478K · 1,234).
// Data files carry Spanish text plus "<field>_en" twins; loc(obj, field) picks the right one.
import { STRINGS } from "./i18n/strings.js";

const KEY = "argenciv.lang";
export const LANGS = ["es", "en"];

function detect() {
  try {
    const q = new URLSearchParams(location.search).get("lang");
    if (LANGS.includes(q)) {
      localStorage.setItem(KEY, q);
      return q;
    }
    const s = localStorage.getItem(KEY);
    if (LANGS.includes(s)) return s;
  } catch { /* private mode: fall through */ }
  return /^en\b/i.test(navigator.language || "") ? "en" : "es";
}

export const LANG = detect();
export const EN = LANG === "en";
export const LOCALE = EN ? "en-US" : "es-AR";
document.documentElement.lang = LANG;

/** The string for `key` in the page language, with {name} holes filled from vars. Unknown keys show the key. */
export function t(key, vars) {
  const e = STRINGS[key];
  let s = e ? e[LANG] ?? e.es : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
  return s;
}

/** t(key) when the dictionary has it, else the fallback (for data-driven keys such as a region name). */
export const tOr = (key, fallback) => (STRINGS[key] ? t(key) : fallback);
/** EPH / INDEC region names: proper nouns in Spanish, translated in English ("Noreste" → "Northeast"). */
export const region = (name) => tOr(`region.${name}`, name);

/** Plural helper: t(key + (n === 1 ? ".one" : ".other"), {n}). */
export const tn = (key, n, vars = {}) => t(`${key}.${n === 1 ? "one" : "other"}`, { n: num(n, 0), ...vars });

/** A data object's text field in the page language: obj.name_en when English and present, else obj.name. */
export function loc(obj, field) {
  if (!obj) return "";
  if (EN) {
    const v = obj[`${field}_en`];
    if (v != null && v !== "") return v;
  }
  return obj[field] ?? "";
}

/**
 * Data files in the page language: in English every field "x" that has a non-empty twin "x_en" takes the twin's
 * value (the Spanish original stays as "x_es"), at any depth. Spanish pages are left as they are. Called once per
 * file as it loads (main.js), so the rest of the code reads plain .name / .description / .label.
 */
export function localizeData(d) {
  if (!EN || d == null || typeof d !== "object") return d;
  const walk = (o) => {
    if (Array.isArray(o)) {
      if (o.length && typeof o[0] !== "object") return; // number / string arrays (lens values, ids)
      for (const v of o) if (v && typeof v === "object") walk(v);
      return;
    }
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (k.endsWith("_en")) continue;
      const tw = o[`${k}_en`];
      if (tw != null && tw !== "" && (typeof tw === typeof v || v == null)) {
        o[`${k}_es`] = v;
        o[k] = tw;
      }
      if (o[k] && typeof o[k] === "object") walk(o[k]);
    }
  };
  walk(d);
  return d;
}

/** Static markup in index.html: data-i18n="key" sets the text, data-i18n-attr="attr:key;attr:key" sets attributes. */
export function applyStatic(root = document) {
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll("[data-i18n-attr]")) {
    for (const pair of el.dataset.i18nAttr.split(";")) {
      const [attr, key] = pair.split(":");
      if (attr && key) el.setAttribute(attr.trim(), t(key.trim()));
    }
  }
}

/** Switch language: remember it, put it in the URL and reload (the hash, i.e. the view, is kept). */
export function setLang(l) {
  if (!LANGS.includes(l) || l === LANG) return;
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  const u = new URL(location.href);
  u.searchParams.set("lang", l);
  location.replace(u.href);
}

const NF = new Map();
function nf(min, max) {
  const k = `${min}:${max}`;
  if (!NF.has(k)) NF.set(k, new Intl.NumberFormat(LOCALE, { minimumFractionDigits: min, maximumFractionDigits: max }));
  return NF.get(k);
}
/** Locale number with exactly d decimals (d = 0 → grouped integer). */
export const num = (v, d = 0) => nf(d, d).format(v);
/** Locale number with up to d decimals. */
export const numMax = (v, d = 1) => nf(0, d).format(v);
export const NA = () => t("ui.na");

const MONTHS = { es: // i18n-ignore (the month names are this table)
  ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"], // i18n-ignore
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] }; // i18n-ignore
const MON = { es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"], // i18n-ignore
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] }; // i18n-ignore
export const monthName = (m) => MONTHS[LANG][m - 1];
export const monthShort = (m) => MON[LANG][m - 1];
/** "26 de noviembre de 2026" / "November 26, 2026" from an ISO date. */
export function dateLong(iso) {
  if (!iso) return "";
  const [y, m, d] = String(iso).split("-").map(Number);
  if (!m) return String(y);
  if (!d) return EN ? `${monthName(m)} ${y}` : `${monthName(m)} de ${y}`;
  return EN ? `${monthName(m)} ${d}, ${y}` : `${d} de ${monthName(m)} de ${y}`;
}
