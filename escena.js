// Dueño: 3D. Escena three.js: cuerpo, resaltado de zonas, cámara, clic y hover en el cuerpo.
// Contrato con el resto:
//   - lee los globales `estado`, `PASOS`, `ZONAS` (app.js / data.js) y llama a `ir(i)` al hacer clic en una zona;
//     usa `tr` y `onLang` (i18n.js) para el rótulo frente/espalda. Los nombres de zona ya vienen traducidos en `ZONAS`.
//   - lee (con typeof) `hallazgos()` de minutas.js para marcar con un punto azul las zonas con hallazgos.
//   - expone `pintarZona(instantaneo)`: resalta la zona del paso actual y mueve la cámara.
//   - index.html carga three.js como módulo y llama a `iniciarEscena({ THREE, GLTFLoader, OrbitControls })`.
const ALTO = 1.8;
let pintarZona = () => {};

// Geometría de cada zona de data.js, por id. Todo sobre el modelo normalizado:
//   h  = [min, max] altura 0 (pies) a 1 (coronilla)      (max >= 9: sin tope; min <= 0: sin piso)
//   lx = [min, max] distancia lateral al eje, fracción de la altura
//   lado = 1 solo adelante (el modelo mira a -z), -1 solo atrás, 0 ambos
//   sesgo = inclinación del carril lateral con la altura (brazos en A)
//   soft = ancho del borde difuso del resaltado
//   z = [min, max] opcional: profundidad (fracción de la altura; el 0 depende del modelo, por eso va por sexo)
// vista: giro = ángulo de la cámara (0 = de frente), h = altura a mirar, alto/ancho = metros que tienen que entrar
// en pantalla (la cámara se aleja lo necesario según la forma real del contenedor, apaisado o bajito).
// oval: el resaltado es una elipse difusa en vez de una caja (centro y radios = los de la caja; en el torso lx va de -w a w).
// ancla: dónde va el punto de hallazgos (h, x lateral, dir: f frente, b espalda, l costado).
// Una zona sin entrada acá muestra el cuerpo entero sin resaltar.
const zg = (vista, h, lx, lado, extra) => ({ vista, h, lx, lado, soft: 0.012, sesgo: 0, z: [-9, 9], ...extra });
const V = (giro, h, alto, ancho) => ({ giro, h, alto, ancho });
const ZONA_BASE = {
  general: zg(V(0.3, 0.5, 2.0, 1.5), [0, 9], [0, 9], 0, { tenue: true }),
  piel: zg(V(0.3, 0.5, 2.0, 1.5), [0, 9], [0, 9], 0, { tenue: true }),
  cabeza: zg(V(0.35, 0.92, 0.5, 0.42), [0.875, 9], [0, 9], 0, { soft: 0.02, ancla: { h: 0.968, x: 0, dir: "f" } }),
  ojos: zg(V(0, 0.93, 0.4, 0.32), [0.916, 0.953], [0.003, 0.036], 1, { oval: true, soft: 0.5, ancla: { h: 0.942, x: 0.022, dir: "f" } }),
  oidos: zg(V(1.5708, 0.93, 0.4, 0.4), [0.9, 0.96], [0.035, 0.075], 0, { oval: true, soft: 0.5, z: [-0.026, 0.008], ancla: { h: 0.93, x: 0, dir: "l" } }),
  nariz: zg(V(0.3, 0.9, 0.36, 0.3), [0.9, 0.94], [-0.018, 0.018], 1, { oval: true, soft: 0.5, ancla: { h: 0.918, x: 0, dir: "f" } }),
  boca: zg(V(0, 0.9, 0.42, 0.32), [0.88, 0.912], [-0.03, 0.03], 1, { oval: true, soft: 0.5, ancla: { h: 0.896, x: 0, dir: "f" } }),
  cuello: zg(V(0.4, 0.85, 0.5, 0.4), [0.835, 0.872], [0, 0.05], 0, { soft: 0.014, ancla: { h: 0.85, x: 0, dir: "f" } }),
  brazos: zg(V(0.3, 0.62, 1.5, 1.5), [0.3, 0.85], [0.07, 0.19], 0, { sesgo: 0.58, soft: 0.02, ancla: { h: 0.66, x: 0.2, dir: "f" } }),
  pecho: zg(V(0, 0.74, 0.62, 0.62), [0.665, 0.815], [-0.1, 0.1], 1, { oval: true, soft: 0.55, ancla: { h: 0.74, x: 0.04, dir: "f" } }),
  espalda: zg(V(Math.PI, 0.68, 0.85, 0.75), [0.54, 0.81], [-0.105, 0.105], -1, { oval: true, soft: 0.5, ancla: { h: 0.68, x: 0, dir: "b" } }),
  abdomen: zg(V(0, 0.6, 0.75, 0.65), [0.525, 0.685], [-0.1, 0.1], 1, { oval: true, soft: 0.5, ancla: { h: 0.6, x: 0, dir: "f" } }),
  genital: zg(V(0, 0.5, 0.6, 0.5), [0.445, 0.53], [-0.05, 0.05], 1, { oval: true, soft: 0.5, ancla: { h: 0.49, x: 0, dir: "f" } }),
  piernas: zg(V(0.4, 0.31, 1.35, 0.7), [0.075, 0.54], [0, 0.16], 0, { soft: 0.035, ancla: { h: 0.32, x: 0.045, dir: "f" } }),
  pies: zg(V(0.5, 0.08, 0.42, 0.7), [0, 0.068], [0, 9], 0, { soft: 0.022, ancla: { h: 0.03, x: 0.04, dir: "f" } }),
};
// Diferencias del cuerpo femenino (se pisan campo por campo sobre ZONA_BASE).
const ZONA_F = {
  oidos: { z: [-0.012, 0.024] },
};
// ZONA_GEO = ZONA_BASE + lo del sexo del perfil ("f" -> mujer; "m", "x" o vacío -> hombre). Lo arma usarSexo().
const ZONA_GEO = {};
function usarSexo(sx) {
  for (const [id, base] of Object.entries(ZONA_BASE)) {
    const g = ZONA_GEO[id] = { ...base, ...(sx === "f" ? ZONA_F[id] : null) };
    // Para clics y hover: la misma caja que el shader, con el borde difuso incluido.
    g.match = p => {
      const lx = p.lx - g.sesgo * (0.82 - p.h), s = g.oval ? 0.01 : g.soft;
      return p.h >= g.h[0] - s && p.h <= g.h[1] + s && lx >= g.lx[0] - s && lx <= g.lx[1] + s
        && (g.lado === 0 || (g.lado > 0) === p.front) && p.z >= g.z[0] - s && p.z <= g.z[1] + s;
    };
  }
}
usarSexo("m");
const geoDe = z => (z && ZONA_GEO[z.id]) || null;
// De más específica a más general: la primera que contiene el punto gana.
const ZONA_ORDEN = ["ojos", "boca", "oidos", "nariz", "cuello", "brazos", "pecho", "espalda", "abdomen", "genital", "pies", "piernas", "cabeza"];

