// Dueño: 3D. Escena three.js: cuerpo, resaltado de zonas, cámara, clic en el cuerpo.
// Contrato con el resto:
//   - lee los globales `estado`, `PASOS`, `ZONAS` (app.js / data.js) y llama a `ir(i)` al hacer clic en una zona.
//   - expone `pintarZona(instantaneo)`: resalta la zona del paso actual y mueve la cámara.
//   - index.html carga three.js como módulo y llama a `iniciarEscena({ THREE, GLTFLoader, OrbitControls })`.
const ALTO = 1.8;
let pintarZona = () => {};

// Geometría de cada zona de data.js, por id. Sobre el modelo normalizado:
//   p.h  = altura 0 (pies) a 1 (coronilla)
//   p.lx = distancia lateral al eje del cuerpo, en fracción de la altura
//   p.front = true si el punto está en la mitad de adelante (el modelo mira a -z)
// vista: giro = ángulo de la cámara (0 = de frente), h = altura a mirar, zoom.
// Una zona sin entrada acá muestra el cuerpo entero sin resaltar.
const ZONA_GEO = {
  general: { vista: { giro: 0, h: 0.5, zoom: 1 }, match: () => true, tenue: true },
  cabeza: { vista: { giro: 0.35, h: 0.92, zoom: 4.2 }, match: p => p.h > 0.865 },
  mente: { vista: { giro: 0, h: 0.93, zoom: 4.2 }, match: p => p.h > 0.865 },
  ojos: { vista: { giro: 0, h: 0.935, zoom: 5 }, match: p => p.front && p.h > 0.92 && p.h < 0.96 && p.lx < 0.045 },
  oidos: { vista: { giro: 1.5708, h: 0.93, zoom: 5 }, match: p => p.h > 0.9 && p.h < 0.955 && p.lx > 0.03 && p.lx < 0.07 },
  nariz: { vista: { giro: 0.6, h: 0.9, zoom: 6 }, match: p => p.front && p.h > 0.84 && p.h < 0.935 && p.lx < 0.03 },
  boca: { vista: { giro: 0, h: 0.9, zoom: 5 }, match: p => p.front && p.h > 0.885 && p.h < 0.918 && p.lx < 0.035 },
  cuello: { vista: { giro: 0.4, h: 0.85, zoom: 5 }, match: p => p.h > 0.815 && p.h < 0.875 && p.lx < 0.055 },
  brazos: { vista: { giro: 0.5, h: 0.68, zoom: 2.2 }, match: p => p.lx > 0.095 && p.h > 0.42 && p.h < 0.84 },
  pecho: { vista: { giro: 0, h: 0.74, zoom: 2.6 }, match: p => p.front && p.h > 0.66 && p.h < 0.83 && p.lx < 0.1 },
  espalda: { vista: { giro: Math.PI, h: 0.68, zoom: 2.2 }, match: p => !p.front && p.h > 0.5 && p.h < 0.84 && p.lx < 0.1 },
  abdomen: { vista: { giro: 0, h: 0.6, zoom: 2.6 }, match: p => p.front && p.h > 0.53 && p.h < 0.67 && p.lx < 0.1 },
  genital: { vista: { giro: 0, h: 0.5, zoom: 3.2 }, match: p => p.front && p.h > 0.45 && p.h < 0.535 && p.lx < 0.06 },
  piernas: { vista: { giro: 0.4, h: 0.3, zoom: 1.8 }, match: p => p.h > 0.07 && p.h < 0.5 && p.lx < 0.095 },
  pies: { vista: { giro: 0.5, h: 0.06, zoom: 3.5 }, match: p => p.h < 0.075 },
  piel: { vista: { giro: 0, h: 0.5, zoom: 1 }, match: () => true },
};
const geoDe = z => (z && ZONA_GEO[z.id]) || null;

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
  controls.minDistance = 0.35; controls.maxDistance = 6;

  // Piso: anillos tenues
  const piso = new THREE.Group();
  for (const [r, o] of [[0.45, .35], [0.8, .18], [1.2, .08]]) {
    const g = new THREE.RingGeometry(r, r + 0.004, 96);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: o }));
    m.rotation.x = -Math.PI / 2; piso.add(m);
  }
  scene.add(piso);

  const AZUL = new THREE.Color(0x6fb6ff), GRIS = new THREE.Color(0x8a929c);
  let cuerpo, bordes, puntos = [], puntosBorde = [], marcador;

  const matCuerpo = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: `
      attribute float hl; varying float vHl; varying vec3 vN; varying vec3 vV;
      void main() {
        vHl = hl; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float t; varying float vHl; varying vec3 vN; varying vec3 vV;
      void main() {
        float fr = pow(1.0 - abs(dot(vN, vV)), 2.2);
        vec3 base = vec3(0.075, 0.085, 0.10) + vec3(0.55, 0.58, 0.62) * fr;
        vec3 azul = vec3(0.30, 0.62, 1.0);
        float pulso = 0.75 + 0.25 * sin(t * 2.5);
        vec3 c = mix(base, base * 0.6 + azul * (0.35 + 0.65 * fr) * pulso, vHl);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const matBordes = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 });

  function normalizar(v) { return { h: v.y / ALTO, lx: Math.abs(v.x) / ALTO, front: v.z < 0 }; }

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

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) puntos.push(normalizar(new THREE.Vector3().fromBufferAttribute(pos, i)));
    geo.setAttribute("hl", new THREE.BufferAttribute(new Float32Array(pos.count), 1));
    cuerpo = new THREE.Mesh(geo, matCuerpo);

    const eg = new THREE.EdgesGeometry(geo, 8);
    const ep = eg.attributes.position;
    for (let i = 0; i < ep.count; i++) puntosBorde.push(normalizar(new THREE.Vector3().fromBufferAttribute(ep, i)));
    eg.setAttribute("color", new THREE.BufferAttribute(new Float32Array(ep.count * 3), 3));
    bordes = new THREE.LineSegments(eg, matBordes);

    marcador = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.036, 48),
      new THREE.MeshBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: .9, side: THREE.DoubleSide, depthTest: false }));
    marcador.renderOrder = 10;
    scene.add(cuerpo, bordes, marcador);
    pintarZona(true);
  });

  let escalaMarcador = 1, destino = { target: new THREE.Vector3(0, 0.9, 0), pos: new THREE.Vector3(0, 0.9, 4.2) }, volando = 0;

  pintarZona = function (instantaneo) {
    if (!cuerpo) return;
    const paso = PASOS[estado.paso];
    const z = geoDe(ZONAS.find(z => z.id === paso.id));
    const hl = cuerpo.geometry.attributes.hl, col = bordes.geometry.attributes.color;
    const cen = new THREE.Vector3(); let n = 0;
    const pos = cuerpo.geometry.attributes.position;
    for (let i = 0; i < puntos.length; i++) {
      const on = z && z.match(puntos[i]);
      hl.array[i] = on ? (z.tenue ? 0.35 : 1) : 0;
      if (on) { cen.add(new THREE.Vector3().fromBufferAttribute(pos, i)); n++; }
    }
    hl.needsUpdate = true;
    for (let i = 0; i < puntosBorde.length; i++) {
      const on = z && z.match(puntosBorde[i]);
      const c = on && !z.tenue ? AZUL : GRIS;
      col.array[i * 3] = c.r; col.array[i * 3 + 1] = c.g; col.array[i * 3 + 2] = c.b;
    }
    col.needsUpdate = true;

    const v = z ? z.vista : { giro: 0.3, h: 0.5, zoom: 1 };
    const dist = 4.2 / v.zoom, ty = v.h * ALTO;
    destino.target.set(0, ty, 0);
    destino.pos.set(Math.sin(v.giro) * dist, ty + 0.12 / v.zoom + 0.1, -Math.cos(v.giro) * dist);
    marcador.visible = !!(z && !z.tenue && n && v.zoom > 1.5); escalaMarcador = Math.min(1, 3 / v.zoom);
    if (n) { cen.divideScalar(n); marcador.position.copy(cen); }
    if (instantaneo) { controls.target.copy(destino.target); camera.position.copy(destino.pos); }
    else volando = 1;
  }

  // Clic en el cuerpo → zona más específica que contiene el punto
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down;
  renderer.domElement.addEventListener("pointerdown", e => down = [e.clientX, e.clientY]);
  renderer.domElement.addEventListener("pointerup", e => {
    if (!cuerpo || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObject(cuerpo)[0]; if (!hit) return;
    const p = normalizar(hit.point);
    const orden = ["ojos", "boca", "oidos", "nariz", "cuello", "brazos", "pecho", "espalda", "abdomen", "genital", "pies", "piernas", "cabeza"];
    const id = orden.find(id => ZONA_GEO[id]?.match(p));
    if (id) ir(PASOS.findIndex(s => s.id === id));
  });

  function resize() {
    const w = cont.clientWidth, h = cont.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize); resize();

  const reloj = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = reloj.getElapsedTime();
    matCuerpo.uniforms.t.value = t;
    if (volando > 0) {
      controls.target.lerp(destino.target, 0.08); camera.position.lerp(destino.pos, 0.08);
      volando = controls.target.distanceTo(destino.target) + camera.position.distanceTo(destino.pos) > 0.002 ? 1 : 0;
    }
    if (marcador?.visible) { marcador.lookAt(camera.position); marcador.scale.setScalar(escalaMarcador * (1 + 0.15 * Math.sin(t * 3))); }
    controls.update(); renderer.render(scene, camera);
  });
  renderer.domElement.addEventListener("wheel", () => volando = 0);
  renderer.domElement.addEventListener("pointerdown", () => volando = 0);

}
