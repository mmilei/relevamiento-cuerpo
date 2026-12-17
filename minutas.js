// Dueño: minutas. Hallazgos → turnos priorizados → minutas, vista final y exportación.
// Contrato con el resto:
//   - lee los globales `estado`, `ZONAS`, `ESP`, `RANGOS` y usa `$`, `esc`, `ir`, `guardar` de app.js.
//   - expone `hallazgos()`, `turnos()`, `markdown()`, `renderResumen()` (HTML del paso final)
//     y `manejarClickResumen(e)` (clics dentro del panel en el paso final).
// ---------- Hallazgos ----------
const rangoLabel = v => RANGOS.find(r => r.v === v)?.label;
function hallazgos() {
  const out = [];
  for (const z of ZONAS) {
    for (const it of z.items) {
      const a = estado.r[it.id]; if (!a) continue;
      if (it.tipo === "control" && a.v != null && a.v > it.cada)
        out.push({ esp: it.esp, tipo: "control", it, peso: a.v >= 42 ? 2 : 1, txt: `${it.label}: ${rangoLabel(a.v).toLowerCase()}` });
      if (it.tipo === "sintoma" && a.si)
        out.push({ esp: it.esp, tipo: "sintoma", it, a, peso: (a.int || 1) + (it.alerta ? 2 : 0), alerta: it.alerta });
      if (it.tipo === "pregunta" && a.si != null && (a.si !== !!it.invertida))
        out.push({ esp: it.esp, tipo: "pregunta", it, peso: 1 });
      if (it.tipo === "nota" && a.txt?.trim())
        out.push({ esp: it.esp, tipo: "contexto", it, txt: a.txt.trim(), peso: 0 });
    }
    const nz = estado.notas[z.id]?.trim();
    if (nz) out.push({ esp: z.items[0].esp, tipo: "nota", txt: `${z.nombre}: ${nz}`, peso: 1 });
  }
  return out;
}
const INT = ["", "leve", "moderado", "fuerte"];
function turnos() {
  const hs = hallazgos(), por = {};
  for (const h of hs) (por[h.esp] ||= []).push(h);
  por.clinico ||= [];
  const lista = Object.entries(por).map(([esp, hs]) => {
    const max = Math.max(0, ...hs.map(h => h.peso));
    const prio = esp === "clinico" || max >= 3 ? "alta" : max === 2 ? "media" : "baja";
    return { esp, hs, max, prio };
  }).filter(t => t.esp === "clinico" || t.hs.some(h => h.peso > 0));
  lista.sort((a, b) => (b.esp === "clinico") - (a.esp === "clinico") || b.max - a.max || b.hs.length - a.hs.length);
  return lista;
}
function motivo(t) {
  const sint = t.hs.filter(h => h.tipo === "sintoma" || h.tipo === "nota").length;
  const ctrl = t.hs.some(h => h.tipo === "control");
  const partes = [];
  if (t.esp === "clinico") partes.push("control general después de más de 2 años sin médico");
  else if (ctrl) partes.push("control atrasado");
  if (sint) partes.push(`${sint} molestia${sint > 1 ? "s" : ""} para revisar`);
  if (!partes.length) partes.push("consulta puntual");
  return partes.join(" + ");
}

