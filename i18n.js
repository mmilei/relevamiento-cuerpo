// Dueño: i18n. Idioma activo (es | en), textos de la interfaz y traducción in situ del contenido de data.js.
// Estructura:
//   - data.js sigue siendo la fuente en español. data.en.js es un diccionario paralelo por id (DATA_EN) con el
//     inglés de cada campo de texto. `aplicarIdioma` pisa esos campos en los mismos objetos de ZONAS, ESPECIALISTAS,
//     RANGOS y CONEXIONES, así que el resto del código sigue leyendo `it.label`, `z.nombre`, etc. sin cambios.
//   - Los textos de la UI viven en UI.es / UI.en de este archivo; se leen con `tr(clave, ...args)`.
//   - tools/chequear-idiomas.js verifica que ningún texto de data.js ni de UI quede sin traducir.
// Contrato: define los globales `LANG`, `tr`, `fmtLista`, `setLang`, `onLang`. Se carga después de data.js y antes del resto.
const LANG_KEY = "relevamiento-cuerpo-lang";   // aparte de "relevamiento-cuerpo-v1": el estado guardado no se toca
let LANG = "es";

const mesesEs = m => m === 12 ? "año" : m >= 24 ? m / 12 + " años" : m + " meses";
const mesesEn = m => m === 12 ? "year" : m >= 24 ? m / 12 + " years" : m + " months";

