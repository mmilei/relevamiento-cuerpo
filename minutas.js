// Dueño: minutas. Hallazgos → turnos priorizados → minutas, vista final, impresión y exportación.
// Contrato con el resto:
//   - lee los globales `estado`, `ZONAS`, `ESP`, `RANGOS`, `PROMPT_AGENTE` y usa `$`, `esc`, `ir`, `guardar`,
//     `aplica`, `itemsVisibles`, `zonasVisibles`, `armarPasos` de app.js.
//   - expone `hallazgos()` (cada ítem con `it` y `esp`), `conexionesActivas()`, `itemsExtra()`, `turnos()`,
//     `markdown()`, `exportar()`, `renderResumen()` y `manejarClickResumen(e)`.

// ---------- Hallazgos ----------
const rangoLabel = v => RANGOS.find(r => r.v === v)?.label || "";
const nombreEsp = k => ESP[k]?.nombre || k;
const INT = ["", "leve", "moderado", "fuerte"];
const lc = s => (s[1] && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() : s[0]) + s.slice(1);
const nombreSint = it => it.preguntar.split(": ")[0].replace(/\.$/, "");

// Un hallazgo por respuesta que cuenta (null si no cuenta).
function hallazgoDe(it, a) {
  if (!a) return null;
  if (it.tipo === "control" && a.v != null && a.v > it.cada)
    return { esp: it.esp, tipo: "control", it, a, peso: a.v >= 42 ? 2 : 1, txt: `${it.label}: ${rangoLabel(a.v).toLowerCase()}` };
  if (it.tipo === "sintoma" && a.si) return { esp: it.esp, tipo: "sintoma", it, a, peso: (a.int || 1) + (it.alerta ? 2 : 0), alerta: it.alerta };
  if (it.tipo === "pregunta" && a.si != null && (a.si !== !!it.invertida)) return { esp: it.esp, tipo: "pregunta", it, a, peso: 1 };
  if (it.tipo === "nota" && a.txt?.trim()) return { esp: it.esp, tipo: "contexto", it, a, txt: a.txt.trim(), peso: 0 };
  return null;
}

function hallazgosZonas() {
  const out = [];
  for (const z of zonasVisibles()) {
    const its = itemsVisibles(z);
    for (const it of its) { const h = hallazgoDe(it, estado.r[it.id]); if (h) out.push(h); }
    const nz = estado.notas[z.id]?.trim();
    if (nz) out.push({ esp: its[0]?.esp || "clinico", tipo: "nota", zona: z.id, txt: `${z.nombre}: ${nz}`, peso: 1 });
  }
  return out;
}

// Conexiones que se activan: todos los `si` son hallazgos de zona, al menos un `alguno`, y el perfil las admite.
function conexionesActivas() {
  const ids = new Set(hallazgosZonas().filter(h => h.it && h.tipo !== "contexto").map(h => h.it.id));
  return window.CONEXIONES.filter(c => aplica(c.solo) && c.si.every(i => ids.has(i)) && (!c.alguno || c.alguno.some(i => ids.has(i)))
    && c.preguntas.some(it => aplica(it.solo)));
}
const itemsExtra = () => conexionesActivas().flatMap(c => c.preguntas.filter(it => aplica(it.solo)));

function hallazgos() {
  const out = hallazgosZonas();
  for (const it of itemsExtra()) { const h = hallazgoDe(it, estado.r[it.id]); if (h) out.push(h); }
  return out;
}

// Orden: 1) clínico (pide análisis y deriva), 2) señales de alerta, 3) peso máximo
// (síntoma fuerte o control de 2+ años = 2-3), 4) cantidad de hallazgos.
function turnos() {
  const por = {};
  for (const h of hallazgos()) (por[h.esp] ||= []).push(h);
  por.clinico ||= [];
  const lista = Object.entries(por).map(([esp, hs]) => {
    const max = Math.max(0, ...hs.map(h => h.peso));
    const alerta = hs.some(h => h.alerta);
    const prio = alerta ? "pronto" : esp === "clinico" || max >= 3 ? "alta" : max === 2 ? "media" : "baja";
    return { esp, hs, max, alerta, prio };
  }).filter(t => t.esp === "clinico" || t.hs.some(h => h.peso > 0));
  lista.sort((a, b) => (b.esp === "clinico") - (a.esp === "clinico") || b.alerta - a.alerta || b.max - a.max || b.hs.length - a.hs.length);
  return lista;
}

