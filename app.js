// Dueño: UX. Estado, navegación, lista de zonas, preguntas por zona, eventos.
// Contrato con el resto:
//   - define los globales `estado`, `PASOS`, `guardar`, `ir`, `$`, `esc`, `aplica`, `itemsVisibles`, `zonasVisibles`
//     (visibilidad según `solo` y el perfil) y `armarPasos`, que usan minutas.js y escena.js.
//   - llama a `pintarZona` (escena.js) y a `renderResumen` / `manejarClickResumen` / `hallazgos` /
//     `conexionesActivas` / `itemsExtra` (minutas.js).
const ZONAS = window.ZONAS, ESP = window.ESPECIALISTAS; // RANGOS ya es global (data.js)
const KEY = "relevamiento-cuerpo-v1";

// ---------- Estado ----------
const VACIO = () => ({ paso: 0, r: {}, notas: {}, datos: {}, vistos: {}, ejemplo: false });
const estado = Object.assign(VACIO(), JSON.parse(localStorage.getItem(KEY) || "{}"));
const guardar = () => localStorage.setItem(KEY, JSON.stringify(estado));

// `solo` (ítems, zonas y conexiones): se oculta solo si la clave está puesta, el perfil tiene ese dato y no coincide.
// Es el único lugar donde se decide: lo oculto no se muestra, no cuenta en el avance y nunca es hallazgo.
function aplica(solo) {
  if (!solo) return true;
  const d = estado.datos || {}, edad = parseInt(d.edad, 10);
  if (solo.sexo && (d.sexo === "m" || d.sexo === "f") && d.sexo !== solo.sexo) return false;
  if (!isNaN(edad) && ((solo.edadMin != null && edad < solo.edadMin) || (solo.edadMax != null && edad > solo.edadMax))) return false;
  return true;
}
const itemsVisibles = z => z.items.filter(it => aplica(it.solo));
const zonasVisibles = () => ZONAS.filter(z => aplica(z.solo));
const PASOS = [];   // se rearma cuando cambia el perfil
function armarPasos() {
  PASOS.length = 0;
  PASOS.push({ id: "datos", nombre: "Antes de arrancar" }, ...zonasVisibles(),
    { id: "extra", nombre: "Preguntas extra" }, { id: "resumen", nombre: "Turnos y minutas" });
}
armarPasos();

// ---------- UI ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- Progreso ----------
const respondido = (it, a = estado.r[it.id] || {}) =>
  it.tipo === "control" ? a.v !== undefined : it.tipo === "nota" ? !!a.txt?.trim() : a.si !== undefined;
function progreso(items, conNota) {
  const its = items.filter(it => it.tipo !== "nota"), n = its.filter(it => respondido(it)).length;
  return { n, t: its.length, completa: n === its.length, parcial: n > 0 || conNota };
}
const progresoZona = z => {
  const its = itemsVisibles(z);
  return progreso(its, its.some(it => it.tipo === "nota" && respondido(it)) || !!estado.notas[z.id]?.trim());
};
const progresoExtra = () => progreso(itemsExtra(), false);
const progresoPaso = p => p.items ? progresoZona(p) : p.id === "extra" ? progresoExtra() : null;
const pendientes = () => PASOS.map((p, i) => ({ p, i })).filter(({ p }) => {
  const pr = progresoPaso(p); return pr && pr.t > 0 && !pr.completa;
});

