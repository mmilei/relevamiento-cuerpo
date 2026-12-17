// Dueño: UX. Estado, navegación, lista de zonas, preguntas por zona, eventos.
// Contrato con el resto:
//   - define los globales `estado`, `PASOS`, `guardar`, `ir`, `$`, `esc`, que usa minutas.js.
//   - llama a `pintarZona` (escena.js), `renderResumen` / `manejarClickResumen` / `hallazgos` (minutas.js).
const ZONAS = window.ZONAS, ESP = window.ESPECIALISTAS; // RANGOS ya es global (data.js)
const KEY = "relevamiento-cuerpo-v1";

// ---------- Estado ----------
const estado = Object.assign({ paso: 0, r: {}, notas: {}, datos: {}, vistos: {} },
  JSON.parse(localStorage.getItem(KEY) || "{}"));
const guardar = () => localStorage.setItem(KEY, JSON.stringify(estado));
const PASOS = [{ id: "datos", nombre: "Antes de arrancar" }, ...ZONAS, { id: "resumen", nombre: "Turnos y minutas" }];

// ---------- UI ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- Progreso ----------
const respondido = (it, a = estado.r[it.id] || {}) =>
  it.tipo === "control" ? a.v !== undefined : it.tipo === "nota" ? !!a.txt?.trim() : a.si !== undefined;
const preguntables = z => z.items.filter(it => it.tipo !== "nota");
function progresoZona(z) {
  const its = preguntables(z), n = its.filter(it => respondido(it)).length;
  const extra = z.items.some(it => it.tipo === "nota" && respondido(it)) || !!estado.notas[z.id]?.trim();
  return { n, t: its.length, completa: n === its.length, parcial: n > 0 || extra };
}
const pendientes = () => PASOS.map((p, i) => ({ p, i })).filter(({ p }) => {
  const z = ZONAS.find(z => z.id === p.id); return z && !progresoZona(z).completa;
});

function listaZonas() {
  const hs = hallazgos();
  const datosOk = Object.values(estado.datos).some(v => String(v ?? "").trim());
  $("lista").innerHTML = PASOS.map((p, i) => {
    const z = ZONAS.find(z => z.id === p.id);
    const pr = z && progresoZona(z);
    const hecho = pr ? pr.completa : p.id === "datos" ? datosOk : false;
    const parcial = pr && !pr.completa && pr.parcial;
    const cls = [i === estado.paso && "activa", hecho && "completa", parcial && "parcial",
      z && hs.some(h => z.items.includes(h.it) || h.txt?.startsWith(z.nombre + ":")) && "hallazgo"].filter(Boolean).join(" ");
    return `<button class="${cls}" data-i="${i}"><span class="dot"></span><span class="nm">${esc(p.nombre)}</span>${pr && pr.n ? `<span class="cnt">${pr.n}/${pr.t}</span>` : ""}</button>`;
  }).join("");
  const zs = ZONAS.map(progresoZona), hechas = zs.filter(p => p.completa).length;
  $("barra").style.width = Math.round(100 * hechas / ZONAS.length) + "%";
  $("avance-txt").textContent = `${hechas} de ${ZONAS.length} zonas completas`;
  const pe = pendientes();
  $("pend").textContent = pe.length ? `Ir a lo pendiente (${pe.length})` : "Todo respondido → ver resumen";
}
$("lista").addEventListener("click", e => { const b = e.target.closest("button"); if (b) ir(+b.dataset.i); });

function irAPendiente() {
  const pe = pendientes();
  ir(pe.length ? (pe.find(x => x.i > estado.paso) || pe[0]).i : PASOS.length - 1);
}
$("pend").onclick = irAPendiente;
$("reset").onclick = () => {
  if (!confirm("¿Borrar todas tus respuestas y empezar de cero? Esto no se puede deshacer.")) return;
  Object.assign(estado, { paso: 0, r: {}, notas: {}, datos: {}, vistos: {} });
  guardar(); ir(0);
};

