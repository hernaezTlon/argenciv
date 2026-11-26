# argciv — Argentina as a strategy map

A visualizer, not a game, that draws **Argentina** the way a turn-based strategy map draws a civilization. Hex terrain comes from elevation and land-cover polygons. City banners are yields built from the 2022 census and from national GDP. Power plants, named mines, national roads, railways, ports, airports and national parks sit on the tiles. Lenses recolor every department. Click a province or a city for the numbers behind it.

The interface is in Spanish. This README is in English.

It is a static site: plain ES modules and Canvas 2D, no framework and no build step. The data pipeline uses only the Python standard library.

## Where this comes from

This is an adaptation of Andrej Karpathy's **usaciv**, the United States map he posted on 26 Nov 2026:

- Live original: [karpathy.ai/usaciv](https://karpathy.ai/usaciv/)
- Source he published (MIT): [usaciv-source.zip](https://karpathy.ai/usaciv/usaciv-source.zip), linked from the "?" help in that app
- Post: [x.com/karpathy/status/2125779541952246039](https://x.com/karpathy/status/2125779541952246039)

The code license is MIT and covers the code only. Karpathy's copyright notice is in [LICENSE](LICENSE). The data has its own licenses, listed in [SOURCES.md](SOURCES.md).

What was kept from usaciv:

- The hex renderer, camera, lenses, city panel, almanac, advisors and explorer
- The pipeline shape: a source downloads and tidies a file, a builder lays it on one hex grid, `check` validates `web/data`
- The data contracts in `docs/DATA_CONTRACTS.md` (so "state" in the JSON is a province, and "county" is a department, partido or comuna)
- ETOPO1 relief and Natural Earth lakes, rivers, neighbours and urban areas, which are global and already used by the original

What changed:

- The map is an Albers equal-area projection of Argentina (standard parallels 20°S and 48°S, origin 38°S, central meridian 64°W), cut into the same 25 km hexes
- Borders are the Instituto Geográfico Nacional's provincial and departmental polygons, including Tierra del Fuego and the Malvinas
- The Antarctic sector (south of 60°S) and the South Atlantic islands east of 51°W (Georgias del Sur, Sándwich del Sur) are in the IGN download but not on the hex canvas. Drawing them would shrink the rest of the country, which is why the original map left out Alaska and Hawaii. The island of Tierra del Fuego is on the map
- Yields, lenses and districts are filled from Argentine public data where a source exists. Layers with no open equivalent are left empty and listed below

## Run it

You need Python 3.11+. [uv](https://docs.astral.sh/uv/) is optional. The pipeline uses only the standard library; installing `xlrd` (`pip install xlrd`) lets it read INDEC's EMAE workbook, which is about two months newer than the API copy it falls back to, and INDEC's poverty tables (`indec_pobreza`), which are published only as .xls and need it.

```bash
python3 -m pipeline serve --port 8947
# or: uv run python -m pipeline serve --port 8947
```

Then open http://127.0.0.1:8947 . The built files in `web/data/` are included, so nothing has to be downloaded to look at the map.

Rebuild from the publishers:

```bash
python3 -m pipeline all      # download (cached) → process → build web/data → check
python3 -m pipeline check    # validate web/data
python3 -m unittest discover -s tests
```

The first full run downloads the IGN layers, the census province tables and the 24 census radio zips, ETOPO1 and Natural Earth into `data/raw/` (gitignored). Later runs reuse the cache. `python3 -m pipeline all --offline` refuses to touch the network.

## How to read the yields

The names are the game's. The numbers are not.

| Yield | What it actually is |
|---|---|
| Alimento | People employed in agriculture (Census 2022, question P33) |
| Producción | People employed in manufacturing and construction |
| Oro | National GDP for 2024, current pesos (INDEC). Provinces and cities have no Oro: there is no provincial GDP in that series |
| Ciencia | People employed in education or health. The public census does not split out science and technology, so this is wider than a campus |
| Cultura | People employed in hotels and restaurants. Arts are not a separate answer |

Missing numbers stay null. They are not stored as zero.

## Layers

Implemented, and the source behind each one, are in [SOURCES.md](SOURCES.md). In short:

- **On the map:** provinces, departments, relief, rivers, lakes, neighbours, crop and tree polygons, urban areas, ice by elevation, census cities, national roads, rail, ports, airports, power plants, named mines, national parks
- **Lenses:** density, unemployment, completed university, provincial population change 2010–2022, share aged 65+, agricultural employment, health facilities per 10,000 people, forest, cropland
- **Not built**, because no free department-level file was available in the same form: household income, rent, home value, poverty, broadband, commute, faith, disasters, veterans, a wellbeing index, military bases and spending, freight flows between cities, university wonders ranked by R&D, megawatts on each plant, tonnes at each port, passengers at each airport, and oil and gas wells (including a Vaca Muerta polygon)

CABA is smaller than a 25 km hex. The pipeline pins it to the hex under its centroid so the capital is on the map. Several partidos of Greater Buenos Aires share a hex; the check reports that as a warning.

## GitHub

Publish branch `main` as the public repository [github.com/hernaezTlon/argenciv](https://github.com/hernaezTlon/argenciv). From a machine logged into that GitHub account:

```bash
gh repo create hernaezTlon/argenciv --public --source=. --remote=github --push \
  --description "Argentina as a strategy map, adapted from Karpathy's usaciv (MIT)"
```

`data/raw/` is not in git. See [SOURCES.md](SOURCES.md) for which processed files are committed and why that is allowed.

## Cloudflare Pages

The site is static. `web/` is the whole deploy: `index.html`, `css/`, `js/` and `data/`. Paths are relative, so it is served from the root of `https://argenciv.atlas-carry.com/`. There is no Node build and no `package.json`.

Every `js/`, `css/` and `data/` URL carries `?v=<content hash>`: `index.html` (served `no-cache`) holds an import map for the modules and a version list for the CSS and data files. `python3 -m pipeline build` rewrites them at the end of each build; after editing JS or CSS by hand, run `python3 -m pipeline stamp` before deploying (`check` fails when they are stale). This keeps a browser from mixing modules from two deploys, which used to leave the page stuck on the loading screen. The loading screen itself and its error state (with a "Reintentar" button) are inline in `index.html`.

In the Cloudflare dashboard, Workers & Pages → Create → Pages → Connect to Git → `hernaezTlon/argenciv`:

| Setting | Value |
|---|---|
| Project name | `argenciv` |
| Production branch | `main` |
| Framework preset | None |
| Build command | leave empty |
| Build output directory | `web` |
| Root directory | `/` (leave empty) |
| Environment variables | none |

`wrangler.toml` sets `pages_build_output_dir = "web"` for `wrangler pages deploy`. `web/_headers` sets cache and a few security headers. No `_redirects` file: the app is one page.

After the first deploy, Pages → Custom domains → `argenciv.atlas-carry.com`. The zone `atlas-carry.com` is already on Cloudflare, so Pages adds the `argenciv` CNAME itself.

A direct upload, once `wrangler` is logged into that account:

```bash
npx wrangler pages deploy web --project-name argenciv
```

## Layout

```
pipeline/sources   one module per publisher
pipeline/build     hex grid, cities, lenses, roads, resources, parks, districts
pipeline/check.py  the contract check inherited from usaciv
web/               the static site
web/data/          generated JSON the browser loads
docs/DATA_CONTRACTS.md   the original file shapes
SOURCES.md         every dataset, URL and license
```

## Language

The site reads in Spanish or English, never a mix. The ES | EN switch in the top bar sets it; the choice is kept in `localStorage` (`argenciv.lang`) and in the link (`?lang=en`). Without either, the browser language decides (Spanish unless it is English). Every UI string lives in the dictionary under `web/js/i18n/` (one `[es, en]` pair per key); data files carry `_en` twins that `localizeData()` swaps in for English. `python3 tools/i18n_audit.py` flags any UI literal that bypasses the dictionary and any key missing a language.

