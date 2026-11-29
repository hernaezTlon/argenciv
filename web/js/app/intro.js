// First-visit card: what Argenciv is and how to read the map. Stored in localStorage so it only
// auto-opens once; help can open it again. Gobernar is the yearly game mode; this card stays a short map intro.
import { icon } from "../ui/icon.js";
import { t } from "../i18n.js";

const KEY = "argenciv.intro";

const seen = () => {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
};
const mark = () => {
  try { localStorage.setItem(KEY, "1"); } catch { /* private mode: fine */ }
};

/** opts: { onHelp() } — the "see the controls" button. */
export function initIntro(opts = {}) {
  const modal = document.createElement("div");
  modal.id = "intro";
  modal.className = "modal";
  modal.hidden = true;
  modal.innerHTML = `
    <div class="intro-card panel" role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <button class="icon-btn help-close" data-close aria-label="${t("intro.close")}">${icon("close", "✕", { size: 13 })}</button>
      <h2 id="intro-title">${icon("help", "?", { size: 22 })}<span>${t("intro.title")}</span></h2>
      <p class="intro-lead">${t("intro.lead")}</p>
      <p>${t("intro.p1")}</p>
      <p>${t("intro.p2")}</p>
      <p>${t("intro.p3")}</p>
      <p>${t("intro.p4")}</p>
      <div class="intro-actions">
        <button type="button" class="btn primary" data-ok>${t("intro.ok")}</button>
        <button type="button" class="btn" data-help>${t("intro.help")}</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
  const card = modal.querySelector(".intro-card");
  let restore = null;

  const close = ({ remember = true } = {}) => {
    if (modal.hidden) return;
    modal.hidden = true;
    if (remember) mark();
    if (restore && document.contains(restore)) restore.focus();
    restore = null;
  };
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-close]") || e.target.closest("[data-ok]")) close();
    else if (e.target.closest("[data-help]")) {
      close();
      opts.onHelp?.();
    }
  });
  modal.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); close(); }
  });

  const api = {
    open() {
      if (!modal.hidden) return;
      restore = document.activeElement;
      modal.hidden = false;
      card.querySelector("[data-ok]")?.focus();
    },
    close: () => close(),
    toggle() { modal.hidden ? this.open() : close(); },
    get isOpen() { return !modal.hidden; },
  };
  // Let the first frame of the map paint before the card appears.
  if (!seen()) setTimeout(() => { if (!seen()) api.open(); }, 600);
  return api;
}