// "Nada en esta zona": No a todo lo que falta; si no quedan controles, avanza.
function nadaEnZona() {
  const z = ZONAS[ZONAS.findIndex(z => z.id === PASOS[estado.paso].id)]; if (!z) return;
  for (const it of z.items)
    if ((it.tipo === "sintoma" || it.tipo === "pregunta") && !respondido(it)) (estado.r[it.id] ||= {}).si = false;
  guardar();
  if (progresoZona(z).completa) ir(estado.paso + 1);
  else { render(); document.querySelector(".item.falta")?.scrollIntoView({ block: "center", behavior: "smooth" }); }
}

function chips(nombre, opciones, actual) {
  return `<div class="chips" data-k="${nombre}">` + opciones.map(([v, l]) =>
    `<button data-v="${esc(v)}" class="${String(actual) === String(v) ? "on" : ""}">${esc(l)}</button>`).join("") + "</div>";
}

function itemHTML(it) {
  const a = estado.r[it.id] || {};
  const falta = it.tipo !== "nota" && !respondido(it, a);
  let h = `<div class="item${falta ? " falta" : " resp"}" data-id="${it.id}"><div class="lbl">${esc(it.label)}`;
  if (it.tipo === "control" && a.v > it.cada) h += `<span class="badge">atrasado</span>`;
  h += `</div>`;
  if (it.help) h += `<div class="help">${esc(it.help)}</div>`;
  if (it.porQue || it.fuente) h += `<details class="porque"><summary>¿por qué?</summary>${it.porQue ? `<div>${esc(it.porQue)}</div>` : ""}${it.fuente ? `<div class="fuente">${esc(it.fuente)}</div>` : ""}</details>`;
  if (it.tipo === "control") {
    h += chips("v", RANGOS.map(r => [r.v, r.label]), a.v);
    h += `<div class="help" style="margin:8px 0 0">Recomendado: cada ${it.cada >= 24 ? it.cada / 12 + " años" : it.cada + " meses"}.</div>`;
  } else if (it.tipo === "sintoma" || it.tipo === "pregunta") {
    h += chips("si", [[false, "No"], [true, "Sí"]], a.si);
    if (it.tipo === "sintoma" && a.si) {
      h += `<div class="detalle">${chips("int", [[1, "Leve"], [2, "Moderado"], [3, "Fuerte"]], a.int)}
        <input type="text" data-k="desde" placeholder="¿Desde cuándo? (ej. hace 6 meses)" value="${esc(a.desde)}">
        <input type="text" data-k="nota" placeholder="Detalle: cuándo aparece, qué lo empeora..." value="${esc(a.nota)}"></div>`;
      if (it.alerta) h += `<div class="alerta">⚠ Si es fuerte o empezó hace poco, no esperes al resto de la lista: consultá pronto.</div>`;
    }
  } else if (it.tipo === "nota") {
    h += `<textarea data-k="txt" placeholder="Ej.: mate todo el día, 2 cafés, boxeo 3 veces por semana...">${esc(a.txt)}</textarea>`;
  }
  return h + "</div>";
}

