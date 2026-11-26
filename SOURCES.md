# Sources

Every figure on the map comes from one of these files. The code license (MIT, see [LICENSE](LICENSE)) does not cover the data. The Almanac inside the app cites the same files, with the checksum of whatever the pipeline last downloaded.

## What is in git

`web/data/` is committed on purpose. It is the processed JSON the static site loads, about 1 MB, not the raw downloads.

- Tables derived from INDEC (population, growth, employment, education, national GDP, EPH income) are shared under **CC BY-SA 4.0**. Attribute the Instituto Nacional de Estadística y Censos.
- Provincial VAB figures (PBG por habitante, crecimiento económico) come from CEPAL and the Ministerio de Economía. Cite: CEPAL, *Desagregación provincial del valor agregado bruto de la Argentina, base 2004*, LC/TS.2022/196, annex updated March 2026.
- Geometry derived from IGN layers (province and department ownership, roads, rail, ports, airports, plants, mines, parks, crop and tree cover) is a simplified derivative of IGN public data. Attribution to the Instituto Geográfico Nacional stays in this file and in the Almanac.
- Relief derived from ETOPO1, and lakes, rivers, neighbouring countries and urban areas derived from Natural Earth, are public domain.
- `data/raw/` and `data/interim/` are gitignored. They are the multi-hundred-megabyte publisher files. The licenses would allow many of them to be redistributed, but they are not needed to run the site and are not in the repository.
- No API keys, tokens or private files are in the tree. None of these sources required one.

The original US map's layers are listed at the bottom as implemented or missing.

## Geography and terrain

| Dataset | URL | License | Used for |
|---|---|---|---|
| IGN WFS `ign:provincia` and `ign:departamento` | https://wms.ign.gob.ar/geoserver/ows | Public geographic information of the Instituto Geográfico Nacional. Attribution required. https://www.ign.gob.ar/ | Official provincial and departmental borders, including Tierra del Fuego. The Antarctic sector and islands east of 51°W are downloaded and then left off the hex canvas |
| ETOPO1 via NOAA ERDDAP `etopo180` | https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180 | Public domain (U.S. government work). https://www.ncei.noaa.gov/products/etopo-global-relief-model | Elevation, relief class, ocean depth, and the ice rule (highest sample ≥ 4,500 m, or ≥ 1,800 m south of 46°S) |
| Natural Earth 1:50m countries, lakes, rivers and 1:10m urban areas, tag `v5.1.2` | https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2 | Public domain. https://www.naturalearthdata.com/ | Neighbouring countries, lakes, rivers, urban areas. Argentina's own border on the map is the IGN polygon, not Natural Earth |

## Census and economy

| Dataset | URL | License | Used for |
|---|---|---|---|
| Censo 2022, definitive provincial totals (`c2022_tp_est_c1.xlsx`) | https://www.indec.gob.ar/ftp/cuadros/poblacion/c2022_tp_est_c1.xlsx | CC BY-SA 4.0, INDEC. https://creativecommons.org/licenses/by-sa/4.0/deed.es | Population 2010 and 2022 by province, and the growth rate |
| Censo 2022, public person tables by census radio (one zip per province, dataset 48 on datos.gob.ar) | https://datos.gob.ar/dataset/indec-censo-nacional-de-poblacion-hogares-y-viviendas-2022 (files under `https://infra.datos.gob.ar/catalog/indec/dataset/48/distribution/`) | CC BY-SA 4.0, INDEC | Department population, age group, labour-force status, education (`NIV_ASI`), industry (`P33`). Counts are summed from radios. Department population is scaled so each province matches the definitive total |
| CEPAL–Ministerio de Economía, *Desagregación provincial del valor agregado bruto de la Argentina, base 2004* (LC/TS.2022/196), annex `Jurisdiccion_52sectores.xlsx`, sheet `VABpb`, 2004–2024 (2023 and 2024 preliminary; update of March 2026) | Page: https://www.cepal.org/es/publicaciones/47900-desagregacion-provincial-valor-agregado-bruto-la-argentina-base-2004. File (DSpace REST, because the HTML pages sit behind a browser check): https://repositorio.cepal.org/server/api/core/bitstreams/539fcce5-8977-4061-a222-fbfd7358a35f/content | United Nations publication (CEPAL). CEPAL allows reproduction with citation of the source; only the 24 jurisdiction totals are used, cited here and in the Almanac | **PBG por habitante**: VAB 2022 at basic prices, constant 2004 pesos, ÷ Censo 2022 population (same year on both sides), also shown as an index with the country = 100. **Crecimiento económico real**: average annual change of the same constant-price VAB, 2014–2024. Province level only; CEPAL says it does not replace each provincial statistics office's own PBG |
| INDEC, Encuesta Permanente de Hogares, base usuarios, 2.º trimestre 2026 (`EPH_usu_2_Trim_2026_txt.zip`, person file `usu_individual_T226.txt`) | https://www.indec.gob.ar/ftp/cuadros/menusuperior/eph/EPH_usu_2_Trim_2026_txt.zip (the pipeline also looks for newer quarters) | CC BY-SA 4.0, INDEC | **Ingreso per cápita familiar**: weighted median of `IPCF` (current pesos per month) with the income weight `PONDIH`, per aglomerado, and per province by pooling its aglomerados. Urban only (31 aglomerados). San Nicolás–Villa Constitución is counted in Buenos Aires and Viedma–Carmen de Patagones in Río Negro. City panels show the value of the aglomerado their department belongs to; departments outside an aglomerado show "sin dato" |
| PIB trimestral, millones de pesos corrientes, series `166.2_PPIB_0_0_3` | https://apis.datos.gob.ar/series/api/series/?ids=166.2_PPIB_0_0_3&format=json | CC BY-SA 4.0, INDEC, republished by the Subsecretaría de Programación Macroeconómica | National Gold: the four quarters of 2024, converted from millions of pesos to pesos |

