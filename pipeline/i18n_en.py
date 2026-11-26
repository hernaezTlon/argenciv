"""English twins of the Spanish texts the pipeline writes into web/data (source cards, lens and group names).

The site shows one language at a time (web/js/i18n.js). Data files keep the Spanish text in the plain field and
the English text in "<field>_en". `check` fails when a source or lens has no English twin.
"""

SOURCES_EN = {
    "cepal_vab": {
        "title_en": "Provincial breakdown of Argentina's gross value added, base 2004",
        "publisher_en": "ECLAC (Buenos Aires office) and the Ministry of Economy",
        "license_en": "United Nations publication (ECLAC); reproduction allowed with attribution. Only the jurisdiction totals are used, with attribution.",
        "description_en": "Gross value added at basic prices of the 24 jurisdictions, in millions of 2004 pesos (constant prices), from 2004. "
        "It adds up to INDEC's national GVA except for an 'undistributed' part. The last two years are preliminary. ECLAC notes that it "
        "does not replace each provincial statistics office's own GDP: it is a uniform estimate for comparing provinces.",
        "used_for_en": ["GDP per person", "Real economic growth"],
    },
    "etopo": {
        "title_en": "ETOPO1 global relief model",
        "publisher_en": "NOAA National Centers for Environmental Information (via ERDDAP)",
        "license_en": "Public domain (U.S. Government work)",
        "description_en": "Land height and sea depth every ~9 km over a window that covers the mainland, Tierra del Fuego, the Malvinas "
        "and a margin of neighbouring countries. A hex's relief (flat, hills, mountains, peaks) comes from the mean and spread of those samples.",
        "used_for_en": ["Relief", "Sea depth", "Ice by altitude"],
    },
    "ign_boundaries": {
        "title_en": "Provincial and department boundaries",
        "publisher_en": "Instituto Geográfico Nacional (IGN)",
        "license_en": "Public geographic information of Argentina's Instituto Geográfico Nacional. Attribution to the IGN required. https://www.ign.gob.ar/",
        "description_en": "Official polygons of the 24 jurisdictions (23 provinces and the Autonomous City of Buenos Aires) and of the "
        "departments, partidos and comunas, from the IGN WFS (layers ign:provincia and ign:departamento). The hex map uses them except the "
        "Antarctic sector (south of 60°S) and the South Atlantic islands east of 51°W (South Georgia and the South Sandwich Islands): "
        "including them would shrink the rest of the country to a margin. Tierra del Fuego, Isla de los Estados and the Malvinas are on the map.",
        "used_for_en": ["Provincial boundaries", "Departments, partidos and comunas", "Land and water"],
    },
    "ign_infra": {
        "title_en": "Energy, transport, health and mining (IGN)",
        "publisher_en": "Instituto Geográfico Nacional, with data from Energy, Transport, Vialidad Nacional, ORSNA and Health",
        "license_en": "Public geographic information of Argentina's Instituto Geográfico Nacional. Attribution to the IGN required. https://www.ign.gob.ar/",
        "description_en": "Power plants (IGN / Energy Secretariat), national roads (Dirección Nacional de Vialidad), railways and ports "
        "(Ministry of Transport), airports (IGN/ORSNA), health facilities and named mining sites. The energy layer has no capacity in MW "
        "and the ports layer has no tonnage.",
        "used_for_en": ["Power plants", "National roads", "Railways", "Ports", "Airports", "Health facilities", "Named mines, salt flats and deposits"],
    },
    "ign_land": {
        "title_en": "Land cover and protected areas (IGN)",
        "publisher_en": "Instituto Geográfico Nacional (IGN), with protected areas from the SIB",
        "license_en": "Public geographic information of Argentina's Instituto Geográfico Nacional. Attribution to the IGN required. https://www.ign.gob.ar/",
        "description_en": "Polygons of cropland (EA010), tree cover (EC015) and protected areas (layer area_protegida, source SIB/IGN). "
        "It is not a complete land-cover raster: a hex without a polygon has no cover class. National parks are ranked by polygon area "
        "because this layer has no visitor counts.",
        "used_for_en": ["Land cover: crops and forest", "National parks and other protected areas"],
    },
    "indec_census": {
        "title_en": "2022 National Population, Household and Housing Census",
        "publisher_en": "Instituto Nacional de Estadística y Censos (INDEC)",
        "license_en": "CC BY-SA 4.0, Instituto Nacional de Estadística y Censos (INDEC). https://creativecommons.org/licenses/by-sa/4.0/ — "
        "derived tables in web/data computed from these counts are shared under the same license.",
        "description_en": "Definitive provincial totals (2010 and 2022 population table) and public tables by census tract on datos.gob.ar. "
        "From the person tables we add up age group, labour-force status, education level (NIV_ASI) and industry (P33). P33 is an industry, "
        "not an occupation. The census asks no income, rent or home value.",
        "used_for_en": ["Provincial and department population", "Growth 2010–2022", "Unemployment", "University degree",
                        "Yields by industry (food, production, science, culture)", "Districts by specialisation"],
    },
    "indec_emae": {
        "title_en": "Monthly Economic Activity Estimator (EMAE) by industry, base 2004",
        "publisher_en": "INDEC (also published through the datos.gob.ar time-series API)",
        "license_en": "CC BY-SA 4.0 (INDEC). Attribution: Instituto Nacional de Estadística y Censos.",
        "description_en": "Monthly volume indices by activity letter (A agriculture … O other services), 2004 = 100, original series. "
        "It is the national half of the experimental provincial activity indicator.",
        "used_for_en": ["Activity 2025 and 2026 (experimental)"],
    },
    "indec_eph": {
        "title_en": "Permanent Household Survey (EPH), user microdata",
        "publisher_en": "INDEC",
        "license_en": "CC BY-SA 4.0 (INDEC). Attribution: Instituto Nacional de Estadística y Censos.",
        "description_en": "Per-capita family income (IPCF) of each person and total family income (ITF) of each household, in current pesos "
        "of the quarter, with the income weight PONDIH. Medians by aglomerado, by EPH region and, pooling its aglomerados, by province. "
        "Only the 31 urban aglomerados: no rural population or small towns.",
        "used_for_en": ["Per-capita family income", "Household income"],
    },
    "indec_pbi": {
        "title_en": "Gross domestic product at current prices",
        "publisher_en": "INDEC, published by the Under-Secretariat of Macroeconomic Programming (datos.gob.ar)",
        "license_en": "CC BY-SA 4.0 (INDEC). The series is redistributed with attribution.",
        "description_en": "Quarterly GDP in millions of current pesos, series 166.2_PPIB_0_0_3 (base 2004). The country's Gold is the sum "
        "of the four quarters of 2024, in pesos. This series has no provincial GDP, so provinces and cities have no Gold.",
        "used_for_en": ["National Gold (GDP)"],
    },
    "indec_pobreza": {
        "title_en": "Incidence of poverty and indigence in 31 urban aglomerados (EPH)",
        "publisher_en": "INDEC, Permanent Household Survey office",
        "license_en": "CC BY-SA 4.0 (INDEC). Attribution: Instituto Nacional de Estadística y Censos.",
        "description_en": "Share of people and households below the poverty and indigence lines, by urban aglomerado, region and for the "
        "31 aglomerados together, with its coefficient of variation. Urban population only.",
        "used_for_en": ["Poverty", "Indigence"],
    },
    "natural_earth": {
        "title_en": "Natural Earth 1:50m and 1:10m urban areas",
        "publisher_en": "Natural Earth",
        "license_en": "Public domain",
        "description_en": "Neighbouring countries (Chile, Bolivia, Paraguay, Brazil, Uruguay), lakes, rivers and urban areas, pinned to "
        "release v5.1.2 of natural-earth-vector. Argentina's own boundaries on the map are the IGN's, not these.",
        "used_for_en": ["Foreign land", "Lakes", "Rivers", "Urban areas"],
    },
    "oede_sipa": {
        "title_en": "Jobs and wages of registered private-sector employees, by province and department",
        "publisher_en": "Labour Secretariat (Ministry of Human Capital), OEDE, from SIPA records",
        "license_en": "CC BY 4.0 (argentina.gob.ar content). Attribution: Secretaría de Trabajo, OEDE, from SIPA.",
        "description_en": "Registered private wage jobs by province and industry (quarterly), average gross pay by province (monthly, "
        "current pesos) and jobs and average pay by department (monthly, an experimental series OEDE revises each edition). Only formal "
        "private jobs: no public employment, self-employment or informal work.",
        "used_for_en": ["Formal private wage", "Registered private jobs", "Industry weights in provincial activity"],
    },
    "terceros": {
        "title_en": "Third-party provincial estimates and projections, and provincial statistics offices' GDP",
        "publisher_en": "Several institutions (IIEP UBA–CONICET, Equilibra, J. Aranguiz, FMyA, IEF–UNC, Bolsa de Comercio de Santa Fe, "
        "provincial statistics offices, BCRA); compiled by hand",
        "license_en": "Third-party figures cited with attribution, source and date (no texts or charts reproduced). Buenos Aires "
        "Province's GDP is CC BY 4.0; the rest, as each publisher states.",
        "description_en": "Values by province read from reports and press releases, with period, method and link. They are third-party "
        "estimates and are not mixed with the official national series. Official provincial GDP uses each province's own method and is "
        "not comparable across provinces.",
        "used_for_en": ["Private estimates and projections", "Each province's official GDP"],
    },
    "zonaprop": {
        "title_en": "Index Zonaprop: sale and rental prices (asking prices)",
        "publisher_en": "Zonaprop (Navent); compiled by hand from its monthly reports",
        "license_en": "Figures cited with attribution, report and date; no texts or charts reproduced.",
        "description_en": "Average asking price of flats in US$ per m² by city or partido, and average monthly asking rent of a "
        "two-room (one-bedroom) flat of about 50 m² in current pesos, from listings on Zonaprop. Asking prices, not deed prices. "
        "Only the cities and partidos the reports cover: CABA, the partidos of GBA Norte, Sur and Oeste, Rosario, Gran Mendoza and Córdoba.",
        "used_for_en": ["Price per m² (US$)", "Rent of a 2-room flat", "Rent ÷ household income"],
    },
}
