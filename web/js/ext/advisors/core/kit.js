// Small building blocks shared by the Argentine advisor views: ranked bars and tables tied to the map, a
// "colour the map" button, notes, and the missing-value rule (null → "sin dato" / "no data", never 0).
import { esc, fin, el } from "./util.js";
import { barList } from "./charts.js";
import { createTable } from "./table.js";
import { fmtValue, fmtCell } from "./fmt.js";
import { rowsHighlight } from "./data.js";
import { lensButton } from "./view.js";
import { t } from "../../../i18n.js";

/** Rows with a value for key, sorted (desc unless asc), top n. */
export function ranked(level, key, { n = 10, asc = false, filter = null } = {}) {
  return level.rows
    .filter((r) => fin(r.v[key]) && (!filter || filter(r)))
    .sort((a, b) => (asc ? a.v[key] - b.v[key] : b.v[key] - a.v[key]))
    .slice(0, n);
}

/** A bar list of level rows by one field, linked to the map (hover outlines, click opens). */
export function rankBars(ctx, host, level, key, opts = {}) {
  const f = level.field(key);
  const rows = opts.rows || ranked(level, key, opts);
  const avg = opts.avg;
  const good = f?.higher_is === "good" ? 1 : f?.higher_is === "bad" ? -1 : 0;
  const tone = (v) => (!fin(avg) || !good ? null : (v - avg) * good > 0 ? "good" : (v - avg) * good < 0 ? "bad" : null);
  if (opts.title) host.insertAdjacentHTML("beforeend", `<h4 class="adv-h4">${esc(opts.title)}</h4>`);
  if (!rows.length) {
    host.insertAdjacentHTML("beforeend", `<p class="adv-empty">${esc(t("ui.na"))}</p>`);
    return null;
  }
  return barList(host, {
    rows: rows.map((r) => ({ key: r.key, label: r.name, sub: level.id === "states" ? "" : r.sub, value: r.v[key], text: fmtValue(f.format, r.v[key]), tone: tone(r.v[key]), row: r })),
    diverging: opts.diverging ?? (f.format === "signed"),
    max: opts.max,
    rank: opts.rank,
    onHover: (b) => ctx.link.hover(b ? rowsHighlight(level, [b.row]) : null),
    onClick: (b) => level.focus(b.row),
  });
}

/** A sortable table of level rows over the given field keys, linked to the map. */
export function levelTable(ctx, host, level, keys, opts = {}) {
  const cols = keys.map((k, i) => {
    const f = level.field(k);
    if (!f) return null;
    return {
      key: k, label: f.label, title: [f.label, f.unit, f.description].filter(Boolean).join(" · "),
      align: f.format === "text" ? "l" : "r", width: i === 0 ? "minmax(0,1.7fr)" : undefined,
      value: (r) => (f.format === "text" ? String(r.v[k] ?? "") : fin(r.v[k]) ? r.v[k] : null),
      text: (r) => fmtCell(f.format, r.v[k]),
    };
  }).filter(Boolean);
  return createTable(host, {
    columns: cols,
    rows: opts.rows || level.rows,
    sort: opts.sort || { key: keys[1] || keys[0], dir: "desc" },
    search: opts.search === false ? null : t("adv.search_in", { lv: level.label.toLowerCase() }),
    caption: opts.caption || level.label,
    maxHeight: opts.maxHeight || 300,
    onHover: (r) => ctx.link.hover(r ? rowsHighlight(level, [r]) : null),
    onClick: (r) => level.focus(r),
  });
}

/** Append a "colour the map with this lens" button when the lens exists. */
export function lensBtn(ctx, host, lensId) {
  const b = lensId ? lensButton(ctx.app, lensId) : null;
  if (b) {
    host.appendChild(b);
    ctx.on("lens", () => b._sync?.());
  }
  return b;
}

/** A short explanatory note (html allowed: dictionary prose). */
export const noteHtml = (html) => `<p class="adv-note">${html}</p>`;

/** "sin dato" markup for a missing value. */
export const naHtml = () => `<b class="na">${esc(t("ui.na"))}</b>`;

export { el, esc, fin };
