// Dueño: minutas. Hallazgos → turnos priorizados → minutas, vista final, impresión y exportación.
// Contrato con el resto:
//   - lee los globales `estado`, `ZONAS`, `ESP`, `RANGOS`, `PROMPT_AGENTE` y usa `$`, `esc`, `ir`, `guardar`,
//     `aplica`, `itemsVisibles`, `zonasVisibles`, `armarPasos`, `traducirTextos` de app.js y `tr`, `LANG`, `UI`, `fmtLista` de i18n.js
//     (todo texto que sale de acá, incluido el .md y las minutas, se escribe en el idioma activo).
//   - expone `hallazgos()` (cada ítem con `it` y `esp`), `conexionesActivas()`, `itemsExtra()`, `turnos()`,
//     `markdown()`, `exportar()`, `renderResumen()` y `manejarClickResumen(e)`.

// ---------- Hallazgos ----------
const rangoLabel = v => RANGOS.find(r => r.v === v)?.label || "";
const nombreEsp = k => ESP[k]?.nombre || k;
const INT = () => tr("int");
// minúscula inicial salvo siglas ("ECG ...") y el pronombre inglés "I"
const lc = s => (s[1] && s[1] === s[1].toLowerCase() && !/^I\b/.test(s) ? s[0].toLowerCase() : s[0]) + s.slice(1);
const nombreSint = it => it.preguntar.split(": ")[0].replace(/\.$/, "");

