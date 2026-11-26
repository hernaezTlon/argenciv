"""Version every asset URL in web/index.html so one deploy can never mix with files cached from another.

Browsers keep js/, css/ and data/ for a while (see web/_headers). Without versions, a browser could run a fresh
module next to a stale one it cached a day earlier; ES module linking then fails before main.js runs (for example
"infoPanel.js does not provide an export named 'poverty'") and the page stays on the loading screen.

So index.html (served no-cache) carries, between the ``assets:*`` markers:

* an import map that sends every module URL ``./js/<path>.js`` to ``./js/<path>.js?v=<content hash>``. Relative
  imports inside the modules resolve to the unversioned URL first and are then mapped, so the whole module graph
  (static and dynamic imports) moves to the new version together;
* a JSON list of css/ and data/ versions (``#asset-versions``), read by js/app/assets.js for fetches and extra
  style sheets. Optional data files that are not built (absent from the list) are not requested at all;
* the versioned style sheet and main.js tags.

``python -m pipeline build`` runs this at the end; ``python -m pipeline stamp`` runs it alone (after editing JS or
CSS by hand), and ``python -m pipeline check`` fails when index.html is out of date.
"""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent / "web"
INDEX = WEB / "index.html"
BLOCK = re.compile(r"(<!-- assets:(head|main) -->)(.*?)(<!-- /assets:\2 -->)", re.S)


def _h(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()[:10]


def _rel(p: Path) -> str:
    return p.relative_to(WEB).as_posix()


def blocks() -> dict[str, str]:
    js = sorted((WEB / "js").rglob("*.js"))
    files = {_rel(p): _h(p) for d in ("css", "data") for p in sorted((WEB / d).glob(f"*.{'css' if d == 'css' else 'json'}"))}
    imports = {f"./{_rel(p)}": f"./{_rel(p)}?v={_h(p)}" for p in js}
    imap = json.dumps({"imports": imports}, ensure_ascii=False, separators=(",", ":"))
    vers = json.dumps({"files": files}, ensure_ascii=False, separators=(",", ":"))
    head = (
        f'\n  <script type="importmap">{imap}</script>\n'
        f'  <script type="application/json" id="asset-versions">{vers}</script>\n'
        f'  <link rel="stylesheet" href="css/style.css?v={files["css/style.css"]}">\n  '
    )
    main = (
        f'\n  <script type="module" src="js/main.js?v={_h(WEB / "js" / "main.js")}" '
        f'onerror="window.__boot && __boot.fail(new Error(\'No se pudo descargar js/main.js.\'))"></script>\n  '
    )
    return {"head": head, "main": main}


def render(text: str) -> str:
    new = blocks()
    found = set()

    def sub(m):
        found.add(m.group(2))
        return m.group(1) + new[m.group(2)] + m.group(4)

    out = BLOCK.sub(sub, text)
    missing = {"head", "main"} - found
    if missing:
        raise RuntimeError(f"web/index.html lacks the <!-- assets:{'/'.join(sorted(missing))} --> markers")
    return out


def stamp() -> bool:
    """Rewrite web/index.html if any asset changed. True when the file was rewritten."""
    old = INDEX.read_text(encoding="utf-8")
    out = render(old)
    if out == old:
        print("[stamp] web/index.html: asset versions up to date")
        return False
    INDEX.write_text(out, encoding="utf-8")
    print("[stamp] web/index.html: asset versions updated")
    return True


def is_current() -> bool:
    text = INDEX.read_text(encoding="utf-8")
    return render(text) == text