const UI = {
  es: {
    titulo: "Relevamiento del cuerpo: tus turnos médicos en orden",
    descripcion: "Recorré tu cuerpo de cabeza a pies y salí con los turnos médicos en orden y una minuta por especialista. Todo queda en tu navegador.",
    ogTitulo: "Relevamiento del cuerpo",
    ogDescripcion: "Recorré tu cuerpo de cabeza a pies y salí con los turnos médicos en orden y una minuta por especialista.",
    app: "Relevamiento del cuerpo",
    marca: "Relevamiento",
    idioma: "Idioma",
    reiniciar: "Borrar todo y empezar de cero",
    ayuda3d: "Arrastrá para girar · rueda para acercar · clic en el cuerpo para ir a esa zona",
    anterior: "← Anterior", siguiente: "Siguiente →", verResumen: "Ver resumen →", atajos: "← → moverte",
    ariaZona: "Ir a una zona", ariaPend: "Ir a lo pendiente",
    verEspalda: "Ver espalda", verFrente: "Ver de frente",
    pasoDatos: "Antes de arrancar", pasoExtra: "Preguntas extra", pasoResumen: "Turnos y minutas",
    tzInicio: "Inicio", tzExtra: "Para precisar", tzFinal: "Final",
    tzZona: (i, n) => `Zona ${i} de ${n}`,
    estHallazgos: "con hallazgos", estCompleta: "completa", estCurso: "en curso", estSin: "sin tocar",
    avance: (h, n) => `${h} de ${n} zonas completas`,
    irPend: n => `Ir a lo pendiente (${n})`, todoResp: "Todo respondido → ver resumen",
    pend2: n => `Pendientes ${n}`, resumen2: "Resumen →",
    confirmaEjemploSalir: "¿Salir del ejemplo y empezar con un relevamiento vacío?",
    confirmaBorrar: "¿Borrar todas tus respuestas y empezar de cero? Esto no se puede deshacer.",
    confirmaEjemplo: "Esto reemplaza tus respuestas actuales por las de una persona ficticia. ¿Seguimos?",
    atrasado: "atrasado", porQueSum: "¿por qué?",
    cada: m => `Recomendado: cada ${mesesEs(m)}.`,
    cadaEdad: xs => `Recomendado: ${xs.map((x, i) => `cada ${mesesEs(x.cada)} ${i ? "desde" : "hasta"} los ${i ? x.edadMin : xs[i + 1].edadMin - 1}`).join(" y ")}.`,
    no: "No", si: "Sí", leve: "Leve", moderado: "Moderado", fuerte: "Fuerte",
    phDesde: "¿Desde cuándo? (ej. hace 6 meses)", phDetalle: "Detalle: cuándo aparece, qué lo empeora...",
    phHabitos: "Ej.: mate todo el día, 2 cafés, caminatas...",
    alertaItem: "⚠ Si es fuerte o empezó hace poco, no esperes al resto de la lista: consultá pronto.",
    pedirSexo: "No cargaste el sexo en tu perfil, así que acá aparecen preguntas para hombres y para mujeres. Elegí uno y quedan solo las tuyas:",
    avisoTitulo: "Lo que cargues no sale de tu navegador",
    avisoTexto: "No hay cuentas ni servidor: tus respuestas se guardan solo en este navegador, en este dispositivo. Nadie más las ve, tampoco quien hizo la app.",
    avisoCopia: "Si borrás los datos del navegador, se pierden. Para tener una copia, al final descargá el .json.",
    avisoOk: "Entendido",
    nadaZona: "Nada en esta zona <kbd>N</kbd>", nadaExtra: "Nada de esto <kbd>N</kbd>",
    masZona: "¿Algo más en esta zona?", phMasZona: "Lo que no esté arriba",
    heroEyebrow: "Antes de arrancar", heroTitulo: "De la cabeza a los pies, en unos 15 minutos",
    heroTexto: "Marcás hace cuánto fue cada control y qué te molesta. Al final te queda la lista de turnos médicos en orden y una minuta por especialista para leer en la consulta.",
    heroEjemplo: "Estás viendo el ejemplo de una persona ficticia.", empezarMio: "Empezar el mío",
    empezar: "Empezar", verEjemplo: "Ver ejemplo",
    gar1: "Se guarda solo en tu navegador", gar2: "Sin cuenta", gar3: "No diagnostica",
    paso1: "Recorrés el cuerpo, una zona por vez.",
    paso2: "En cada zona marcás el último control y qué te molesta. Si no hay nada, un clic en <b>Nada en esta zona</b>.",
    paso3: "Al final sale la lista de turnos en orden y las minutas.",
    perfilTitulo: "Tu perfil <span>opcional</span>",
    perfilSub: "Sirve para ajustar las preguntas por sexo y edad, y va al pie de cada minuta. Lo que no sepas, dejalo vacío.",
    sexo: "Sexo", edad: "Edad", phEdad: "Años",
    masDatos: "Más datos para las minutas <span>medicación, alergias, antecedentes</span>",
    lMedicacion: "Medicación que tomás hoy", phMedicacion: "Nada / nombre y dosis",
    lActividad: "Actividad física", phActividad: "Detalle (opcional): qué hacés y cuántas veces por semana",
    lAlergias: "Alergias a medicamentos", phAlergias: "Ninguna conocida",
    lAntecedentes: "Operaciones o enfermedades que tuviste",
    lFamilia: "Enfermedades en tu familia directa (diabetes, presión, cáncer, corazón)",
    lOtros: "¿Algo más que quieras contar? (tratamientos, diagnósticos, cosas que te preocupan)",
    extraTitulo: "Preguntas extra",
    extraNinguna: "Con lo que marcaste no hay preguntas extra. Seguí al resumen.",
    extraIntro: "Algunas respuestas se entienden mejor juntas. Estas preguntas ayudan a decidir si hace falta otro especialista o llevar más datos.",
    // ---- minutas.js ----
    int: ["", "leve", "moderado", "fuerte"],
    desdeDe: x => `desde ${x}`,
    vengoPor: x => `Vengo por ${x}.`, vengoNada: "una consulta puntual",
    vengoClinico: "un control general y que me pidan análisis",
    vengoMas: n => `${n} molestia${n > 1 ? "s" : ""} más`,
    vengoNotas: "cosas que anoté", vengoControl: "un control atrasado",
    pqPrimero: "Va primero: pide los análisis y deriva al resto.",
    pqAlerta: x => `señal de alerta (${x}): no espera`, pqFuerte: x => `molestia fuerte (${x})`,
    pqViejos: n => `${n} control${n > 1 ? "es" : ""} de más de 2 años o nunca hecho${n > 1 ? "s" : ""}`,
    pqVencidos: n => `${n} control${n > 1 ? "es" : ""} vencido${n > 1 ? "s" : ""}`,
    pqTemas: n => `${n} tema${n > 1 ? "s" : ""} más`, pqPuntual: "consulta puntual",
    llevar: {
      clinico: "carnet de vacunas, lista de la medicación que tomo", cardio: "electros o análisis anteriores, lista de la medicación",
      oftalmo: "anteojos o lentes de contacto actuales", odonto: "radiografías anteriores", dermato: "fotos de lo que va cambiando",
      trauma: "radiografías o resonancias anteriores", neuro: "estudios de imágenes anteriores", orl: "audiometrías anteriores" },
    llevarBase: ["DNI", "credencial de obra social o prepaga", "estudios previos que tenga"], llevarMedicacion: "lista de la medicación",
    datosLabel: { sexo: "Sexo", edad: "Edad", medicacion: "Medicación actual", actividad: "Actividad física",
      actividadDetalle: "Detalle de la actividad", alergias: "Alergias a medicamentos",
      antecedentes: "Operaciones o enfermedades previas", familia: "Antecedentes familiares", otros: "Otros datos" },
    sexoTxt: { m: "hombre", f: "mujer", x: "prefiere no decir" }, anios: " años",
    habitos: "Hábitos",
    respuestasMed: ["Diagnóstico o qué me dijo", "Estudios o recetas que me pidió", "Cuándo vuelvo"],
    mdTitulo: f => `Relevamiento del cuerpo ${f}`, mdH1: f => `Relevamiento del cuerpo — ${f}`, mdTags: "[salud, turnos-medicos]",
    mdIntro: "Ordena los turnos médicos a sacar y arma una minuta por especialista. No diagnostica ni reemplaza la consulta.",
    mdDatos: "Datos de la persona", mdTurnos: "Turnos a sacar, en orden", mdSacar: "Sacar turno",
    mdPrio: { pronto: "pronto", alta: "alta", media: "media", baja: "baja" },
    mdAlerta: "No esperar al orden de la lista:", mdAlerta2: "Si es fuerte o empezó hace poco, consultar pronto.",
    mdMinutas: "Minutas", mdCadaSeccion: "Cada sección se puede leer sola en la consulta.",
    mdMinutaIntro: (f) => `*Minuta para leer en la consulta. Relevamiento del ${f}. Turno: ____*`,
    mdNoto: "Lo que noto", mdControles: "Controles atrasados", mdPedir: "Quiero pedir o preguntar", mdContexto: "Contexto",
    mdLlevar: "Qué llevar", mdRespuestas: "Respuestas del médico", mdMas: n => `y ${n} más`, mdMasApp: n => `y ${n} más en la app`,
    promptDatos: "Datos del relevamiento (JSON)",
    imprimir: "Imprimir o guardar como PDF", hojas: n => `${n} minuta${n === 1 ? "" : "s"}, una por hoja`,
    minutaNro: (i, n) => `Minuta ${i} de ${n}`, persona: "Persona", tituloImp: f => `Minutas ${f}`,
    pie: "Relevamiento del cuerpo · ayuda a ordenar la consulta, no la reemplaza", pagina: "Página ", de: " de ",
    turnoLinea: "Turno: fecha ________ hora ______ lugar ______________________",
    locale: "es-AR",
    prio: { pronto: "No esperar", alta: "Alta", media: "Media", baja: "Baja" },
    resTitulo: "Turnos y minutas",
    resLista: "Esta es tu lista, en orden. Abrí cada turno para ver su minuta.", resVacio: "Con lo que marcaste no hay turnos para sacar.",
    cTurno: n => `turno${n === 1 ? "" : "s"}`, cHallazgo: n => `hallazgo${n === 1 ? "" : "s"}`, cAlerta: n => `señal${n === 1 ? "" : "es"} de alerta`,
    verMin: "Ver / imprimir minutas",
    resAlerta: x => `⚠ Marcaste ${x}. Eso no espera al orden de la lista: consultá pronto.`,
    ordenSum: "Por qué este orden",
    orden1: "Clínico primero: pide los análisis y deriva al resto.", orden2: "Señales de alerta (no esperan).",
    orden3: "Después, lo más fuerte: molestias fuertes y controles de más de 2 años o nunca hechos.",
    orden4: "Al final, molestias leves y controles apenas vencidos.",
    copiarMin: "Copiar esta minuta",
    guardar: "Guardar", dlMd: "Descargar .md", cpMd: "Copiar .md", dlJson: "Descargar .json", upJson: "Cargar .json",
    conAgente: "Con tu agente", cpPrompt: "Copiar prompt para tu agente",
    avisoLargo: `Sirve para ordenarte y llegar con todo dicho; no reemplaza lo que decida el médico.
    El .json guarda tus respuestas y se puede volver a cargar. El prompt para tu agente incluye todas tus respuestas:
    pegalo solo en un asistente en el que confíes. Un agente puede conectar cosas que acá no, por ejemplo una medicación
    con un especialista; revisá lo que proponga con tu médico.`,
    okDescargado: "Descargado.", okCopiado: "Copiado.", okNoCopio: "No pude copiar.", okMinuta: "Minuta copiada.",
    okPrompt: "Prompt copiado: pegalo en tu asistente.", errJson: "Ese archivo no es un .json de este relevamiento.",
    errPopup: "El navegador bloqueó la ventana: permitila e intentá de nuevo.",
    sexos: ["Hombre", "Mujer", "Prefiero no decir"],
    actividades: ["Casi no me muevo", "Camino o me muevo poco", "Hago ejercicio regular", "Entreno fuerte o hago deporte de contacto"],
  },
  en: {
    titulo: "Body Survey: your medical appointments, in order",
    descripcion: "Go through your body from head to toe and leave with your medical appointments in order and a brief for each specialist. Everything stays in your browser.",
    ogTitulo: "Body Survey",
    ogDescripcion: "Go through your body from head to toe and leave with your medical appointments in order and a brief for each specialist.",
    app: "Body Survey",
    marca: "Body Survey",
    idioma: "Language",
    reiniciar: "Clear everything and start over",
    ayuda3d: "Drag to rotate · scroll to zoom · click the body to jump to that area",
    anterior: "← Previous", siguiente: "Next →", verResumen: "See summary →", atajos: "← → to move",
    ariaZona: "Go to an area", ariaPend: "Go to what is pending",
    verEspalda: "View back", verFrente: "View front",
    pasoDatos: "Before you start", pasoExtra: "Follow-up questions", pasoResumen: "Appointments and briefs",
    tzInicio: "Start", tzExtra: "To refine", tzFinal: "Finish",
    tzZona: (i, n) => `Area ${i} of ${n}`,
    estHallazgos: "with findings", estCompleta: "complete", estCurso: "in progress", estSin: "not started",
    avance: (h, n) => `${h} of ${n} areas complete`,
    irPend: n => `Pending (${n})`, todoResp: "All answered → see summary",
    pend2: n => `Pending ${n}`, resumen2: "Summary →",
    confirmaEjemploSalir: "Leave the example and start with an empty survey?",
    confirmaBorrar: "Delete all your answers and start over? This cannot be undone.",
    confirmaEjemplo: "This replaces your current answers with those of a fictional person. Continue?",
    atrasado: "overdue", porQueSum: "why?",
    cada: m => `Recommended: every ${mesesEn(m)}.`,
    cadaEdad: xs => `Recommended: ${xs.map((x, i) => `every ${mesesEn(x.cada)} ${i ? "from age" : "up to age"} ${i ? x.edadMin : xs[i + 1].edadMin - 1}`).join(" and ")}.`,
    no: "No", si: "Yes", leve: "Mild", moderado: "Moderate", fuerte: "Severe",
    phDesde: "Since when? (e.g. 6 months ago)", phDetalle: "Details: when, what makes it worse...",
    phHabitos: "E.g.: yerba mate all day, 2 coffees, walks...",
    alertaItem: "⚠ If it is severe or started recently, don't wait for the rest of the list: see a doctor soon.",
    pedirSexo: "You didn't enter your sex in the profile, so this area shows questions for both men and women. Pick one to see only yours:",
    avisoTitulo: "What you enter never leaves your browser",
    avisoTexto: "There are no accounts and no server: your answers are saved only in this browser, on this device. Nobody else sees them, not even whoever made the app.",
    avisoCopia: "If you clear your browser data they are gone. To keep a copy, download the .json at the end.",
    avisoOk: "Got it",
    nadaZona: "Nothing in this area <kbd>N</kbd>", nadaExtra: "None of these <kbd>N</kbd>",
    masZona: "Anything else in this area?", phMasZona: "Whatever is not listed above",
    heroEyebrow: "Before you start", heroTitulo: "From head to toe, in about 15 minutes",
    heroTexto: "You mark when each checkup was and what bothers you. At the end you get your list of medical appointments in order and a brief for each specialist to read during the visit.",
    heroEjemplo: "You are viewing the example of a fictional person.", empezarMio: "Start my own",
    empezar: "Start", verEjemplo: "View example",
    gar1: "Saved only in your browser", gar2: "No account", gar3: "No diagnosis",
    paso1: "You go through the body, one area at a time.",
    paso2: "In each area you mark your last checkup and what bothers you. If there is nothing, one click on <b>Nothing in this area</b>.",
    paso3: "At the end you get the list of appointments in order and the briefs.",
    perfilTitulo: "Your profile <span>optional</span>",
    perfilSub: "It adjusts the questions by sex and age, and goes at the bottom of each brief. Leave blank whatever you don't know.",
    sexo: "Sex", edad: "Age", phEdad: "Years",
    masDatos: "More details for the briefs <span>medication, allergies, history</span>",
    lMedicacion: "Medication you take today", phMedicacion: "None / name and dose",
    lActividad: "Physical activity", phActividad: "Details (optional): what you do and how many times a week",
    lAlergias: "Drug allergies", phAlergias: "None known",
    lAntecedentes: "Surgeries or illnesses you have had",
    lFamilia: "Illnesses in your immediate family (diabetes, blood pressure, cancer, heart)",
    lOtros: "Anything else you want to share? (treatments, diagnoses, things that worry you)",
    extraTitulo: "Follow-up questions",
    extraNinguna: "Based on what you marked there are no follow-up questions. Go on to the summary.",
    extraIntro: "Some answers make more sense together. These questions help decide whether you need another specialist or should bring more information.",
    // ---- minutas.js ----
    int: ["", "mild", "moderate", "severe"],
    desdeDe: x => `started ${x}`,
    vengoPor: x => `I'm coming in for ${x}.`, vengoNada: "a specific concern",
    vengoClinico: "a general checkup and to have tests ordered",
    vengoMas: n => `${n} more symptom${n > 1 ? "s" : ""}`,
    vengoNotas: "things I wrote down", vengoControl: "an overdue checkup",
    pqPrimero: "Goes first: orders the tests and refers you to the rest.",
    pqAlerta: x => `warning sign (${x}): does not wait`, pqFuerte: x => `severe symptom (${x})`,
    pqViejos: n => `${n} checkup${n > 1 ? "s" : ""} more than 2 years old or never done`,
    pqVencidos: n => `${n} overdue checkup${n > 1 ? "s" : ""}`,
    pqTemas: n => `${n} more topic${n > 1 ? "s" : ""}`, pqPuntual: "specific concern",
    llevar: {
      clinico: "vaccination record, list of the medication I take", cardio: "previous ECGs or lab results, list of my medication",
      oftalmo: "my current glasses or contact lenses", odonto: "previous X-rays", dermato: "photos of what is changing",
      trauma: "previous X-rays or MRIs", neuro: "previous imaging studies", orl: "previous audiometry results" },
    llevarBase: ["ID", "health insurance card", "any previous test results"], llevarMedicacion: "list of my medication",
    datosLabel: { sexo: "Sex", edad: "Age", medicacion: "Current medication", actividad: "Physical activity",
      actividadDetalle: "Activity details", alergias: "Drug allergies",
      antecedentes: "Past surgeries or illnesses", familia: "Family history", otros: "Other information" },
    sexoTxt: { m: "male", f: "female", x: "prefers not to say" }, anios: " years old",
    habitos: "Habits",
    respuestasMed: ["Diagnosis or what the doctor told me", "Tests or prescriptions ordered", "When to come back"],
    mdTitulo: f => `Body survey ${f}`, mdH1: f => `Body survey — ${f}`, mdTags: "[health, medical-appointments]",
    mdIntro: "Puts the medical appointments to book in order and builds a brief for each specialist. It does not diagnose or replace the visit.",
    mdDatos: "About the person", mdTurnos: "Appointments to book, in order", mdSacar: "Book appointment",
    mdPrio: { pronto: "don't wait", alta: "high", media: "medium", baja: "low" },
    mdAlerta: "Do not wait for the order of the list:", mdAlerta2: "If it is severe or started recently, see a doctor soon.",
    mdMinutas: "Briefs", mdCadaSeccion: "Each section can be read on its own during the visit.",
    mdMinutaIntro: (f) => `*Brief to read during the visit. Survey dated ${f}. Appointment: ____*`,
    mdNoto: "What I notice", mdControles: "Overdue checkups", mdPedir: "What I want to ask or request", mdContexto: "Context",
    mdLlevar: "What to bring", mdRespuestas: "Doctor's answers", mdMas: n => `and ${n} more`, mdMasApp: n => `and ${n} more in the app`,
    promptDatos: "Survey data (JSON)",
    imprimir: "Print or save as PDF", hojas: n => `${n} brief${n === 1 ? "" : "s"}, one per sheet`,
    minutaNro: (i, n) => `Brief ${i} of ${n}`, persona: "Person", tituloImp: f => `Briefs ${f}`,
    pie: "Body Survey · helps organize the visit, does not replace it", pagina: "Page ", de: " of ",
    turnoLinea: "Appointment: date ________ time ______ place ______________________",
    locale: "en-US",
    prio: { pronto: "Don't wait", alta: "High", media: "Medium", baja: "Low" },
    resTitulo: "Appointments and briefs",
    resLista: "This is your list, in order. Open each appointment to see its brief.", resVacio: "Based on what you marked there are no appointments to book.",
    cTurno: n => `appointment${n === 1 ? "" : "s"}`, cHallazgo: n => `finding${n === 1 ? "" : "s"}`, cAlerta: n => `warning sign${n === 1 ? "" : "s"}`,
    verMin: "View / print briefs",
    resAlerta: x => `⚠ You marked ${x}. That does not wait for the order of the list: see a doctor soon.`,
    ordenSum: "Why this order",
    orden1: "GP first: orders the tests and refers you to the rest.", orden2: "Warning signs (they don't wait).",
    orden3: "Then the most significant: severe symptoms and checkups more than 2 years old or never done.",
    orden4: "Last, mild symptoms and barely overdue checkups.",
    copiarMin: "Copy this brief",
    guardar: "Save", dlMd: "Download .md", cpMd: "Copy .md", dlJson: "Download .json", upJson: "Load .json",
    conAgente: "With your agent", cpPrompt: "Copy prompt for your agent",
    avisoLargo: `It helps you get organized and arrive with everything said; it does not replace what the doctor decides.
    The .json keeps your answers and can be loaded again. The prompt for your agent includes all your answers:
    paste it only into an assistant you trust. An agent can connect things this app does not, for example a medication
    with a specialist; review whatever it proposes with your doctor.`,
    okDescargado: "Downloaded.", okCopiado: "Copied.", okNoCopio: "Could not copy.", okMinuta: "Brief copied.",
    okPrompt: "Prompt copied: paste it into your assistant.", errJson: "That file is not a .json from this survey.",
    errPopup: "Your browser blocked the window: allow pop-ups and try again.",
    sexos: ["Male", "Female", "Prefer not to say"],
    actividades: ["I barely move", "I walk or move a little", "I exercise regularly", "I train hard or play contact sports"],
  },
};

