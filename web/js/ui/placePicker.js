// A small list at the click point when one 25 km hex holds several places (GBA partidos, CABA's 15 comunas,
// Gran San Juan...). Each row opens that place. Esc, a click outside or a pick closes it.
import { esc, popShort } from "../format.js";
import { t } from "../i18n.js";

let el = null;
let onDoc = null;

export function closePlacePicker() {
  if (!el) return;
  el.remove();
  el = null;
  document.removeEventListener("pointerdown", onDoc, true);
  onDoc = null;
}

/** items: [{label, sub, population, pick()}]; x, y: css px of the click. */
export function openPlacePicker(items, x, y) {
  closePlacePicker();
  el = document.createElement("div");
  el.className = "panel place-picker";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", t("pick.title"));
  el.innerHTML = `<div class="pp-head">${esc(t("pick.title"))}<span class="muted">${esc(t("pick.sub", { n: items.length }))}</span></div>
    <div class="pp-list" role="listbox">${items.map((it, i) => `<button type="button" class="pp-item" role="option" data-i="${i}">
      <span class="pp-main"><b>${esc(it.label)}</b><span class="pp-sub">${esc(it.sub || "")}</span></span>
      <span class="pp-pop">${it.population ? popShort(it.population) : ""}</span></button>`).join("")}</div>`;
  document.body.appendChild(el);
  const r = el.getBoundingClientRect();
  el.style.left = Math.max(8, Math.min(window.innerWidth - r.width - 8, x + 12)) + "px";
  el.style.top = Math.max(48, Math.min(window.innerHeight - r.height - 8, y - 20)) + "px";
  el.querySelectorAll(".pp-item").forEach((b) => (b.onclick = () => { const it = items[+b.dataset.i]; closePlacePicker(); it.pick(); }));
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); closePlacePicker(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const bs = [...el.querySelectorAll(".pp-item")];
      const k = bs.indexOf(document.activeElement);
      bs[(k + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length]?.focus();
    }
  });
  onDoc = (e) => { if (el && !el.contains(e.target)) closePlacePicker(); };
  setTimeout(() => document.addEventListener("pointerdown", onDoc, true), 0);
  el.querySelector(".pp-item")?.focus({ preventScroll: true });
  return el;
}

export const placePickerOpen = () => !!el;
