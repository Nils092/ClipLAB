// imakio – Entwurf „Baukasten“: dunkle Bühne, ein 3D-Objekt aus 64 Bausteinen, das beim Scrollen
// vom Würfel zur Wolke (sammeln), zur Wand (sortieren) und zur Skyline (bauen) wird. Darunter ein Kartenhaus mit echter Physik.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import * as CANNON from "cannon-es";

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 2)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; return r;
}
function studio(scene, renderer) {
  scene.background = new THREE.Color(0x030409); scene.fog = new THREE.Fog(0x030409, 11, 26);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42;
  const key = new THREE.DirectionalLight(0xffffff, 1.75); key.position.set(4.5, 8, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); key.shadow.bias = -0.0004; key.shadow.radius = 6; scene.add(key);
  const rim = new THREE.PointLight(0x2f6bff, 120, 30); rim.position.set(-6, 2.5, -4); scene.add(rim);
  const warm = new THREE.PointLight(0x8fb2ff, 40, 20); warm.position.set(5, -1, 5); scene.add(warm);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x05060d, roughness: 0.5, metalness: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor); return { key, rim, floor };
}
function composer(renderer, scene, camera, strength) {
  const c = new EffectComposer(renderer); c.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), strength, 0.7, 0.82); c.addPass(bloom); c.addPass(new OutputPass()); return { c, bloom };
}
function wordTexture(word, italic) {
  const cv = document.createElement("canvas"); cv.width = 2048; cv.height = 512; const g = cv.getContext("2d");
  g.font = (italic ? "italic " : "") + '800 360px "Bodoni Moda", "Playfair Display", Georgia, serif'; g.textAlign = "center"; g.textBaseline = "middle";
  let w = g.measureText(word).width; if (w > 1960) { g.font = g.font.replace("360px", Math.floor(360 * 1960 / w) + "px"); }
  g.fillStyle = "#fff"; g.fillText(word, 1024, 270); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ================================ Bühne 1: der Baukasten ================================
function blocksStage() {
  const wrap = document.querySelector(".stage"), canvas = document.getElementById("gl"); if (!wrap || !canvas) return;
  const renderer = makeRenderer(canvas), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  const { rim, floor } = studio(scene, renderer); floor.position.y = -3.1;
  const { c: fx, bloom } = composer(renderer, scene, camera, 0.55);

  const N = 64, S = 0.56, G = 0.075, U = S + G;
  const geo = new RoundedBoxGeometry(S, S, S, 4, 0.075), mat = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.6, envMapIntensity: 1.25, emissive: 0x2f6bff, emissiveIntensity: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.castShadow = mesh.receiveShadow = true; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const group = new THREE.Group(); group.add(mesh); scene.add(group);
  const COL = [new THREE.Color(0xf1f3ff), new THREE.Color(0x2f6bff), new THREE.Color(0x10142c)], kind = [];
  for (let i = 0; i < N; i++) kind.push(i % 3);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kind[i], kind[j]] = [kind[j], kind[i]]; }
  kind.forEach((k, i) => mesh.setColorAt(i, COL[k])); mesh.instanceColor.needsUpdate = true;

  // vier Ordnungen derselben 64 Steine
  const L = [0, 1, 2, 3].map(() => ({ p: new Float32Array(N * 3), q: [] }));
  const put = (l, i, x, y, z, q) => { L[l].p.set([x, y, z], i * 3); L[l].q[i] = q || new THREE.Quaternion(); };
  for (let i = 0; i < N; i++) { const x = i % 4, y = (i >> 2) % 4, z = i >> 4; put(0, i, (x - 1.5) * U, (y - 1.5) * U, (z - 1.5) * U); }          // Würfel
  for (let i = 0; i < N; i++) { const r = 2.2 + rnd() * 2.6, a = rnd() * 6.283, b = Math.acos(2 * rnd() - 1);                                          // Wolke
    put(1, i, r * Math.sin(b) * Math.cos(a) * 1.25, r * Math.cos(b) * 0.78, r * Math.sin(b) * Math.sin(a) * 0.8, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3))); }
  const byKind = [...Array(N).keys()].sort((a, b) => kind[a] - kind[b] || a - b);                                                                    // Wand, nach Farbe sortiert
  const tall = innerWidth / innerHeight < 1.05;
  byKind.forEach((i, n) => { if (tall) { const row = Math.floor(n / 8), col = n % 8, gap = row >= 6 ? 2 : row >= 3 ? 1 : 0; put(2, i, (col - 3.5) * U, (3.5 - row) * U - (gap - 1) * 0.34, 0); }
    else { const col = Math.floor(n / 4), row = n % 4, gap = col >= 11 ? 2 : col >= 6 ? 1 : 0; put(2, i, (col - 7.5) * U * 0.98 + (gap - 1) * 0.42, (row - 1.5) * U, 0); } });
  const H = [2, 4, 3, 6, 4, 5, 3, 5, 3, 5, 4, 6, 2, 4, 5, 3]; let n = 0;                                                                                          // Skyline: 16 Türme, zusammen 64 Steine
  H.forEach((h, c) => { for (let k = 0; k < h; k++) { const i = byKind[(n * 23) % N]; put(3, i, ((c % 8) - 3.5) * U * 1.22, k * U - 2.1, (c < 8 ? -0.62 : 0.62) * U * 1.22); n++; } });
  const delay = Float32Array.from({ length: N }, () => rnd());

  // große Wörter hinter dem Objekt
  const WORDS = ["I make it.", "sammeln", "sortieren", "bauen", "live."], planes = WORDS.map((w, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(17, 4.25), new THREE.MeshBasicMaterial({ map: wordTexture(i ? w.toUpperCase() : w, i === 0), transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false, color: 0x8a9bd0 }));
    m.position.set(0, tall ? 2.6 : 0.55, -4.6); if (tall) m.scale.setScalar(0.5); scene.add(m); return m; });

  const ptr = new THREE.Vector2(9, 9), ray = new THREE.Raycaster(), off = new Float32Array(N * 3), lit = new Float32Array(N);
  let drag = null, rotY = 0, rotX = 0, velY = 0, velX = 0, wave = -9, spin = 0, last = performance.now();
  const local = new THREE.Ray(), inv = new THREE.Matrix4(), v = new THREE.Vector3(), c2 = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), tmpC = new THREE.Color();
  const setPtr = (e) => { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  canvas.addEventListener("pointermove", (e) => { setPtr(e); if (drag) { velY = (e.clientX - drag.x) * 0.006; velX = (e.clientY - drag.y) * 0.004; drag = { x: e.clientX, y: e.clientY, moved: true }; } });
  canvas.addEventListener("pointerdown", (e) => { setPtr(e); drag = { x: e.clientX, y: e.clientY }; });
  addEventListener("pointerup", () => { if (drag && !drag.moved) wave = performance.now() / 1000; drag = null; });
  canvas.addEventListener("pointerleave", () => ptr.set(9, 9));

  const copy = [...document.querySelectorAll(".chap")], dots = [...document.querySelectorAll(".dots i")], hint = document.querySelector(".hint");
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); fx.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener("resize", size); size();
  const progress = () => { const r = wrap.getBoundingClientRect(), span = r.height - innerHeight; return clamp(-r.top / Math.max(1, span)) * 4; };
  let shownP = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now;
    const target = window.__p != null ? window.__p : progress(); shownP += (target - shownP) * Math.min(1, dt * (window.__p != null ? 60 : 5)); const p = shownP;
    const s = clamp(p, 0, 3), i0 = Math.min(2, Math.floor(s)), f = s - i0, glow = ease(clamp((p - 3.15) / 0.7));
    // Haltung: die Wand steht frontal, alles andere dreht sich langsam
    const wall = 1 - clamp(Math.abs(s - 2) / 0.75), face = ease(clamp(wall));
    if (!drag) { velY *= 0.94; velX *= 0.9; } rotY += velY; rotX = clamp(rotX + velX, -0.6, 0.6); if (!drag) { rotX *= 0.96; }
    if (!reduce) spin += dt * 0.16 * (1 - face);
    const sky = ease(clamp((s - 2.35) / 0.65)), hero = ease(clamp(1 - s / 0.6)), narrow = camera.aspect < 1.05, dist = (narrow ? 19 : 12.5) + face * (narrow ? 4 : 3.5) + sky * (narrow ? 6 : 2.2); scene.fog.near = dist * 0.85; scene.fog.far = dist * 0.85 + 15;
    camera.position.set(0, 0.6 + (1 - face) * 0.5, dist); camera.lookAt(0, -0.1, 0);
    const free = spin + rotY + 0.6, calm = Math.sin(t * 0.22) * 0.42 + rotY * 0.5 - 0.35;
    group.rotation.set(mix(0.32, 0.02, face) * (1 - sky * 0.6) + rotX, mix(mix(free, calm, sky), rotY * 0.25, face), 0);
    group.position.set(narrow ? 0 : hero * 2.7, mix(0.15, 0, face) + glow * 0.1 + (narrow ? hero * 1.4 : 0), 0);
    group.updateMatrixWorld(); inv.copy(group.matrixWorld).invert(); ray.setFromCamera(ptr, camera); local.copy(ray.ray).applyMatrix4(inv);
    const A = L[i0], B = L[i0 + 1], wv = t - wave;
    for (let i = 0; i < N; i++) {
      const k = ease(clamp(f * 1.45 - delay[i] * 0.45)), arc = Math.sin(k * Math.PI) * 0.55;
      let x = mix(A.p[i * 3], B.p[i * 3], k), y = mix(A.p[i * 3 + 1], B.p[i * 3 + 1], k) + arc, z = mix(A.p[i * 3 + 2], B.p[i * 3 + 2], k);
      if (i0 === 1 || (i0 === 0 && f > 0) ) { const drift = i0 === 1 ? 1 - k : k; y += Math.sin(t * 0.7 + i) * 0.09 * drift; x += Math.cos(t * 0.5 + i * 1.7) * 0.07 * drift; }
      // der Zeiger schiebt Steine zur Seite, ein Klick schickt eine Welle hindurch
      v.set(x, y, z); local.closestPointToPoint(v, c2); const d = v.distanceTo(c2); let px = 0, py = 0, pz = 0, hot = 0;
      if (d < 1.5 && ptr.x < 5) { const w = (1 - d / 1.5); hot = w; const inv1 = 1 / Math.max(d, 0.001); px = (x - c2.x) * inv1 * w * 0.75; py = (y - c2.y) * inv1 * w * 0.75; pz = (z - c2.z) * inv1 * w * 0.75; }
      if (wv > 0 && wv < 1.6) { const r = Math.hypot(x, y, z), w = Math.exp(-Math.pow((r - wv * 6) / 0.9, 2)) * (1 - wv / 1.6), n1 = 1 / Math.max(r, 0.2); px += x * n1 * w * 0.9; py += y * n1 * w * 0.9; pz += z * n1 * w * 0.9; hot = Math.max(hot, w); }
      off[i * 3] += (px - off[i * 3]) * 0.16; off[i * 3 + 1] += (py - off[i * 3 + 1]) * 0.16; off[i * 3 + 2] += (pz - off[i * 3 + 2]) * 0.16; lit[i] += (hot - lit[i]) * 0.12;
      q.copy(A.q[i]).slerp(B.q[i], k); M.compose(v.set(x + off[i * 3], y + off[i * 3 + 1], z + off[i * 3 + 2]), q, one); mesh.setMatrixAt(i, M);
      tmpC.copy(COL[kind[i]]).lerp(COL[0], clamp(lit[i] * 0.9 + (kind[i] === 2 ? glow * 0.25 : 0))); mesh.setColorAt(i, tmpC);
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    mat.emissiveIntensity = glow * 0.2; bloom.strength = 0.42 + glow * 0.4; rim.intensity = 120 + glow * 200;
    planes.forEach((m, i) => { const o = clamp(1 - Math.abs(p - (i === 4 ? 3.75 : i)) / (i === 4 ? 0.5 : 0.55)); m.material.opacity = i === 0 ? 0 : ease(o) * (i === 4 ? 0.8 : 0.5); m.position.z = -4.6 - (1 - o) * 1.2; m.visible = o > 0.001; });
    const ch = Math.round(clamp(p, 0, 4)); copy.forEach((el, i) => el.classList.toggle("on", i === ch)); dots.forEach((el, i) => el.classList.toggle("on", i === ch)); if (hint) hint.classList.toggle("off", p > 0.35);
    const r = wrap.getBoundingClientRect(); if (window.__p != null || (r.bottom > -40 && r.top < innerHeight + 40)) fx.render();
    requestAnimationFrame(frame);
  }
  document.fonts.ready.then(() => { planes.forEach((m, i) => { m.material.map = wordTexture(i ? WORDS[i].toUpperCase() : WORDS[i], i === 0); m.material.needsUpdate = true; }); requestAnimationFrame(frame); });
}

