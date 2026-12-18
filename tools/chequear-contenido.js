// Revisa lo que VE una persona en cada perfil, con la lógica real de app.js (aplica, itemsVisibles, variante).
// Uso: node tools/chequear-contenido.js [--lista]   (sale con 1 si hay errores; --lista imprime las preguntas por zona)
// Falla si: hay ids repetidos, un ítem sin `label` o `esp` (o con un especialista que no existe), dos preguntas
// visibles a la vez con el mismo texto o casi (se compara entre zonas y contra las preguntas extra), o un `porEdad` mal armado.
// No falla pero lista para revisión humana: pares que parecen preguntar lo mismo con otras palabras (palabras clave en
// común). Los pares ya revisados y dejados a propósito van en REVISADOS, con el motivo.
const fs = require("fs"), path = require("path"), vm = require("vm");
const raiz = path.join(__dirname, "..");

// Navegador falso: cualquier acceso al DOM devuelve un objeto que se deja llamar y asignar; solo importa la lógica.
const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => "" : nada), apply: () => nada, set: () => true });
const win = {};
const ctx = vm.createContext(Object.assign(win, {
  window: win, localStorage: { getItem: () => null, setItem() {} }, navigator: { language: "es", clipboard: {} }, Intl, URLSearchParams,
  location: { search: "" }, CSS: { escape: s => s }, pintarZona() {}, addEventListener() {}, confirm: () => true, requestAnimationFrame() {},
  document: { documentElement: {}, getElementById: () => nada, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => nada, body: nada },
}));
for (const f of ["data.js", "data.en.js", "i18n.js", "ejemplo.js", "prompt-agente.js", "minutas.js", "app.js"])
  vm.runInContext(fs.readFileSync(path.join(raiz, f), "utf8"), ctx, { filename: f });
const ev = c => vm.runInContext(c, ctx);

const PERFILES = [
  ["sin datos", {}], ["hombre 25", { sexo: "m", edad: "25" }], ["hombre 42", { sexo: "m", edad: "42" }], ["hombre 60", { sexo: "m", edad: "60" }],
  ["mujer 28", { sexo: "f", edad: "28" }], ["mujer 42", { sexo: "f", edad: "42" }], ["mujer 60", { sexo: "f", edad: "60" }],
  ["prefiero no decir, sin edad", { sexo: "x" }],
];
// Pares (ids) que se parecen pero preguntan cosas distintas, ya mirados a mano.
const REVISADOS = process.env.SIN_REVISADOS ? {} : {
  "bulto_mama|bulto_testic": "un órgano distinto cada una (cada perfil ve la que le toca; solo \"prefiero no decir\" ve las dos)",
  "cauda|bulto_testic": "dolor de espalda con debilidad vs. bulto testicular",
  "cefalea_alerta|cx_apnea_manana": "dolor de cabeza fuerte y repentino vs. el que aparece al despertar",
  "cervical|cx_muneca_cuello": "dolor de cuello vs. hormigueo que sube por el brazo",
  "cx_acidez_noche|cx_ciatica_noche": "acidez nocturna vs. dolor de espalda nocturno",
  "cx_apnea_manana|cx_brux_manana": "dolor de cabeza o boca seca vs. mandíbula cansada o sienes",
  "cx_apnea_manana|cx_pantalla_tarde": "dolor de cabeza al despertar vs. a la tarde detrás de los ojos",
  "cx_muneca_noche|cx_ciatica_noche": "hormigueo de la mano que despierta vs. dolor de espalda que despierta",
  "desmayo|cx_palp_esfuerzo": "desmayo con ejercicio vs. palpitaciones con ejercicio",
  "irradia|cauda": "dolor que baja a la pierna vs. debilidad con cambios al orinar (alerta)",
  "irradia|cx_muneca_cuello": "dolor que baja a la pierna vs. hormigueo en el brazo",
  "lumbar|cauda": "dolor lumbar vs. la combinación de alerta",
  "lumbar|dorsal": "parte baja vs. parte alta de la espalda",
  "muneca|irradia": "hormigueo de la mano vs. el de la pierna",
  "pelo|cx_tiroides_parches": "caída de pelo en general vs. en parches redondos",
  "sueno|cx_brux_manana": "dormir mal vs. mandíbula cansada al despertar",
  "sustancias|cx_tos_fuma": "querer hablar del consumo vs. si fuma, para entender la tos",
  "sustancias|psa": "ambas empiezan con \"querés hablar\", pero de temas distintos",
  "testiculos_info|bulto_testic": "aprender a notar cambios vs. haber notado un bulto",
  "varices|trombosis": "piernas pesadas o várices vs. una sola pierna hinchada y caliente (alerta)",
  "zumbido|cx_ruido_pitido": "zumbido en general vs. el que queda después de escuchar fuerte",
};
const SIN_ACENTO = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PARADAS = new Set("que como para pero sobre desde entre cuando mucho mucha muchos muchas algun alguna todos todas cada tiene tenes tenga hacer haber estas estos tambien porque donde cuanto tanto tantas solo sola mismo misma otra otro otros otras dias dia veces vez ultimo ultima algo cosas cosa seguido".split(" "));
const palabras = s => SIN_ACENTO(s).replace(/[^a-z0-9ñ ]/g, " ").split(/\s+/).filter(w => w.length > 2);
const norm = s => palabras(s).join(" ");
const claves = s => new Set(palabras(s).filter(w => w.length >= 5 && !PARADAS.has(w)).map(w => w.slice(0, 6)));
const jaccard = (a, b) => { const i = [...a].filter(x => b.has(x)).length; return i / (a.size + b.size - i || 1); };