// ---------- Markdown para el vault ----------
function hoy() { return new Date().toLocaleDateString("sv-SE"); }
function markdown() {
  const ts = turnos(), d = estado.datos, f = hoy();
  const L = [];
  L.push("---", "type: reference", `title: "Relevamiento del cuerpo ${f}"`, `created: ${f}`, `updated: ${f}`,
    "tags:", "  - reference", "  - salud", "  - turnos-medicos", "related:", '  - "[[Salud]]"', "---", "",
    `# Relevamiento del cuerpo — ${f}`, "",
    "Hecho con la app `workspace/relevamiento-cuerpo/`. Ordena turnos; no reemplaza la consulta.", "",
    "## Turnos a sacar, en orden", "");
  ts.forEach((t, i) => L.push(`${i + 1}. **${ESP[t.esp].nombre}** — prioridad ${t.prio} — ${motivo(t)}`));
  const alertas = hallazgos().filter(h => h.alerta);
  if (alertas.length) {
    L.push("", "> [!warning] No esperar al orden de la lista",
      "> " + alertas.map(h => h.it.preguntar.replace(/[.:].*$/, "").toLowerCase()).join("; ") + ". Si es fuerte o empezó hace poco, consultar pronto sin esperar el orden.");
  }
  L.push("", "## Minutas", "", "Para leerle al médico en la consulta.", "");
  ts.forEach((t, i) => {
    L.push(`### ${i + 1}. ${ESP[t.esp].nombre}`, "", `**Vengo por:** ${motivo(t)}.`, "");
    const sint = t.hs.filter(h => h.tipo === "sintoma");
    if (sint.length) {
      L.push("**Lo que noto:**");
      for (const h of sint) {
        const det = [INT[h.a.int || 1], h.a.desde && `desde ${h.a.desde}`].filter(Boolean).join(", ");
        L.push(`- ${h.it.preguntar.split(": ")[0].replace(/\.$/, "")} (${det})${h.a.nota ? `. ${h.a.nota}` : ""}`);
      }
      L.push("");
    }
    const notas = t.hs.filter(h => h.tipo === "nota");
    if (notas.length) { L.push("**Otras cosas que anoté:**", ...notas.map(h => `- ${h.txt}`), ""); }
    const ctrl = t.hs.filter(h => h.tipo === "control");
    if (ctrl.length) { L.push("**Controles atrasados:**", ...ctrl.map(h => `- ${h.txt}`), ""); }
    const pedir = [...t.hs.filter(h => h.tipo === "control" || h.tipo === "pregunta").map(h => h.it.preguntar),
      ...sint.map(h => h.it.preguntar).filter(q => q.includes(": "))];
    if (pedir.length) { L.push("**Quiero pedir o preguntar:**", ...[...new Set(pedir)].map(p => `- ${p}`), ""); }
    const ctx = [
      d.medicacion && `Medicación actual: ${d.medicacion}`,
      d.alergias && `Alergias a medicamentos: ${d.alergias}`,
      d.antecedentes && `Operaciones o enfermedades previas: ${d.antecedentes}`,
      d.familia && `Antecedentes familiares: ${d.familia}`,
      ...t.hs.filter(h => h.tipo === "contexto").map(h => `Hábitos: ${h.txt}`),
    ].filter(Boolean);
    if (ctx.length) { L.push("**Contexto:**", ...ctx.map(c => `- ${c}`), ""); }
  });
  return L.join("\n");
}
function descargar(nombre, texto, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre; a.click(); URL.revokeObjectURL(a.href);
}


function renderResumen() {
  let h;
  const ts = turnos();
  const alertas = hallazgos().filter(h => h.alerta);
  h = `<h2>Turnos a sacar</h2><p class="sub">En este orden. El clínico va primero siempre: pide los análisis y deriva al resto.</p>`;
  if (alertas.length) h += `<div class="item"><div class="alerta">⚠ Marcaste ${alertas.map(a => esc(a.it.label.toLowerCase())).join("; ")}. Eso no espera al orden de la lista: consultá pronto.</div></div>`;
  h += ts.map((t, i) => `<div class="turno"><div class="cab"><span class="num">${i + 1}</span><span class="esp">${esc(ESP[t.esp].nombre)}</span>
    <span class="prio ${t.prio}">${t.prio}</span></div>
    <div class="nota">${esc(motivo(t))}</div>
    <ul>${t.hs.filter(x => x.tipo !== "contexto").map(x => `<li>${esc(x.txt || x.it.label)}${x.a ? ` · ${INT[x.a.int || 1]}` : ""}</li>`).join("")}</ul></div>`).join("");
  h += `<div class="acciones">
    <button class="btn pri" id="dl-md">Descargar .md para el vault</button>
    <button class="btn" id="cp-md">Copiar minutas</button>
    <button class="btn" id="dl-json">Respaldo .json</button>
    <button class="btn" id="up-json">Cargar respaldo</button></div>
    <div class="ok" id="ok"></div>
    <p class="aviso">Sirve para ordenarte y llegar con todo dicho; no reemplaza lo que decida el médico.
    Pasame el .md y lo archivo en brain/ con las tareas de cada turno.</p>`;
  return h;
}

function manejarClickResumen(e) {
  if (e.target.id === "dl-md") { descargar(`relevamiento-cuerpo-${hoy()}.md`, markdown(), "text/markdown"); $("ok").textContent = "Descargado."; }
  if (e.target.id === "cp-md") navigator.clipboard.writeText(markdown()).then(() => $("ok").textContent = "Copiado.");
  if (e.target.id === "dl-json") descargar(`relevamiento-cuerpo-${hoy()}.json`, JSON.stringify(estado, null, 2), "application/json");
  if (e.target.id === "up-json") {
    const inp = Object.assign(document.createElement("input"), { type: "file", accept: ".json" });
    inp.onchange = async () => { Object.assign(estado, JSON.parse(await inp.files[0].text())); guardar(); ir(estado.paso); };
    inp.click();
  }
}
