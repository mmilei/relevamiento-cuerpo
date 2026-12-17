// Dueño: 3D. Escena three.js: cuerpo, resaltado de zonas, cámara, clic y hover en el cuerpo.
// Contrato con el resto:
//   - lee los globales `estado`, `PASOS`, `ZONAS` (app.js / data.js) y llama a `ir(i)` al hacer clic en una zona.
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
// vista: giro = ángulo de la cámara (0 = de frente), h = altura a mirar, zoom.
// ancla: dónde va el punto de hallazgos (h, x lateral, dir: f frente, b espalda, l costado).
// Una zona sin entrada acá muestra el cuerpo entero sin resaltar.
const zg = (vista, h, lx, lado, extra) => ({ vista, h, lx, lado, soft: 0.012, sesgo: 0, ...extra });
const ZONA_GEO = {
  general: zg({ giro: 0, h: 0.5, zoom: 1 }, [0, 9], [0, 9], 0, { tenue: true }),
  piel: zg({ giro: 0, h: 0.5, zoom: 1 }, [0, 9], [0, 9], 0, { tenue: true }),
  cabeza: zg({ giro: 0.35, h: 0.92, zoom: 4.2 }, [0.875, 9], [0, 9], 0, { ancla: { h: 0.968, x: 0, dir: "f" } }),
  mente: zg({ giro: 0, h: 0.93, zoom: 4.2 }, [0.93, 9], [0, 9], 0, { soft: 0.02, ancla: { h: 0.985, x: 0, dir: "b" } }),
  ojos: zg({ giro: 0, h: 0.935, zoom: 5 }, [0.93, 0.955], [0.012, 0.034], 1, { soft: 0.006, ancla: { h: 0.942, x: 0.022, dir: "f" } }),
  oidos: zg({ giro: 1.5708, h: 0.93, zoom: 5 }, [0.915, 0.948], [0.037, 0.06], 0, { soft: 0.006, ancla: { h: 0.93, x: 0, dir: "l" } }),
  nariz: zg({ giro: 0.3, h: 0.9, zoom: 6 }, [0.905, 0.935], [0, 0.014], 1, { soft: 0.006, ancla: { h: 0.918, x: 0, dir: "f" } }),
  boca: zg({ giro: 0, h: 0.9, zoom: 5 }, [0.886, 0.906], [0, 0.024], 1, { soft: 0.006, ancla: { h: 0.896, x: 0, dir: "f" } }),
  cuello: zg({ giro: 0.4, h: 0.85, zoom: 5 }, [0.82, 0.875], [0, 0.055], 0, { ancla: { h: 0.85, x: 0, dir: "f" } }),
  brazos: zg({ giro: 0.5, h: 0.68, zoom: 2.2 }, [0.42, 0.85], [0.07, 0.17], 0, { sesgo: 0.58, soft: 0.02, ancla: { h: 0.66, x: 0.2, dir: "f" } }),
  pecho: zg({ giro: 0, h: 0.74, zoom: 2.6 }, [0.68, 0.81], [0, 0.095], 1, { ancla: { h: 0.74, x: 0.04, dir: "f" } }),
  espalda: zg({ giro: Math.PI, h: 0.68, zoom: 2.2 }, [0.5, 0.81], [0, 0.095], -1, { ancla: { h: 0.68, x: 0, dir: "b" } }),
  abdomen: zg({ giro: 0, h: 0.6, zoom: 2.6 }, [0.535, 0.68], [0, 0.095], 1, { ancla: { h: 0.6, x: 0, dir: "f" } }),
  genital: zg({ giro: 0, h: 0.5, zoom: 3.2 }, [0.43, 0.54], [0, 0.055], 1, { ancla: { h: 0.49, x: 0, dir: "f" } }),
  piernas: zg({ giro: 0.4, h: 0.3, zoom: 1.8 }, [0.07, 0.5], [0, 0.1], 0, { soft: 0.02, ancla: { h: 0.32, x: 0.045, dir: "f" } }),
  pies: zg({ giro: 0.5, h: 0.06, zoom: 3.5 }, [0, 0.075], [0, 9], 0, { ancla: { h: 0.03, x: 0.04, dir: "f" } }),
};
for (const g of Object.values(ZONA_GEO)) {
  // Para clics y hover: la misma caja que el shader, con el borde difuso incluido.
  g.match = p => {
    const lx = p.lx - g.sesgo * (0.82 - p.h), s = g.soft;
    return p.h >= g.h[0] - s && p.h <= g.h[1] + s && lx >= g.lx[0] - s && lx <= g.lx[1] + s
      && (g.lado === 0 || (g.lado > 0) === p.front);
  };
}
const geoDe = z => (z && ZONA_GEO[z.id]) || null;
// De más específica a más general: la primera que contiene el punto gana.
const ZONA_ORDEN = ["ojos", "boca", "oidos", "nariz", "cuello", "brazos", "pecho", "espalda", "abdomen", "genital", "pies", "piernas", "cabeza"];

