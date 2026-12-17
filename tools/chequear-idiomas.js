// Verifica que ningún texto quede sin traducir. Uso: node tools/chequear-idiomas.js   (sale con 1 si hay errores)
// Revisa: (1) cada campo de texto de data.js (especialistas, rangos, zonas, ítems, conexiones y sus preguntas) tiene su
// inglés en data.en.js y no sobra ningún id; (2) UI.es y UI.en de i18n.js tienen las mismas claves y tipos;
// (3) EJEMPLO_EN cubre cada texto libre de ejemplo.js; (4) no hay caracteres del español (acentos, ¿ ¡) en el inglés.
const fs = require("fs"), path = require("path"), vm = require("vm");
const raiz = path.join(__dirname, "..");
const win = {}, ctx = vm.createContext(Object.assign(win, {
  window: win, localStorage: { getItem: () => null, setItem() {} }, navigator: { language: "es" }, Intl,
  document: { documentElement: {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
}));
for (const f of ["data.js", "data.en.js", "i18n.js", "ejemplo.js", "prompt-agente.js"]) vm.runInContext(fs.readFileSync(path.join(raiz, f), "utf8"), ctx, { filename: f });
const UI = vm.runInContext("UI", ctx), EN = win.DATA_EN;

const errores = [], avisos = [];
const err = m => errores.push(m), aviso = m => avisos.push(m);
const ESPANOL = /[áéíóúñ¿¡ÁÉÍÓÚÑ]/;
const CAMPOS = ["label", "help", "preguntar", "porQue", "fuente", "nombre", "sub", "nota", "titulo"];

// ---- 1. data.js ----
function revisar(obj, ov, donde) {
  if (!ov) return err(`${donde}: falta la entrada en data.en.js`);
  for (const c of CAMPOS) {
    if (obj[c] === undefined) { if (ov[c] !== undefined) err(`${donde}.${c}: está en data.en.js pero no en data.js`); continue; }
    if (typeof ov[c] !== "string" || !ov[c].trim()) { err(`${donde}.${c}: sin traducir`); continue; }
    if (ov[c] === obj[c]) aviso(`${donde}.${c}: igual al español`);
    if (ESPANOL.test(ov[c])) err(`${donde}.${c}: el inglés tiene caracteres del español: ${ov[c]}`);
    if (c === "preguntar" && obj.tipo !== "pregunta" && obj.tipo !== "control" && obj[c].includes(": ") !== ov[c].includes(": "))
      err(`${donde}.preguntar: el nombre del síntoma antes de ": " tiene que mantenerse`);
  }
  for (const c of Object.keys(ov)) if (!CAMPOS.includes(c) && c !== "porEdad") err(`${donde}.${c}: campo desconocido`);
  if (obj.porEdad || ov.porEdad) {
    if ((obj.porEdad || []).length !== (ov.porEdad || []).length) err(`${donde}.porEdad: es tiene ${(obj.porEdad || []).length} tramos y en ${(ov.porEdad || []).length}`);
    (obj.porEdad || []).forEach((t, i) => revisar(t, ov.porEdad?.[i], `${donde}.porEdad[${i}]`));
  }
}
const ids = { esp: new Set(), zonas: new Set(), items: new Set(), conexiones: new Set(), rangos: new Set() };
for (const [k, e] of Object.entries(win.ESPECIALISTAS)) { ids.esp.add(k); revisar(e, EN.esp[k], `esp.${k}`); }
for (const r of win.RANGOS) { ids.rangos.add(String(r.v)); revisar(r, { label: EN.rangos[r.v] }, `rangos.${r.v}`); }
for (const z of win.ZONAS) {
  ids.zonas.add(z.id); revisar(z, EN.zonas[z.id], `zonas.${z.id}`);
  for (const it of z.items) { ids.items.add(it.id); revisar(it, EN.items[it.id], `items.${it.id}`); }
}
for (const c of win.CONEXIONES) {
  ids.conexiones.add(c.id); revisar(c, EN.conexiones[c.id], `conexiones.${c.id}`);
  for (const it of c.preguntas) { ids.items.add(it.id); revisar(it, EN.items[it.id], `items.${it.id}`); }
}
for (const [grupo, set] of Object.entries(ids))
  for (const k of Object.keys(EN[grupo])) if (!set.has(k)) err(`data.en.js ${grupo}.${k}: no existe en data.js`);
const todos = [...win.ZONAS.flatMap(z => z.items), ...win.CONEXIONES.flatMap(c => c.preguntas)].map(i => i.id);
if (new Set(todos).size !== todos.length) err("ids de ítems repetidos en data.js (data.en.js los indexa por id)");

// ---- 2. UI ----
function comparar(a, b, donde) {
  if (typeof a !== typeof b) return err(`${donde}: tipos distintos entre es y en`);
  if (Array.isArray(a)) {
    if (a.length !== b.length) err(`${donde}: es tiene ${a.length} elementos y en ${b.length}`);
    a.forEach((x, i) => comparar(x, b[i], `${donde}[${i}]`));
  } else if (a && typeof a === "object") {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(k in a) || !(k in b)) err(`${donde}.${k}: falta en ${k in a ? "en" : "es"}`); else comparar(a[k], b[k], `${donde}.${k}`);
    }
  } else if (typeof a === "function" && a.length !== b.length) err(`${donde}: la función tiene distinta cantidad de parámetros`);
}
comparar(UI.es, UI.en, "UI");
const textos = (v, donde, out = []) => {
  if (typeof v === "string") out.push([donde, v]);
  else if (typeof v === "function") { try { const r = v(...Array(v.length).fill(2)); if (typeof r === "string") out.push([donde, r]); } catch {} }
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) textos(x, `${donde}.${k}`, out);
  return out;
};
const NO_TRADUCIBLES = new Set(["UI.en.locale", "UI.en.llevarBase[0]"]);
for (const [d, s] of textos(UI.en, "UI.en")) if (ESPANOL.test(s) && !NO_TRADUCIBLES.has(d)) err(`${d}: caracteres del español en el inglés: ${s}`);