const tr = (k, ...a) => { const v = UI[LANG][k] ?? UI.es[k]; return typeof v === "function" ? v(...a) : v; };
// "a, b y c" / "a, b, and c" según el idioma activo
const fmtLista = xs => new Intl.ListFormat(LANG, { style: "long", type: "conjunction" }).format(xs);

// ---------- Contenido de data.js ----------
// Se guarda el español de cada campo la primera vez y se vuelve a escribir según el idioma.
const CAMPOS = ["label", "help", "preguntar", "porQue", "fuente", "nombre", "sub", "nota", "titulo"];
const PARES = () => {
  const EN = window.DATA_EN || {}, p = [];
  for (const [k, e] of Object.entries(window.ESPECIALISTAS)) p.push([e, EN.esp?.[k]]);
  for (const r of window.RANGOS) p.push([r, { label: EN.rangos?.[r.v] }]);
  const item = it => { p.push([it, EN.items?.[it.id]]); (it.porEdad || []).forEach((v, i) => p.push([v, EN.items?.[it.id]?.porEdad?.[i]])); };
  for (const z of window.ZONAS) { p.push([z, EN.zonas?.[z.id]]); z.items.forEach(item); }
  for (const c of window.CONEXIONES) { p.push([c, EN.conexiones?.[c.id]]); c.preguntas.forEach(item); }
  return p;
};
const ES_ORIG = new Map();
function traducirDatos(lang) {
  for (const [obj, en] of PARES()) {
    if (!ES_ORIG.has(obj)) ES_ORIG.set(obj, Object.fromEntries(CAMPOS.filter(c => obj[c] !== undefined).map(c => [c, obj[c]])));
    for (const [c, es] of Object.entries(ES_ORIG.get(obj))) obj[c] = lang === "en" ? (en?.[c] ?? es) : es;
  }
}