function listaZonas() {
  const hs = hallazgos();
  const datosOk = Object.values(estado.datos).some(v => String(v ?? "").trim());
  const marcas = [];
  $("lista").innerHTML = PASOS.map((p, i) => {
    const z = p.items ? p : null;
    const pr = progresoPaso(p);
    const hecho = pr ? pr.t > 0 && pr.completa : p.id === "datos" ? datosOk : false;
    const parcial = pr && !pr.completa && pr.parcial;
    const cls = [i === estado.paso && "activa", hecho && "completa", parcial && "parcial",
      z && hs.some(h => itemsVisibles(z).includes(h.it) || h.txt?.startsWith(z.nombre + ":")) && "hallazgo"].filter(Boolean).join(" ");
    const est = cls.includes("hallazgo") ? "con hallazgos" : hecho ? "completa" : parcial ? "en curso" : "sin tocar";
    marcas.push((cls.includes("hallazgo") ? "! " : hecho ? "✓ " : parcial ? "◐ " : "○ ") + p.nombre + (pr && pr.n ? `  (${pr.n}/${pr.t})` : ""));
    return `<button class="${cls}" data-i="${i}" aria-label="${esc(p.nombre)}: ${est}"${i === estado.paso ? ' aria-current="step"' : ""}><span class="dot" aria-hidden="true"></span><span class="nm">${esc(p.nombre)}</span>${pr && pr.n ? `<span class="cnt">${pr.n}/${pr.t}</span>` : ""}</button>`;
  }).join("");
  $("lista").querySelector(".activa")?.scrollIntoView({ block: "nearest" });
  $("zsel").innerHTML = marcas.map((m, i) => `<option value="${i}"${i === estado.paso ? " selected" : ""}>${esc(m)}</option>`).join("");
  const zv = zonasVisibles(), hechas = zv.filter(z => progresoZona(z).completa).length;
  const pct = Math.round(100 * hechas / zv.length) + "%";
  $("barra").style.width = pct; $("barra2").style.width = pct;
  $("avance-txt").textContent = $("avance2").textContent = `${hechas} de ${zv.length} zonas completas`;
  const pe = pendientes();
  $("pend").textContent = pe.length ? `Ir a lo pendiente (${pe.length})` : "Todo respondido → ver resumen";
  $("pend2").textContent = pe.length ? `Pendientes ${pe.length}` : "Resumen →";
}
$("lista").addEventListener("click", e => { const b = e.target.closest("button"); if (b) ir(+b.dataset.i); });

function irAPendiente() {
  const pe = pendientes();
  ir(pe.length ? (pe.find(x => x.i > estado.paso) || pe[0]).i : PASOS.length - 1);
}
$("pend").onclick = $("pend2").onclick = irAPendiente;
$("zsel").onchange = e => ir(+e.target.value);
function vaciar() {
  if (!confirm(estado.ejemplo ? "¿Salir del ejemplo y empezar con un relevamiento vacío?"
    : "¿Borrar todas tus respuestas y empezar de cero? Esto no se puede deshacer.")) return;
  Object.assign(estado, VACIO()); armarPasos(); guardar(); ir(0);
}
$("reset").onclick = vaciar;
function verEjemplo() {
  const hayDatos = Object.keys(estado.r).length || Object.values(estado.datos).some(v => String(v).trim());
  if (hayDatos && !estado.ejemplo && !confirm("Esto reemplaza tus respuestas actuales por las de una persona ficticia. ¿Seguimos?")) return;
  const e = JSON.parse(JSON.stringify(window.EJEMPLO));
  Object.assign(estado, VACIO(), { r: e.r, notas: e.notas, datos: e.datos, ejemplo: true });
  armarPasos(); guardar(); ir(PASOS.length - 1);
}

const itemsDelPaso = p => p.items ? itemsVisibles(p) : p.id === "extra" ? itemsExtra() : null;

// "Nada en esta zona": No a todo lo que falta; si no quedan controles, avanza.
function nadaEnZona() {
  const its = itemsDelPaso(PASOS[estado.paso]); if (!its) return;
  for (const it of its)
    if ((it.tipo === "sintoma" || it.tipo === "pregunta") && !respondido(it)) (estado.r[it.id] ||= {}).si = false;
  guardar();
  if (progreso(its).completa) ir(estado.paso + 1);
  else { render(); document.querySelector(".item.falta")?.scrollIntoView({ block: "center", behavior: "smooth" }); }
}

function chips(nombre, opciones, actual) {
  return `<div class="chips" data-k="${nombre}">` + opciones.map(([v, l]) =>
    `<button data-v="${esc(v)}" class="${String(actual) === String(v) ? "on" : ""}">${esc(l)}</button>`).join("") + "</div>";
}

const dchips = (k, opciones) => `<div class="chips" data-d="${k}">` + opciones.map(([v, l]) =>
  `<button data-dv="${esc(v)}" class="${estado.datos[k] === v ? "on" : ""}">${esc(l)}</button>`).join("") + "</div>";
let masAbierto;   // estado del desplegable de datos extra del perfil (render() rearma el HTML)
const SEXOS = [["m", "Hombre"], ["f", "Mujer"], ["x", "Prefiero no decir"]];
const ACTIVIDADES = ["Casi no me muevo", "Camino o me muevo poco", "Hago ejercicio regular", "Entreno fuerte o hago deporte de contacto"].map(x => [x, x]);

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
    h += `<textarea data-k="txt" placeholder="Ej.: mate todo el día, 2 cafés, caminatas...">${esc(a.txt)}</textarea>`;
  }
  return h + "</div>";
}