// Un hallazgo por respuesta que cuenta (null si no cuenta).
function hallazgoDe(it, a) {
  if (!a) return null;
  if (it.tipo === "control" && a.v != null && a.v > variante(it).cada)
    return { esp: it.esp, tipo: "control", it, a, peso: a.v >= 42 ? 2 : 1, txt: `${it.label}: ${lc(rangoLabel(a.v))}` };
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


// "Vengo por ..." en primera persona.
function motivo(t) {
  const nombres = t.hs.filter(h => h.tipo === "sintoma").sort((a, b) => b.peso - a.peso).map(h => lc(nombreSint(h.it)));
  const partes = [];
  if (t.esp === "clinico") partes.push(tr("vengoClinico"));
  partes.push(...nombres.slice(0, 3), ...(nombres.length > 3 ? [tr("vengoMas", nombres.length - 3)] : []));
  if (t.hs.some(h => h.tipo === "nota")) partes.push(tr("vengoNotas"));
  if (t.hs.some(h => h.tipo === "control") && t.esp !== "clinico") partes.push(tr("vengoControl"));
  return tr("vengoPor", partes.length ? fmtLista(partes) : tr("vengoNada"));
}

// Por qué está en ese lugar de la lista (visible en la app y en el .md).
function porQue(t) {
  if (t.esp === "clinico" && !t.alerta && !t.hs.length) return tr("pqPrimero");
  const p = [];
  const al = t.hs.filter(h => h.alerta).map(h => lc(nombreSint(h.it)));
  if (al.length) p.push(tr("pqAlerta", al.join(", ")));
  const fuertes = t.hs.filter(h => h.tipo === "sintoma" && !h.alerta && h.a.int === 3).map(h => lc(nombreSint(h.it)));
  if (fuertes.length) p.push(tr("pqFuerte", fuertes.join(", ")));
  const viejos = t.hs.filter(h => h.tipo === "control" && h.peso >= 2).length;
  if (viejos) p.push(tr("pqViejos", viejos));
  const venc = t.hs.filter(h => h.tipo === "control" && h.peso < 2).length;
  if (venc) p.push(tr("pqVencidos", venc));
  const resto = t.hs.filter(h => (h.tipo === "sintoma" && !h.alerta && h.a.int !== 3) || h.tipo === "nota" || h.tipo === "pregunta").length;
  if (resto) p.push(tr("pqTemas", resto));
  const s = p.join("; ") || tr("pqPuntual");
  return (t.esp === "clinico" ? tr("pqPrimero") + " " : "") + s[0].toUpperCase() + s.slice(1) + ".";
}

// ---------- Contenido de una minuta ----------
const ORDEN_DATOS = Object.keys(UI.es.datosLabel);
const etiquetaDato = k => tr("datosLabel")[k] || (k[0].toUpperCase() + k.slice(1).replace(/([A-Z])/g, " $1").toLowerCase());
const orden = k => { const i = ORDEN_DATOS.indexOf(k); return i < 0 ? 99 : i; };
// [clave, etiqueta, valor] de lo que la persona cargó en su perfil, en el idioma activo.
function datosPares() {
  return Object.entries(estado.datos || {}).filter(([, v]) => v != null && typeof v !== "object" && String(v).trim())
    .sort(([a], [b]) => orden(a) - orden(b))
    .map(([k, v]) => [k, etiquetaDato(k), (k === "sexo" ? tr("sexoTxt")[v] || v : String(v).trim()) + (k === "edad" && /^\d+$/.test(String(v).trim()) ? tr("anios") : "")]);
}
const datosTexto = () => datosPares().map(([, k, v]) => `${k}: ${v}`);

const MAX_NOTO = 6, MAX_PEDIR = 8;
// `completo`: sin recorte. Hoja impresa, .md y .json van completos (papel y agentes no pueden "ver más en la app"); solo la pantalla corta.
function minuta(t, completo = false) {
  const maxNoto = completo ? Infinity : MAX_NOTO, maxPedir = completo ? Infinity : MAX_PEDIR;
  const sint = t.hs.filter(h => h.tipo === "sintoma").sort((a, b) => b.peso - a.peso);
  const noto = sint.map(h => {
    const det = [INT()[h.a.int || 1], h.a.desde?.trim() && tr("desdeDe", h.a.desde.trim())].filter(Boolean).join(", ");
    return `${nombreSint(h.it)} (${det})${h.a.nota?.trim() ? ` — ${h.a.nota.trim()}` : ""}`;
  });
  for (const h of t.hs.filter(h => h.tipo === "nota")) noto.push(h.txt);
  const pedir = [...new Set([
    ...t.hs.filter(h => h.tipo === "control" || h.tipo === "pregunta").map(h => variante(h.it).preguntar),
    ...sint.map(h => h.it.preguntar).filter(p => p.includes(": ")),
  ])];
  const llevar = [...tr("llevarBase")];
  if (tr("llevar")[t.esp]) llevar.push(tr("llevar")[t.esp]);
  else if (estado.datos?.medicacion?.trim()) llevar.push(tr("llevarMedicacion"));
  return {
    esp: t.esp, nombre: nombreEsp(t.esp), vengo: motivo(t), porQue: porQue(t),
    noto: noto.slice(0, maxNoto), notoMas: Math.max(0, noto.length - maxNoto),
    controles: t.hs.filter(h => h.tipo === "control").map(h => h.txt),
    pedir: pedir.slice(0, maxPedir), pedirMas: Math.max(0, pedir.length - maxPedir),
    contexto: [...datosTexto(), ...t.hs.filter(h => h.tipo === "contexto").map(h => `${tr("habitos")}: ${h.txt}`)],
    llevar,
  };
}

// ---------- Markdown ----------
function hoy() { return new Date().toLocaleDateString("sv-SE"); }

function minutaMd(t, i, f) {
  const m = minuta(t, true), L = [];
  L.push(`### ${i + 1}. ${m.nombre}`, "", tr("mdMinutaIntro", f), "", `**${m.vengo}**`, "");
  if (m.noto.length) L.push(`**${tr("mdNoto")}:**`, ...m.noto.map(x => `- ${x}`), ...(m.notoMas ? [`- (${tr("mdMas", m.notoMas)})`] : []), "");
  if (m.controles.length) L.push(`**${tr("mdControles")}:**`, ...m.controles.map(x => `- ${x}`), "");
  if (m.pedir.length) L.push(`**${tr("mdPedir")}:**`, ...m.pedir.map(x => `- ${x}`), ...(m.pedirMas ? [`- (${tr("mdMas", m.pedirMas)})`] : []), "");
  if (m.contexto.length) L.push(`**${tr("mdContexto")}:**`, ...m.contexto.map(x => `- ${x}`), "");
  L.push(`**${tr("mdLlevar")}:** ${m.llevar.join(", ")}.`, "", `**${tr("mdRespuestas")}:**`, ...tr("respuestasMed").map(r => `- ${r}: `), "");
  return L.join("\n");
}

function markdown() {
  const ts = turnos(), f = hoy(), datos = datosTexto();
  const L = ["---", `title: "${tr("mdTitulo", f)}"`, `date: ${f}`, `tags: ${tr("mdTags")}`, `lang: ${LANG}`, "---", "",
    `# ${tr("mdH1", f)}`, "", tr("mdIntro"), ""];
  if (datos.length) L.push(`## ${tr("mdDatos")}`, "", ...datos.map(x => `- ${x}`), "");
  L.push(`## ${tr("mdTurnos")}`, "");
  ts.forEach(t => L.push(`- [ ] ${tr("mdSacar")}: ${nombreEsp(t.esp)} — ${tr("mdPrio")[t.prio]}. ${porQue(t)}`));
  const alertas = hallazgos().filter(h => h.alerta);
  if (alertas.length) L.push("", `> **${tr("mdAlerta")}** ` + alertas.map(h => lc(nombreSint(h.it))).join("; ") +
    `. ${tr("mdAlerta2")}`);
  L.push("", `## ${tr("mdMinutas")}`, "", tr("mdCadaSeccion"), "");
  ts.forEach((t, i) => L.push(minutaMd(t, i, f)));
  return L.join("\n");
}

// ---------- Export JSON (formato documentado en docs/formato-export.md) ----------
const FORMATO = "relevamiento-cuerpo", VERSION = 1;
const RESP = a => a.v !== undefined ? rangoLabel(a.v) : a.si !== undefined ? tr(a.si ? "si" : "no") : a.txt;
// `intensidad` es un valor fijo del formato (leve | moderado | fuerte): no se traduce, lo lee otra herramienta.
const INT_JSON = UI.es.int;
function exportar() {
  const f = hoy(), items = [...zonasVisibles().flatMap(z => itemsVisibles(z).map(it => [it, z.id])), ...itemsExtra().map(it => [it, "preguntas-extra"])];
  const zonaDe = Object.fromEntries(items.map(([it, z]) => [it.id, z]));
  const items_ = {};
  for (const [it, z] of items) {
    const a = estado.r[it.id]; if (!a || !respondido(it, a)) continue;
    items_[it.id] = { zona: z, pregunta: it.label, respuesta: RESP(a), ...Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined && v !== "")) };
  }
  return {
    formato: FORMATO, version: VERSION, fecha: f, idioma: LANG,
    perfil: Object.fromEntries(Object.entries(estado.datos).filter(([, v]) => String(v ?? "").trim())),
    turnos: turnos().map((t, i) => { const m = minuta(t, true); return {
      orden: i + 1, especialista: nombreEsp(t.esp), id: t.esp, prioridad: t.prio, alerta: t.alerta, porQue: porQue(t),
      minuta: { vengo: m.vengo, noto: m.noto, controlesAtrasados: m.controles, preguntar: m.pedir, contexto: m.contexto, llevar: m.llevar } }; }),
    hallazgos: hallazgos().map(h => ({
      ...(h.it ? { id: h.it.id } : {}), zona: h.zona || zonaDe[h.it?.id] || null, especialista: h.esp, tipo: h.tipo, alerta: !!h.alerta,
      texto: h.txt || (h.it.label + (h.tipo === "pregunta" ? ` ${tr(h.a.si ? "si" : "no")}.` : "")),
      ...(h.tipo === "sintoma" ? { intensidad: INT_JSON[h.a.int || 1], desde: h.a.desde || undefined, detalle: h.a.nota || undefined } : {}) })),
    respuestas: { items: items_, notasZona: Object.fromEntries(Object.entries(estado.notas).filter(([, v]) => v?.trim())) },
  };
}
const exportarTexto = () => JSON.stringify(exportar(), null, 2);