// ---------- Idioma ----------
const hooks = [];
const onLang = fn => hooks.push(fn);
const idiomaInicial = () => {
  let g = null; try { g = localStorage.getItem(LANG_KEY); } catch {}
  if (g === "es" || g === "en") return g;
  return /^es\b/i.test(navigator.language || "") ? "es" : "en";
};

function textosEstaticos() {
  document.documentElement.lang = LANG;
  document.title = tr("titulo");
  const meta = (sel, v) => { const m = document.querySelector(sel); if (m) m.setAttribute("content", v); };
  meta('meta[name="description"]', tr("descripcion"));
  meta('meta[property="og:title"]', tr("ogTitulo")); meta('meta[property="og:description"]', tr("ogDescripcion"));
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = tr(el.dataset.i18n);
  for (const el of document.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", tr(el.dataset.i18nAria));
  for (const b of document.querySelectorAll(".lang button")) b.setAttribute("aria-pressed", String(b.dataset.lang === LANG));
}

function setLang(l, guardarPref = true) {
  LANG = l === "en" ? "en" : "es";
  traducirDatos(LANG);
  if (guardarPref) try { localStorage.setItem(LANG_KEY, LANG); } catch {}
  textosEstaticos();
  hooks.forEach(fn => fn());
}

LANG = idiomaInicial();
traducirDatos(LANG);
document.addEventListener("click", e => { const b = e.target.closest?.(".lang button"); if (b && b.dataset.lang !== LANG) setLang(b.dataset.lang); });
// los textos estáticos se aplican cuando el DOM ya existe (los scripts están al final del body)
textosEstaticos();
