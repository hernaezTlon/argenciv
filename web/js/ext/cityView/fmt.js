// Number formatting for the City View: format.js's compact helpers with a roll-over fix, so a value that rounds up
// to the next unit reads "1.0M" rather than "1000K" (e.g. Westchester's 999,600 people). format.js is shared
// with the rest of the app; this wrapper keeps the same output for every other value.
import { compact as baseCompact, popShort as basePopShort, money as baseMoney } from "../../format.js";

// Compact suffix (either language) → the divisor of the next unit up.
const NEXT = { K: 1e6, " mil": 1e6, M: 1e9, " M": 1e9, B: 1e12, " mil M": 1e12 }; // i18n-ignore

/** Rounds n up to the next unit when its compact form would print 1000 of the current one. */
function rollover(n, fmt) {
  if (n == null || Number.isNaN(n)) return fmt(n);
  const s = fmt(n);
  const m = /^-?1[.,]?000(?:[.,]0+)?( mil M| mil| M|K|M|B)$/.exec(s); // i18n-ignore
  return m && NEXT[m[1]] ? fmt(Math.sign(n) * NEXT[m[1]]) : s;
}

export const compact = (n) => rollover(n, baseCompact);
export const money = baseMoney;
export const yieldValue = (y, v) => (y.unit === "usd" || y.unit === "ars" ? money(v) : compact(v));
export const popShort = (n) => rollover(n, basePopShort);
