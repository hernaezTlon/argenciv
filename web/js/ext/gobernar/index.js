// Gobernar: year-by-year national game (2025–2050). Own code; ideas only from Worldstate / usaciv (MIT).
import {
  BUILDINGS, END_YEAR, START_YEAR, SAVE_KEY,
  newGame, setEffort as setEffortModel, queueBuilding as queueModel, clearQueue as clearQueueModel,
  canQueue, endYear as endYearModel, saveGame, loadGame, clearSave, hasSave, roll,
} from "./model.js";
import { rollEvent, applyChoice, eventChoiceCount } from "./events.js";
import { bind, ensureDom, render as paint } from "./screen.js";
import { versioned } from "../../app/assets.js";
import { t } from "../../i18n.js";

const MODE = "gobernar";
const CSS_HREF = versioned(new URL("../../../css/gobernar.css", import.meta.url).href);

function injectCss() {
  if (document.getElementById("gobernar-css")) return Promise.resolve();
  const l = document.createElement("link");
  l.id = "gobernar-css";
  l.rel = "stylesheet";
  l.href = CSS_HREF;
  const done = new Promise((resolve) => {
    l.onload = l.onerror = () => resolve();
    setTimeout(resolve, 1500);
  });
  document.head.appendChild(l);
  return done;
}