// ================================ Bühne 2: das Kartenhaus ================================
function cardStage() {
  const sec = document.querySelector(".house"), canvas = document.getElementById("gl2"); if (!sec || !canvas) return;
  const renderer = makeRenderer(canvas), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const st = studio(scene, renderer); st.key.intensity = 1.1; st.rim.intensity = 40; renderer.toneMappingExposure = 0.8; scene.environmentIntensity = 0.25; const { c: fx, bloom } = composer(renderer, scene, camera, 0.18); bloom.threshold = 0.93;
  const W = 1.0, Hh = 1.5, T = 0.022, lean = 0.3, world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) }); world.allowSleep = true;
  world.defaultContactMaterial.friction = 0.55; world.defaultContactMaterial.restitution = 0.08;
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() }); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(ground);
  const ideas = ["… Rechnungen sich selbst sortieren?", "… lange Videos ihre besten Momente finden?", "… der Verein ohne Zettel plant?", "… das Café weiß, was morgen ausgeht?", "… Proben sich selbst aufnehmen?", "… Ersatzteile per Foto gefunden werden?"];
  const face = (i) => { const cv = document.createElement("canvas"); cv.width = 512; cv.height = 768; const g = cv.getContext("2d"), blue = i % 3 === 1;
    g.fillStyle = blue ? "#2f6bff" : "#f1f3ff"; g.fillRect(0, 0, 512, 768); g.fillStyle = blue ? "#fff" : "#0b0e1f"; g.font = '700 30px "Poppins", sans-serif'; g.fillText(String(i + 1).padStart(2, "0"), 44, 78); g.textAlign = "right"; g.fillText("WAS WÄRE, WENN", 468, 78); g.textAlign = "left";
    g.font = '800 64px "Bodoni Moda", Georgia, serif'; const words = ideas[i % ideas.length].split(" "); let line = "", y = 330; words.forEach((w) => { if (g.measureText(line + w).width > 420) { g.fillText(line, 44, y); line = ""; y += 74; } line += w + " "; }); g.fillText(line, 44, y);
    g.font = '500 26px "Poppins", sans-serif'; g.fillText("imakio", 44, 716); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const back = (() => { const cv = document.createElement("canvas"); cv.width = 512; cv.height = 768; const g = cv.getContext("2d"); g.fillStyle = "#0d1126"; g.fillRect(0, 0, 512, 768); g.strokeStyle = "#2f6bff"; g.lineWidth = 6; g.strokeRect(34, 34, 444, 700);
    g.fillStyle = "#f1f3ff"; g.font = '700 84px "Poppins", sans-serif'; g.textAlign = "center"; g.fillText("imakio", 256, 400); g.fillStyle = "#2f6bff"; g.fillRect(196, 424, 120, 9); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const edge = new THREE.MeshStandardMaterial({ color: 0xdfe4f7, roughness: 0.6 }), backM = new THREE.MeshStandardMaterial({ map: back, roughness: 0.45, metalness: 0.1 });
  const cards = [], geo = new THREE.BoxGeometry(W, Hh, T);
  const QY = new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.PI / 2), QX = new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
  const add = (x, y, z, leanZ) => { const i = cards.length, m = new THREE.Mesh(geo, [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: face(i), roughness: 0.75, metalness: 0, color: 0xc9cede }), backM]); m.castShadow = m.receiveShadow = true; scene.add(m);
    const b = new CANNON.Body({ mass: 0.06, shape: new CANNON.Box(new CANNON.Vec3(W / 2, Hh / 2, T / 2)), linearDamping: 0.05, angularDamping: 0.08, allowSleep: true, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.6 });
    b.position.set(x, y, z); if (leanZ === null) b.quaternion.copy(QY.mult(QX)); else b.quaternion.copy(new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(0, 0, 1), leanZ).mult(QY)); world.addBody(b); b.sleep(); cards.push({ m, b, lean: leanZ, p0: b.position.clone(), q0: b.quaternion.clone() }); };
  // Kartenhaus: Paare lehnen aneinander (Λ), darauf liegt je eine Karte als Decke
  const rise = Math.cos(lean) * Hh, half = Math.sin(lean) * Hh / 2, pitch = half * 4 + 0.06;
  const level = (count, y0, x0) => { for (let k = 0; k < count; k++) { const cx = x0 + k * pitch; add(cx - half, y0 + rise / 2, 0, -lean); add(cx + half, y0 + rise / 2, 0, lean); }
    for (let k = 0; k < count - 1; k++) add(x0 + k * pitch + pitch / 2, y0 + rise + T, 0, null); };
  level(3, 0, -pitch); level(2, rise + T * 2.2, -pitch / 2); level(1, (rise + T * 2.2) * 2, 0);
  const sync = () => cards.forEach((c) => { c.m.position.copy(c.b.position); c.m.quaternion.copy(c.b.quaternion); }); sync();
  let fallen = false, rebuild = -1, visible = false, last = performance.now(), swing = 0;
  const btn = sec.querySelector(".again"), note = sec.querySelector(".tip");
  const topple = (e) => { if (fallen || rebuild >= 0) return; fallen = true; sec.classList.add("down"); const r = canvas.getBoundingClientRect(), side = e && e.clientX ? Math.sign(e.clientX - (r.left + r.width / 2)) || 1 : 1;
    world.defaultContactMaterial.friction = 0.1;
    cards.forEach((c) => { c.b.wakeUp(); const out = c.lean === null ? 0 : Math.sign(c.lean);   // die Füße der schrägen Karten rutschen nach außen weg
      c.b.applyImpulse(new CANNON.Vec3(out * (0.07 + rnd() * 0.05) - side * 0.025, 0, (rnd() - 0.5) * 0.09), new CANNON.Vec3(0, c.lean === null ? 0 : -Hh * 0.42, 0)); }); };
  canvas.addEventListener("pointerenter", topple); canvas.addEventListener("pointerdown", topple);
  if (btn) btn.addEventListener("click", () => { if (!fallen || rebuild >= 0) return; rebuild = 0; cards.forEach((c) => { c.b.sleep(); c.from = { p: c.b.position.clone(), q: new THREE.Quaternion(c.b.quaternion.x, c.b.quaternion.y, c.b.quaternion.z, c.b.quaternion.w) }; c.to = new THREE.Quaternion(c.q0.x, c.q0.y, c.q0.z, c.q0.w); }); });
  window.__topple = () => topple({ clientX: 0 }); window.__step = (n) => { for (let i = 0; i < n; i++) world.step(1 / 60); sync(); fx.render(); };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); fx.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener("resize", size); size(); new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { rootMargin: "200px" }).observe(sec);
  const q = new THREE.Quaternion();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (visible || window.__p != null) {
      if (rebuild >= 0) { rebuild = Math.min(1, rebuild + dt / 1.5);
        cards.forEach((c, i) => { const k = ease(clamp(rebuild * 1.6 - (i / cards.length) * 0.6)); c.b.position.set(mix(c.from.p.x, c.p0.x, k), mix(c.from.p.y, c.p0.y, k) + Math.sin(k * Math.PI) * 1.1, mix(c.from.p.z, c.p0.z, k)); q.copy(c.from.q).slerp(c.to, k); c.b.quaternion.set(q.x, q.y, q.z, q.w); c.b.velocity.setZero(); c.b.angularVelocity.setZero(); });
        if (rebuild === 1) { rebuild = -1; fallen = false; world.defaultContactMaterial.friction = 0.55; sec.classList.remove("down"); cards.forEach((c) => { c.b.position.copy(c.p0); c.b.quaternion.copy(c.q0); c.b.sleep(); }); } }
      else if (fallen) world.step(1 / 60, dt, 3);
      sync(); if (!reduce) swing += dt * 0.12; const narrow = camera.aspect < 1.05, d = narrow ? 17 : 11.5, ang = 0.72 + Math.sin(swing) * 0.22, ox = narrow ? 0 : 2.3, tx = Math.cos(ang) * ox, tz = -Math.sin(ang) * ox;   // schräg von vorn, das Haus steht links im Bild
      camera.position.set(Math.sin(ang) * d + tx, narrow ? 4.4 : 3.0, Math.cos(ang) * d + tz); camera.lookAt(tx, narrow ? 1.1 : 1.9, tz); fx.render();
    }
    requestAnimationFrame(frame);
  }
  document.fonts.ready.then(() => { cards.forEach((c, i) => { c.m.material[4].map = face(i); c.m.material[4].needsUpdate = true; }); requestAnimationFrame(frame); });
}

try { blocksStage(); cardStage(); document.documentElement.classList.add("gl-ok"); } catch (e) { document.documentElement.classList.add("gl-off"); console.error(e); }