const unir = xs => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " y " + xs[xs.length - 1];

// "Vengo por ..." en primera persona.
function motivo(t) {
  const nombres = t.hs.filter(h => h.tipo === "sintoma").sort((a, b) => b.peso - a.peso).map(h => lc(nombreSint(h.it)));
  const partes = [];
  if (t.esp === "clinico") partes.push("un control general y que me pidan análisis");
  partes.push(...nombres.slice(0, 3), ...(nombres.length > 3 ? [`${nombres.length - 3} molestia${nombres.length > 4 ? "s" : ""} más`] : []));
  if (t.hs.some(h => h.tipo === "nota")) partes.push("cosas que anoté");
  if (t.hs.some(h => h.tipo === "control") && t.esp !== "clinico") partes.push("un control atrasado");
  return `Vengo por ${partes.length ? unir(partes) : "una consulta puntual"}.`;
}

// Por qué está en ese lugar de la lista (visible en la app y en el .md).
function porQue(t) {
  if (t.esp === "clinico" && !t.alerta && !t.hs.length) return "Va primero: pide los análisis y deriva al resto.";
  const p = [];
  const al = t.hs.filter(h => h.alerta).map(h => lc(nombreSint(h.it)));
  if (al.length) p.push(`señal de alerta (${al.join(", ")}): no espera`);
  const fuertes = t.hs.filter(h => h.tipo === "sintoma" && !h.alerta && h.a.int === 3).map(h => lc(nombreSint(h.it)));
  if (fuertes.length) p.push(`molestia fuerte (${fuertes.join(", ")})`);
  const viejos = t.hs.filter(h => h.tipo === "control" && h.peso >= 2).length;
  if (viejos) p.push(`${viejos} control${viejos > 1 ? "es" : ""} de más de 2 años o nunca hecho${viejos > 1 ? "s" : ""}`);
  const venc = t.hs.filter(h => h.tipo === "control" && h.peso < 2).length;
  if (venc) p.push(`${venc} control${venc > 1 ? "es" : ""} vencido${venc > 1 ? "s" : ""}`);
  const resto = t.hs.filter(h => (h.tipo === "sintoma" && !h.alerta && h.a.int !== 3) || h.tipo === "nota" || h.tipo === "pregunta").length;
  if (resto) p.push(`${resto} tema${resto > 1 ? "s" : ""} más`);
  const s = p.join("; ") || "consulta puntual";
  return (t.esp === "clinico" ? "Va primero: pide los análisis y deriva al resto. " : "") + s[0].toUpperCase() + s.slice(1) + ".";
}

// ---------- Contenido de una minuta ----------
const LLEVAR = {
  clinico: "carnet de vacunas, lista de la medicación que tomo",
  cardio: "electros o análisis anteriores, lista de la medicación",
  oftalmo: "anteojos o lentes de contacto actuales",
  odonto: "radiografías anteriores",
  dermato: "fotos de lo que va cambiando",
  trauma: "radiografías o resonancias anteriores",
  neuro: "estudios de imágenes anteriores",
  orl: "audiometrías anteriores",
};
const DATOS_LABEL = { sexo: "Sexo", edad: "Edad", medicacion: "Medicación actual", actividad: "Actividad física",
  actividadDetalle: "Detalle de la actividad", alergias: "Alergias a medicamentos",
  antecedentes: "Operaciones o enfermedades previas", familia: "Antecedentes familiares", otros: "Otros datos" };
const SEXO_TXT = { m: "hombre", f: "mujer", x: "prefiere no decir" };
const etiquetaDato = k => DATOS_LABEL[k] || (k[0].toUpperCase() + k.slice(1).replace(/([A-Z])/g, " $1").toLowerCase());