function render() {
  const paso = PASOS[estado.paso];
  estado.vistos[paso.id] = true; guardar();
  const z = ZONAS.find(z => z.id === paso.id);
  const n = ZONAS.indexOf(z);
  $("tz-n").textContent = z ? `Zona ${n + 1} de ${ZONAS.length}` : paso.id === "datos" ? "Inicio" : "Final";
  $("tz-t").textContent = paso.nombre;
  $("prog").textContent = `${estado.paso + 1} / ${PASOS.length}`;
  $("ant").style.visibility = estado.paso ? "visible" : "hidden";
  $("sig").style.visibility = estado.paso < PASOS.length - 1 ? "visible" : "hidden";
  $("sig").textContent = PASOS[estado.paso + 1]?.id === "resumen" ? "Ver resumen →" : "Siguiente →";
  $("atajos").style.visibility = z ? "visible" : "hidden";
  const scroll = $("contenido").scrollTop;

  let h = "";
  if (paso.id === "datos") {
    const d = estado.datos;
    h = `<h2>Antes de arrancar</h2>
      <ol class="pasos"><li>Recorrés el cuerpo de cabeza a pies, una zona por vez.</li>
        <li>En cada zona marcás hace cuánto fue el último control y qué te molesta. Si no hay nada, un clic en <b>Nada en esta zona</b>.</li>
        <li>Al final sale la lista de turnos en orden y una minuta por especialista.</li></ol>
      <p class="sub">Podés cortar y seguir otro día: todo se guarda solo en este navegador.</p>
      <p class="sub">Estos datos van al pie de cada minuta. Lo que no sepas, dejalo vacío.</p>
      <label class="campo">Edad</label><input type="text" inputmode="numeric" data-d="edad" value="${esc(d.edad)}" placeholder="Años" style="max-width:120px">
      <label class="campo">Medicación que tomás hoy</label><input type="text" data-d="medicacion" value="${esc(d.medicacion)}" placeholder="Nada / nombre y dosis">
      <label class="campo">Alergias a medicamentos</label><input type="text" data-d="alergias" value="${esc(d.alergias)}" placeholder="Ninguna conocida">
      <label class="campo">Operaciones o enfermedades que tuviste</label><input type="text" data-d="antecedentes" value="${esc(d.antecedentes)}">
      <label class="campo">Enfermedades en tu familia directa (diabetes, presión, cáncer, corazón)</label><textarea data-d="familia">${esc(d.familia)}</textarea>`;
  } else if (paso.id === "resumen") {
    h = renderResumen();
  } else {
    const hay = z.items.some(it => (it.tipo === "sintoma" || it.tipo === "pregunta") && !respondido(it));
    h = `<h2>${esc(z.nombre)}</h2><p class="sub">${esc(z.sub)}</p>` +
      (hay ? `<button class="btn nada" data-nada>Nada en esta zona <kbd>N</kbd></button>` : "") + z.items.map(itemHTML).join("") +
      `<label class="campo">¿Algo más en esta zona?</label><textarea data-nota="${z.id}" placeholder="Lo que no esté arriba">${esc(estado.notas[z.id])}</textarea>`;
  }
  $("contenido").innerHTML = h;
  $("contenido").scrollTop = scroll;
  listaZonas();
}

function ir(i) {
  estado.paso = Math.max(0, Math.min(PASOS.length - 1, i)); guardar();
  render(); pintarZona(false); $("contenido").scrollTop = 0;
  $("contenido").classList.remove("entra"); void $("contenido").offsetWidth; $("contenido").classList.add("entra");
}
$("ant").onclick = () => ir(estado.paso - 1);
$("sig").onclick = () => ir(estado.paso + 1);
addEventListener("keydown", e => {
  if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
  if (e.key === "ArrowRight") ir(estado.paso + 1);
  if (e.key === "ArrowLeft") ir(estado.paso - 1);
  if (e.key.toLowerCase() === "n" && !e.ctrlKey && !e.metaKey) nadaEnZona();
});

$("contenido").addEventListener("click", e => {
  if (e.target.closest("[data-nada]")) return nadaEnZona();
  const b = e.target.closest(".chips button");
  if (b) {
    const item = b.closest(".item").dataset.id, k = b.parentElement.dataset.k;
    const a = estado.r[item] ||= {};
    const v = JSON.parse(b.dataset.v);
    a[k] = a[k] === v ? undefined : v;   // segundo clic desmarca
    guardar(); render(); return;
  }
  manejarClickResumen(e);
});
$("contenido").addEventListener("input", e => {
  const el = e.target;
  if (el.dataset.d) estado.datos[el.dataset.d] = el.value;
  else if (el.dataset.nota) estado.notas[el.dataset.nota] = el.value;
  else if (el.dataset.k) { const id = el.closest(".item").dataset.id; (estado.r[id] ||= {})[el.dataset.k] = el.value; }
  guardar();
});
$("contenido").addEventListener("change", () => listaZonas());

const q = new URLSearchParams(location.search).get("paso");
if (q) estado.paso = PASOS.findIndex(p => p.id === q);
render();