Derived tables in `web/data/` that are computed from INDEC counts are shared under CC BY-SA 4.0 as well. Attribute the Instituto Nacional de Estadística y Censos.

## Infrastructure, energy, health, parks

All of these are layers on the same IGN WFS (`https://wms.ign.gob.ar/geoserver/ows`), same IGN terms as the borders. The `fdc` field on each layer names the agency that supplied it.

| Layer | Agency named on the layer | Used for |
|---|---|---|
| `vial_nacional` | Dirección Nacional de Vialidad | National routes. The 12 routes with the most segments are drawn heavier |
| `lineas_de_transporte_ferroviario_AN010` | Ministerio de Transporte | Rail lines |
| `puntos_de_puertos_y_muelles_BB005` | Ministerio de Transporte | Ports. No tonnage in the layer |
| `puntos_de_transporte_aereo_GB005` | ORSNA (the airport regulator; the layer is the stand-in for an ANAC list) | Airports. "Internacional" in the name is the large hub. No passenger counts |
| `puntos_de_energia_AD010` | Secretaría de Gobierno de Energía | Power plants by type (nuclear, hydro, wind, solar, thermal). No megawatts |
| `puntos_de_extraccion_AA010` | IGN | Named mines, salars and borate workings. Unnamed quarries are dropped. No production |
| `salud_020801` | IGN | Health facilities, counted per department per 10,000 people. Not beds |
| `area_protegida` | SIB / IGN | Protected areas. The 15 largest national parks, plus 5 other large national units, ranked by polygon area because the layer has no visitor counts |
| `terreno_para_cultivo_EA010` | IGN | Cropland polygons |
| `vegetacion_arborea_EC015` | IGN | Tree-cover polygons. Not a full land-cover raster |

## Original usaciv layers

| US layer | Here |
|---|---|
| Census cartographic boundaries, states and counties | IGN provinces and departments. All 24 jurisdictions. Tierra del Fuego island and the Malvinas are drawn; Antarctica and the far South Atlantic islands are not |
| Gazetteer and metro areas | Census departments of 30,000 people or more, plus every provincial capital, plus CABA as one city |
| ACS yields (jobs by industry) | Census 2022 P33, which is a broad industry, not an occupation |
| BEA county GDP | National GDP in current pesos (INDEC), plus provincial VAB in constant 2004 pesos from CEPAL–MECON for per-person output and real growth. No department or city GDP: no official series exists below the province |
| ETOPO relief | Same ETOPO1 grid, Argentina window |
| NLCD land cover | Partial. IGN crop and tree polygons, Natural Earth urban areas, and an elevation rule for ice. No pasture, wetland, scrub or barren class |
| Natural Earth roads and rail | IGN national roads and the IGN rail layer, which are the local equivalents |
| EIA power plants, with MW | IGN/Energía plants, typed, without MW |
| MSHA mines and EIA coal | Named IGN mines. No tonnage |
| EIA shale plays | Not built. No open well or Vaca Muerta polygon was in the layers above |
| USACE ports with tonnage | IGN ports, without tonnes |
| FAA airports with enplanements | IGN/ORSNA airports, without passengers |
| FAF freight flows | Not built |
| DoD bases, personnel, spending | Not built. There is no open installation inventory comparable to MIRTA |
| National parks by visitors, universities by R&D, landmarks | National parks and a few other protected areas, by area. No university directory with coordinates and enrolment was in the fetched files (the IGN education layer is mostly INTA and CONICET sites) |
| ACS county lenses (income, rent, education, broadband, …) | Density, unemployment, completed university, age 65+, agricultural employment, and (province level) EPH per-capita family income. Not rent, home value, poverty, broadband or commute. The census does not ask income, so there is no department income |
| Religion census, CDC PLACES, FEMA, veterans | Not built. The census does not ask religion, and no department-level disaster or veteran file was fetched |
| City View citizens by occupation | Not built. P33 would have been mislabeled if it were drawn as "engineers" or "managers" |
| Districts from BLS location quotients | Districts from P33 location quotients, with that caveat written into the file |
