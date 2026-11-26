// Versioned asset URLs. index.html carries the content hash of every css/ and data/ file (#asset-versions, written
// by `python -m pipeline stamp`); JS modules are versioned by the import map next to it. A changed file gets a new
// URL, so a browser can never combine files from two deploys.
const VERSIONS = (() => {
  try {
    return JSON.parse(document.getElementById("asset-versions")?.textContent || "null")?.files || null;
  } catch {
    return null;
  }
})();
const BASE = new URL(".", document.baseURI).href;

/** Path relative to the site root ("data/world.json") of a relative or absolute URL inside the site, else null. */
function sitePath(url) {
  const abs = new URL(url, document.baseURI).href;
  return abs.startsWith(BASE) ? abs.slice(BASE.length).split(/[?#]/)[0] : null;
}

/** True when the build published this file. Unknown when the page has no version list (then assume yes). */
export const published = (url) => !VERSIONS || sitePath(url) in VERSIONS;

/** The URL with ?v=<hash> when the version list knows it, otherwise unchanged. */
export function versioned(url) {
  const p = sitePath(url);
  const v = p && VERSIONS?.[p];
  if (!v) return url;
  const u = new URL(url, document.baseURI);
  u.searchParams.set("v", v);
  return u.href;
}