function render() {
  const paso = PASOS[estado.paso];
  estado.vistos[paso.id] = true; guardar();
  const z = paso.items ? paso : null, zv = zonasVisibles();
  $("tz-n").textContent = z ? `Zona ${zv.indexOf(z) + 1} de ${zv.length}` : paso.id === "datos" ? "Inicio" : paso.id === "extra" ? "Para precisar" : "Final";
  $("tz-t").textContent = paso.nombre;
  $("prog").textContent = `${estado.paso + 1} / ${PASOS.length}`;
  $("ant").style.visibility = estado.paso ? "visible" : "hidden";
  $("sig").style.visibility = estado.paso < PASOS.length - 1 ? "visible" : "hidden";
  $("sig").textContent = PASOS[estado.paso + 1]?.id === "resumen" ? "Ver resumen →" : "Siguiente →";
  $("atajos").style.visibility = z || paso.id === "extra" ? "visible" : "hidden";
  const scroll = $("contenido").scrollTop;

  let h = "";
  if (paso.id === "datos") {
    const d = estado.datos;
    const hayMas = ["medicacion", "actividad", "actividadDetalle", "alergias", "antecedentes", "familia", "otros"].some(k => String(d[k] ?? "").trim());
    h = `<section class="hero">
        <div class="eyebrow">Antes de arrancar</div>
        <h2>De la cabeza a los pies, en unos 15 minutos</h2>
        <p>Marcás hace cuánto fue cada control y qué te molesta. Al final te queda la lista de turnos médicos en orden y una minuta por especialista para leer en la consulta.</p>
        ${estado.ejemplo
          ? `<div class="alerta">Estás viendo el ejemplo de una persona ficticia.</div><div class="hero-acc"><button class="btn pri" data-vaciar>Empezar el mío</button></div>`
          : `<div class="hero-acc"><button class="btn pri" data-empezar>Empezar</button><button class="btn" data-ejemplo>Ver ejemplo</button></div>`}
        <ul class="garantias"><li>Se guarda solo en tu navegador</li><li>Sin cuenta</li><li>No diagnostica</li></ul>
      </section>
      <ol class="pasos"><li>Recorrés el cuerpo, una zona por vez.</li>
        <li>En cada zona marcás el último control y qué te molesta. Si no hay nada, un clic en <b>Nada en esta zona</b>.</li>
        <li>Al final sale la lista de turnos en orden y las minutas.</li></ol>
      <section class="perfil"><h3>Tu perfil <span>opcional</span></h3>
        <p class="sub">Ajusta las preguntas por sexo y edad, y va al pie de cada minuta. Lo que no sepas, dejalo vacío.</p>
        <label class="campo">Sexo</label>${dchips("sexo", SEXOS)}
        <label class="campo">Edad</label><input type="text" inputmode="numeric" data-d="edad" value="${esc(d.edad)}" placeholder="Años" style="max-width:120px">
        <details class="mas"${masAbierto ?? hayMas ? " open" : ""}><summary>Más datos para las minutas <span>medicación, alergias, antecedentes</span></summary>
          <label class="campo">Medicación que tomás hoy</label><input type="text" data-d="medicacion" value="${esc(d.medicacion)}" placeholder="Nada / nombre y dosis">
          <label class="campo">Actividad física</label>${dchips("actividad", ACTIVIDADES)}
          <input type="text" data-d="actividadDetalle" value="${esc(d.actividadDetalle)}" placeholder="Detalle (opcional): qué hacés y cuántas veces por semana" style="margin-top:8px">
          <label class="campo">Alergias a medicamentos</label><input type="text" data-d="alergias" value="${esc(d.alergias)}" placeholder="Ninguna conocida">
          <label class="campo">Operaciones o enfermedades que tuviste</label><input type="text" data-d="antecedentes" value="${esc(d.antecedentes)}">
          <label class="campo">Enfermedades en tu familia directa (diabetes, presión, cáncer, corazón)</label><textarea data-d="familia">${esc(d.familia)}</textarea>
          <label class="campo">¿Algo más que quieras contar? (tratamientos, diagnósticos, cosas que te preocupan)</label><textarea data-d="otros">${esc(d.otros)}</textarea>
        </details></section>
      <p class="solo-movil"><button class="enlace" data-vaciar>Borrar todo y empezar de cero</button></p>`;
  } else if (paso.id === "resumen") {
    h = renderResumen();
  } else if (paso.id === "extra") {
    const cs = conexionesActivas(), its = itemsExtra();
    const hay = its.some(it => (it.tipo === "sintoma" || it.tipo === "pregunta") && !respondido(it));
    h = `<h2>Preguntas extra</h2>` + (!cs.length
      ? `<p class="sub">Con lo que marcaste no hay preguntas extra. Seguí al resumen.</p>`
      : `<p class="sub">Algunas respuestas se entienden mejor juntas. Estas preguntas ayudan a decidir si hace falta otro especialista o llevar más datos.</p>` +
        (hay ? `<button class="btn nada" data-nada>Nada de esto <kbd>N</kbd></button>` : "") +
        cs.map(c => `<div class="cx"><h3>${esc(c.titulo)}</h3><div class="help">${esc(c.porQue)}</div>${c.preguntas.filter(it => aplica(it.solo)).map(itemHTML).join("")}</div>`).join(""));
  } else {
    const hay = itemsVisibles(z).some(it => (it.tipo === "sintoma" || it.tipo === "pregunta") && !respondido(it));
    h = `<h2>${esc(z.nombre)}</h2><p class="sub">${esc(z.sub)}</p>` +
      (hay ? `<button class="btn nada" data-nada>Nada en esta zona <kbd>N</kbd></button>` : "") + itemsVisibles(z).map(itemHTML).join("") +
      `<label class="campo">¿Algo más en esta zona?</label><textarea data-nota="${z.id}" placeholder="Lo que no esté arriba">${esc(estado.notas[z.id])}</textarea>`;
  }
  $("contenido").innerHTML = h;
  $("contenido").scrollTop = scroll;
  listaZonas();
}