// ---- 3. Ejemplo ----
const E = win.EJEMPLO, N = win.EJEMPLO_EN;
for (const k of Object.keys(E.datos)) if (!["sexo", "edad"].includes(k) && !(k in N.datos)) err(`EJEMPLO_EN.datos.${k}: sin traducir`);
for (const [id, a] of Object.entries(E.r)) for (const k of ["desde", "nota", "txt"]) if (a[k] !== undefined && N.r?.[id]?.[k] === undefined) err(`EJEMPLO_EN.r.${id}.${k}: sin traducir`);
for (const k of Object.keys(E.notas)) if (!(k in (N.notas || {}))) err(`EJEMPLO_EN.notas.${k}: sin traducir`);
for (const [id, o] of Object.entries(N.r)) for (const [k, v] of Object.entries(o)) {
  if (E.r[id]?.[k] === undefined) err(`EJEMPLO_EN.r.${id}.${k}: no existe en ejemplo.js`);
  if (ESPANOL.test(v)) err(`EJEMPLO_EN.r.${id}.${k}: caracteres del español`);
}
for (const [k, v] of Object.entries(N.datos)) if (ESPANOL.test(v)) err(`EJEMPLO_EN.datos.${k}: caracteres del español`);
for (const [k, v] of Object.entries(N.notas)) if (ESPANOL.test(v)) err(`EJEMPLO_EN.notas.${k}: caracteres del español`);
if (!UI.en.actividades.includes(N.datos.actividad)) err("EJEMPLO_EN.datos.actividad no es una de las opciones de UI.en.actividades");

// ---- 4. Prompt de agentes ----
for (const l of ["es", "en"]) if (!win.PROMPT_AGENTE?.[l]) err(`prompt-agente.js: falta ${l} (correr node tools/generar-prompt.js)`);

const n = Object.values(ids).reduce((a, s) => a + s.size, 0);
console.log(`Revisados ${n} ids de data.js, ${textos(UI.es, "").length} textos de UI y el ejemplo.`);
if (avisos.length) console.log("Avisos (no fallan):\n  " + avisos.join("\n  "));
if (errores.length) { console.log("ERRORES:\n  " + errores.join("\n  ")); process.exit(1); }
console.log("OK: nada sin traducir en es ni en en.");
