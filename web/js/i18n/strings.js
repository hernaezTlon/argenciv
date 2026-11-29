// The UI dictionary: every key → {es, en}. Each area keeps its own table as {key: [es, en]}; this file merges
// them. Holes such as {n} are filled by t(key, vars) in ../i18n.js. Spanish uses sentence case and Argentine
// usage (vos); English uses sentence case too.
import ui from "./ui.js";
import panels from "./panels.js";
import app from "./app.js";
import lenses from "./lenses.js";
import adv from "./advisors.js";
import city from "./cityview.js";
import gobernar from "./gobernar.js";

export const STRINGS = {};
for (const table of [ui, panels, app, lenses, adv, city, gobernar]) {
  for (const [k, v] of Object.entries(table)) {
    if (k in STRINGS) throw new Error(`i18n: duplicate key ${k}`);
    STRINGS[k] = Array.isArray(v) ? { es: v[0], en: v[1] } : v;
  }
}
