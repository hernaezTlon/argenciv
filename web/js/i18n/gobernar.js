// Gobernar mode: complete ES / EN pairs, never mixed. Spanish uses sentence case and Argentine vos.
// Official sources are cited; projections and buildings are labelled as game content. No invented official figures.

export default {
  "gov.btn": ["Gobernar", "Govern"],
  "gov.btn_tip": ["Modo juego, año a año (2025–2050)", "Year-by-year game mode (2025–2050)"],
  "gov.explore": ["Explorar", "Explore"],
  "gov.explore_tip": ["Volver al mapa, sin cerrar la partida", "Back to the map, without ending the run"],

  "gov.start.title": ["Gobernar la Argentina", "Govern Argentina"],
  "gov.start.lead": [
    "Jugás como el gobierno de la Argentina, de 2025 a 2050, un año por turno. No hay ejércitos ni conquista.",
    "You play as the government of Argentina, from 2025 to 2050, one year per turn. There are no armies and no conquest.",
  ],
  "gov.start.note": [
    "El tablero abre con cifras oficiales (Censo, EMAE, EPH, SIPA, CEPAL–MECON). Lo que cambia después de cada año es una proyección de juego, no un pronóstico oficial. Donde no hay serie se lee «sin dato».",
    "The board opens with official figures (Census, EMAE, EPH, SIPA, CEPAL–MECON). What changes after each year is a game projection, not an official forecast. Where there is no series, it reads “no data”.",
  ],
  "gov.start.new": ["Nueva partida", "New game"],
  "gov.start.continue": ["Continuar ({year})", "Continue ({year})"],
  "gov.start.howto": ["Cómo se juega", "How to play"],
  "gov.start.replace": [
    "Esto borra la partida guardada en este navegador. ¿Empezar de nuevo?",
    "This erases the run saved in this browser. Start again?",
  ],

  "gov.how.title": ["Cómo se juega", "How to play"],
  "gov.how.p1": [
    "Pulsá <b>Gobernar</b> en la barra; <b>Explorar</b> sigue siendo el mapa. Una partida completa (2025–2050) lleva unos 10 a 15 minutos.",
    "Press <b>Govern</b> in the bar; <b>Explore</b> is still the map. A full run (2025–2050) takes about 10 to 15 minutes.",
  ],
  "gov.how.p2": [
    "Cada año repartís 100 <b>puntos de gestión</b> (contenido de juego, no un presupuesto oficial) entre actividad, bienestar y cultura.",
    "Each year you split 100 <b>management points</b> (game content, not an official budget) among activity, welfare and culture.",
  ],
  "gov.how.p3": [
    "Podés iniciar <b>una obra por año</b> en una de las 12 ciudades más pobladas del listado. Las obras son contenido de juego y terminan al cerrar ese año (como máximo dos por ciudad).",
    "You may start <b>one work per year</b> in one of the 12 most populous listed cities. Works are game content and finish at the end of that year (at most two per city).",
  ],
  "gov.how.p4": [
    "Casi todos los años aparece un suceso con dos o tres opciones. Cerrá el año, leé el informe y seguí. Hay tres ambiciones, con metas de juego y cifras de apertura citadas.",
    "Most years an event appears, with two or three choices. End the year, read the report, and go on. There are three ambitions, with game targets and cited opening figures.",
  ],
  "gov.how.p5": [
    "La partida se guarda sola en este navegador. El tesoro y la I+D oficiales no están en los datos: en el tablero se lee «sin dato».",
    "The run saves itself in this browser. Official treasury and R&amp;D figures are not in the data: the board reads “no data”.",
  ],
  "gov.how.close": ["Entendido", "Got it"],

  "gov.hud.year": ["Año", "Year"],
  "gov.hud.treasury": ["Tesoro", "Treasury"],
  "gov.hud.research": ["Investigación", "Research"],
  "gov.hud.stability": ["Estabilidad", "Stability"],
  "gov.hud.gdp": ["PIB", "GDP"],
  "gov.hud.pbg": ["PBG", "PBG"],
  "gov.hud.pop": ["Población", "Population"],
  "gov.hud.game": ["contenido de juego", "game content"],
  "gov.hud.projection": ["proyección de juego", "game projection"],
  "gov.hud.opening": ["cifra de apertura", "opening figure"],
  "gov.src.treasury": [
    "No hay serie oficial de tesoro en Argenciv.",
    "There is no official treasury series in Argenciv.",
  ],
  "gov.src.research": [
    "No hay serie oficial de I+D. Los proyectos son una capacidad de juego ({n}/6).",
    "There is no official R&D series. Projects are a game capability ({n}/6).",
  ],
  "gov.src.stability": [
    "Índice de juego: 100 − 0,6 × pobreza % − desempleo %, ajustado por los sucesos y las obras. No es un índice oficial.",
    "Game index: 100 − 0.6 × poverty % − unemployment %, adjusted by events and works. It is not an official index.",
  ],
  "gov.src.gdp": [
    "PIB en pesos corrientes, {vintage}. Se muestra la cifra oficial y no se proyecta (los pesos corrientes no son comparables año a año).",
    "GDP in current pesos, {vintage}. The official figure is shown and is not projected (current pesos are not comparable from year to year).",
  ],
  "gov.src.pbg": [
    "Apertura: PBG {pbg} (pesos de 2004) y PBG por habitante {pc}, {vintage}. La cifra del tablero es una proyección de juego a partir de esa apertura; no es un pronóstico oficial.",
    "Opening: PBG {pbg} (2004 pesos) and PBG per person {pc}, {vintage}. The board figure is a game projection from that opening; it is not an official forecast.",
  ],
  "gov.src.pop": [
    "Apertura: {pop} habitantes, {vintage}. La cifra del tablero proyecta esa población con la tasa anualizada del cambio {years} (+{growth}) y pequeños ajustes de juego.",
    "Opening: {pop} inhabitants, {vintage}. The board figure projects that population with the annualised {years} change (+{growth}) and small game adjustments.",
  ],
  "gov.src.missing": ["sin dato", "no data"],

  "gov.effort.title": ["Prioridades del año", "This year’s priorities"],
  "gov.effort.hint": [
    "100 puntos de gestión (contenido de juego). No son partidas presupuestarias oficiales.",
    "100 management points (game content). These are not official budget shares.",
  ],
  "gov.effort.activity": ["Actividad", "Activity"],
  "gov.effort.activity_tip": [
    "Empuja el PBG de juego y el empleo formal; un exceso puede tensar la estabilidad.",
    "Pushes game PBG and formal jobs; too much can strain stability.",
  ],
  "gov.effort.welfare": ["Bienestar", "Welfare"],
  "gov.effort.welfare_tip": [
    "Baja la pobreza de juego y sostiene el empleo; deja menos empuje al PBG.",
    "Lowers game poverty and supports jobs; it leaves less push for PBG.",
  ],
  "gov.effort.culture": ["Cultura", "Culture"],
  "gov.effort.culture_tip": [
    "Sube el medidor cultural de juego, que ayuda un poco a la estabilidad.",
    "Raises the game culture meter, which helps stability a little.",
  ],
  "gov.effort.points": ["{n} pts", "{n} pts"],

  "gov.soft": ["Cultura (juego)", "Culture (game)"],
  "gov.soft_tip": [
    "Medidor de juego, de 0 a 100. Empieza en 50. No es una serie oficial.",
    "A game meter, from 0 to 100. It starts at 50. It is not an official series.",
  ],

  "gov.more.title": ["Otras cifras en juego", "Other figures in play"],
  "gov.more.poverty": ["Pobreza", "Poverty"],
  "gov.more.unemp": ["Desempleo", "Unemployment"],
  "gov.more.jobs": ["Empleo formal", "Formal jobs"],
  "gov.src.poverty": [
    "Apertura: {v} de pobreza, {vintage}. El tablero muestra una proyección de juego.",
    "Opening: {v} poverty, {vintage}. The board shows a game projection.",
  ],
  "gov.src.unemp": [
    "Apertura: {v} de desempleo, Censo 2022. El tablero muestra una proyección de juego.",
    "Opening: {v} unemployment, 2022 Census. The board shows a game projection.",
  ],
  "gov.src.jobs": [
    "Apertura: {v} puestos privados, {vintage}. El tablero muestra una proyección de juego.",
    "Opening: {v} private jobs, {vintage}. The board shows a game projection.",
  ],

  "gov.build.title": ["Obras en ciudades", "City works"],
  "gov.build.game": [
    "Contenido de juego: no son obras oficiales. Una por año; como máximo dos por ciudad; terminan al cerrar el año.",
    "Game content: these are not official works. One per year; at most two per city; they finish at year end.",
  ],
  "gov.build.city": ["Ciudad", "City"],
  "gov.build.type": ["Obra", "Work"],
  "gov.build.queue": ["Iniciar obra", "Start work"],
  "gov.build.clear": ["Cancelar", "Cancel"],
  "gov.build.queued": ["En curso: {type} en {city} (termina al cerrar {year})", "Under way: {type} in {city} (finishes at the end of {year})"],
  "gov.build.done": ["Terminadas", "Finished"],
  "gov.build.empty": ["Todavía no hay obras.", "No works yet."],
  "gov.build.full": ["Esa ciudad ya tiene dos obras.", "That city already has two works."],
  "gov.build.busy": ["Este año ya hay una obra en curso.", "A work is already under way this year."],
  "gov.build.campus": ["Campus", "Campus"],
  "gov.build.hospital": ["Hospital", "Hospital"],
  "gov.build.industry": ["Industria", "Industry"],
  "gov.build.port": ["Puerto", "Port"],
  "gov.build.park": ["Parque", "Park"],
  "gov.build.campus_tip": ["Contenido de juego: ayuda un poco al empleo formal y a bajar la pobreza de juego.", "Game content: helps formal jobs a little and lowers game poverty."],
  "gov.build.hospital_tip": ["Contenido de juego: sostiene la estabilidad y baja un poco la pobreza de juego.", "Game content: supports stability and lowers game poverty a little."],
  "gov.build.industry_tip": ["Contenido de juego: empuja el PBG y el empleo formal; puede tensar un poco la estabilidad.", "Game content: pushes PBG and formal jobs; it can strain stability a little."],
  "gov.build.port_tip": ["Contenido de juego: empuja el PBG de juego.", "Game content: pushes game PBG."],
  "gov.build.park_tip": ["Contenido de juego: sostiene la estabilidad y el medidor cultural.", "Game content: supports stability and the culture meter."],

  "gov.amb.title": ["Ambiciones", "Ambitions"],
  "gov.amb.deadline": ["hasta {year}", "by {year}"],
  "gov.amb.met": ["Cumplida en {year}", "Met in {year}"],
  "gov.amb.missed": ["No cumplida", "Not met"],
  "gov.amb.jobs": [
    "Empleo formal +8 % para 2040, desde {start} puestos privados ({vintage}). Meta de juego.",
    "Formal jobs +8% by 2040, from {start} private jobs ({vintage}). A game target.",
  ],
  "gov.amb.poverty": [
    "Pobreza de juego en 25 % o menos para 2042, desde {start} ({vintage}). Meta de juego, no un compromiso oficial.",
    "Game poverty at 25% or less by 2042, from {start} ({vintage}). A game target, not an official pledge.",
  ],
  "gov.amb.pbg": [
    "PBG por habitante +20 % para 2050, desde {start} pesos de 2004 ({vintage}). Meta de juego.",
    "PBG per person +20% by 2050, from {start} 2004 pesos ({vintage}). A game target.",
  ],

  "gov.ev.title": ["Suceso de {year}", "Event of {year}"],
  "gov.ev.pick": ["Elegí una opción para poder cerrar el año.", "Pick a choice before you can end the year."],
  "gov.need_choice": ["Primero elegí una opción del suceso.", "Pick an event choice first."],

  "gov.ev.inauguration.title": ["Asumís el gobierno", "You take office"],
  "gov.ev.inauguration.body": [
    "Es 2025. Gobernás la Argentina hasta 2050, un año por turno. Las cifras de apertura son oficiales y están citadas en el tablero; lo que sigue es una proyección de juego.",
    "It is 2025. You govern Argentina until 2050, one year per turn. Opening figures are official and cited on the board; what follows is a game projection.",
  ],
  "gov.ev.inauguration.go": ["Asumir el gobierno", "Take office"],

  "gov.ev.harvest.title": ["Una buena cosecha", "A strong harvest"],
  "gov.ev.harvest.body": [
    "El campo cierra un año fuerte. Es un suceso de juego, no un parte oficial de la campaña.",
    "The countryside closes a strong year. This is a game event, not an official crop report.",
  ],
  "gov.ev.harvest.export": ["Privilegiar la exportación", "Favour exports"],
  "gov.ev.harvest.stock": ["Priorizar el mercado interno", "Prioritise the domestic market"],
  "gov.ev.harvest.hold": ["No intervenir", "Do not intervene"],

  "gov.ev.drought.title": ["Sequía en varias provincias", "Drought in several provinces"],
  "gov.ev.drought.body": [
    "Falta agua en zonas productivas. Es un suceso de juego, no un informe meteorológico oficial.",
    "Water is short in productive areas. This is a game event, not an official weather report.",
  ],
  "gov.ev.drought.aid": ["Enviar ayuda directa", "Send direct aid"],
  "gov.ev.drought.invest": ["Invertir en riego", "Invest in irrigation"],
  "gov.ev.drought.wait": ["Esperar la próxima temporada", "Wait for the next season"],

  "gov.ev.election.title": ["Año electoral", "Election year"],
  "gov.ev.election.body": [
    "Hay elecciones este año. El suceso es de juego; no anticipa un resultado oficial.",
    "There are elections this year. The event is game content; it does not forecast an official result.",
  ],
  "gov.ev.election.campaign": ["Hacer campaña", "Campaign"],
  "gov.ev.election.reform": ["Empujar una reforma", "Push a reform"],
  "gov.ev.election.lowkey": ["Seguir con lo previsto", "Stay the course"],

  "gov.ev.protest.title": ["Protestas en las ciudades", "Protests in the cities"],
  "gov.ev.protest.body": [
    "Hay movilizaciones. Es un suceso de juego, no un recuento oficial de manifestaciones.",
    "There are demonstrations. This is a game event, not an official count of protests.",
  ],
  "gov.ev.protest.listen": ["Escuchar y negociar", "Listen and negotiate"],
  "gov.ev.protest.jobs": ["Anunciar empleo", "Announce jobs"],
  "gov.ev.protest.firm": ["Mantener una línea dura", "Hold a hard line"],

  "gov.ev.terms.title": ["Cambian los términos de intercambio", "Terms of trade shift"],
  "gov.ev.terms.body": [
    "Los precios de lo que el país vende y compra se mueven. Suceso de juego: no cita un índice oficial.",
    "Prices of what the country sells and buys are moving. A game event: it does not cite an official index.",
  ],
  "gov.ev.terms.open": ["Abrir más el comercio", "Open trade further"],
  "gov.ev.terms.buffer": ["Amortiguar el golpe", "Cushion the blow"],
  "gov.ev.terms.close": ["Cerrar un poco la economía", "Close the economy a little"],

  "gov.ev.flood.title": ["Inundaciones", "Floods"],
  "gov.ev.flood.body": [
    "Hay barrios y rutas bajo el agua. Suceso de juego, no un parte de emergencia oficial.",
    "Neighbourhoods and roads are under water. A game event, not an official emergency bulletin.",
  ],
  "gov.ev.flood.rebuild": ["Reconstruir rápido", "Rebuild quickly"],
  "gov.ev.flood.prevent": ["Invertir en prevención", "Invest in prevention"],
  "gov.ev.flood.minimal": ["Respuesta mínima", "Minimal response"],

  "gov.ev.heat.title": ["Ola de calor", "Heatwave"],
  "gov.ev.heat.body": [
    "Una ola de calor tensiona la salud y la energía. Suceso de juego, no un dato oficial de temperatura.",
    "A heatwave strains health and energy. A game event, not an official temperature figure.",
  ],
  "gov.ev.heat.health": ["Reforzar la atención", "Reinforce care"],
  "gov.ev.heat.energy": ["Sostener el sistema eléctrico", "Support the power system"],
  "gov.ev.heat.endure": ["Dejar pasar el episodio", "Ride the episode out"],

  "gov.ev.formalize.title": ["Empleo no registrado", "Unregistered work"],
  "gov.ev.formalize.body": [
    "Hay presión para formalizar empleo. Suceso de juego, a partir de las cifras de apertura del Censo y del SIPA.",
    "There is pressure to formalise work. A game event, starting from the Census and SIPA opening figures.",
  ],
  "gov.ev.formalize.register": ["Facilitar el registro", "Make registration easier"],
  "gov.ev.formalize.inspect": ["Reforzar la inspección", "Step up inspection"],
  "gov.ev.formalize.later": ["Dejarlo para después", "Leave it for later"],

  "gov.ev.industry.title": ["Una inversión industrial", "An industrial investment"],
  "gov.ev.industry.body": [
    "Aparece un proyecto industrial grande. Suceso de juego, no el anuncio de una empresa real.",
    "A large industrial project appears. A game event, not the announcement of a real firm.",
  ],
  "gov.ev.industry.welcome": ["Recibirla con incentivos", "Welcome it with incentives"],
  "gov.ev.industry.conditions": ["Poner condiciones", "Set conditions"],
  "gov.ev.industry.pass": ["Dejarla pasar", "Let it pass"],

  "gov.ev.youth.title": ["El empleo joven", "Youth employment"],
  "gov.ev.youth.body": [
    "Cuesta el primer empleo. Suceso de juego, no una tasa oficial específica.",
    "A first job is hard to get. A game event, not a specific official rate.",
  ],
  "gov.ev.youth.train": ["Ampliar la formación", "Expand training"],
  "gov.ev.youth.hire": ["Subsidiar contrataciones", "Subsidise hiring"],
  "gov.ev.youth.wait": ["No cambiar nada", "Change nothing"],

  "gov.ev.teachers.title": ["Conflicto docente", "Teachers’ dispute"],
  "gov.ev.teachers.body": [
    "Hay un conflicto en las escuelas. Suceso de juego, no una paritaria oficial.",
    "There is a dispute in the schools. A game event, not an official wage round.",
  ],
  "gov.ev.teachers.raise": ["Mejorar las condiciones", "Improve conditions"],
  "gov.ev.teachers.talk": ["Abrir una mesa", "Open talks"],
  "gov.ev.teachers.hold": ["No ceder", "Hold the line"],

  "gov.ev.energy.title": ["La matriz energética", "The energy mix"],
  "gov.ev.energy.body": [
    "Hay que decidir cómo se suma capacidad. Suceso de juego, no un plan oficial de energía.",
    "A decision is needed on how to add capacity. A game event, not an official energy plan.",
  ],
  "gov.ev.energy.renew": ["Apostar a renovables", "Back renewables"],
  "gov.ev.energy.fossil": ["Ampliar lo fósil", "Expand fossil supply"],
  "gov.ev.energy.save": ["Priorizar el ahorro", "Prioritise saving energy"],

  "gov.ev.mining.title": ["Un proyecto minero", "A mining project"],
  "gov.ev.mining.body": [
    "Se discute un proyecto minero. Suceso de juego, no el expediente de un yacimiento real.",
    "A mining project is under discussion. A game event, not the file of a real deposit.",
  ],
  "gov.ev.mining.go": ["Autorizarlo", "Approve it"],
  "gov.ev.mining.careful": ["Avanzar con más cuidados", "Go ahead more carefully"],
  "gov.ev.mining.no": ["No autorizarlo", "Do not approve it"],

  "gov.ev.tourism.title": ["Temporada turística", "Tourist season"],
  "gov.ev.tourism.body": [
    "Hay margen para empujar el turismo. Suceso de juego, no una cifra oficial de visitantes.",
    "There is room to push tourism. A game event, not an official visitor figure.",
  ],
  "gov.ev.tourism.promote": ["Promocionar el país", "Promote the country"],
  "gov.ev.tourism.infra": ["Mejorar la infraestructura", "Improve infrastructure"],
  "gov.ev.tourism.quiet": ["No hacer campaña", "Run no campaign"],

  "gov.ev.finance.title": ["Aprieto financiero", "A financial squeeze"],
  "gov.ev.finance.body": [
    "Hay tensión de caja. Suceso de juego: Argenciv no tiene una serie oficial de deuda ni de interés, así que no se cita ninguna cifra.",
    "There is a cash squeeze. A game event: Argenciv has no official debt or interest series, so no figure is cited.",
  ],
  "gov.ev.finance.cut": ["Recortar gastos", "Cut spending"],
  "gov.ev.finance.hold": ["Mantener el rumbo", "Hold course"],
  "gov.ev.finance.spend": ["Gastar para sostener la actividad", "Spend to support activity"],

  "gov.ev.prices.title": ["Precios de la canasta", "Basket prices"],
  "gov.ev.prices.body": [
    "Los precios de la canasta aprietan. Suceso de juego: no hay serie de IPC en los datos, así que no se muestra una inflación oficial.",
    "Basket prices are tightening. A game event: there is no CPI series in the data, so no official inflation figure is shown.",
  ],
  "gov.ev.prices.tariffs": ["Congelar tarifas", "Freeze utility rates"],
  "gov.ev.prices.income": ["Reforzar ingresos", "Reinforce incomes"],
  "gov.ev.prices.wait": ["Esperar que pase", "Wait it out"],

  "gov.ev.census.title": ["Se acerca un censo", "A census is coming"],
  "gov.ev.census.body": [
    "En 2030 toca un censo, a diez años del Censo 2022. El suceso es de juego; no anticipa un resultado.",
    "A census is due in 2030, ten years after the 2022 Census. The event is game content; it does not forecast a result.",
  ],
  "gov.ev.census.prepare": ["Prepararlo con más recursos", "Prepare it with more resources"],
  "gov.ev.census.routine": ["Hacerlo con lo previsto", "Run it as planned"],

  "gov.ev.regions.title": ["El mapa de las transferencias", "The map of transfers"],
  "gov.ev.regions.body": [
    "Se discute cómo se reparte el esfuerzo entre regiones. Suceso de juego, no una coparticipación oficial.",
    "How effort is shared among regions is under debate. A game event, not an official revenue-sharing scheme.",
  ],
  "gov.ev.regions.share": ["Priorizar las zonas más pobres", "Prioritise poorer areas"],
  "gov.ev.regions.capitals": ["Priorizar las capitales", "Prioritise the capitals"],
  "gov.ev.regions.even": ["Mantener el reparto", "Keep the current split"],

  "gov.ev.health.title": ["La atención de la salud", "Health care"],
  "gov.ev.health.body": [
    "Hay que decidir dónde poner el esfuerzo sanitario. Suceso de juego, no un indicador oficial de cobertura.",
    "A decision is needed on where to put the health effort. A game event, not an official coverage indicator.",
  ],
  "gov.ev.health.campaign": ["Lanzar una campaña", "Launch a campaign"],
  "gov.ev.health.hospitals": ["Reforzar hospitales", "Reinforce hospitals"],
  "gov.ev.health.minimal": ["Dejarlo como está", "Leave it as it is"],

  "gov.ev.boom.title": ["Un año más fuerte", "A stronger year"],
  "gov.ev.boom.body": [
    "La actividad de juego viene alta. ¿Qué hacés con ese margen?",
    "Game activity has been high. What do you do with that room?",
  ],
  "gov.ev.boom.save": ["Guardar el margen", "Save the surplus"],
  "gov.ev.boom.build": ["Empujar más obras", "Push more works"],
  "gov.ev.boom.spend": ["Volcarlo al bienestar", "Put it into welfare"],

  "gov.endyear": ["Cerrar el año", "End the year"],
  "gov.resign": ["Dejar el gobierno", "Leave office"],
  "gov.howto_link": ["Cómo se juega", "How to play"],
  "gov.new": ["Nueva partida", "New game"],

  "gov.report.title": ["Informe de {year}", "Report for {year}"],
  "gov.report.game": [
    "Todo lo que sigue es una proyección de juego a partir de las cifras oficiales de apertura.",
    "Everything below is a game projection from the official opening figures.",
  ],
  "gov.report.pop": ["Población", "Population"],
  "gov.report.pbg": ["PBG por habitante", "PBG per person"],
  "gov.report.growth": ["PBG (juego)", "PBG (game)"],
  "gov.report.poverty": ["Pobreza", "Poverty"],
  "gov.report.jobs": ["Empleo formal", "Formal jobs"],
  "gov.report.stab": ["Estabilidad", "Stability"],
  "gov.report.soft": ["Cultura", "Culture"],
  "gov.report.built": ["Obra terminada: {type} en {city}", "Work finished: {type} in {city}"],
  "gov.report.event": ["Suceso: {event} — {choice}", "Event: {event} — {choice}"],
  "gov.report.ambition": ["Ambición cumplida: {name}", "Ambition met: {name}"],
  "gov.report.continue": ["Seguir a {year}", "Continue to {year}"],
  "gov.report.final": ["Ver el resultado", "See the result"],

  "gov.end.title": ["Fin de la partida, 2050", "End of the run, 2050"],
  "gov.end.collapse": ["El gobierno no se sostiene", "The government does not hold"],
  "gov.end.collapse_body": [
    "La estabilidad de juego llegó a {n} o menos. La partida termina antes de 2050.",
    "Game stability reached {n} or less. The run ends before 2050.",
  ],
  "gov.end.score": ["Puntaje", "Score"],
  "gov.end.again": ["Jugar de nuevo", "Play again"],
  "gov.end.map": ["Volver al mapa", "Back to the map"],
  "gov.score.ambitions": ["Ambiciones cumplidas", "Ambitions met"],
  "gov.score.poverty": ["Pobreza de juego", "Game poverty"],
  "gov.score.pbg": ["PBG por habitante", "PBG per person"],
  "gov.score.jobs": ["Empleo formal", "Formal jobs"],
  "gov.score.stability": ["Estabilidad", "Stability"],
  "gov.score.buildings": ["Obras y proyectos", "Works and projects"],
  "gov.score.collapse": ["Final anticipado", "Early end"],

  "gov.toast.ambition": ["Ambición cumplida: {name}", "Ambition met: {name}"],
  "gov.toast.saved": ["Partida guardada en este navegador", "Run saved in this browser"],
  "gov.toast.built": ["Obra iniciada: {type} en {city}", "Work started: {type} in {city}"],

  "gov.amb.short.jobs": ["Empleo formal", "Formal jobs"],
  "gov.amb.short.poverty": ["Pobreza", "Poverty"],
  "gov.amb.short.pbg": ["PBG por habitante", "PBG per person"],
};
