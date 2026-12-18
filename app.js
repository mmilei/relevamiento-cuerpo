// Dueño: UX. Estado, navegación, lista de zonas, preguntas por zona, eventos.
// Contrato con el resto:
//   - define los globales `estado`, `PASOS`, `guardar`, `ir`, `$`, `esc`, `aplica`, `itemsVisibles`, `zonasVisibles`
//     (visibilidad según `solo` y el perfil) y `armarPasos`, que usan minutas.js y escena.js.
//   - llama a `pintarZona` (escena.js) y a `renderResumen` / `manejarClickResumen` / `hallazgos` /
//     `conexionesActivas` / `itemsExtra` (minutas.js).
//   - usa `tr`, `onLang` (i18n.js): todo texto de la UI sale de ahí; al cambiar de idioma se rearma y se vuelve a dibujar.
const ZONAS = window.ZONAS, ESP = window.ESPECIALISTAS; // RANGOS ya es global (data.js)
const KEY = "relevamiento-cuerpo-v1";

// ---------- Estado ----------
const VACIO = () => ({ paso: 0, r: {}, notas: {}, datos: {}, vistos: {}, ejemplo: false });
// Ítems que se unificaron (antes una variante por edad): lo guardado o importado con el id viejo pasa al nuevo.
const IDS_VIEJOS = { sangre_35: "sangre", presion_40: "presion", pap: "pap_vph", vph: "pap_vph" };
const migrarIds = r => { for (const [viejo, nuevo] of Object.entries(IDS_VIEJOS)) if (r[viejo]) { r[nuevo] ||= r[viejo]; delete r[viejo]; } return r; };
const estado = Object.assign(VACIO(), JSON.parse(localStorage.getItem(KEY) || "{}"));
migrarIds(estado.r);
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
// `porEdad` (ver data.js): con edad conocida devuelve el ítem con los campos de su tramo; sin edad, el ítem tal cual.
// Se lee con esto todo lo que depende de la edad (cada, help, porQue, fuente, preguntar); `h.it` sigue siendo el ítem original.
function variante(it) {
  const edad = parseInt((estado.datos || {}).edad, 10), v = isNaN(edad) ? null : it.porEdad?.filter(x => edad >= x.edadMin).pop();
  return v ? { ...it, ...v } : it;
}
const itemsVisibles = z => z.items.filter(it => aplica(it.solo));
const zonasVisibles = () => ZONAS.filter(z => aplica(z.solo));
const PASOS = [];   // se rearma cuando cambia el perfil
function armarPasos() {
  PASOS.length = 0;
  PASOS.push({ id: "datos", nombre: tr("pasoDatos") }, ...zonasVisibles(),
    { id: "extra", nombre: tr("pasoExtra") }, { id: "resumen", nombre: tr("pasoResumen") });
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
    const est = tr(cls.includes("hallazgo") ? "estHallazgos" : hecho ? "estCompleta" : parcial ? "estCurso" : "estSin");
    marcas.push((cls.includes("hallazgo") ? "! " : hecho ? "✓ " : parcial ? "◐ " : "○ ") + p.nombre + (pr && pr.n ? `  (${pr.n}/${pr.t})` : ""));
    return `<button class="${cls}" data-i="${i}" aria-label="${esc(p.nombre)}: ${est}"${i === estado.paso ? ' aria-current="step"' : ""}><span class="dot" aria-hidden="true"></span><span class="nm">${esc(p.nombre)}</span>${pr && pr.n ? `<span class="cnt">${pr.n}/${pr.t}</span>` : ""}</button>`;
  }).join("");
  // Después del layout: el botón del pie puede cambiar de alto en este mismo render y achicar la lista.
  requestAnimationFrame(() => $("lista").querySelector(".activa")?.scrollIntoView({ block: "nearest" }));
  $("zsel").innerHTML = marcas.map((m, i) => `<option value="${i}"${i === estado.paso ? " selected" : ""}>${esc(m)}</option>`).join("");
  const zv = zonasVisibles(), hechas = zv.filter(z => progresoZona(z).completa).length;
  const pct = Math.round(100 * hechas / zv.length) + "%";
  $("barra").style.width = pct; $("barra2").style.width = pct;
  $("avance-txt").textContent = $("avance2").textContent = tr("avance", hechas, zv.length);
  const pe = pendientes();
  $("pend").textContent = pe.length ? tr("irPend", pe.length) : tr("todoResp");
  $("pend2").textContent = pe.length ? tr("pend2", pe.length) : tr("resumen2");
}
$("lista").addEventListener("click", e => { const b = e.target.closest("button"); if (b) ir(+b.dataset.i); });

