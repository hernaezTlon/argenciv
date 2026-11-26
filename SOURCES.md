# Sources

Every figure on the map comes from one of these files. The code license (MIT, see [LICENSE](LICENSE)) does not cover the data. The Almanac inside the app cites the same files, with the checksum of whatever the pipeline last downloaded.

## What is in git

`web/data/` is committed on purpose. It is the processed JSON the static site loads, about 1 MB, not the raw downloads.

- Tables derived from INDEC (population, growth, employment, education, national GDP, EPH income) are shared under **CC BY-SA 4.0**. Attribute the Instituto Nacional de Estadística y Censos.
- OEDE–SIPA employment and wage tables (Secretaría de Trabajo) are published under **CC BY 4.0**, the license of argentina.gob.ar content. Attribute: Secretaría de Trabajo, OEDE, en base a SIPA. The department series is experimental and OEDE revises it with each edition.
- Provincial VAB figures (PBG por habitante, crecimiento económico) come from CEPAL and the Ministerio de Economía. Cite: CEPAL, *Desagregación provincial del valor agregado bruto de la Argentina, base 2004*, LC/TS.2022/196, annex updated March 2026.
- Housing prices are cited from Zonaprop's monthly *Index* reports (Navent). Only the figures are used, each with its report, month and link; no text or charts are reproduced. They are asking prices from listings, not transaction or deed prices. Zonaprop's terms of use apply to the reports themselves.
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
| INDEC, Estimador Mensual de Actividad Económica (EMAE) por letra de actividad, base 2004, serie original, January 2004 – September 2026 (`sh_emae_actividad_base2004.xls`, sheet `Tabla Letras`). Fallback when the optional `xlrd` package is missing: the same series in the series API (`11.3_ISOM_2004_M_39` … `11.3_TAC_2004_M_60`), which lags INDEC by about two months | https://www.indec.gob.ar/ftp/cuadros/economia/sh_emae_actividad_base2004.xls and https://apis.datos.gob.ar/series/api/series/ | CC BY-SA 4.0, INDEC | National growth of each activity letter, the national half of the **experimental** provincial activity layers (below) |
| Secretaría de Trabajo, Empleo y Seguridad Social (Ministerio de Capital Humano), Observatorio de Empleo y Dinámica Empresarial (OEDE), from SIPA records: *Estadísticas provinciales*. Three workbooks, whose names change with each edition and are read from the index page: `provinciales_serie_empleo_trimestral_2dig_*.xlsx` (private registered jobs by province and letter, quarterly, 1996 – 1st quarter 2026), `provinciales_serie_remuneraciones_mensual_2dig_*.xlsx` (average gross wage of private registered workers by province, monthly, 1995 – June 2026) and `departamento_serie_empleo_remuneraciones_*.xlsx` (jobs and average wage by department, monthly, January 2019 – March 2026; **experimental**, October 2026 edition) | https://www.argentina.gob.ar/trabajo/estadisticas/oede-estadisticas-provinciales | CC BY 4.0 (argentina.gob.ar content license). Cite: Secretaría de Trabajo, OEDE, en base a SIPA | **Salario formal privado por provincia**: latest month without aguinaldo (May 2026; June and December include the half-month bonus), current pesos, also as an index with the country = 100. Buenos Aires combines the 24 GBA partidos and the rest of the province, weighted by their 1st-quarter-2026 jobs. **Empleo privado registrado**: jobs in the 1st quarter of 2026 and the change against the 1st quarter of 2025. **Salario formal privado por departamento** and **empleo por departamento, interanual** (March 2026 against March 2025): experimental OEDE series; jobs are placed in the employer's department, CABA is one value for the whole city, OEDE's old Tierra del Fuego codes 94007 Río Grande and 94014 Ushuaia are matched to the 2022 codes 94008 and 94015, and departments OEDE does not publish show "sin dato". Only registered private wage earners: no public employees, self-employed or informal workers |
| INDEC, *Incidencia de la pobreza y la indigencia en 31 aglomerados urbanos*, 1.er semestre 2026 (EPH; tables `cuadros_informe_pobreza_09_26.xls`, sheets `Cuadro 4.1` and `Cuadro 4.2`; press release https://www.indec.gob.ar/uploads/informesdeprensa/eph_pobreza_09_2670733F4C4D.pdf). Needs the optional `xlrd` package | https://www.indec.gob.ar/ftp/cuadros/sociedad/cuadros_informe_pobreza_09_26.xls (the pipeline also tries newer editions, `_03_YY` for a 2nd semester and `_09_YY` for a 1st semester) | CC BY-SA 4.0, INDEC | **Pobreza** and **Indigencia**: share of persons below the poverty and indigence lines, as published, per aglomerado, per EPH region and for the 31 aglomerados together (shown as "país"). Urban only: hexes and cities whose department is not in an aglomerado show "sin dato". INDEC publishes no provincial figure, so the province panel lists its aglomerados and its region and nothing is pooled. INDEC's coefficient of variation is kept and shown when it is 16–25% ("con cuidado") or above 25% ("no confiable"), as INDEC advises. San Nicolás–Villa Constitución is shown in Buenos Aires and Viedma–Carmen de Patagones in Río Negro |
| **Actividad 2025 and 2025–2026 (experimental), derived** | Method of the Instituto Interdisciplinario de Economía Política (IIEP, UBA–CONICET) for provincial activity: https://iiep.economicas.uba.ar | Derived from the two rows above | Province growth = Σ over letters of (province's share of private registered jobs in that letter) × (national EMAE growth of that letter). 2025 compares the 2025 average with 2024, with 2024 job shares; the 2026 layer compares January–September 2026 with January–September 2025, with 2025 shares. Letters L (public administration) and P (households) have no private registered jobs and are left out; taxes net of subsidies are left out. It captures only each province's sector mix, not how its own industries did, so it is labelled experimental and is not a provincial GDP. The national figure in the panels is the same formula with national job shares, not INDEC's headline EMAE |
| PIB trimestral, millones de pesos corrientes, series `166.2_PPIB_0_0_3` | https://apis.datos.gob.ar/series/api/series/?ids=166.2_PPIB_0_0_3&format=json | CC BY-SA 4.0, INDEC, republished by the Subsecretaría de Programación Macroeconómica | National Gold: the four quarters of 2024, converted from millions of pesos to pesos |

Derived tables in `web/data/` that are computed from INDEC counts are shared under CC BY-SA 4.0 as well. Attribute the Instituto Nacional de Estadística y Censos.

## Housing (asking prices)

| Source | URL | License | Used for |
|---|---|---|---|
| Zonaprop, *Index Zonaprop* monthly reports (PDF), March–October 2026: CABA, GBA Norte, GBA Sur, GBA Oeste, Rosario, Córdoba and Gran Mendoza | https://www.zonaprop.com.ar/blog/category/index-zonaprop/ (each value keeps the link of its own report, e.g. `INDEX_CABA_REPORTE_2026-10.pdf`) | Cited figures with attribution (report, month, link). Zonaprop terms of use apply; no text or charts reproduced | **US$ per m²**: average asking price of flats in US dollars per covered m², per city or partido, latest report (34 departments). **Rent**: average monthly asking rent of a 2-room flat (1 bedroom, ~50 m²) in current pesos per zone (Córdoba and Mendoza publish 1-bedroom flats). Asking prices only, not deed prices. Places the reports do not cover show "sin dato" |
| Derived: **rent ÷ household income** | Zonaprop rent (May 2026 report) ÷ EPH household median income (2.º trimestre 2026) of the matching aglomerado: CABA → 32, GBA Norte/Sur/Oeste → 33 (Partidos del GBA), Rosario → 4 | Derived from the rows above and the EPH row | Both figures are in pesos, so there is no currency conversion. Córdoba and Mendoza have no May 2026 rent, so their ratio is "sin dato" rather than mixing months. Dollar prices per m² are never converted to pesos |

The EPH row above also gives the **household median income** (`ITF`, weighted with `PONDIH`, per aglomerado and region), shown beside the per-capita income.

## Third-party estimates and projections, and provincial offices' own PBG

Hand-curated in `data/curated/estimaciones.json` (source `terceros`), compiled 26 November 2026. Each value carries its institution, publication date, period, method and link. These are cited third-party figures: only the numbers are used, with attribution; no text or charts are reproduced. They sit in their own lens group ("Estimaciones y proyecciones privadas") and panel section, never mixed with the official national series. Provinces a source does not cover show "sin dato".

| Series | Institution | Period | Coverage | Kind | Where the numbers come from |
|---|---|---|---|---|---|
| Actividad ene–sep 2026 | Joaquín E. Aranguiz (Fundación Libertad) | Jan–Sep 2026 vs Jan–Sep 2025 (Aug–Sep projected by the author) | 24 of 24, country −0.2% | estimate | Press note, Fénix, 1 Nov 2026: https://www.fenix951.com.ar/noticia.php?id=358831 (original report not found) |
| Actividad jul 2026 vs jun 2022 | IIEP (UBA–CONICET), Informe macroeconómico N.º 18 | Jul 2026 vs Jun 2022, seasonally adjusted, public administration excluded | 23 of 24 (Buenos Aires published only as conurbano and rest) | estimate | Read from Gráfico 3 of the report (approximate, ±0.3 pp): https://economicas.uba.ar/iiep/una-economia-nuevamente-en-recesion-sin-shock-externo-ni-devaluacion/ |
| PBG 2025 vs 2022 | Equilibra | 2025 vs 2022, constant prices (CEPAL series to 2024 + Equilibra's 2025 estimate) | 24 of 24, country +0.5% | estimate | Ámbito, 8 May 2026 (Salta from La Voz del Neuquén); Chequeado cites a different version for Neuquén, Tierra del Fuego and Formosa; original report not found |
| Actividad desde dic. 2023 | FMyA (Fernando Marull) | Dec 2023 – 2026 | 2 of 24 (panel only) | estimate | La Nación, 16 Nov 2026 |
| Actividad 2026, indicador local | IDECBA (official, 1st half 2026 +0.6%), IEF–UNC (Córdoba, 3rd quarter 2026 −4.3%), Bolsa de Comercio de Santa Fe ICA-SFE (Aug 2026 −0.8%) | 2026 | 3 of 24 (panel only) | official / university / private | Links in the data file |
| Proyección 2026 | Ministerio de Economía de San Juan, 2026 budget (+5% to +5.5%); country: BCRA REM Oct 2026 (+0.7%) | 2026 | 1 of 24 (panel only) | projection | Links in the data file |
| PBG oficial de la provincia, último año | Provincial statistics offices: Buenos Aires 2025 +4.2% (DPE, CC BY 4.0 dataset), CABA 2025 +4.4% (IDECBA), Mendoza 2025 +3.8% (DEIE), Santa Fe 2025 +5.5% (IPEC), Tucumán 2025 +4.8%, Corrientes 2024 −2.7% (IPECD), Jujuy 2024 −5.7% (DiPEC), Entre Ríos 2024 +1.3% (DGEC), Tierra del Fuego 2024 −11.3% (IPIEC) | latest published year | 9 of 24 | official provincial, **not comparable** across provinces (own methods and base years) | Links in the data file; Buenos Aires, Jujuy and Entre Ríos computed from the offices' own constant-price spreadsheets |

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