function ir(i) {
  if (i < 0) return;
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
  if (e.target.closest("[data-ejemplo]")) return verEjemplo();
  if (e.target.closest("[data-empezar]")) return ir(1);
  if (e.target.closest("[data-vaciar]")) return vaciar();
  const dv = e.target.closest("[data-dv]");
  if (dv) {
    const k = dv.parentElement.dataset.d, v = dv.dataset.dv;
    estado.datos[k] = estado.datos[k] === v ? "" : v;
    armarPasos(); guardar(); render();
    const nd = document.querySelector(`.chips[data-d="${k}"] button[data-dv="${CSS.escape(v)}"]`);
    if (nd) { nd.focus({ preventScroll: true }); if (estado.datos[k]) nd.classList.add("pop"); }
    return;
  }
  const b = e.target.closest(".chips button");
  if (b) {
    const item = b.closest(".item").dataset.id, k = b.parentElement.dataset.k;
    const a = estado.r[item] ||= {};
    const v = JSON.parse(b.dataset.v);
    a[k] = a[k] === v ? undefined : v;   // segundo clic desmarca
    guardar(); render();
    // render() rearma todo: devolvemos el foco al chip tocado (teclado) y lo animamos si quedó elegido.
    const nuevo = document.querySelector(`.item[data-id="${item}"] .chips[data-k="${k}"] button[data-v="${CSS.escape(b.dataset.v)}"]`);
    if (nuevo) { nuevo.focus({ preventScroll: true }); if (a[k] !== undefined) nuevo.classList.add("pop"); }
    return;
  }
  manejarClickResumen(e);
});
$("contenido").addEventListener("input", e => {
  const el = e.target;
  if (el.dataset.d) { estado.datos[el.dataset.d] = el.value; armarPasos(); }
  else if (el.dataset.nota) estado.notas[el.dataset.nota] = el.value;
  else if (el.dataset.k) { const id = el.closest(".item").dataset.id; (estado.r[id] ||= {})[el.dataset.k] = el.value; }
  guardar();
});
$("contenido").addEventListener("toggle", e => { if (e.target.classList.contains("mas")) masAbierto = e.target.open; }, true);
$("contenido").addEventListener("change", () => listaZonas());

const q = new URLSearchParams(location.search).get("paso");
if (q && PASOS.some(p => p.id === q)) estado.paso = PASOS.findIndex(p => p.id === q);
render();
