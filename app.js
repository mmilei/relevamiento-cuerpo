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

function listaZonas() {
  const hs = hallazgos();
  $("lista").innerHTML = PASOS.map((p, i) => {
    const z = ZONAS.find(z => z.id === p.id);
    const cls = [i === estado.paso && "activa", estado.vistos[p.id] && "vista",
      z && hs.some(h => z.items.includes(h.it) || h.txt?.startsWith(z.nombre + ":")) && "hallazgo"].filter(Boolean).join(" ");
    return `<button class="${cls}" data-i="${i}"><span class="dot"></span>${esc(p.nombre)}</button>`;
  }).join("");
}
$("lista").addEventListener("click", e => { const b = e.target.closest("button"); if (b) ir(+b.dataset.i); });

function chips(nombre, opciones, actual) {
  return `<div class="chips" data-k="${nombre}">` + opciones.map(([v, l]) =>
    `<button data-v="${esc(v)}" class="${String(actual) === String(v) ? "on" : ""}">${esc(l)}</button>`).join("") + "</div>";
}

function itemHTML(it) {
  const a = estado.r[it.id] || {};
  let h = `<div class="item" data-id="${it.id}"><div class="lbl">${esc(it.label)}`;
  if (it.tipo === "control" && a.v > it.cada) h += `<span class="badge">atrasado</span>`;
  h += `</div>`;
  if (it.help) h += `<div class="help">${esc(it.help)}</div>`;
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

  let h = "";
  if (paso.id === "datos") {
    const d = estado.datos;
    h = `<h2>Antes de arrancar</h2>
      <p class="sub">Vamos a recorrer el cuerpo de cabeza a pies. En cada zona marcás hace cuánto fue el último control y qué te molesta.
      Al final sale la lista de turnos en orden y una minuta por especialista. Todo queda guardado solo en este navegador.</p>
      <p class="sub">Estos datos van al pie de cada minuta. Lo que no sepas, dejalo vacío.</p>
      <label class="campo">Medicación que tomás hoy</label><input type="text" data-d="medicacion" value="${esc(d.medicacion)}" placeholder="Nada / nombre y dosis">
      <label class="campo">Alergias a medicamentos</label><input type="text" data-d="alergias" value="${esc(d.alergias)}" placeholder="Ninguna conocida">
      <label class="campo">Operaciones o enfermedades que tuviste</label><input type="text" data-d="antecedentes" value="${esc(d.antecedentes)}">
      <label class="campo">Enfermedades en tu familia directa (diabetes, presión, cáncer, corazón)</label><textarea data-d="familia">${esc(d.familia)}</textarea>`;
  } else if (paso.id === "resumen") {
    h = renderResumen();
  } else {
    h = `<h2>${esc(z.nombre)}</h2><p class="sub">${esc(z.sub)}</p>` + z.items.map(itemHTML).join("") +
      `<label class="campo">¿Algo más en esta zona?</label><textarea data-nota="${z.id}" placeholder="Lo que no esté arriba">${esc(estado.notas[z.id])}</textarea>`;
  }
  $("contenido").innerHTML = h;
  listaZonas();
}

function ir(i) {
  estado.paso = Math.max(0, Math.min(PASOS.length - 1, i)); guardar();
  render(); pintarZona(false); $("contenido").scrollTop = 0;
}
$("ant").onclick = () => ir(estado.paso - 1);
$("sig").onclick = () => ir(estado.paso + 1);
addEventListener("keydown", e => {
  if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
  if (e.key === "ArrowRight") ir(estado.paso + 1);
  if (e.key === "ArrowLeft") ir(estado.paso - 1);
});

$("contenido").addEventListener("click", e => {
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