function irAPendiente() {
  const pe = pendientes();
  ir(pe.length ? (pe.find(x => x.i > estado.paso) || pe[0]).i : PASOS.length - 1);
}
$("pend").onclick = $("pend2").onclick = irAPendiente;
$("zsel").onchange = e => ir(+e.target.value);
function vaciar() {
  if (!confirm(tr(estado.ejemplo ? "confirmaEjemploSalir" : "confirmaBorrar"))) return;
  Object.assign(estado, VACIO()); armarPasos(); guardar(); ir(0);
}
$("reset").onclick = vaciar;
function verEjemplo() {
  const hayDatos = Object.keys(estado.r).length || Object.values(estado.datos).some(v => String(v).trim());
  if (hayDatos && !estado.ejemplo && !confirm(tr("confirmaEjemplo"))) return;
  const e = JSON.parse(JSON.stringify(window.EJEMPLO));
  Object.assign(estado, VACIO(), { r: e.r, notas: e.notas, datos: e.datos, ejemplo: true });
  traducirTextos(); armarPasos(); guardar(); ir(PASOS.length - 1);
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
const SEXOS = () => ["m", "f", "x"].map((v, i) => [v, tr("sexos")[i]]);
const ACTIVIDADES = () => tr("actividades").map(x => [x, x]);   // el valor guardado es el texto en el idioma activo

// Los textos que no son de data.js y que el sistema conoce (opciones de actividad del perfil y, mientras se mira el
// ejemplo, los de la persona ficticia) cambian de idioma con la UI. Lo que escribió la persona a mano no se toca.
const PARES_TEXTO = () => {
  const E = window.EJEMPLO, N = window.EJEMPLO_EN, p = [];
  UI.es.actividades.forEach((es, i) => p.push([es, UI.en.actividades[i]]));
  if (!estado.ejemplo) return p;   // lo que escribió la persona nunca se traduce, aunque coincida con el ejemplo
  for (const [k, en] of Object.entries(N.datos)) p.push([E.datos[k], en]);
  for (const [id, o] of Object.entries(N.r)) for (const [k, en] of Object.entries(o)) p.push([E.r[id][k], en]);
  for (const [k, en] of Object.entries(N.notas)) p.push([E.notas[k], en]);
  return p;
};
function traducirTextos() {
  const mapa = new Map(PARES_TEXTO().map(([es, en]) => LANG === "en" ? [es, en] : [en, es]));
  const f = v => mapa.get(v) ?? v;
  for (const k of Object.keys(estado.datos)) if (typeof estado.datos[k] === "string") estado.datos[k] = f(estado.datos[k]);
  for (const a of Object.values(estado.r)) for (const k of ["desde", "nota", "txt"]) if (typeof a[k] === "string") a[k] = f(a[k]);
  for (const k of Object.keys(estado.notas)) estado.notas[k] = f(estado.notas[k]);
}

function itemHTML(item) {
  const it = variante(item), a = estado.r[it.id] || {};
  const falta = it.tipo !== "nota" && !respondido(it, a);
  let h = `<div class="item${falta ? " falta" : " resp"}" data-id="${it.id}"><div class="lbl">${esc(it.label)}`;
  if (it.tipo === "control" && a.v > it.cada) h += `<span class="badge">${tr("atrasado")}</span>`;
  h += `</div>`;
  if (it.help) h += `<div class="help">${esc(it.help)}</div>`;
  if (it.porQue || it.fuente) h += `<details class="porque"><summary>${tr("porQueSum")}</summary>${it.porQue ? `<div>${esc(it.porQue)}</div>` : ""}${it.fuente ? `<div class="fuente">${esc(it.fuente)}</div>` : ""}</details>`;
  if (it.tipo === "control") {
    h += chips("v", RANGOS.map(r => [r.v, r.label]), a.v);
    h += `<div class="help" style="margin:8px 0 0">${it.porEdad && it === item ? tr("cadaEdad", it.porEdad) : tr("cada", it.cada)}</div>`;
  } else if (it.tipo === "sintoma" || it.tipo === "pregunta") {
    h += chips("si", [[false, tr("no")], [true, tr("si")]], a.si);
    if (it.tipo === "sintoma" && a.si) {
      h += `<div class="detalle">${chips("int", [[1, tr("leve")], [2, tr("moderado")], [3, tr("fuerte")]], a.int)}
        <input type="text" data-k="desde" placeholder="${esc(tr("phDesde"))}" value="${esc(a.desde)}">
        <input type="text" data-k="nota" placeholder="${esc(tr("phDetalle"))}" value="${esc(a.nota)}"></div>`;
      if (it.alerta) h += `<div class="alerta">${tr("alertaItem")}</div>`;
    }
  } else if (it.tipo === "nota") {
    h += `<textarea data-k="txt" placeholder="${esc(tr("phHabitos"))}">${esc(a.txt)}</textarea>`;
  }
  return h + "</div>";
}

function render() {
  const paso = PASOS[estado.paso];
  estado.vistos[paso.id] = true; guardar();
  const z = paso.items ? paso : null, zv = zonasVisibles();
  $("tz-n").textContent = z ? tr("tzZona", zv.indexOf(z) + 1, zv.length) : tr(paso.id === "datos" ? "tzInicio" : paso.id === "extra" ? "tzExtra" : "tzFinal");
  $("tz-t").textContent = paso.nombre;
  $("prog").textContent = `${estado.paso + 1} / ${PASOS.length}`;
  $("ant").style.visibility = estado.paso ? "visible" : "hidden";
  $("sig").style.visibility = estado.paso < PASOS.length - 1 ? "visible" : "hidden";
  $("sig").textContent = tr(PASOS[estado.paso + 1]?.id === "resumen" ? "verResumen" : "siguiente");
  $("atajos").style.visibility = z || paso.id === "extra" ? "visible" : "hidden";
  const scroll = $("contenido").scrollTop;

  let h = "";
  if (paso.id === "datos") {
    const d = estado.datos;
    const hayMas = ["medicacion", "actividad", "actividadDetalle", "alergias", "antecedentes", "familia", "otros"].some(k => String(d[k] ?? "").trim());
    h = `<section class="hero">
        <div class="eyebrow">${tr("heroEyebrow")}</div>
        <h2>${tr("heroTitulo")}</h2>
        <p>${tr("heroTexto")}</p>
        ${estado.ejemplo
          ? `<div class="alerta">${tr("heroEjemplo")}</div><div class="hero-acc"><button class="btn pri" data-vaciar>${tr("empezarMio")}</button></div>`
          : `<div class="hero-acc"><button class="btn pri" data-empezar>${tr("empezar")}</button><button class="btn" data-ejemplo>${tr("verEjemplo")}</button></div>`}
        <ul class="garantias"><li>${tr("gar1")}</li><li>${tr("gar2")}</li><li>${tr("gar3")}</li></ul>
      </section>
      <ol class="pasos"><li>${tr("paso1")}</li><li>${tr("paso2")}</li><li>${tr("paso3")}</li></ol>
      <section class="perfil"><h3>${tr("perfilTitulo")}</h3>
        <p class="sub">${tr("perfilSub")}</p>
        <label class="campo">${tr("sexo")}</label>${dchips("sexo", SEXOS())}
        <label class="campo">${tr("edad")}</label><input type="text" inputmode="numeric" data-d="edad" value="${esc(d.edad)}" placeholder="${esc(tr("phEdad"))}" style="max-width:120px">
        <details class="mas"${masAbierto ?? hayMas ? " open" : ""}><summary>${tr("masDatos")}</summary>
          <label class="campo">${tr("lMedicacion")}</label><input type="text" data-d="medicacion" value="${esc(d.medicacion)}" placeholder="${esc(tr("phMedicacion"))}">
          <label class="campo">${tr("lActividad")}</label>${dchips("actividad", ACTIVIDADES())}
          <input type="text" data-d="actividadDetalle" value="${esc(d.actividadDetalle)}" placeholder="${esc(tr("phActividad"))}" style="margin-top:8px">
          <label class="campo">${tr("lAlergias")}</label><input type="text" data-d="alergias" value="${esc(d.alergias)}" placeholder="${esc(tr("phAlergias"))}">
          <label class="campo">${tr("lAntecedentes")}</label><input type="text" data-d="antecedentes" value="${esc(d.antecedentes)}">
          <label class="campo">${tr("lFamilia")}</label><textarea data-d="familia">${esc(d.familia)}</textarea>
          <label class="campo">${tr("lOtros")}</label><textarea data-d="otros">${esc(d.otros)}</textarea>
        </details></section>
      <p class="solo-movil"><button class="enlace" data-vaciar>${tr("reiniciar")}</button></p>`;
  } else if (paso.id === "resumen") {
    h = renderResumen();
  } else if (paso.id === "extra") {
    const cs = conexionesActivas(), its = itemsExtra();
    const hay = its.some(it => (it.tipo === "sintoma" || it.tipo === "pregunta") && !respondido(it));
    h = `<h2>${tr("extraTitulo")}</h2>` + (!cs.length
      ? `<p class="sub">${tr("extraNinguna")}</p>`
      : `<p class="sub">${tr("extraIntro")}</p>` +
        (hay ? `<button class="btn nada" data-nada>${tr("nadaExtra")}</button>` : "") +
        cs.map(c => `<div class="cx"><h3>${esc(c.titulo)}</h3><div class="help">${esc(c.porQue)}</div>${c.preguntas.filter(it => aplica(it.solo)).map(itemHTML).join("")}</div>`).join(""));
  } else {
    const hay = itemsVisibles(z).some(it => (it.tipo === "sintoma" || it.tipo === "pregunta") && !respondido(it));
    // Sin sexo en el perfil se muestran las preguntas de los dos: si la zona tiene alguna, se pide acá mismo.
    const pedirSexo = !estado.datos.sexo && z.items.some(it => it.solo?.sexo)
      ? `<div class="alerta pedir-sexo">${tr("pedirSexo")}${dchips("sexo", SEXOS())}</div>` : "";
    h = `<h2>${esc(z.nombre)}</h2><p class="sub">${esc(z.sub)}</p>` + pedirSexo +
      (hay ? `<button class="btn nada" data-nada>${tr("nadaZona")}</button>` : "") + itemsVisibles(z).map(itemHTML).join("") +
      `<label class="campo">${tr("masZona")}</label><textarea data-nota="${z.id}" placeholder="${esc(tr("phMasZona"))}">${esc(estado.notas[z.id])}</textarea>`;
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
traducirTextos();   // lo guardado puede venir en el otro idioma (actividad del perfil, ejemplo)
render();

// Cambio de idioma: los textos de data.js ya se tradujeron en setLang; acá se rearma y se redibuja sin tocar las respuestas.
onLang(() => { traducirTextos(); armarPasos(); guardar(); render(); });

// Aviso de privacidad: una sola vez por navegador. Va aparte del estado para que "Borrar todo" no lo vuelva a mostrar.
const AVISO_KEY = "relevamiento-cuerpo-aviso";
if (typeof HTMLDialogElement !== "undefined" && !localStorage.getItem(AVISO_KEY)) {
  const dlg = document.createElement("dialog");
  dlg.className = "aviso";
  dlg.innerHTML = `<h2>${tr("avisoTitulo")}</h2><p>${tr("avisoTexto")}</p><p class="sub">${tr("avisoCopia")}</p>
    <form method="dialog"><button class="btn pri">${tr("avisoOk")}</button></form>`;
  dlg.addEventListener("close", () => { localStorage.setItem(AVISO_KEY, "1"); dlg.remove(); });
  document.body.append(dlg);
  dlg.showModal();
}