const orden = k => { const i = Object.keys(DATOS_LABEL).indexOf(k); return i < 0 ? 99 : i; };
function datosTexto() {
  return Object.entries(estado.datos || {}).filter(([, v]) => v != null && typeof v !== "object" && String(v).trim())
    .sort(([a], [b]) => orden(a) - orden(b))
    .map(([k, v]) => `${etiquetaDato(k)}: ${k === "sexo" ? SEXO_TXT[v] || v : String(v).trim()}${k === "edad" && /^\d+$/.test(String(v).trim()) ? " años" : ""}`);
}

const MAX_NOTO = 6, MAX_PEDIR = 8;
function minuta(t) {
  const sint = t.hs.filter(h => h.tipo === "sintoma").sort((a, b) => b.peso - a.peso);
  const noto = sint.map(h => {
    const det = [INT[h.a.int || 1], h.a.desde?.trim() && `desde ${h.a.desde.trim()}`].filter(Boolean).join(", ");
    return `${nombreSint(h.it)} (${det})${h.a.nota?.trim() ? ` — ${h.a.nota.trim()}` : ""}`;
  });
  for (const h of t.hs.filter(h => h.tipo === "nota")) noto.push(h.txt);
  const pedir = [...new Set([
    ...t.hs.filter(h => h.tipo === "control" || h.tipo === "pregunta").map(h => h.it.preguntar),
    ...sint.map(h => h.it.preguntar).filter(p => p.includes(": ")),
  ])];
  const llevar = ["DNI", "credencial de obra social o prepaga", "estudios previos que tenga"];
  if (LLEVAR[t.esp]) llevar.push(LLEVAR[t.esp]);
  else if (estado.datos?.medicacion?.trim()) llevar.push("lista de la medicación");
  return {
    esp: t.esp, nombre: nombreEsp(t.esp), vengo: motivo(t), porQue: porQue(t),
    noto: noto.slice(0, MAX_NOTO), notoMas: Math.max(0, noto.length - MAX_NOTO),
    controles: t.hs.filter(h => h.tipo === "control").map(h => h.txt),
    pedir: pedir.slice(0, MAX_PEDIR), pedirMas: Math.max(0, pedir.length - MAX_PEDIR),
    contexto: [...datosTexto(), ...t.hs.filter(h => h.tipo === "contexto").map(h => `Hábitos: ${h.txt}`)],
    llevar,
  };
}
const RESPUESTAS = ["Diagnóstico o qué me dijo", "Estudios o recetas que me pidió", "Cuándo vuelvo"];

// ---------- Markdown ----------
function hoy() { return new Date().toLocaleDateString("sv-SE"); }

function minutaMd(t, i, f) {
  const m = minuta(t), L = [];
  L.push(`### ${i + 1}. ${m.nombre}`, "", `*Minuta para leer en la consulta. Relevamiento del ${f}. Turno: ____*`, "", `**${m.vengo}**`, "");
  if (m.noto.length) L.push("**Lo que noto:**", ...m.noto.map(x => `- ${x}`), ...(m.notoMas ? [`- (y ${m.notoMas} más)`] : []), "");
  if (m.controles.length) L.push("**Controles atrasados:**", ...m.controles.map(x => `- ${x}`), "");
  if (m.pedir.length) L.push("**Quiero pedir o preguntar:**", ...m.pedir.map(x => `- ${x}`), ...(m.pedirMas ? [`- (y ${m.pedirMas} más)`] : []), "");
  if (m.contexto.length) L.push("**Contexto:**", ...m.contexto.map(x => `- ${x}`), "");
  L.push(`**Qué llevar:** ${m.llevar.join(", ")}.`, "", "**Respuestas del médico:**", ...RESPUESTAS.map(r => `- ${r}: `), "");
  return L.join("\n");
}