export async function install(app) {
  await injectCss();

  const ctl = {
    view: "start",
    st: null,
    report: null,
    saveYear: null,
    howFrom: "start",
  };

  function snapSaveYear() {
    const s = loadGame();
    ctl.saveYear = s && !s.ended ? s.year : (s && s.ended ? END_YEAR : null);
    return s;
  }

  function persist() {
    if (ctl.st) saveGame(ctl.st);
    snapSaveYear();
  }

  function draw() {
    paint(app, ctl);
  }

  function begin(st) {
    ctl.st = st;
    if (st.ended) {
      ctl.view = "end";
      ctl.report = st.log.length ? st.log[st.log.length - 1] : null;
    } else {
      if (!st.event) rollEvent(st, roll(st));
      ctl.view = "play";
      ctl.report = null;
    }
    persist();
    draw();
  }

  function startNew(opts = {}) {
    const nationFile = opts.nationFile || guessNationFile(app);
    const cities = app.data.cities || [];
    const st = newGame(nationFile, cities, { seed: opts.seed });
    if (opts.skipReports) st.skipReports = true;
    rollEvent(st, roll(st));
    ctl.st = st;
    ctl.view = "play";
    ctl.report = null;
    persist();
    if (app.mode !== MODE) app.setMode(MODE, { playing: true });
    else draw();
    return st;
  }

  function continueGame() {
    const st = loadGame();
    if (!st) return startNew();
    begin(st);
    if (app.mode !== MODE) app.setMode(MODE, { playing: true });
    else draw();
    return st;
  }

  function setEffort(key, value) {
    if (!ctl.st || ctl.st.ended) return ctl.st;
    setEffortModel(ctl.st, key, value);
    persist();
    draw();
    return ctl.st;
  }

  function choose(id) {
    if (!ctl.st || ctl.st.ended || !ctl.st.event) return ctl.st;
    applyChoice(ctl.st, id);
    persist();
    draw();
    return ctl.st;
  }

  function queue(cityId, type, { quiet = false } = {}) {
    if (!ctl.st || ctl.st.ended) return ctl.st;
    if (!canQueue(ctl.st, cityId, type)) {
      if (!quiet) {
        const reason = ctl.st.queued ? t("gov.build.busy") : t("gov.build.full");
        app.ui.toast(reason);
      }
      return ctl.st;
    }
    queueModel(ctl.st, cityId, type);
    persist();
    if (!quiet) {
      const city = (ctl.st.official.cities.find((c) => c.id === cityId) || {}).name || cityId;
      app.ui.toast(t("gov.toast.built", { type: t(`gov.build.${type}`), city }));
    }
    draw();
    return ctl.st;
  }

  function clearQueue() {
    if (!ctl.st) return;
    clearQueueModel(ctl.st);
    persist();
    draw();
  }

  function endYear() {
    const st = ctl.st;
    if (!st || st.ended) return st;
    if (st.event && eventChoiceCount(st) > 1 && !st.eventChoice) {
      app.ui.toast(t("gov.need_choice"));
      return st;
    }
    const fx = st.event ? applyChoice(st, st.eventChoice) : {};
    const previously = st.ambitions.filter((a) => a.met).map((a) => a.id);
    const { report } = endYearModel(st, fx);
    ctl.report = report;
    for (const a of st.ambitions) {
      if (a.met && !previously.includes(a.id)) {
        app.ui.toast(t("gov.toast.ambition", { name: t(`gov.amb.short.${a.id}`) }));
      }
    }
    if (!st.ended) rollEvent(st, roll(st));
    persist();
    if (st.ended) ctl.view = st.skipReports ? "end" : "report";
    else ctl.view = st.skipReports ? "play" : "report";
    draw();
    return st;
  }

  function dismissReport() {
    if (!ctl.st) return;
    ctl.view = ctl.st.ended ? "end" : "play";
    draw();
  }

  function showHowTo() {
    ctl.howFrom = ctl.view === "howto" ? ctl.howFrom : ctl.view;
    ctl.view = "howto";
    draw();
  }

  function hideHowTo() {
    ctl.view = ctl.howFrom === "howto" ? (ctl.st && ctl.st.ended ? "end" : ctl.st ? "play" : "start") : ctl.howFrom;
    draw();
  }

  function resign() {
    // Leave the mode; the save stays so the player can continue later.
    app.setMode(null);
  }

  function leave() {
    app.setMode(null);
  }

  function reset() {
    clearSave();
    ctl.st = null;
    ctl.report = null;
    ctl.view = "start";
    snapSaveYear();
    draw();
  }

  snapSaveYear();

  const api = {
    start: startNew,
    continue: continueGame,
    setEffort,
    chooseEvent: choose,
    queueBuilding: queue,
    clearQueue,
    endYear,
    dismissReport,
    showHowTo,
    hideHowTo,
    resign,
    reset,
    save: persist,
    state: () => ctl.st,
    view: () => ctl.view,
    buildings: BUILDINGS,
    years: { start: START_YEAR, end: END_YEAR },
    key: SAVE_KEY,
  };
  app.gobernar = api;

  function onEnter(params = {}) {
    document.body.classList.add("gov-on");
    ensureDom();
    if (app.intro?.isOpen) app.intro.close();
    snapSaveYear();
    if (params.playing && ctl.st) {
      draw();
      return;
    }
    if (params.new) {
      startNew(params);
      return;
    }
    if (params.fromHash && hasSave()) {
      continueGame();
      return;
    }
    ctl.view = "start";
    // Keep a mid-run state if we already had one in this session; the start card still offers continue.
    draw();
  }

  function onExit() {
    document.body.classList.remove("gov-on");
    const hud = document.getElementById("gov-hud");
    const ov = document.getElementById("gov-overlay");
    if (hud) hud.hidden = true;
    if (ov) { ov.hidden = true; ov.innerHTML = ""; }
    app.ui.undock("right");
    const btn = document.getElementById("btn-gobernar");
    if (btn) btn.setAttribute("aria-pressed", "false");
  }

  app.registerMode(MODE, {
    enter: onEnter,
    exit: onExit,
    onEscape() {
      if (ctl.view === "howto") { hideHowTo(); return true; }
      if (ctl.view === "report") { dismissReport(); return true; }
      return false;
    },
  });

  app.ui.addTopButton({
    id: "btn-gobernar",
    icon: "◉",
    label: t("gov.btn"),
    title: t("gov.btn_tip"),
    onClick: () => {
      if (app.mode === MODE) app.setMode(null);
      else app.setMode(MODE);
    },
  });

  app.hash.register("gov", {
    get: () => (app.mode === MODE ? "1" : null),
    set: (v) => {
      if (v) {
        if (app.mode !== MODE) app.setMode(MODE, { fromHash: true });
      } else if (app.mode === MODE) {
        app.setMode(null);
      }
    },
  });

  bind(app, {
    choose, endYear, queue, clearQueue, leave, showHowTo, hideHowTo,
    startNew: () => {
      if (hasSave() && !window.confirm(t("gov.start.replace"))) return;
      startNew();
    },
    continueGame,
    resign,
    dismissReport,
    setEffort,
  }, document.body);

  addEventListener("keydown", (e) => {
    if (app.mode !== MODE) return;
    if (e.key !== "Enter" || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
    if (ctl.view === "report") { e.preventDefault(); dismissReport(); }
    else if (ctl.view === "howto") { e.preventDefault(); hideHowTo(); }
    else if (ctl.view === "play") { e.preventDefault(); endYear(); }
  });
}

function guessNationFile(app) {
  // main.js keeps the nation.json wrapper on app.data.nation ({nation, vintage, ...}).
  if (app.data.nationFile) return app.data.nationFile;
  const n = app.data.nation;
  if (n && n.nation) return n;
  return { nation: n || {} };
}
