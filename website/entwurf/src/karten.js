// imakio – Kartenhaus im Abschnitt „Ideen-Funke“: ein Haus aus Ideen-Karten mit echter Physik.
// Wer es berührt, bringt es zum Einsturz; „Wieder aufbauen“ (oder ein neuer Funke) setzt es zurück.
// Wird von fx.js erst geladen, wenn der Abschnitt in die Nähe kommt. Quelle: website/entwurf/src/karten.js
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import * as CANNON from "cannon-es";

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function start() {
  const sec = document.getElementById("funke"), canvas = document.getElementById("kartenhaus"); if (!sec || !canvas) return;
  const en = !!(window.imakioLang && window.imakioLang.get() === "en"), css = getComputedStyle(document.body), ACC = (css.getPropertyValue("--acc") || "#2F6BFF").trim();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setClearColor(0x000000, 0); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.75; scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x20242e, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3.5, 8, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, near: 1, far: 26 }); key.shadow.bias = -0.0005; key.shadow.radius = 5; scene.add(key);
  const rim = new THREE.PointLight(new THREE.Color(ACC), 60, 24); rim.position.set(-5, 3, -4); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.5 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const W = 1.0, Hh = 1.5, T = 0.022, lean = 0.3, world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) }); world.allowSleep = true;
  world.defaultContactMaterial.friction = 0.55; world.defaultContactMaterial.restitution = 0.08;
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() }); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(ground);
  const ideas = en
    ? ["… invoices sorted themselves?", "… a stream cut itself into clips?", "… a club planned without paper?", "… your calendar knew your free time?", "… neighbours shared tools?", "… learning felt like a game?"]
    : ["… Rechnungen sich selbst sortieren?", "… ein Stream sich selbst schneidet?", "… der Verein ohne Zettel plant?", "… dein Kalender deine Zeit kennt?", "… Nachbarn Werkzeug teilen?", "… Lernen sich wie ein Spiel anfühlt?"];
  const head = en ? "WHAT IF" : "WAS WÄRE, WENN";
  // Karten im Stil der Seite: dunkel mit feiner Linie, jede dritte in der Akzentfarbe
  const face = (i) => { const cv = document.createElement("canvas"); cv.width = 512; cv.height = 768; const g = cv.getContext("2d"), blue = i % 3 === 1;
    g.fillStyle = blue ? ACC : "#20242e"; g.fillRect(0, 0, 512, 768); g.strokeStyle = blue ? "rgba(255,255,255,.5)" : "rgba(201,206,216,.6)"; g.lineWidth = 5; g.strokeRect(22, 22, 468, 724);
    g.fillStyle = blue ? "#fff" : ACC; g.font = '700 28px "Poppins", sans-serif'; g.fillText(String(i + 1).padStart(2, "0"), 50, 86); g.fillStyle = blue ? "rgba(255,255,255,.85)" : "#a3a8b3"; g.textAlign = "right"; g.fillText(head, 462, 86); g.textAlign = "left";
    g.fillStyle = "#fff"; g.font = 'italic 800 66px "Bodoni Moda", Georgia, serif'; const words = ideas[i % ideas.length].split(" "); let line = "", y = 320; words.forEach((w) => { if (line && g.measureText(line + w).width > 410) { g.fillText(line, 50, y); line = ""; y += 74; } line += w + " "; }); g.fillText(line, 50, y);
    g.font = '700 30px "Poppins", sans-serif'; g.fillText("imakio", 50, 706); g.fillStyle = blue ? "#fff" : ACC; g.fillRect(50, 720, 56, 5);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const back = (() => { const cv = document.createElement("canvas"); cv.width = 512; cv.height = 768; const g = cv.getContext("2d"); g.fillStyle = "#171a22"; g.fillRect(0, 0, 512, 768); g.strokeStyle = ACC; g.lineWidth = 5; g.strokeRect(34, 34, 444, 700);
    g.strokeStyle = "rgba(201,206,216,.14)"; g.lineWidth = 2; for (let k = -768; k < 512; k += 38) { g.beginPath(); g.moveTo(k, 734); g.lineTo(k + 700, 34); g.stroke(); }
    g.fillStyle = "#171a22"; g.fillRect(96, 320, 320, 128); g.fillStyle = "#fff"; g.font = '700 84px "Poppins", sans-serif'; g.textAlign = "center"; g.fillText("imakio", 256, 406); g.fillStyle = ACC; g.fillRect(196, 428, 120, 8);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const edge = new THREE.MeshStandardMaterial({ color: 0xc9ced8, roughness: 0.5 }), backM = new THREE.MeshStandardMaterial({ map: back, roughness: 0.5, metalness: 0.15 });
  const cards = [], geo = new THREE.BoxGeometry(W, Hh, T);
  const QY = new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.PI / 2), QX = new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
  const add = (x, y, z, leanZ) => { const i = cards.length, m = new THREE.Mesh(geo, [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: face(i), roughness: 0.6, metalness: 0.1 }), backM]); m.castShadow = m.receiveShadow = true; scene.add(m);
    const b = new CANNON.Body({ mass: 0.06, shape: new CANNON.Box(new CANNON.Vec3(W / 2, Hh / 2, T / 2)), linearDamping: 0.05, angularDamping: 0.08, allowSleep: true, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.6 });
    b.position.set(x, y, z); if (leanZ === null) b.quaternion.copy(QY.mult(QX)); else b.quaternion.copy(new CANNON.Quaternion().setFromAxisAngle(new CANNON.Vec3(0, 0, 1), leanZ).mult(QY)); world.addBody(b); b.sleep(); cards.push({ m, b, lean: leanZ, p0: b.position.clone(), q0: b.quaternion.clone() }); };
  // Kartenhaus: Paare lehnen aneinander (Λ), darauf liegt je eine Karte als Decke
  const rise = Math.cos(lean) * Hh, half = Math.sin(lean) * Hh / 2, pitch = half * 4 + 0.06;
  const level = (count, y0, x0) => { for (let k = 0; k < count; k++) { const cx = x0 + k * pitch; add(cx - half, y0 + rise / 2, 0, -lean); add(cx + half, y0 + rise / 2, 0, lean); }
    for (let k = 0; k < count - 1; k++) add(x0 + k * pitch + pitch / 2, y0 + rise + T, 0, null); };
  level(3, 0, -pitch); level(2, rise + T * 2.2, -pitch / 2); level(1, (rise + T * 2.2) * 2, 0);
  const sync = () => cards.forEach((c) => { c.m.position.copy(c.b.position); c.m.quaternion.copy(c.b.quaternion); }); sync();

  let down = 0, downAt = 0, fallen = false, rebuild = -1, visible = false, last = performance.now(), swing = 0, armed = 0;
  const btn = sec.querySelector(".kh-again");
  const topple = (e) => { if (fallen || rebuild >= 0 || performance.now() < armed) return; fallen = true; downAt = performance.now(); sec.classList.add("down"); const r = canvas.getBoundingClientRect(), side = e && e.clientX ? Math.sign(e.clientX - (r.left + r.width / 2)) || 1 : 1;
    world.defaultContactMaterial.friction = 0.04;
    cards.forEach((c) => { c.b.wakeUp(); const out = c.lean === null ? 0 : Math.sign(c.lean);   // die Füße der schrägen Karten rutschen nach außen weg
      c.b.applyImpulse(new CANNON.Vec3(out * (0.12 + rnd() * 0.06) - side * 0.03, 0, (rnd() - 0.5) * 0.09), new CANNON.Vec3(0, c.lean === null ? 0 : -Hh * 0.42, 0)); }); };
  const again = () => { if (!fallen || rebuild >= 0) return false; rebuild = 0; cards.forEach((c) => { c.b.sleep(); c.from = { p: c.b.position.clone(), q: new THREE.Quaternion(c.b.quaternion.x, c.b.quaternion.y, c.b.quaternion.z, c.b.quaternion.w) }; c.to = new THREE.Quaternion(c.q0.x, c.q0.y, c.q0.z, c.q0.w); }); return true; };
  canvas.addEventListener("pointermove", topple); canvas.addEventListener("pointerdown", topple);
  if (btn) btn.addEventListener("click", again);
  window.imakioKarten = { topple: () => topple({ clientX: 0 }), again, step(n) { for (let i = 0; i < n; i++) world.step(1 / 60); draw(); }, get fallen() { return fallen; } };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener("resize", size); size(); new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { rootMargin: "120px" }).observe(canvas);
  const q = new THREE.Quaternion();
  function draw() { sync(); const a = camera.aspect, d = 10.1 * Math.max(1, 0.74 / a), ang = 0.62 + Math.sin(swing) * 0.2;   // schräg von vorn; in breiten Feldern rückt die Kamera nicht näher, in schmalen weicht sie zurück
    camera.position.set(Math.sin(ang) * d, 3.3, Math.cos(ang) * d); camera.lookAt(0, 2.15, 0); renderer.render(scene, camera); }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.033, (now - last) / 1000); last = now; if (!visible || document.hidden) return;
    if (rebuild >= 0) { rebuild = Math.min(1, rebuild + dt / 1.4);
      cards.forEach((c, i) => { const k = ease(clamp(rebuild * 1.6 - (i / cards.length) * 0.6)); c.b.position.set(mix(c.from.p.x, c.p0.x, k), mix(c.from.p.y, c.p0.y, k) + Math.sin(k * Math.PI) * 1.1, mix(c.from.p.z, c.p0.z, k)); q.copy(c.from.q).slerp(c.to, k); c.b.quaternion.set(q.x, q.y, q.z, q.w); c.b.velocity.setZero(); c.b.angularVelocity.setZero(); });
      if (rebuild === 1) { rebuild = -1; fallen = false; armed = performance.now() + 700; world.defaultContactMaterial.friction = 0.55; sec.classList.remove("down"); cards.forEach((c) => { c.b.position.copy(c.p0); c.b.quaternion.copy(c.q0); c.b.sleep(); }); } }
    else if (fallen) { world.step(1 / 60, dt, 3); down = (now - downAt) / 1000; if (down > 2.2 && (down > 4.5 || cards.every((c) => c.b.sleepState === 2 || c.b.velocity.lengthSquared() < 0.004))) again(); }   // liegt alles still, stellt sich das Haus von selbst wieder auf
    if (!reduce) swing += dt * 0.16; draw();
  }
  document.fonts.ready.then(() => { cards.forEach((c, i) => { c.m.material[4].map = face(i); c.m.material[4].needsUpdate = true; }); });
  draw(); sec.classList.add("kh-ok"); requestAnimationFrame(frame);
}
try { start(); } catch (e) { const s = document.getElementById("funke"); if (s) s.classList.remove("kh-on"); console.error(e); }