function markdown() {
  const ts = turnos(), f = hoy(), datos = datosTexto();
  const L = ["---", `title: "Relevamiento del cuerpo ${f}"`, `date: ${f}`, "tags: [salud, turnos-medicos]", "---", "",
    `# Relevamiento del cuerpo — ${f}`, "",
    "Ordena los turnos médicos a sacar y arma una minuta por especialista. No diagnostica ni reemplaza la consulta.", ""];
  if (datos.length) L.push("## Datos de la persona", "", ...datos.map(x => `- ${x}`), "");
  L.push("## Turnos a sacar, en orden", "");
  ts.forEach(t => L.push(`- [ ] Sacar turno: ${nombreEsp(t.esp)} — ${t.prio}. ${porQue(t)}`));
  const alertas = hallazgos().filter(h => h.alerta);
  if (alertas.length) L.push("", "> **No esperar al orden de la lista:** " + alertas.map(h => nombreSint(h.it).toLowerCase()).join("; ") +
    ". Si es fuerte o empezó hace poco, consultar pronto.");
  L.push("", "## Minutas", "", "Cada sección se puede leer sola en la consulta.", "");
  ts.forEach((t, i) => L.push(minutaMd(t, i, f)));
  return L.join("\n");
}

// ---------- Export JSON (formato documentado en docs/formato-export.md) ----------
const FORMATO = "relevamiento-cuerpo", VERSION = 1;
const RESP = a => a.v !== undefined ? rangoLabel(a.v) : a.si !== undefined ? (a.si ? "Sí" : "No") : a.txt;
function exportar() {
  const f = hoy(), items = [...zonasVisibles().flatMap(z => itemsVisibles(z).map(it => [it, z.id])), ...itemsExtra().map(it => [it, "preguntas-extra"])];
  const zonaDe = Object.fromEntries(items.map(([it, z]) => [it.id, z]));
  const items_ = {};
  for (const [it, z] of items) {
    const a = estado.r[it.id]; if (!a || !respondido(it, a)) continue;
    items_[it.id] = { zona: z, pregunta: it.label, respuesta: RESP(a), ...Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined && v !== "")) };
  }
  return {
    formato: FORMATO, version: VERSION, fecha: f,
    perfil: Object.fromEntries(Object.entries(estado.datos).filter(([, v]) => String(v ?? "").trim())),
    turnos: turnos().map((t, i) => { const m = minuta(t); return {
      orden: i + 1, especialista: nombreEsp(t.esp), id: t.esp, prioridad: t.prio, alerta: t.alerta, porQue: porQue(t),
      minuta: { vengo: m.vengo, noto: m.noto, controlesAtrasados: m.controles, preguntar: m.pedir, contexto: m.contexto, llevar: m.llevar } }; }),
    hallazgos: hallazgos().map(h => ({
      ...(h.it ? { id: h.it.id } : {}), zona: h.zona || zonaDe[h.it?.id] || null, especialista: h.esp, tipo: h.tipo, alerta: !!h.alerta,
      texto: h.txt || (h.it.label + (h.tipo === "pregunta" ? (h.a.si ? " Sí." : " No.") : "")),
      ...(h.tipo === "sintoma" ? { intensidad: INT[h.a.int || 1], desde: h.a.desde || undefined, detalle: h.a.nota || undefined } : {}) })),
    respuestas: { items: items_, notasZona: Object.fromEntries(Object.entries(estado.notas).filter(([, v]) => v?.trim())) },
  };
}
const exportarTexto = () => JSON.stringify(exportar(), null, 2);

// Prompt para pegar en cualquier asistente: las instrucciones (docs/para-agentes.md) más el JSON.
const promptAgente = () => `${window.PROMPT_AGENTE.trim()}\n\n---\n\n## Datos del relevamiento (JSON)\n\n\`\`\`json\n${exportarTexto()}\n\`\`\`\n`;

// Carga un .json exportado: solo toma perfil y respuestas; turnos y hallazgos se recalculan.
function importar(d) {
  if (d?.formato !== FORMATO || !d.respuestas?.items) throw new Error("formato");
  const r = {};
  for (const [id, x] of Object.entries(d.respuestas.items))
    r[id] = Object.fromEntries(["v", "si", "int", "desde", "nota", "txt"].filter(k => x[k] !== undefined).map(k => [k, x[k]]));
  Object.assign(estado, { r, notas: { ...d.respuestas.notasZona }, datos: { ...d.perfil }, vistos: {}, ejemplo: false });
  armarPasos(); guardar(); ir(0);
}

