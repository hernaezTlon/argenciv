// Keyboard & mouse cheat-sheet.
import { icon } from "../ui/icon.js";
import { t } from "../i18n.js";

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
const MOD = isMac ? "⌘" : "Ctrl"; // i18n-ignore

// [section key, [[[key labels (dictionary keys or literal keys)], what key]]]
const K = (k) => (k.startsWith("help.") ? t(k) : k);
const ROWS = () => [
  ["help.move", [
    [["help.k_drag", "←↑→↓", "WASD"], "help.pan"],
    [["help.k_wheel", "+", "–"], "help.zoom"],
    [["help.k_dbl"], "help.zoom_point"],
    [["help.k_two"], "help.pinch"],
    [["help.k_minimap"], "help.jump"],
  ]],
  ["help.explore", [
    [["help.k_click_city"], "help.open_city"],
    [["help.k_click_land"], "help.open_state"],
    [["/", `${MOD} K`], "app.search_placeholder"],
    [["L", "Shift L"], "help.next_lens"], // i18n-ignore
    [["help.k_legend"], "help.legend"],
    [["R"], "help.resources"],
  ]],
  ["help.panels", [
    [["?"], "help.this"],
    [["Esc"], "help.esc"], // i18n-ignore
  ]],
  ["help.gov", [
    [["help.gov_open"], "gov.btn_tip"],
    [["Enter"], "help.gov_end"], // i18n-ignore
    [["Esc"], "help.gov_esc"], // i18n-ignore
  ]],
];

export function initHelp(opts = {}) {
  const modal = document.getElementById("help");
  if (!modal) return { open() {}, close() {}, get isOpen() { return false; } };
  const card = modal.querySelector(".help-card");
  let restore = null;
  card.innerHTML = `
    <button class="icon-btn help-close" data-close aria-label="${t("help.close")}">${icon("close", "✕", { size: 13 })}</button>
    <h2 id="help-title">${icon("help", "?", { size: 22 })}<span>${t("help.title")}</span></h2>
    <section class="help-about">
      <h3>${t("help.about")}</h3>
      <p>${t("help.about_p1")}</p>
      <p>${t("help.about_p2")}</p>
      <p>${t("help.about_p3")}</p>
      <p>${t("help.about_p4")}</p>
      <button type="button" class="btn" data-intro>${t("help.open_intro")}</button>
    </section>
    <div class="help-cols">${ROWS().map(([title, rows]) => `
      <section><h3>${t(title)}</h3>${rows.map(([keys, what]) => `
        <div class="help-row"><span class="keys">${keys.map((k) => `<kbd>${K(k)}</kbd>`).join("")}</span><span>${t(what)}</span></div>`).join("")}
      </section>`).join("")}</div>
    <p class="help-foot">${t("help.foot")}</p>`;

  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    if (restore && document.contains(restore)) restore.focus();
    restore = null;
  };
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-close]")) close();
    else if (e.target.closest("[data-intro]")) {
      close();
      opts.onIntro?.();
    }
  });
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault(); // the only focusable control is the close button
    card.querySelector("[data-close]").focus();
  });

  return {
    open() {
      if (!modal.hidden) return;
      restore = document.activeElement;
      modal.hidden = false;
      card.querySelector("[data-close]").focus();
    },
    close,
    toggle() { modal.hidden ? this.open() : close(); },
    get isOpen() { return !modal.hidden; },
  };
}