function iniciarEscena({ THREE, GLTFLoader, OrbitControls }) {
  // ---------- Escena 3D ----------
  const cont = document.getElementById("escena");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  cont.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0c0f);
  scene.fog = new THREE.Fog(0x0a0c0f, 4, 9);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 0.35; controls.maxDistance = 6; controls.autoRotateSpeed = 0.8;

  // Piso: anillos tenues
  const piso = new THREE.Group();
  for (const [r, o] of [[0.45, .35], [0.8, .18], [1.2, .08]]) {
    const g = new THREE.RingGeometry(r, r + 0.004, 96);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: o }));
    m.rotation.x = -Math.PI / 2; piso.add(m);
  }
  scene.add(piso);

  // ---------- Resaltado por zona, calculado por píxel (no depende de la resolución de la malla) ----------
  // A = zona activa (fuerte), B = zona bajo el cursor (tenue). box = (hmin, hmax, lxmin, lxmax), par = (lado, soft, sesgo).
  const U = {
    t: { value: 0 },
    aBox: { value: new THREE.Vector4() }, aPar: { value: new THREE.Vector3() }, aK: { value: 0 },
    bBox: { value: new THREE.Vector4() }, bPar: { value: new THREE.Vector3() }, bK: { value: 0 },
  };
  const GLSL_ZONA = `
    uniform vec4 aBox; uniform vec3 aPar; uniform float aK;
    uniform vec4 bBox; uniform vec3 bPar; uniform float bK;
    varying vec3 vP;
    float banda(float x, float a, float b, float s) {
      float lo = a <= 0.0 ? 1.0 : smoothstep(a - s, a + s, x);
      float hi = b >= 9.0 ? 1.0 : 1.0 - smoothstep(b - s, b + s, x);
      return lo * hi;
    }
    float zona(vec4 bx, vec3 pr) {
      vec3 n = vP / ${ALTO.toFixed(1)};
      float lx = abs(n.x) - pr.z * (0.82 - n.y);
      float w = banda(n.y, bx.x, bx.y, pr.y) * banda(lx, bx.z, bx.w, pr.y);
      float zf = smoothstep(-0.012, 0.012, n.z);          // 0 adelante, 1 atrás
      return w * (pr.x > 0.5 ? 1.0 - zf : (pr.x < -0.5 ? zf : 1.0));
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
        float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        vec3 base = vec3(0.07, 0.078, 0.092) + vec3(0.50, 0.54, 0.60) * fr;
        vec3 azul = vec3(0.30, 0.62, 1.0);
        float a = zona(aBox, aPar) * aK;
        float b = zona(bBox, bPar) * bK * (1.0 - a);
        float pulso = 0.85 + 0.15 * sin(t * 2.4);
        vec3 c = base;
        c = mix(c, base * 0.45 + azul * (0.30 + 0.70 * fr) * pulso, a);       // zona activa
        c += azul * a * 0.10 * pulso;                                          // resplandor
        c = mix(c, base + azul * (0.10 + 0.30 * fr), b * 0.7);                // hover, apenas
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const matBordes = new THREE.ShaderMaterial({
    uniforms: U, transparent: true,
    vertexShader: GLSL_ZONA + `void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: GLSL_ZONA + `
      void main() {
        float a = zona(aBox, aPar) * aK, b = zona(bBox, bPar) * bK * (1.0 - a);
        vec3 gris = vec3(0.60, 0.65, 0.72), azul = vec3(0.45, 0.76, 1.0);
        vec3 c = mix(gris, azul, clamp(a * 1.4 + b * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(c, 0.42 + 0.5 * a + 0.2 * b);
      }`,
  });

  function normalizar(v) { return { h: v.y / ALTO, lx: Math.abs(v.x) / ALTO, front: v.z < 0 }; }
  function aplicarZona(prefijo, g) {
    const bx = U[prefijo + "Box"].value, pr = U[prefijo + "Par"].value;
    if (!g) { U[prefijo + "K"].value = 0; return; }
    bx.set(g.h[0], g.h[1], g.lx[0], g.lx[1]); pr.set(g.lado, g.soft, g.sesgo);
    U[prefijo + "K"].value = g.tenue ? 0.3 : 1;
  }

  let cuerpo, bordes;
  const puntosHall = {}; // id de zona -> punto azul de hallazgos

  new GLTFLoader().parse(Uint8Array.from(atob(window.MODEL_B64), c => c.charCodeAt(0)).buffer, "", gltf => {
    gltf.scene.updateMatrixWorld(true);
    let src; gltf.scene.traverse(o => { if (o.isMesh && !src) src = o; });
    const geo = src.geometry.clone();
    geo.applyMatrix4(src.matrixWorld);
    for (const k of Object.keys(geo.attributes)) if (!["position", "normal"].includes(k)) geo.deleteAttribute(k);
    geo.computeBoundingBox();
    const bb = geo.boundingBox, size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const s = ALTO / size.y;
    geo.translate(-c.x, -bb.min.y, -c.z); geo.scale(s, s, s);
    geo.computeVertexNormals();
    cuerpo = new THREE.Mesh(geo, matCuerpo);
    bordes = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 8), matBordes);
    scene.add(cuerpo, bordes);
    cuerpo.updateMatrixWorld(true);

    // Puntos de hallazgos: una marca azul pegada a la superficie en el ancla de cada zona.
    const rr = new THREE.Raycaster(), D = { f: [0, 0, 1], b: [0, 0, -1], l: [-1, 0, 0] };
    for (const [id, g] of Object.entries(ZONA_GEO)) {
      if (!g.ancla) continue;
      const { h, x, dir } = g.ancla, d = new THREE.Vector3(...D[dir]);
      // el frente es -z: el rayo desde adelante parte de z = -3 y va hacia +z
      const o = dir === "l" ? new THREE.Vector3(3, h * ALTO, 0) : new THREE.Vector3(x * ALTO, h * ALTO, dir === "f" ? -3 : 3);
      rr.set(o, dir === "f" ? new THREE.Vector3(0, 0, 1) : dir === "b" ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(-1, 0, 0));
      const hit = rr.intersectObject(cuerpo)[0]; if (!hit) continue;
      const m = new THREE.Group();
      const nucleo = new THREE.Mesh(new THREE.CircleGeometry(0.011, 20), new THREE.MeshBasicMaterial({ color: 0x9fd0ff }));
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.016, 0.022, 28), new THREE.MeshBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: 0.55 }));
      m.add(nucleo, halo);
      m.position.copy(hit.point).addScaledVector(rr.ray.direction, -0.012);
      m.visible = false; m.userData.id = id;
      scene.add(m); puntosHall[id] = m;
    }
    pintarZona(true);
  });

  // ---------- Cámara: vuelo suave en esféricas (no cruza el cuerpo al girar al otro lado) ----------
  const dTarget = new THREE.Vector3(0, 0.9, 0), dSph = new THREE.Spherical(4.2, Math.PI / 2, Math.PI);
  const sph = new THREE.Spherical(), off = new THREE.Vector3();
  let volando = false, ultimaAccion = 0;
  const tocado = () => { ultimaAccion = performance.now(); };
  const mirarDestino = (target, pos) => { dTarget.copy(target); dSph.setFromVector3(off.copy(pos).sub(target)); volando = true; };

  pintarZona = function (instantaneo) {
    if (!cuerpo) return;
    const paso = PASOS[estado.paso];
    const z = geoDe(ZONAS.find(z => z.id === paso.id));
    aplicarZona("a", z);
    const v = z ? z.vista : { giro: 0.3, h: 0.5, zoom: 1 };
    const dist = 4.2 / v.zoom, ty = v.h * ALTO;
    const t = new THREE.Vector3(0, ty, 0);
    const p = new THREE.Vector3(Math.sin(v.giro) * dist, ty + 0.12 / v.zoom + 0.1, -Math.cos(v.giro) * dist);
    tocado();
    if (instantaneo) { controls.target.copy(t); camera.position.copy(p); mirarDestino(t, p); volando = false; }
    else mirarDestino(t, p);
  };

  // ---------- Puntos de hallazgos (se re-leen cada medio segundo: las respuestas cambian sin cambiar de paso) ----------
  let firmaHall = "", proxHall = 0;
  function actualizarHallazgos(ahora) {
    if (ahora < proxHall) return; proxHall = ahora + 0.5;
    if (typeof hallazgos !== "function" || typeof ZONAS === "undefined") return;
    let hs = []; try { hs = hallazgos(); } catch (e) { return; }
    const con = ZONAS.filter(z => hs.some(h => h.it && z.items.includes(h.it)) || estado.notas?.[z.id]?.trim()).map(z => z.id);
    const firma = con.join();
    if (firma === firmaHall) return; firmaHall = firma;
    for (const [id, m] of Object.entries(puntosHall)) m.visible = con.includes(id);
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
    if (id) ir(PASOS.findIndex(s => s.id === id));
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

  function resize() {
    const w = cont.clientWidth, h = cont.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize); resize();

  const reloj = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(reloj.getDelta(), 0.05), t = reloj.elapsedTime;
    U.t.value = t;
    if (volando) {
      const k = 1 - Math.exp(-dt * 4.5);
      off.copy(camera.position).sub(controls.target); sph.setFromVector3(off);
      controls.target.lerp(dTarget, k);
      sph.radius += (dSph.radius - sph.radius) * k;
      sph.phi += (dSph.phi - sph.phi) * k;
      sph.theta += (((dSph.theta - sph.theta + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * k;
      camera.position.copy(controls.target).add(off.setFromSpherical(sph));
      volando = controls.target.distanceTo(dTarget) > 0.002 || Math.abs(sph.radius - dSph.radius) > 0.002
        || Math.abs(((dSph.theta - sph.theta + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) > 0.002;
    }
    // Giro lento solo en vistas del cuerpo entero y con la mano afuera del mouse
    controls.autoRotate = !volando && controls.getDistance() > 3 && performance.now() - ultimaAccion > 10000;
    const frente = Math.abs(Math.atan2(camera.position.x, camera.position.z)) > Math.PI / 2;
    if (frente !== viendoFrente) { viendoFrente = frente; btn.textContent = frente ? "Ver espalda" : "Ver de frente"; }
    for (const m of Object.values(puntosHall)) if (m.visible) { m.quaternion.copy(camera.quaternion); m.children[1].scale.setScalar(1 + 0.12 * Math.sin(t * 3)); }
    actualizarHallazgos(t);
    controls.update(); renderer.render(scene, camera);
  });
}