// Prompt para pegar en cualquier asistente: las instrucciones (docs/para-agentes.md) más el JSON.
const promptAgente = () => `${window.PROMPT_AGENTE[LANG].trim()}\n\n---\n\n## ${tr("promptDatos")}\n\n\`\`\`json\n${exportarTexto()}\n\`\`\`\n`;

// Carga un .json exportado: solo toma perfil y respuestas; turnos y hallazgos se recalculan.
function importar(d) {
  if (d?.formato !== FORMATO || !d.respuestas?.items) throw new Error("formato");
  const r = {};
  for (const [id, x] of Object.entries(d.respuestas.items))
    r[id] = Object.fromEntries(["v", "si", "int", "desde", "nota", "txt"].filter(k => x[k] !== undefined).map(k => [k, x[k]]));
  Object.assign(estado, { r: migrarIds(r), notas: { ...d.respuestas.notasZona }, datos: { ...d.perfil }, vistos: {}, ejemplo: false });
  traducirTextos(); armarPasos(); guardar(); ir(0);
}

// ---------- HTML de una minuta (panel y hoja impresa) ----------
const lis = (xs, cls = "") => `<ul${cls ? ` class="${cls}"` : ""}>${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
// imprimir: hoja A4 (preguntas con casilla para tildar, datos de la persona van aparte en el encabezado).
function minutaHTML(t, { respuestas = false, imprimir = false } = {}) {
  const m = minuta(t, imprimir);
  const contexto = imprimir ? m.contexto.slice(datosTexto().length) : m.contexto;
  let h = `<p class="mi-vengo">${esc(m.vengo)}</p>`;
  if (m.noto.length) h += `<h4>${tr("mdNoto")}</h4>${lis(m.noto)}${m.notoMas ? `<p class="mi-mas">${tr("mdMasApp", m.notoMas)}</p>` : ""}`;
  if (m.controles.length) h += `<h4>${tr("mdControles")}</h4>${lis(m.controles)}`;
  if (m.pedir.length) h += `<h4>${tr("mdPedir")}</h4>${lis(m.pedir, imprimir ? "chk" : "")}${m.pedirMas ? `<p class="mi-mas">${tr("mdMasApp", m.pedirMas)}</p>` : ""}`;
  if (contexto.length) h += `<h4>${imprimir ? tr("habitos") : tr("mdContexto")}</h4>${lis(imprimir ? contexto.map(x => x.slice(tr("habitos").length + 2)) : contexto)}`;
  h += `<h4>${tr("mdLlevar")}</h4><p>${esc(m.llevar.join(", "))}.</p>`;
  if (respuestas) h += `<div class="resp"><h4>${tr("mdRespuestas")}</h4>${tr("respuestasMed").map(r => `<div class="mi-linea">${esc(r)}</div>`).join("")}
    <p class="cierre-hoja">${tr("turnoLinea")}</p></div>`;
  return h;
}

// Hoja A4 pensada para llevar en papel o guardar como PDF. En pantalla se ve la hoja sobre fondo gris.
const PRINT_CSS = () => `@page{size:A4;margin:14mm 15mm 16mm;
  @bottom-left{content:"${tr("pie")}";font:8pt "Segoe UI",Arial,sans-serif;color:#7a8594}
  @bottom-right{content:"${tr("pagina")}" counter(page) "${tr("de")}" counter(pages);font:8pt "Segoe UI",Arial,sans-serif;color:#7a8594}}
*{box-sizing:border-box}
body{font:10pt/1.45 "Segoe UI","Helvetica Neue",Arial,sans-serif;color:#14202b;background:#e6eaef;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.barra{position:sticky;top:0;z-index:2;display:flex;gap:14px;align-items:center;padding:10px 24px;background:#14202b;color:#cdd6df;font-size:13px}
.barra button{font:inherit;font-weight:600;padding:7px 16px;border:0;border-radius:6px;background:#7cc4f2;color:#07131d;cursor:pointer}
.hoja{width:210mm;min-height:297mm;margin:16px auto;padding:14mm 15mm 16mm;background:#fff;box-shadow:0 2px 14px rgba(20,32,43,.18)}
.cab{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #1f4e79;padding-bottom:6px;margin-bottom:14px;font-size:9pt;color:#5b6775}
.marca{font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#1f4e79}
.tit{display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px}
.tit .nro{flex-basis:100%;font-size:9pt;letter-spacing:.1em;text-transform:uppercase;color:#5b6775}
h1{font-size:21pt;line-height:1.15;margin:0;font-weight:600;letter-spacing:-.01em}
.prio{font-size:8pt;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border:1.5px solid currentColor;border-radius:99px;padding:1px 10px;color:#1f4e79}
.prio.pronto{color:#b3392a}.prio.alta{color:#a86a00}.prio.baja{color:#2c7a58}
.por{margin:8px 0 0;font-size:9.5pt;color:#44505e}
.paciente{margin:12px 0 2px;padding:8px 14px;background:#f2f6fa;border:1px solid #d5dee8;border-radius:6px;break-inside:avoid}
.paciente h4{margin:0 0 6px}
.paciente dl{display:grid;grid-template-columns:max-content 1fr;gap:1px 18px;margin:0;font-size:9pt;line-height:1.4}
.paciente dt{color:#5b6775}.paciente dd{margin:0;font-weight:600}
h4{margin:16px 0 5px;font-size:8.5pt;letter-spacing:.1em;text-transform:uppercase;color:#1f4e79;font-weight:700;break-after:avoid}
ul{margin:0;padding-left:18px}li{margin:2px 0}
ul.chk{list-style:none;padding:0}ul.chk li{position:relative;padding-left:22px;margin:4px 0}
ul.chk li::before{content:"";position:absolute;left:2px;top:.28em;width:10px;height:10px;border:1.4px solid #5b6775;border-radius:2px}
.mi-vengo{font-size:13pt;font-weight:600;line-height:1.4;margin:14px 0 0}.mi-mas{color:#6b7683;font-size:9pt;margin:2px 0}
p{margin:2px 0}
.resp{break-inside:avoid}.mi-linea{height:12mm;border-bottom:1px solid #9aa5b1;margin-top:3px;font-size:9pt;color:#5b6775}
.cierre-hoja{margin-top:12px;font-size:9.5pt;color:#44505e;border-top:1px dashed #9aa5b1;padding-top:8px}
@media screen and (max-width:230mm){.hoja{width:auto;min-height:0;margin:10px;padding:16px 14px}.paciente dl{grid-template-columns:1fr}}
@media print{body{background:#fff}.barra{display:none}.hoja{width:auto;min-height:0;margin:0;padding:0;box-shadow:none;break-after:page}.hoja:last-child{break-after:auto}}`;

const fechaLarga = () => new Date().toLocaleDateString(tr("locale"), { day: "numeric", month: "long", year: "numeric" });
function datosPaciente() {
  const P = datosPares();
  if (!P.length) return "";
  const g = Object.fromEntries(P.map(([k, , v]) => [k, v])), sx = [g.sexo, g.edad].filter(Boolean).join(", ");
  const filas = [...(sx ? [[tr("persona"), sx]] : []), ...P.filter(([k]) => !["sexo", "edad"].includes(k)).map(([, l, v]) => [l, v])];
  return `<div class="paciente"><h4>${tr("mdDatos")}</h4><dl>${filas.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl></div>`;
}

function verMinutas() {
  const f = hoy(), ts = turnos(), datos = datosPaciente(), fl = fechaLarga();
  const hojas = ts.map((t, i) => `<section class="hoja"><header class="cab"><span class="marca">${tr("app")}</span><span>${fl}</span></header>
    <div class="tit"><div class="nro">${tr("minutaNro", i + 1, ts.length)}</div><h1>${esc(nombreEsp(t.esp))}</h1><span class="prio ${t.prio}">${PRIO_TXT()[t.prio] || t.prio}</span></div>
    <p class="por">${esc(porQue(t))}</p>${datos}${minutaHTML(t, { respuestas: true, imprimir: true })}</section>`).join("");
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(`<!doctype html><html lang="${LANG}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${tr("tituloImp", f)}</title><style>${PRINT_CSS()}</style>
    <div class="barra"><button onclick="print()">${tr("imprimir")}</button><span>${tr("hojas", ts.length)}</span></div>${hojas}</html>`);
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

const PRIO_TXT = () => tr("prio");
function renderResumen() {
  const ts = turnos(), alertas = hallazgos().filter(h => h.alerta), nh = hallazgos().filter(h => h.tipo !== "contexto").length;
  let h = `<section class="cierre"><h2>${tr("resTitulo")}</h2>
    <p class="sub">${tr(ts.length ? "resLista" : "resVacio")}</p>
    <div class="cifras"><div><b>${ts.length}</b><span>${tr("cTurno", ts.length)}</span></div>
      <div><b>${nh}</b><span>${tr("cHallazgo", nh)}</span></div>
      ${alertas.length ? `<div class="al"><b>${alertas.length}</b><span>${tr("cAlerta", alertas.length)}</span></div>` : ""}</div>
    <button class="btn pri" id="ver-min">${tr("verMin")}</button></section>`;
  if (alertas.length) h += `<div class="alerta" style="margin:0 0 16px">${tr("resAlerta", alertas.map(a => esc(lc(nombreSint(a.it)))).join("; "))}</div>`;
  h += `<details class="orden"><summary>${tr("ordenSum")}</summary><ol>
      <li>${tr("orden1")}</li><li>${tr("orden2")}</li><li>${tr("orden3")}</li><li>${tr("orden4")}</li></ol></details>`;
  h += ts.map((t, i) => `<details class="turno ${t.prio}"><summary><span class="num">${i + 1}</span><span class="esp">${esc(nombreEsp(t.esp))}</span>
    <span class="prio">${PRIO_TXT()[t.prio] || t.prio}</span><span class="nota">${esc(porQue(t))}</span></summary>
    <div class="mi">${minutaHTML(t)}</div>
    <button class="btn" data-copiar="${esc(t.esp)}">${tr("copiarMin")}</button></details>`).join("");
  h += `<div class="grupo"><h3>${tr("guardar")}</h3><div class="acciones">
    <button class="btn" id="dl-md">${tr("dlMd")}</button>
    <button class="btn" id="cp-md">${tr("cpMd")}</button>
    <button class="btn" id="dl-json">${tr("dlJson")}</button>
    <button class="btn" id="up-json">${tr("upJson")}</button></div></div>
    <div class="grupo"><h3>${tr("conAgente")}</h3><div class="acciones"><button class="btn" id="cp-prompt">${tr("cpPrompt")}</button></div></div>
    <div class="ok" id="ok" role="status"></div>
    <p class="aviso">${tr("avisoLargo")}</p>
    <p class="solo-movil"><button class="enlace" data-vaciar>${tr("reiniciar")}</button></p>`;
  return h;
}

function manejarClickResumen(e) {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "ver-min" && !verMinutas()) aviso(tr("errPopup"));
  if (b.id === "dl-md") { descargar(`relevamiento-cuerpo-${hoy()}.md`, markdown(), "text/markdown"); aviso(tr("okDescargado")); }
  if (b.id === "cp-md") copiar(markdown()).then(ok => aviso(tr(ok ? "okCopiado" : "okNoCopio")));
  if (b.dataset.copiar) {
    const ts = turnos(), i = ts.findIndex(t => t.esp === b.dataset.copiar);
    copiar(minutaMd(ts[i], i, hoy())).then(ok => aviso(tr(ok ? "okMinuta" : "okNoCopio")));
  }
  if (b.id === "dl-json") { descargar(`relevamiento-cuerpo-${hoy()}.json`, exportarTexto(), "application/json"); aviso(tr("okDescargado")); }
  if (b.id === "cp-prompt") copiar(promptAgente()).then(ok => aviso(tr(ok ? "okPrompt" : "okNoCopio")));
  if (b.id === "up-json") {
    const inp = Object.assign(document.createElement("input"), { type: "file", accept: ".json" });
    inp.onchange = async () => {
      try {
        importar(JSON.parse(await inp.files[0].text()));
      } catch { aviso(tr("errJson")); }
    };
    inp.click();
  }
}