const errores = [], candidatos = new Map();
const err = m => errores.push(m);
const ESP = win.ESPECIALISTAS;

// ---- Estructura (independiente del perfil) ----
const todos = [...win.ZONAS.flatMap(z => z.items.map(it => ({ it, donde: z.id }))), ...win.CONEXIONES.flatMap(c => c.preguntas.map(it => ({ it, donde: c.id })))];
const vistos = new Set();
for (const { it, donde } of todos) {
  if (vistos.has(it.id)) err(`id repetido: ${it.id}`); vistos.add(it.id);
  if (!it.label?.trim()) err(`${it.id} (${donde}): sin label`);
  if (!it.esp) err(`${it.id} (${donde}): sin esp`); else if (!ESP[it.esp]) err(`${it.id}: esp "${it.esp}" no existe`);
  if (!it.preguntar?.trim()) err(`${it.id}: sin preguntar`);
  if (it.tipo === "control" && !(it.cada > 0)) err(`${it.id}: control sin cada`);
  if (it.porEdad) {
    const p = it.porEdad, min = it.solo?.edadMin ?? 0;
    if (it.tipo !== "control") err(`${it.id}: porEdad solo se usa en controles`);
    if (p.length < 2) err(`${it.id}: porEdad con menos de 2 tramos (un solo tramo no necesita porEdad)`);
    if (p.some((t, i) => !(t.edadMin >= 0) || (i && t.edadMin <= p[i - 1].edadMin))) err(`${it.id}: porEdad tiene que venir ordenado por edadMin creciente`);
    if (p[0].edadMin > min) err(`${it.id}: el primer tramo de porEdad (${p[0].edadMin}) no cubre desde ${min}`);
    if (it.cada !== Math.max(...p.map(t => t.cada))) err(`${it.id}: cada sin edad (${it.cada}) tiene que ser el del tramo más largo`);
  }
}
// Misma pregunta dos veces aunque tenga ids y `solo` distintos (variantes por edad escritas como dos ítems).
const porLabel = {};
for (const { it } of todos) (porLabel[norm(it.label)] ||= []).push(it.id);
for (const [l, ids] of Object.entries(porLabel)) if (ids.length > 1) err(`label repetido en ${ids.join(", ")}: "${l}"`);

// ---- Por perfil ----
const lista = process.argv.includes("--lista");
for (const [nombre, datos] of PERFILES) {
  ev(`estado.datos = ${JSON.stringify(datos)}`);
  const zonas = ev("zonasVisibles()"), visibles = [];
  if (lista) console.log(`\n=== ${nombre} ===`);
  for (const z of zonas) {
    const its = ev(`itemsVisibles(ZONAS.find(z => z.id === "${z.id}"))`);
    if (!its.length) err(`[${nombre}] la zona ${z.id} no muestra ninguna pregunta`);
    if (lista) console.log(`- ${z.nombre} (${its.length})\n${its.map(it => `    ${it.id}: ${ev("variante")(it).label}${it.porEdad ? ` [cada ${ev("variante")(it).cada}${ev("variante")(it) === it ? ", sin edad" : ""}]` : ""}`).join("\n")}`);
    its.forEach(it => visibles.push({ it, donde: z.nombre }));
  }
  for (const c of win.CONEXIONES) if (ev(`aplica(${JSON.stringify(c.solo || null)})`)) for (const it of c.preguntas) if (ev(`aplica(${JSON.stringify(it.solo || null)})`)) visibles.push({ it, donde: `extra/${c.id}` });
  for (let i = 0; i < visibles.length; i++) for (let j = i + 1; j < visibles.length; j++) {
    const a = visibles[i], b = visibles[j], ka = claves(a.it.label), kb = claves(b.it.label);
    if (norm(a.it.label) === norm(b.it.label) || (ka.size >= 3 && kb.size >= 3 && jaccard(ka, kb) >= 0.8))
      err(`[${nombre}] casi repetidas: ${a.it.id} (${a.donde}) y ${b.it.id} (${b.donde}): "${a.it.label}" / "${b.it.label}"`);
    // misma idea con otras palabras: dos o más palabras clave en común, y la mitad de las de la más corta
    const comunes = [...ka].filter(x => kb.has(x));
    if (comunes.length >= 2 && comunes.length / Math.min(ka.size, kb.size) >= 0.5) {
      const par = [a.it.id, b.it.id].sort().join("|"), alt = [b.it.id, a.it.id].join("|");
      if (!(REVISADOS[a.it.id + "|" + b.it.id] || REVISADOS[alt])) candidatos.set(par, `${a.it.id} (${a.donde}) "${a.it.label}"  <->  ${b.it.id} (${b.donde}) "${b.it.label}"  [${comunes.join(", ")}]`);
    }
  }
}

console.log(`Perfiles revisados: ${PERFILES.map(p => p[0]).join(", ")}. Ítems: ${todos.length}.`);
if (candidatos.size) console.log(`\nPara revisar a mano (${candidatos.size}); si son preguntas distintas, sumarlos a REVISADOS con el motivo:\n  ` + [...candidatos.values()].join("\n  "));
if (errores.length) { console.log("\nERRORES:\n  " + [...new Set(errores)].join("\n  ")); process.exit(1); }
console.log("\nOK: sin ids ni preguntas repetidas en ningún perfil.");