function iniciarEscena({ THREE, GLTFLoader, OrbitControls }) {
  // ---------- Escena 3D ----------
  const cont = document.getElementById("escena");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0); // el fondo (degradé) lo pone escena.css
  cont.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 0.35; controls.maxDistance = 6; controls.autoRotateSpeed = 0.7;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)"); // sin giro en reposo ni vuelos: la cámara salta

  // Piso: un halo que se apaga hacia afuera y un anillo finísimo
  const piso = new THREE.Mesh(new THREE.CircleGeometry(1.5, 96), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: "varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 q; void main() {
      float r = length(q) / 1.5;
      float halo = (1.0 - smoothstep(0.0, 0.8, r)) * 0.2;
      float anillo = (1.0 - smoothstep(0.0, 0.004, abs(r - 0.36))) * 0.22 * (1.0 - r);
      gl_FragColor = vec4(vec3(0.33, 0.55, 0.78), halo + anillo);
    }`,
  }));
  piso.rotation.x = -Math.PI / 2; piso.position.y = -0.002; piso.renderOrder = -1;
  scene.add(piso);

  // ---------- Resaltado por zona, calculado por píxel (no depende de la resolución de la malla) ----------
  // A = zona activa (fuerte), B = zona bajo el cursor (tenue), R = varias zonas con su color (pantalla final).
  // box = (hmin, hmax, lxmin, lxmax), par = (lado, soft, sesgo, oval).
  const NR = 14;
  const vecs = (n, T) => Array.from({ length: n }, () => new T());
  const U = {
    t: { value: 0 },
    aBox: { value: new THREE.Vector4() }, aPar: { value: new THREE.Vector4() }, aZ: { value: new THREE.Vector2() }, aK: { value: 0 }, aCol: { value: new THREE.Vector3(0.36, 0.7, 1.0) },
    bBox: { value: new THREE.Vector4() }, bPar: { value: new THREE.Vector4() }, bZ: { value: new THREE.Vector2() }, bK: { value: 0 },
    rN: { value: 0 }, rBox: { value: vecs(NR, THREE.Vector4) }, rPar: { value: vecs(NR, THREE.Vector4) }, rZ: { value: vecs(NR, THREE.Vector2) }, rCol: { value: vecs(NR, THREE.Vector3) },
  };
  const GLSL_ZONA = `
    uniform vec4 aBox; uniform vec4 aPar; uniform vec2 aZ; uniform float aK; uniform vec3 aCol;
    uniform vec4 bBox; uniform vec4 bPar; uniform vec2 bZ; uniform float bK;
    uniform float rN; uniform vec4 rBox[${NR}]; uniform vec4 rPar[${NR}]; uniform vec2 rZ[${NR}]; uniform vec3 rCol[${NR}];
    varying vec3 vP;
    float banda(float x, float a, float b, float s) {
      float lo = a <= 0.0 ? 1.0 : smoothstep(a - s, a + s, x);
      float hi = b >= 9.0 ? 1.0 : 1.0 - smoothstep(b - s, b + s, x);
      return lo * hi;
    }
    float zona(vec4 bx, vec4 pr, vec2 zr) {
      vec3 n = vP / ${ALTO.toFixed(1)};
      float lx = abs(n.x) - pr.z * (0.82 - n.y);
      float sz = pr.w > 0.5 ? 0.008 : pr.y;
      float wz = (zr.x < -8.0 ? 1.0 : smoothstep(zr.x - sz, zr.x + sz, n.z)) * (zr.y > 8.0 ? 1.0 : 1.0 - smoothstep(zr.y - sz, zr.y + sz, n.z));
      float w;
      if (pr.w > 0.5) { // elipse difusa: centro (altura media, eje), radios de la caja
        vec2 c = vec2(bx.x + bx.y, bx.z + bx.w) * 0.5, r = vec2(bx.y - bx.x, bx.w - bx.z) * 0.5;
        float d = length((vec2(n.y, lx) - c) / r);
        w = 1.0 - smoothstep(1.0 - pr.y, 1.05, d);
      } else w = banda(n.y, bx.x, bx.y, pr.y) * banda(lx, bx.z, bx.w, pr.y);
      float zf = smoothstep(-0.012, 0.012, n.z);          // 0 adelante, 1 atrás
      return w * wz * (pr.x > 0.5 ? 1.0 - zf : (pr.x < -0.5 ? zf : 1.0));
    }
    // rgb = color del resaltado, a = intensidad. Zona activa o, en la pantalla final, las zonas con su color de prioridad.
    vec4 realce() {
      float a = zona(aBox, aPar, aZ) * aK;
      vec3 cz = vec3(0.0); float cw = 0.0;
      for (int i = 0; i < ${NR}; i++) {
        if (float(i) >= rN) break;
        float w = zona(rBox[i], rPar[i], rZ[i]);
        cz = cz * (1.0 - w) + rCol[i] * w; cw = cw * (1.0 - w) + w;
      }
      return cw > 0.001 ? vec4(cz / cw, cw) : vec4(aCol, a);
    }`;
  const VERT = `varying vec3 vN; varying vec3 vV;
    void main() {
      vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`;
  const matCuerpo = new THREE.ShaderMaterial({
    uniforms: U, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    vertexShader: GLSL_ZONA + VERT,
    fragmentShader: GLSL_ZONA + `
      uniform float t; varying vec3 vN; varying vec3 vV;
      void main() {
        vec3 N = normalize(vN), V = normalize(vV);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fr = pow(1.0 - ndv, 2.4);                                   // borde: rim de frente
        float key = clamp(dot(N, normalize(vec3(-0.5, 0.7, 0.55))) * 0.5 + 0.5, 0.0, 1.0);
        float luz2 = pow(clamp(dot(N, normalize(vec3(0.8, 0.1, -0.6))) * 0.5 + 0.5, 0.0, 1.0), 3.0); // contraluz suave
        float hh = clamp(vP.y / ${ALTO.toFixed(1)}, 0.0, 1.0);
        vec3 base = mix(vec3(0.040, 0.054, 0.072), vec3(0.085, 0.108, 0.135), hh) * (0.5 + 1.0 * key * key);
        base += vec3(0.30, 0.42, 0.54) * fr * 0.85 + vec3(0.14, 0.24, 0.34) * luz2 * 0.55;
        vec4 r = realce(); vec3 col = r.rgb; float a = r.a;
        float b = zona(bBox, bPar, bZ) * bK * (1.0 - a);
        float pulso = 0.93 + 0.07 * sin(t * 2.2);
        vec3 c = base;
        c = mix(c, base * 0.4 + col * (0.30 + 0.5 * fr + 0.3 * key) * pulso, a * 0.92);   // zona
        c += col * a * (0.05 + 0.18 * fr) * pulso;                                          // resplandor
        c = mix(c, base + vec3(0.36, 0.7, 1.0) * (0.08 + 0.26 * fr), b * 0.7);             // hover, apenas
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  // k = opacidad relativa: el contorno va entero, las líneas finas de la cara más tenues.
  const matBordes = k => new THREE.ShaderMaterial({
    uniforms: { ...U, k: { value: k } }, transparent: true,
    vertexShader: GLSL_ZONA + `void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: GLSL_ZONA + `
      uniform float k;
      void main() {
        vec4 r = realce(); float a = r.a, b = zona(bBox, bPar, bZ) * bK * (1.0 - a);
        vec3 gris = vec3(0.60, 0.65, 0.72);
        vec3 c = mix(gris, mix(r.rgb, vec3(1.0), 0.35), clamp(a * 1.4, 0.0, 1.0));
        c = mix(c, vec3(0.45, 0.76, 1.0), clamp(b * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(c, (0.40 + 0.5 * a + 0.2 * b) * k);
      }`,
  });

  function normalizar(v) { return { h: v.y / ALTO, lx: Math.abs(v.x) / ALTO, z: v.z / ALTO, front: v.z < 0 }; }
  function aplicarZona(prefijo, g) {
    const bx = U[prefijo + "Box"].value, pr = U[prefijo + "Par"].value, zr = U[prefijo + "Z"].value;
    if (!g) { U[prefijo + "K"].value = 0; return; }
    bx.set(g.h[0], g.h[1], g.lx[0], g.lx[1]); pr.set(g.lado, g.soft, g.sesgo, g.oval ? 1 : 0); zr.set(g.z[0], g.z[1]);
    U[prefijo + "K"].value = g.tenue ? 0.3 : 1;
  }
  // Pantalla final: cada zona con hallazgos, con el color de su prioridad más alta.
  function aplicarResumen(lista) { // [[geo, [r, g, b]], ...] de general a específico
    lista = lista.slice(0, NR); U.rN.value = lista.length;
    lista.forEach(([g, c], i) => {
      U.rBox.value[i].set(g.h[0], g.h[1], g.lx[0], g.lx[1]); U.rPar.value[i].set(g.lado, g.soft, g.sesgo, g.oval ? 1 : 0);
      U.rZ.value[i].set(g.z[0], g.z[1]); U.rCol.value[i].set(...c);
    });
  }

  let cuerpo, bordes, caraLineas, sexoCargado = null, cargaId = 0;
  const puntosHall = {}; // id de zona -> punto azul de hallazgos
  const sexoPerfil = () => (estado.datos?.sexo === "f" ? "f" : "m");

  // Aristas de la cara: umbral bajo (ojos, nariz, boca se leen) pero solo en la cabeza (h > CARA_H).
  const CARA_H = 0.865 * ALTO;
  function aristasCara(geo) {
    const e = new THREE.EdgesGeometry(geo, 20), p = e.attributes.position, out = [];
    for (let i = 0; i < p.count; i += 2)
      if (p.getY(i) > CARA_H && p.getY(i + 1) > CARA_H) out.push(p.getX(i), p.getY(i), p.getZ(i), p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
    e.dispose();
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  }

  // Puntos de hallazgos: una marca azul pegada a la superficie en el ancla de cada zona.
  function colocarPuntos() {
    for (const m of Object.values(puntosHall)) { scene.remove(m); m.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
    for (const k of Object.keys(puntosHall)) delete puntosHall[k];
    firmaHall = "";
    const rr = new THREE.Raycaster(), D = { f: [0, 0, 1], b: [0, 0, -1], l: [-1, 0, 0] };
    for (const [id, g] of Object.entries(ZONA_GEO)) {
      if (!g.ancla) continue;
      const { h, x, dir } = g.ancla;
      // el frente es -z: el rayo desde adelante parte de z = -3 y va hacia +z
      const o = dir === "l" ? new THREE.Vector3(3, h * ALTO, 0) : new THREE.Vector3(x * ALTO, h * ALTO, dir === "f" ? -3 : 3);
      rr.set(o, new THREE.Vector3(...D[dir]));
      const hit = rr.intersectObject(cuerpo)[0]; if (!hit) continue;
      const m = new THREE.Group();
      const nucleo = new THREE.Mesh(new THREE.CircleGeometry(0.011, 20), new THREE.MeshBasicMaterial({ color: 0x9fd0ff }));
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.0155, 0.019, 28), new THREE.MeshBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: 0.55 }));
      m.add(nucleo, halo);
      m.position.copy(hit.point).addScaledVector(rr.ray.direction, -0.012);
      m.visible = false; m.userData.id = id;
      scene.add(m); puntosHall[id] = m;
    }
  }

  // Carga el cuerpo del sexo pedido; si ya había uno, lo reemplaza y libera el anterior.
  // Cada modelo pesa ~650 KB en base64: se pide solo el del sexo del perfil, como script clásico (anda por file://).
  function conModelo(sx, listo) {
    const k = sx === "f" ? "MODEL_B64_F" : "MODEL_B64_M";
    if (window[k]) return listo(window[k]);
    document.head.appendChild(Object.assign(document.createElement("script"), { src: `assets/model-${sx}.js`, onload: () => listo(window[k]) }));
  }
  function cargarCuerpo(sx) {
    const id = ++cargaId; sexoCargado = sx;
    conModelo(sx, b64 => { if (id !== cargaId) return; modelar(sx, id, b64); });
  }
  function modelar(sx, id, b64) {
    new GLTFLoader().parse(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer, "", gltf => {
      if (id !== cargaId) return;
      gltf.scene.updateMatrixWorld(true);
      let src; gltf.scene.traverse(o => { if (o.isMesh && (!src || o.geometry.attributes.position.count > src.geometry.attributes.position.count)) src = o; });
      const geo = src.geometry.clone();
      geo.applyMatrix4(src.matrixWorld);
      for (const k of Object.keys(geo.attributes)) if (!["position", "normal"].includes(k)) geo.deleteAttribute(k);
      geo.computeBoundingBox();
      const bb = geo.boundingBox, size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
      const s = ALTO / size.y;
      geo.translate(-c.x, -bb.min.y, -c.z); geo.scale(s, s, s);
      // z = 0 en el medio del torso (pecho-espalda): así "adelante / atrás" y los z de ZONA_GEO valen igual en los dos cuerpos.
      const P = geo.attributes.position; let z0 = 9, z1 = -9;
      for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < 0.1 * ALTO && P.getY(i) > 0.65 * ALTO && P.getY(i) < 0.75 * ALTO) { z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); }
      geo.translate(0, 0, -(z0 + z1) / 2);
      geo.computeVertexNormals();
      const contorno = new THREE.EdgesGeometry(geo, 75), cara = aristasCara(geo);
      if (cuerpo) {
        for (const o of [cuerpo, bordes, caraLineas]) o.geometry.dispose();
        cuerpo.geometry = geo; bordes.geometry = contorno; caraLineas.geometry = cara;
        hoverId = null; aplicarZona("b", null);
      } else {
        cuerpo = new THREE.Mesh(geo, matCuerpo);
        bordes = new THREE.LineSegments(contorno, matBordes(1));
        caraLineas = new THREE.LineSegments(cara, matBordes(0.5));
        scene.add(cuerpo, bordes, caraLineas);
      }
      cuerpo.updateMatrixWorld(true);
      usarSexo(sx); colocarPuntos();
      pintarZona(!cuerpo.userData.listo); cuerpo.userData.listo = true;
    });
  }
  cargarCuerpo(sexoPerfil());

  // ---------- Cámara: vuelo con ease en esféricas (no cruza el cuerpo al girar al otro lado) ----------
  const dTarget = new THREE.Vector3(0, 0.9, 0);
  const sph = new THREE.Spherical(), off = new THREE.Vector3(), dSph = new THREE.Spherical();
  const tw = { t0: 0, dur: 1, t: new THREE.Vector3(), dT: new THREE.Vector3(), r: 0, dr: 0, phi: 0, dphi: 0, th: 0, dth: 0 };
  let margen = 0; // px arriba reservados para .titulo-zona
  let volando = false, ultimaAccion = 0, vistaEntera = true, vistaActual = null;
  const tocado = () => { ultimaAccion = performance.now(); };
  const mirarDestino = (target, pos) => {
    off.copy(camera.position).sub(controls.target); sph.setFromVector3(off);
    dTarget.copy(target); dSph.setFromVector3(off.copy(pos).sub(target));
    if (quieto.matches) { controls.target.copy(target); camera.position.copy(pos); volando = false; return; }
    tw.t.copy(controls.target); tw.dT.copy(target).sub(tw.t);
    tw.r = sph.radius; tw.dr = dSph.radius - sph.radius; tw.phi = sph.phi; tw.dphi = dSph.phi - sph.phi;
    tw.th = sph.theta; tw.dth = ((dSph.theta - sph.theta + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; // camino corto
    tw.dur = Math.min(1.3, 0.6 + 0.5 * (tw.dT.length() + Math.abs(tw.dr) * 0.5 + Math.abs(tw.dth) * 0.4));
    tw.t0 = performance.now() / 1000; volando = true;
  };

  // Distancia para que entren `alto` x `ancho` metros en el contenedor actual (apaisado, bajito o vertical).
  function distanciaPara(v) {
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const util = Math.max(0.5, 1 - margen / Math.max(1, alto)); // fracción del alto sin el título
    return Math.min(controls.maxDistance, Math.max(controls.minDistance, Math.max(v.alto / util / (2 * tv), v.ancho / (2 * tv * camera.aspect)) + 0.12));
  }
  function encuadrar(v, instantaneo) {
    const ty = v.h * ALTO, dist = distanciaPara(v);
    const t = new THREE.Vector3(0, ty, 0);
    const p = new THREE.Vector3(Math.sin(v.giro) * dist, ty + 0.04 + v.alto * 0.08, -Math.cos(v.giro) * dist);
    vistaActual = v; vistaEntera = v.alto > 1.8;
    tocado();
    if (instantaneo) { controls.target.copy(t); camera.position.copy(p); mirarDestino(t, p); volando = false; }
    else mirarDestino(t, p);
  }

  // Prioridad de cada zona: la del turno más urgente que sale de sus hallazgos (misma regla que la lista de turnos).
  const PRIO = { pronto: [4, [0.941, 0.541, 0.478]], alta: [3, [0.949, 0.722, 0.4]], media: [2, [0.486, 0.769, 0.949]], baja: [1, [0.498, 0.82, 0.682]] };
  function prioridadesZonas() {
    const out = {}; // id de zona -> prio
    if (typeof hallazgosZonas !== "function" || typeof turnos !== "function") return out;
    try {
      const prioEsp = Object.fromEntries(turnos().map(t => [t.esp, t.prio]));
      for (const h of hallazgosZonas()) {
        if (h.tipo === "contexto") continue;
        const id = h.zona || ZONAS.find(z => h.it && z.items.includes(h.it))?.id;
        // Solo la zona de la alerta va en coral: el resto de los hallazgos de ese turno no es urgente por contagio.
        const pe = prioEsp[h.esp] || "baja", p = h.alerta ? "pronto" : pe === "pronto" ? "alta" : pe;
        if (id && (!out[id] || PRIO[p][0] > PRIO[out[id]][0])) out[id] = p;
      }
    } catch (e) { /* minutas.js todavía no cargó: cuerpo neutro */ }
    return out;
  }
  let firmaRes = "";
  function pintarResumen() {
    const pr = prioridadesZonas();
    firmaRes = JSON.stringify(pr);
    // de general a específico: la última zona dibujada gana donde se superponen
    aplicarResumen([...ZONA_ORDEN].reverse().filter(id => pr[id] && ZONA_GEO[id]).map(id => [ZONA_GEO[id], PRIO[pr[id]][1]]));
  }

  pintarZona = function (instantaneo) {
    if (!cuerpo) return;
    const paso = PASOS[estado.paso], resumen = paso.id === "resumen";
    const z = resumen ? null : geoDe(ZONAS.find(z => z.id === paso.id));
    aplicarZona("a", z);
    if (resumen) pintarResumen(); else { U.rN.value = 0; firmaRes = ""; }
    encuadrar(z ? z.vista : V(0.25, 0.5, 2.0, 1.5), instantaneo);
  };

  // ---------- Puntos de hallazgos (se re-leen cada medio segundo: las respuestas cambian sin cambiar de paso) ----------
  let firmaHall = "", proxHall = 0;
  function actualizarHallazgos(ahora) {
    if (ahora < proxHall) return; proxHall = ahora + 0.5;
    if (PASOS[estado.paso]?.id === "resumen" && JSON.stringify(prioridadesZonas()) !== firmaRes) pintarResumen();
    if (typeof hallazgos !== "function" || typeof ZONAS === "undefined") return;
    let hs = []; try { hs = hallazgos(); } catch (e) { return; }
    const con = ZONAS.filter(z => hs.some(h => h.it && z.items.includes(h.it)) || estado.notas?.[z.id]?.trim()).map(z => z.id);
    const resumen = PASOS[estado.paso]?.id === "resumen"; // ahí el color de la zona ya dice dónde hay hallazgos
    const firma = con.join() + resumen + PASOS[estado.paso]?.id;
    if (firma === firmaHall) return; firmaHall = firma;
    for (const [id, m] of Object.entries(puntosHall)) m.visible = !resumen && con.includes(id) && id !== PASOS[estado.paso]?.id;
  }

  // ---------- Hover y clic ----------
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down, hoverId = null, hoverPend = null;
  const tip = document.createElement("div"); tip.className = "tip-zona"; cont.appendChild(tip);
  const zonaBajo = e => {
    if (!cuerpo) return null;
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObject(cuerpo)[0]; if (!hit) return null;
    const p = normalizar(cuerpo.worldToLocal(hit.point.clone()));
    return ZONA_ORDEN.find(id => ZONA_GEO[id].match(p)) || null;
  };
  function hover(e) {
    hoverPend = null;
    const id = e.buttons ? null : zonaBajo(e);
    const activo = PASOS[estado.paso]?.id;
    renderer.domElement.style.cursor = id ? "pointer" : "";
    const mostrar = id && id !== activo;
    if (id !== hoverId) {
      hoverId = id; aplicarZona("b", mostrar ? ZONA_GEO[id] : null);
      const nom = ZONAS.find(z => z.id === id)?.nombre; tip.textContent = nom || "";
    }
    tip.style.opacity = mostrar ? 1 : 0;
    if (mostrar) {
      const r = cont.getBoundingClientRect();
      tip.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 16}px)`;
    }
  }
  const dom = renderer.domElement;
  dom.addEventListener("pointermove", e => { tocado(); if (!hoverPend) hoverPend = requestAnimationFrame(() => hover(e)); });
  dom.addEventListener("pointerleave", () => { hoverId = null; aplicarZona("b", null); tip.style.opacity = 0; dom.style.cursor = ""; });
  dom.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; volando = false; tocado(); });
  dom.addEventListener("wheel", () => { volando = false; tocado(); });
  dom.addEventListener("pointerup", e => {
    if (!cuerpo || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
    const id = zonaBajo(e);
    const i = PASOS.findIndex(s => s.id === id); if (i >= 0) ir(i);
  });

  // ---------- Botón frente / espalda ----------
  const btn = document.createElement("button"); btn.className = "giro-btn"; btn.type = "button";
  cont.appendChild(btn);
  btn.onclick = () => {
    const t = controls.target.clone(), p = camera.position.clone().sub(t);
    p.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    mirarDestino(t, t.clone().add(p)); tocado();
  };
  let viendoFrente = null;
  const rotular = () => { btn.textContent = tr(viendoFrente ? "verEspalda" : "verFrente"); };
  onLang(() => { rotular(); hoverId = null; });

  // El canvas sigue el tamaño real de #escena (el layout cambia en celular), no el de la ventana.
  let ancho = 0, alto = 0;
  function resize() {
    const w = Math.max(1, cont.clientWidth), h = Math.max(1, cont.clientHeight);
    if (w === ancho && h === alto) return;
    const primera = !ancho; ancho = w; alto = h;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const tz = cont.querySelector(".titulo-zona");
    margen = Math.min(h * 0.4, tz ? tz.offsetTop + tz.offsetHeight + 10 : 0);
    camera.setViewOffset(w, h, 0, -margen / 2, w, h); // el cuerpo queda centrado debajo del título
    if (vistaActual && !primera) encuadrar(vistaActual, false);
  }
  new ResizeObserver(resize).observe(cont); resize();

  const reloj = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    reloj.getDelta(); const t = quieto.matches ? 0 : reloj.elapsedTime;
    U.t.value = t;
    if (volando) {
      const u = Math.min(1, (performance.now() / 1000 - tw.t0) / tw.dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      controls.target.copy(tw.t).addScaledVector(tw.dT, e);
      sph.set(tw.r + tw.dr * e, tw.phi + tw.dphi * e, tw.th + tw.dth * e);
      camera.position.copy(controls.target).add(off.setFromSpherical(sph));
      volando = u < 1;
    }
    // Giro lento solo en vistas del cuerpo entero, sin movimiento reducido y con la mano afuera
    controls.autoRotate = !quieto.matches && !volando && vistaEntera && performance.now() - ultimaAccion > 10000;
    const frente = Math.abs(Math.atan2(camera.position.x, camera.position.z)) > Math.PI / 2;
    if (frente !== viendoFrente) { viendoFrente = frente; rotular(); }
    // marcadores de tamaño fijo en pantalla (~14 px) a cualquier zoom,
    const pxMundo = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.max(1, alto);
    for (const [id, m] of Object.entries(puntosHall)) if (m.visible) {
      m.quaternion.copy(camera.quaternion);
      m.scale.setScalar(m.position.distanceTo(camera.position) * pxMundo * 3.5 / 0.011);
      m.children[1].scale.setScalar(1 + 0.12 * Math.sin(t * 3));
    }
    if (sexoPerfil() !== sexoCargado) cargarCuerpo(sexoPerfil());
    actualizarHallazgos(t);
    controls.update(); renderer.render(scene, camera);
  });
}