// ---------- HTML de una minuta (panel y hoja impresa) ----------
const lis = xs => `<ul>${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
function minutaHTML(t, { respuestas = false } = {}) {
  const m = minuta(t);
  let h = `<p class="mi-vengo">${esc(m.vengo)}</p>`;
  if (m.noto.length) h += `<h4>Lo que noto</h4>${lis(m.noto)}${m.notoMas ? `<p class="mi-mas">y ${m.notoMas} más en la app</p>` : ""}`;
  if (m.controles.length) h += `<h4>Controles atrasados</h4>${lis(m.controles)}`;
  if (m.pedir.length) h += `<h4>Quiero pedir o preguntar</h4>${lis(m.pedir)}${m.pedirMas ? `<p class="mi-mas">y ${m.pedirMas} más en la app</p>` : ""}`;
  if (m.contexto.length) h += `<h4>Contexto</h4>${lis(m.contexto)}`;
  h += `<h4>Qué llevar</h4><p>${esc(m.llevar.join(", "))}.</p>`;
  if (respuestas) h += `<h4>Respuestas del médico</h4>${RESPUESTAS.map(r => `<div class="mi-linea">${esc(r)}:</div>`).join("")}`;
  return h;
}

const PRINT_CSS = `body{font:14px/1.5 "Segoe UI",system-ui,sans-serif;color:#111;background:#fff;margin:0}
.barra{padding:12px 24px;background:#eef2f6;border-bottom:1px solid #ccd}.barra button{font:inherit;padding:6px 14px;cursor:pointer}
.hoja{padding:28px 36px;page-break-after:always;max-width:760px;margin:0 auto}.hoja:last-child{page-break-after:auto}
h1{font-size:22px;margin:0 0 2px}.sub{color:#555;margin:0 0 14px;font-size:12px}h4{margin:14px 0 4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#2f6fb3}
ul{margin:0;padding-left:20px}li{margin:2px 0}.mi-vengo{font-size:16px;font-weight:600}.mi-mas{color:#666;font-size:12px;margin:2px 0}
.mi-linea{border-bottom:1px solid #999;margin-top:22px;padding-bottom:2px;color:#555}
.por{background:#f3f6fa;border-left:3px solid #2f6fb3;padding:6px 10px;font-size:12px;margin-bottom:10px}
@media print{.barra{display:none}.hoja{padding:0;max-width:none}}`;

function verMinutas() {
  const f = hoy();
  const hojas = turnos().map(t => `<section class="hoja"><h1>${esc(nombreEsp(t.esp))}</h1><p class="sub">Minuta para leer en la consulta · relevamiento del ${f} · turno: ____</p>${minutaHTML(t, { respuestas: true })}</section>`).join("");
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(`<!doctype html><html lang="es"><meta charset="utf-8"><title>Minutas ${f}</title><style>${PRINT_CSS}</style>
    <div class="barra"><button onclick="print()">Imprimir (una hoja por especialista)</button></div>${hojas}</html>`);
  w.document.close();
  return true;
}

// ---------- Acciones ----------
function descargar(nombre, texto, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre; a.click(); URL.revokeObjectURL(a.href);
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch {
    const ta = Object.assign(document.createElement("textarea"), { value: texto });
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy"); ta.remove(); return ok;
  }
}
const aviso = txt => { const o = $("ok"); if (o) o.textContent = txt; };

const PRIO_TXT = { pronto: "No esperar", alta: "Alta", media: "Media", baja: "Baja" };
function renderResumen() {
  const ts = turnos(), alertas = hallazgos().filter(h => h.alerta), nh = hallazgos().filter(h => h.tipo !== "contexto").length;
  let h = `<section class="cierre"><h2>Turnos y minutas</h2>
    <p class="sub">${ts.length ? "Esta es tu lista, en orden. Abrí cada turno para ver su minuta." : "Con lo que marcaste no hay turnos para sacar."}</p>
    <div class="cifras"><div><b>${ts.length}</b><span>turno${ts.length === 1 ? "" : "s"}</span></div>
      <div><b>${nh}</b><span>hallazgo${nh === 1 ? "" : "s"}</span></div>
      ${alertas.length ? `<div class="al"><b>${alertas.length}</b><span>señal${alertas.length === 1 ? "" : "es"} de alerta</span></div>` : ""}</div>
    <button class="btn pri" id="ver-min">Ver / imprimir minutas</button></section>`;
  if (alertas.length) h += `<div class="alerta" style="margin:0 0 16px">⚠ Marcaste ${alertas.map(a => esc(nombreSint(a.it).toLowerCase())).join("; ")}. Eso no espera al orden de la lista: consultá pronto.</div>`;
  h += `<details class="orden"><summary>Por qué este orden</summary><ol>
      <li>Clínico primero: pide los análisis y deriva al resto.</li>
      <li>Señales de alerta (no esperan).</li>
      <li>Después, lo más fuerte: molestias fuertes y controles de más de 2 años o nunca hechos.</li>
      <li>Al final, molestias leves y controles apenas vencidos.</li></ol></details>`;
  h += ts.map((t, i) => `<details class="turno ${t.prio}"><summary><span class="num">${i + 1}</span><span class="esp">${esc(nombreEsp(t.esp))}</span>
    <span class="prio">${PRIO_TXT[t.prio] || t.prio}</span><span class="nota">${esc(porQue(t))}</span></summary>
    <div class="mi">${minutaHTML(t)}</div>
    <button class="btn" data-copiar="${esc(t.esp)}">Copiar esta minuta</button></details>`).join("");
  h += `<div class="grupo"><h3>Guardar</h3><div class="acciones">
    <button class="btn" id="dl-md">Descargar .md</button>
    <button class="btn" id="cp-md">Copiar .md</button>
    <button class="btn" id="dl-json">Descargar .json</button>
    <button class="btn" id="up-json">Cargar .json</button></div></div>
    <div class="grupo"><h3>Con tu agente</h3><div class="acciones"><button class="btn" id="cp-prompt">Copiar prompt para tu agente</button></div></div>
    <div class="ok" id="ok" role="status"></div>
    <p class="aviso">Sirve para ordenarte y llegar con todo dicho; no reemplaza lo que decida el médico.
    El .json guarda tus respuestas y se puede volver a cargar. El prompt para tu agente incluye todas tus respuestas:
    pegalo solo en un asistente en el que confíes. Un agente puede conectar cosas que acá no, por ejemplo una medicación
    con un especialista; revisá lo que proponga con tu médico.</p>
    <p class="solo-movil"><button class="enlace" data-vaciar>Borrar todo y empezar de cero</button></p>`;
  return h;
}

function manejarClickResumen(e) {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "ver-min" && !verMinutas()) aviso("El navegador bloqueó la ventana: permitila e intentá de nuevo.");
  if (b.id === "dl-md") { descargar(`relevamiento-cuerpo-${hoy()}.md`, markdown(), "text/markdown"); aviso("Descargado."); }
  if (b.id === "cp-md") copiar(markdown()).then(ok => aviso(ok ? "Copiado." : "No pude copiar."));
  if (b.dataset.copiar) {
    const ts = turnos(), i = ts.findIndex(t => t.esp === b.dataset.copiar);
    copiar(minutaMd(ts[i], i, hoy())).then(ok => aviso(ok ? "Minuta copiada." : "No pude copiar."));
  }
  if (b.id === "dl-json") { descargar(`relevamiento-cuerpo-${hoy()}.json`, exportarTexto(), "application/json"); aviso("Descargado."); }
  if (b.id === "cp-prompt") copiar(promptAgente()).then(ok => aviso(ok ? "Prompt copiado: pegalo en tu asistente." : "No pude copiar."));
  if (b.id === "up-json") {
    const inp = Object.assign(document.createElement("input"), { type: "file", accept: ".json" });
    inp.onchange = async () => {
      try {
        importar(JSON.parse(await inp.files[0].text()));
      } catch { aviso("Ese archivo no es un .json de este relevamiento."); }
    };
    inp.click();
  }
}
