// Imakio – Bewegung außerhalb der Bühne: Einblenden beim Scrollen, lebendige Funktions-Kacheln, schwebende Kopfzeile,
// Zähler, ClipLab-Schritte, Ideen-Funke, Rechner und die Morgendämmerung am Seitenende. Läuft ohne Bibliothek; ohne JavaScript bleibt alles sichtbar.
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const BASE = new URL(".", (document.currentScript && document.currentScript.src) || location.href);

  // ---- Plattform-Logos: platforms/logos.json nennt die vorhandenen Dateien (z. B. ["youtube.png","twitch.svg"]; ohne Endung gilt .svg); jede ersetzt den Buchstaben in ihrer Kachel ----
  fetch(new URL("platforms/logos.json", BASE), { cache: "no-cache" }).then((r) => r.json()).then((list) => { const file = {}; list.forEach((n) => (file[n.replace(/\.\w+$/, "")] = /\.\w+$/.test(n) ? n : n + ".svg"));
    document.querySelectorAll(".pf[data-pf]").forEach((li) => { const fn = file[li.dataset.pf]; if (!fn) return;
      const img = new Image(); img.alt = ""; img.src = new URL("platforms/" + fn, BASE); img.onload = () => { li.querySelector(".mark").prepend(img); li.classList.add("has-logo"); }; });
  }).catch(() => {});

  // ---- Eigene Fotos: img/fotos.json nennt vorhandene Dateien (z. B. ["traeumen","bauen","teilen"]); sie ersetzen die Zeichnung in der jeweiligen Kachel ----
  fetch(new URL("img/fotos.json", BASE)).then((r) => r.json()).then((list) => {
    ["traeumen", "bauen", "teilen"].forEach((n, k) => { const art = document.querySelectorAll(".tri .art")[k]; if (!art || !list.includes(n)) return;
      const img = new Image(); img.alt = ""; img.className = "foto"; img.src = new URL("img/" + n + ".jpg", BASE); img.onload = () => { art.prepend(img); art.classList.add("has-foto"); }; });
  }).catch(() => {});

  // ---- Lichtfaden: ein Lichtpunkt aus dem Hero begleitet durch die Seite; die Marken am Faden sind die Kapitel ----
  const chapters = [...document.querySelectorAll("main > .story, main > section[id]:not(#partner)")].filter((s, i, a) => s.offsetHeight > 200 && a.indexOf(s) === i && !a.some((o) => o !== s && o.contains(s)));
  if (chapters.length > 3 && document.body.classList.contains("home")) {
    const rail = document.createElement("nav"); rail.className = "thread"; rail.setAttribute("aria-label", "Kapitel");
    const label = (s) => { const e = s.querySelector(".eyebrow"); return e ? e.textContent.replace(/^\s*\d+\s*/, "").trim() : "imakio"; };
    rail.innerHTML = '<i class="th-line"></i><i class="th-dot"></i><span class="th-now"></span>' + chapters.map((s, k) => `<a href="#${s.id || "top"}" style="--t:${(k / (chapters.length - 1) * 100).toFixed(2)}%"><span></span></a>`).join("");
    document.body.appendChild(rail);
    const dot = rail.querySelector(".th-dot"), now = rail.querySelector(".th-now"), marks = [...rail.querySelectorAll("a")]; let curCh = -1;
    marks.forEach((a, k) => { a.addEventListener("mouseenter", () => (a.firstChild.textContent = label(chapters[k]))); a.addEventListener("focus", () => (a.firstChild.textContent = label(chapters[k])));
      a.addEventListener("click", (e) => { e.preventDefault(); scrollTo({ top: chapters[k].getBoundingClientRect().top + scrollY, behavior: reduce ? "auto" : "smooth" }); }); });
    const thread = () => { const y = scrollY + innerHeight * 0.4, tops = chapters.map((s) => s.getBoundingClientRect().top + scrollY); let k = 0; while (k < tops.length - 1 && y >= tops[k + 1]) k++;
      const end = k < tops.length - 1 ? tops[k + 1] : document.documentElement.scrollHeight, p = (k + Math.min(1, Math.max(0, (y - tops[k]) / Math.max(1, end - tops[k]))) * (k < tops.length - 1 ? 1 : 0)) / (tops.length - 1);
      rail.style.setProperty("--p", (p * 100).toFixed(2) + "%"); if (k !== curCh) { curCh = k; marks.forEach((a, n) => a.classList.toggle("on", n <= k)); const c = chapters[k].querySelector(".eyebrow .chap"); now.textContent = (c ? c.textContent + " · " : "") + label(chapters[k]); } };
    addEventListener("scroll", thread, { passive: true }); addEventListener("resize", thread); thread(); setTimeout(thread, 1200);
  }

  const gid = (id) => document.getElementById(id);
  // ---- Idee einreichen: Dialog; der Text geht über WhatsApp oder das Mailprogramm raus ----
  const dlg = gid("ideaDlg");
  if (dlg && dlg.showModal) {
    const form = gid("ideaForm"), done = gid("ideaDone"), txt = gid("ideaText");
    const en = () => document.documentElement.lang === "en";
    document.addEventListener("click", (e) => { const a = e.target.closest("[data-idea]"); if (!a) return; e.preventDefault();
      form.hidden = false; done.hidden = true; if (a.dataset.prefill) txt.value = a.dataset.prefill; if (a.dataset.idea === "spark" && gid("sparkLine")) txt.value = (en() ? "What if " : "Was wäre, wenn ") + gid("sparkLine").textContent.replace(/^…\s*/, "");
      dlg.showModal(); txt.focus(); });
    const msg = () => { if (!form.reportValidity()) return null; const n = gid("ideaName").value.trim(), o = gid("ideaOrt").value.trim();
      return (en() ? "Hi imakio, I have an idea:" : "Hallo imakio, ich habe eine Idee:") + "\n\n" + txt.value.trim() + (n || o ? "\n\n– " + [n, o].filter(Boolean).join(", ") : ""); };
    const sent = () => { form.hidden = true; done.hidden = false; gid("ideaOk").focus(); };
    gid("ideaWa").addEventListener("click", () => { const m = msg(); if (!m) return; open("https://wa.me/4915110526767?text=" + encodeURIComponent(m), "_blank", "noopener"); sent(); });
    gid("ideaMail").addEventListener("click", () => { const m = msg(); if (!m) return; location.href = "mailto:info@imakio.de?subject=" + encodeURIComponent(en() ? "Idea for imakio" : "Idee für imakio") + "&body=" + encodeURIComponent(m); sent(); });
    gid("ideaX").addEventListener("click", () => dlg.close()); gid("ideaOk").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  }

  // ---- Mehr erfahren: Kacheln und Karten öffnen ein Fenster mit den Einzelheiten ----
  const INFO = { de: { more: "Mehr erfahren", close: "Schließen", idea: "Idee dazu einreichen", pre: (t) => `Thema: ${t}\n\nMeine Idee: `,
      cliplab: ["Live", "ClipLab", "Unser erstes Projekt. Aus langen Videos werden kurze Clips – automatisch.", ["Findet die stärksten Momente in Streams, Podcasts und Aufnahmen", "Schneidet ins Hochformat, mit Untertiteln und Titel", "Legt die Clips zum Laden bereit – für TikTok, Reels und Shorts"], [["ClipLab öffnen", "https://cliplab.imakio.de"], ["Mehr über ClipLab", "cliplab/"]]],
      auto: ["Ideen willkommen", "Automatisierung", "Was du jede Woche gleich machst, kann ein Programm übernehmen.", ["Dateien sortieren, umbenennen und ablegen", "Berichte und Auswertungen, die sich selbst erstellen", "Inhalte, die zur geplanten Zeit von selbst rausgehen"]],
      web: ["Ideen willkommen", "Web-Apps", "Werkzeuge, die im Browser laufen. Kein Download, auf jedem Gerät.", ["Ein Link genügt zum Starten", "Läuft am Rechner, am Tablet und am Handy", "Neue Versionen sind sofort da – ohne Update"]],
      mobile: ["In Planung", "Mobile Apps", "Für Ideen, die unterwegs gebraucht werden.", ["Für iOS und Android", "Sinnvoll, wenn Kamera, Mitteilungen oder Nutzung ohne Netz wichtig sind", "Stand heute: geplant – eine imakio-App gibt es noch nicht"]],
      site: ["Ideen willkommen", "Websites", "Klare, schnelle Seiten mit eigenem Charakter.", ["Gestaltung und Technik gehören zusammen", "Schnell geladen, am Handy wie am Rechner", "Das Beispiel: die Seite, auf der du gerade bist"]],
      dream: ["Schritt 01", "Träumen", "Am Anfang steht ein Einfall – egal wie groß oder klein.", ["Zwei Sätze reichen für den Start", "Keine Idee ist zu verrückt für einen ersten Entwurf", "Aussortiert wird später"]],
      build: ["Schritt 02", "Bauen", "Aus dem Einfall wird etwas, das man ausprobieren kann.", ["Erst ein kleiner Entwurf statt langer Planung", "Früh zeigen, früh dazulernen", "Stück für Stück besser werden"]],
      share: ["Schritt 03", "Teilen", "Was fertig ist, geht raus in die Welt.", ["Mit eigener Adresse im Netz", "Für echte Menschen, die es nutzen", "Das erste Beispiel: ClipLab"]] },
    en: { more: "Learn more", close: "Close", idea: "Submit an idea for this", pre: (t) => `Topic: ${t}\n\nMy idea: `,
      cliplab: ["Live", "ClipLab", "Our first project. Long videos become short clips – automatically.", ["Finds the strongest moments in streams, podcasts and recordings", "Cuts to vertical, with subtitles and a title", "Gets clips ready to download – for TikTok, Reels and Shorts"], [["Open ClipLab", "https://cliplab.imakio.de"], ["More about ClipLab", "cliplab/"]]],
      auto: ["Ideas welcome", "Automation", "Whatever you do the same way every week, a program can take over.", ["Sorting, renaming and filing files", "Reports and evaluations that build themselves", "Content that goes out by itself at the planned time"]],
      web: ["Ideas welcome", "Web apps", "Tools that run in the browser. No download, on any device.", ["A link is all it takes to start", "Runs on desktop, tablet and phone", "New versions are there at once – no update needed"]],
      mobile: ["Planned", "Mobile apps", "For ideas that are needed on the go.", ["For iOS and Android", "Makes sense when camera, notifications or offline use matter", "As of today: planned – there is no imakio app yet"]],
      site: ["Ideas welcome", "Websites", "Clear, fast sites with a character of their own.", ["Design and technology belong together", "Loads fast, on phone and desktop alike", "The example: the site you are on right now"]],
      dream: ["Step 01", "Dream", "It starts with a thought – however big or small.", ["Two sentences are enough to start", "No idea is too wild for a first draft", "Sorting comes later"]],
      build: ["Step 02", "Build", "The thought becomes something you can try out.", ["A small draft first instead of long planning", "Show early, learn early", "Get better piece by piece"]],
      share: ["Step 03", "Share", "What is finished goes out into the world.", ["With its own address on the web", "For real people who use it", "The first example: ClipLab"]] } };
  const infoDlg = gid("infoDlg");
  if (infoDlg && infoDlg.showModal) {
    const L = () => INFO[document.documentElement.lang === "en" ? "en" : "de"], esc = (t) => t.replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]));
    const openInfo = (key) => { const l = L(), [tag, title, lead, pts, links] = l[key]; gid("infoTag").textContent = tag; gid("infoT").textContent = title; gid("infoLead").textContent = lead; gid("infoPts").innerHTML = pts.map((t) => "<li>" + esc(t) + "</li>").join("");
      gid("infoGo").innerHTML = (links ? links.map(([t, u], k) => `<a class="pill${k ? " ghost" : ""}" href="${u}">${esc(t)}</a>`).join("") : `<a class="pill" href="#kontakt" data-idea data-prefill="${esc(l.pre(title))}">${esc(l.idea)}</a>`) + `<button type="button" class="pill ghost" data-close>${esc(l.close)}</button>`;
      infoDlg.showModal(); gid("infoX").focus(); };
    const wire = (el, key) => { if (!el) return; el.dataset.info = key; el.tabIndex = 0; el.setAttribute("role", "button"); const cap = el.querySelector(".wcap") || el; if (!cap.querySelector(".more")) { const m = document.createElement("span"); m.className = "more"; cap.appendChild(m); }
      const go = (e) => { if (e.target.closest("a, button, [data-idea]")) return; e.preventDefault(); openInfo(key); }; el.addEventListener("click", go); el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(e); }); };
    const label = () => document.querySelectorAll(".more").forEach((m) => (m.textContent = L().more + " +"));
    ["auto", "web", "mobile", "site"].forEach((k, i) => wire(document.querySelectorAll(".wgrid .wk")[i], k)); ["dream", "build", "share"].forEach((k, i) => wire(document.querySelectorAll(".tri article")[i], k));
    const you = document.querySelector(".wk-you"); if (you) { you.style.cursor = "pointer"; you.addEventListener("click", (e) => { if (!e.target.closest("a")) { const a = you.querySelector("[data-idea]"); if (a) a.click(); } }); }
    label(); addEventListener("langchange", () => setTimeout(label, 0));
    infoDlg.addEventListener("click", (e) => { if (e.target === infoDlg || e.target.closest("[data-close], #infoX, [data-idea]")) infoDlg.close(); });
  }

  // ---- Handy-Leiste: erscheint nach dem Hero, verschwindet am Kontakt-Abschnitt ----
  const dock = gid("dock"), kontakt = gid("kontakt");
  if (dock) { const dk = () => dock.classList.toggle("show", scrollY > innerHeight * 0.9 && (!kontakt || kontakt.getBoundingClientRect().top > innerHeight * 0.7)); addEventListener("scroll", dk, { passive: true }); dk(); }

  // ---- Ideen-Maschine im Hero ----
  const wishF = gid("wish");
  if (wishF) { const EX = { de: ["Rakete", "Mainz", "Herz", "Welt", "Mut", "Baukasten"], en: ["Rocket", "Mainz", "Heart", "World", "Brave", "Build"] }; let n = 0; const inp = gid("wishIn");
    wishF.addEventListener("submit", (e) => { e.preventDefault(); const list = EX[document.documentElement.lang === "en" ? "en" : "de"], w = inp.value.trim() || list[n++ % list.length];
      if (window.imakioWish && window.imakioWish(w)) { scrollTo({ top: 0, behavior: "smooth" }); inp.value = ""; inp.placeholder = list[n % list.length]; inp.blur(); } }); }

  // ---- Kapitelzahl: blendet groß hinter der Überschrift auf, wenn der Abschnitt ins Bild kommt ----
  if ("IntersectionObserver" in window) { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("seen"); io.unobserve(e.target); } }), { threshold: 0.25 });
    document.querySelectorAll("section").forEach((s) => { const c = s.querySelector(".eyebrow .chap"); if (c) { s.dataset.chap = c.textContent.trim(); io.observe(s); } }); }

  // ---- 30-Sekunden-Check: zwei Fragen, ein Weg ----
  const quiz = gid("quiz");
  if (quiz) { const steps = [...quiz.querySelectorAll(".quiz-step")], bar = quiz.querySelector(".quiz-bar i"), ans = [];
    const R = { de: { web: ["Web-App", "Ein Werkzeug im Browser: ohne Installation, am Rechner wie auf dem Handy."], app: ["Mobile App", "Eine App für die Hosentasche, für iOS und Android."], auto: ["Automatisierung", "Ein Programm, das die Handgriffe im Hintergrund übernimmt."], open: ["Erzähl sie uns", "Den passenden Weg finden wir gemeinsam – du brauchst nur den Einfall."],
        who: { ich: "für dich selbst", team: "für dein Team", alle: "für alle da draußen" }, lead: "Dein Weg: ", pre: (w, p) => `Weg: ${w} · gedacht ${p}\n\nMeine Idee: ` },
      en: { web: ["Web app", "A tool in the browser: no install, on desktop and phone alike."], app: ["Mobile app", "An app for your pocket, for iOS and Android."], auto: ["Automation", "A program that takes over the routine work in the background."], open: ["Just tell us", "We’ll find the right way together – all you need is the spark."],
        who: { ich: "for yourself", team: "for your team", alle: "for everyone out there" }, lead: "Your way: ", pre: (w, p) => `Way: ${w} · meant ${p}\n\nMy idea: ` } };
    const show = (n) => { steps.forEach((s, k) => s.classList.toggle("on", k === n)); bar.style.transform = `scaleX(${n / 2})`; };
    quiz.addEventListener("click", (e) => { const b = e.target.closest(".quiz-opts button"); if (b) { const n = +b.closest(".quiz-step").dataset.q; ans[n] = b.dataset.v;
        if (n === 1) { const L = R[document.documentElement.lang === "en" ? "en" : "de"], w = L[ans[0]]; gid("quizWay").innerHTML = L.lead + "<em>" + w[0] + "</em>"; gid("quizTxt").textContent = w[1]; gid("quizGo").dataset.prefill = L.pre(w[0], L.who[ans[1]]); }
        show(n + 1); }
      if (e.target.closest("#quizAgain")) show(0); }); show(0); }

  // ---- Lichtkegel: Karten leuchten dort auf, wo der Zeiger ist ----
  if (matchMedia("(hover: hover)").matches) document.querySelectorAll(".wk, .tri article, .pf, .post, .numbers div").forEach((c) => { c.classList.add("spot");
    c.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px"); }); });

  // ---- Lesefortschritt: feine Linie am oberen Rand ----
  const prog = document.createElement("i"); prog.className = "readbar"; prog.setAttribute("aria-hidden", "true"); document.body.appendChild(prog);
  const readP = () => { const max = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`; };
  addEventListener("scroll", readP, { passive: true }); addEventListener("resize", readP); readP();

  // ---- Hero-Überschrift: jedes Wort bekommt seinen eigenen Auftritt ----
  const splitHero = () => { const h1 = document.querySelector('.head[data-step="0"] h1'); if (!h1 || h1.querySelector(".w")) return; let i = 0;
    const wrap = (node) => { [...node.childNodes].forEach((ch) => {
      if (ch.nodeType === 3) { const frag = document.createDocumentFragment(); ch.textContent.split(/(\s+)/).forEach((part) => { if (!part) return; if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
          const sp = document.createElement("span"); sp.className = "w"; sp.style.setProperty("--i", i++); sp.textContent = part; frag.appendChild(sp); }); node.replaceChild(frag, ch); }
      else if (ch.nodeType === 1 && ch.tagName === "EM") { ch.classList.add("w"); ch.style.setProperty("--i", i++); } }); };
    wrap(h1); h1.querySelectorAll(".w").forEach((w) => w.addEventListener("animationend", () => w.classList.add("done"), { once: true })); };   // danach ohne eigene Ebene: sonst flimmern Umlautpunkte über der Zeile
  splitHero(); addEventListener("langchange", () => setTimeout(splitHero, 0));

  // ---- Kopfzeile: schrumpft zur Glas-Leiste, sobald gescrollt wird ----
  const top = document.querySelector(".top");
  if (top) { const f = () => top.classList.toggle("scrolled", scrollY > 30); addEventListener("scroll", f, { passive: true }); f(); }

  // ---- Clip-Wand: nur im ersten Kapitel der Story sichtbar ----
  const wall = document.getElementById("clipwall"), first = document.querySelector('.head[data-step="0"]');
  if (wall && first) new MutationObserver(() => wall.classList.toggle("on", first.classList.contains("on"))).observe(first, { attributes: true, attributeFilter: ["class"] });

  // ---- Tiefenmodell: Die Seite ist in Ebenen gestaffelt. Jeder Abschnitt kommt aus der Tiefe, steht beim Lesen ruhig
  //      und zieht dann an der Kamera vorbei. Fluchtpunkt ist immer die Bildschirmmitte; die Seitenlänge bleibt gleich.
  //      DEPTH.far / DEPTH.near = Weg in px (hinten / vorn), DEPTH.cam = Brennweite. ?tiefe=0 schaltet es ab. ----
  const DEPTH = { far: 300, near: 170, cam: 1100 };
  if (!reduce && !/[?&]tiefe=0/.test(location.search)) {
    const layers = [...document.querySelectorAll("main > section")].filter((s) => !s.matches(".story") && s.id !== "partner");
    const top = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
    const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => v * v * (3 - 2 * v);
    let wait = false;
    const depth = () => { wait = false; const vh = innerHeight, k = innerWidth < 760 ? 0.5 : 1, sy = scrollY;
      layers.forEach((el) => { const t = top(el) - sy, b = t + el.offsetHeight;
        if (t > vh + 40 || b < -40) { if (el.dataset.z !== "off") { el.dataset.z = "off"; el.style.transform = ""; el.style.opacity = ""; el.style.setProperty("--t", 0); } return; }
        const e = ease(clamp((vh - t) / (vh * 0.62))), l = clamp((vh * 0.4 - b) / (vh * 0.4)), z = -DEPTH.far * k * (1 - e) + DEPTH.near * k * l * l;
        el.dataset.z = "on"; el.style.setProperty("--t", ((1 - e) - l).toFixed(3));
        if (Math.abs(z) < 0.5) { el.style.transform = ""; el.style.opacity = ""; return; }
        el.style.transformOrigin = "50% " + (vh / 2 - t).toFixed(1) + "px";
        el.style.transform = "perspective(" + DEPTH.cam + "px) translateZ(" + z.toFixed(1) + "px)";
        el.style.opacity = Math.min(clamp(e * 1.5), 1 - Math.pow(l, 1.4)).toFixed(3); }); };
    const ask = () => { if (!wait) { wait = true; requestAnimationFrame(depth); } };
    document.documentElement.classList.add("deep");
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); depth(); setTimeout(depth, 800);
  }

  // ---- Räumliche Grafiken drehen sich leicht mit dem Zeiger (--mx / --my von -1 bis 1, siehe style.css) ----
  if (!reduce && matchMedia("(hover: hover)").matches) document.querySelectorAll(".wk, .tri article, .next3 li").forEach((c) => { if (!c.querySelector(".iso")) return;
    c.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3)); c.style.setProperty("--my", ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3)); });
    c.addEventListener("pointerleave", () => { c.style.setProperty("--mx", 0); c.style.setProperty("--my", 0); }); });

  // ---- Einblenden beim Scrollen: Überschriften gleiten hoch, Karten folgen gestaffelt ----
  const groups = [
    ".facts .statline > div", ".manifest .center > *", ".tri article", ".journey .center > *", ".spark .wrap > *", ".ideasky .center > *", ".ways-head > *", ".wk", ".flow-col, .flow-core", ".product-head > *", ".stage-shots", ".row-head", ".bento article", ".case",
    ".usecases h2, .usecases .eyebrow", ".use", ".beta-box", ".prices .center > *", ".calc", ".price",
    ".post", ".faq > *", ".ring-stage > .center > *", ".numbers.strip > div", ".finale > *:not(.giant)"
  ];
  const items = [];
  groups.forEach((sel) => { const els = [...document.querySelectorAll(sel)]; els.forEach((el, i) => { el.style.setProperty("--d", Math.min(i, 7) * 70 + "ms"); items.push(el); }); });
  const live = [...document.querySelectorAll(".bento article, .case")];           // Kacheln mit eigener Mini-Animation
  if (reduce || !("IntersectionObserver" in window)) { live.forEach((el) => el.classList.add("in")); }
  else {
    items.forEach((el) => el.classList.add("rv"));
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target; io.unobserve(el); el.classList.add("in");
      setTimeout(() => el.classList.remove("rv"), 1500);                            // danach gelten wieder die normalen Hover-Übergänge
    }), { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
    items.forEach((el) => io.observe(el));
  }

  // ---- Rechner ----
  const $ = (id) => document.getElementById(id);
  const len = $("cLen"), vid = $("cVid"), min = $("cMin");
  if (len && vid && min) {
    const fmt = (n) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
    const calc = () => {
      const L = +len.value, V = +vid.value, M = +min.value;
      const clips = Math.max(1, Math.round((L / 60) * 6 * V)), hours = clips * M / 60;
      $("oLen").textContent = L + " min"; $("oVid").textContent = V; $("oMin").textContent = M + " min";
      $("rClips").textContent = "≈ " + clips; $("rHours").textContent = "≈ " + fmt(hours) + " h";
      [len, vid, min].forEach((r) => r.style.setProperty("--p", ((r.value - r.min) / (r.max - r.min)) * 100 + "%"));
    };
    [len, vid, min].forEach((r) => r.addEventListener("input", calc)); calc();
  }
  // ---- Zahlen zählen hoch, sobald sie sichtbar werden ----
  const nums = [...document.querySelectorAll("[data-count]")];
  if (!reduce && "IntersectionObserver" in window) {
    const cio = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return; cio.unobserve(e.target);
      const el = e.target, end = Number(el.dataset.count), suf = el.dataset.suffix || "", t0 = performance.now();
      const tick = (now) => { const k = Math.min(1, (now - t0) / 1400); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }), { threshold: 0.6 });
    nums.forEach((n) => cio.observe(n));
  }

  // ---- ClipLab-Schritte rotieren automatisch (Klick wählt) ----
  const tabs = [...document.querySelectorAll("#stepTabs li")], shots = [...document.querySelectorAll("#stepShots .shot")];
  if (tabs.length) {
    let i = 0, timer;
    const show = (n) => { i = n % tabs.length; tabs.forEach((t, k) => t.classList.toggle("on", k === i)); shots.forEach((s, k) => s.classList.toggle("on", k === i)); };
    const loop = () => { clearInterval(timer); timer = setInterval(() => show(i + 1), 4500); };
    tabs.forEach((t, k) => t.querySelector("button").addEventListener("click", () => { show(k); loop(); }));
    if (!reduce) loop();
  }

  // ---- Ideen-Funke: "Was wäre, wenn …" zum Durchklicken; der alte Satz zerfällt in Lichtpunkte ----
  const L = () => (window.imakioLang && window.imakioLang.get() === "en" ? 1 : 0);
  const line = $("sparkLine"), note = $("sparkNote"), next = $("sparkNext"), mail = $("sparkMail"), fxc = $("sparkFx");
  // Kartenhaus: das 3D-Paket (karten.js) wird erst geladen, wenn der Abschnitt näher kommt
  { const sec = $("funke"), cvs = $("kartenhaus"); let ok = false; try { ok = !!document.createElement("canvas").getContext("webgl2"); } catch (e) {}
    if (sec && cvs && ok && "IntersectionObserver" in window) { sec.classList.add("kh-on");
      const io = new IntersectionObserver((es) => { if (!es[0].isIntersecting) return; io.disconnect(); const sc = document.createElement("script"); sc.src = "karten.js?v=202701011225"; sc.async = true; sc.onerror = () => sec.classList.remove("kh-on"); document.body.appendChild(sc); }, { rootMargin: "900px" }); io.observe(sec); } }
  if (line && next) {
    const IDEAS = [
      [["… jede gute Idee in einer Woche einen Prototyp hätte?", ""], ["… every good idea had a prototype within a week?", ""]],
      [["… ein Stream sich selbst in Clips schneiden würde?", "Gibt es schon: ClipLab, unser erstes Projekt."], ["… a stream could cut itself into clips?", "Already exists: ClipLab, our first project."]],
      [["… dein Kalender wüsste, wann du wirklich Zeit hast?", ""], ["… your calendar knew when you really have time?", ""]],
      [["… aus jeder Sprachnachricht von selbst eine To-do-Liste würde?", ""], ["… every voice message turned itself into a to-do list?", ""]],
      [["… dein Kühlschrank dir sagt, was du heute daraus kochen kannst?", ""], ["… your fridge told you what you can cook from it today?", ""]],
      [["… ein Verein seine Helfer in einer Minute organisiert?", ""], ["… a club could organise its volunteers in one minute?", ""]],
      [["… Rechnungen sich selbst sortieren?", ""], ["… invoices sorted themselves?", ""]],
      [["… ein Stadtplan zeigt, wo gerade etwas los ist?", ""], ["… a city map showed where something is happening right now?", ""]],
      [["… Lernen sich anfühlt wie ein Spiel, das man nicht weglegen will?", ""], ["… learning felt like a game you can’t put down?", ""]],
      [["… Nachbarn Werkzeug so leicht teilen wie Fotos?", ""], ["… neighbours shared tools as easily as photos?", ""]],
      [["… ein Laden in Mainz so einfach online verkauft wie ein Konzern?", ""], ["… a small shop sold online as easily as a corporation?", ""]],
      [["… deine Idee die nächste auf dieser Seite wäre?", "Schreib sie uns – genau dafür gibt es imakio."], ["… your idea was the next one on this page?", "Send it to us – that’s what imakio is for."]]
    ];
    let n = 0, parts = [], raf = 0;
    const burst = () => {                                       // Lichtpunkte fliegen aus dem alten Satz heraus
      if (!fxc || reduce) return;
      const sec = fxc.parentElement.getBoundingClientRect(), r = line.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      fxc.width = sec.width * dpr; fxc.height = sec.height * dpr;
      const cols = ["255,199,158", "255,143,189", "167,149,255", "127,240,218", "255,250,240"];
      for (let i = 0; i < 130; i++) { const a = Math.random() * 6.283, v = 40 + Math.random() * 220;
        parts.push({ x: r.left - sec.left + Math.random() * r.width, y: r.top - sec.top + Math.random() * r.height, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: 0.7 + Math.random() * 0.7, s: 1 + Math.random() * 2.2, c: cols[i % 5] }); }
      const ctx = fxc.getContext("2d"); let last = performance.now();
      cancelAnimationFrame(raf);
      const step = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, sec.width, sec.height);
        parts = parts.filter((p) => (p.life += dt) < p.max);
        for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy = p.vy * 0.96 + 30 * dt; const k = 1 - p.life / p.max;
          ctx.fillStyle = `rgba(${p.c},${k.toFixed(3)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (0.4 + k), 0, 6.283); ctx.fill(); }
        if (parts.length) raf = requestAnimationFrame(step); else ctx.clearRect(0, 0, sec.width, sec.height); };
      raf = requestAnimationFrame(step);
    };
    const set = (i, fx) => {
      n = (i + IDEAS.length) % IDEAS.length; const [txt, hint] = IDEAS[n][L()];
      if (fx) burst();
      line.classList.remove("show"); void line.offsetWidth;
      line.textContent = txt; note.textContent = hint || " "; line.classList.add("show");
      if (mail) mail.href = "mailto:info@imakio.de?subject=" + encodeURIComponent(L() ? "Idea for imakio" : "Idee für imakio") + "&body=" + encodeURIComponent((L() ? "What if " : "Was wäre, wenn ") + txt.replace(/^…\s*/, "") + "\n\n");
    };
    next.addEventListener("click", () => { set(n + 1, true); if (window.imakioKarten) window.imakioKarten.again(); });   // ein neuer Funke baut das eingestürzte Kartenhaus wieder auf
    addEventListener("langchange", () => set(n, false));
    set(0, false);
  }

  // ---- Himmel: richtet sich nach der Ortszeit des Besuchers; Richtung Seitenende zieht die Dämmerung auf; Wolken ziehen mit dem Scrollen ----
  const sky = document.querySelector(".sky");
  if (sky) {
    const hNow = new Date().getHours(), mode = hNow >= 5 && hNow < 9 ? "morning" : hNow >= 9 && hNow < 17 ? "day" : hNow >= 17 && hNow < 21 ? "evening" : "night";
    document.body.dataset.sky = mode;
    const base = { morning: 0.35, day: 0, evening: 0.2, night: 0 }[mode];
    const names = { morning: ["Morgenhimmel", "Morning sky"], day: ["Taghimmel", "Daytime sky"], evening: ["Abendhimmel", "Evening sky"], night: ["Nachthimmel", "Night sky"] }[mode];
    const brand = document.querySelector(".foot-brand");
    if (brand) { const chip = document.createElement("span"); chip.className = "skychip"; brand.appendChild(chip);
      const paint = () => { chip.textContent = "✦ " + names[L()] + (L() ? " · set to your local time" : " · nach deiner Ortszeit"); }; paint(); addEventListener("langchange", paint); }
    const day = () => { const max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? scrollY / max : 0;
      sky.style.setProperty("--day", Math.min(1, base + Math.max(0, (p - 0.55) / 0.45)).toFixed(3)); sky.style.setProperty("--sy", scrollY.toFixed(0)); };
    addEventListener("scroll", day, { passive: true }); addEventListener("resize", day); day();
  }

  // ---- Überschriften schreiben sich mit Licht: das kursive Akzentwort deckt sich von links nach rechts auf ----
  const ems = [...document.querySelectorAll("main section h2 em, main section h1 em")];
  if (!reduce && "IntersectionObserver" in window) {
    ems.forEach((e) => e.classList.add("unlit"));
    // beobachtet wird die Überschrift selbst – ein per clip-path verdecktes Wort zählt für den Browser nicht als sichtbar
    const eio = new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) { eio.unobserve(e.target); e.target.querySelectorAll("em").forEach((m) => m.classList.add("lit")); } }), { threshold: 0.5 });
    [...new Set(ems.map((e) => e.closest("h1, h2")))].forEach((hd) => eio.observe(hd));
  }

  // ---- Reise-Zeitstrahl: die Route zeichnet sich mit dem Scrollen, der Papierflieger fliegt voraus ----
  const route = $("route"), rl = $("routeLine"), plane = $("routePlane");
  if (route && rl && rl.getTotalLength) {
    const len = rl.getTotalLength(), stops = [...route.querySelectorAll(".stops li")];
    rl.style.strokeDasharray = len;
    const draw = () => { const r = route.getBoundingClientRect(), p = reduce ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
      rl.style.strokeDashoffset = (len * (1 - p)).toFixed(1);
      const pt = rl.getPointAtLength(len * p), pt2 = rl.getPointAtLength(Math.min(len, len * p + 4)), ang = Math.atan2((pt2.y - pt.y) * r.height / 300, (pt2.x - pt.x) * r.width / 1000) * 180 / Math.PI;
      plane.style.transform = `translate(${(pt.x / 1000 * r.width).toFixed(1)}px, ${(pt.y / 300 * r.height).toFixed(1)}px) rotate(${(ang + 45).toFixed(1)}deg)`;
      stops.forEach((s, i) => s.classList.toggle("on", p >= [0.02, 0.24, 0.5, 0.74, 0.97][i])); };
    addEventListener("scroll", draw, { passive: true }); addEventListener("resize", draw); draw();
  }

  // ---- Ideen-Himmel: jede freigegebene Idee aus ideen.json ist ein Stern ----
  const field = $("starfield"), read = $("starRead");
  if (field && read) {
    fetch("ideen.json").then((r) => r.json()).then((list) => {
      let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const show = (it, el) => { field.querySelectorAll(".on").forEach((x) => x.classList.remove("on")); el.classList.add("on");
        read.querySelector("b").textContent = (L() && it.text_en) ? it.text_en : it.text; read.querySelector("span").textContent = [it.name, it.ort].filter(Boolean).join(" · "); read.classList.remove("show"); void read.offsetWidth; read.classList.add("show"); };
      list.forEach((it, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "star"; b.setAttribute("aria-label", it.text);
        b.style.left = (6 + ((i + 0.5) / list.length) * 88 + (rnd() - 0.5) * 5).toFixed(1) + "%"; b.style.top = (12 + rnd() * 72).toFixed(1) + "%"; b.style.setProperty("--s", (0.7 + rnd() * 0.9).toFixed(2)); b.style.animationDelay = (-rnd() * 4).toFixed(1) + "s";
        b.addEventListener("pointerenter", () => show(it, b)); b.addEventListener("focus", () => show(it, b)); b.addEventListener("click", () => show(it, b)); field.appendChild(b); });
      for (let i = 0; i < 46; i++) { const d = document.createElement("i"); d.style.left = (rnd() * 100).toFixed(1) + "%"; d.style.top = (rnd() * 100).toFixed(1) + "%"; d.style.animationDelay = (-rnd() * 5).toFixed(1) + "s"; field.appendChild(d); }
    }).catch(() => { field.parentElement.parentElement.hidden = true; });
  }

  // ---- Was wir bauen: Scroll-Showcase ----
  const waysPin = document.querySelector(".ways-pin"), wItems = [...document.querySelectorAll(".ways-list li")], wPanels = [...document.querySelectorAll(".wp")];
  if (waysPin && wItems.length) {
    const desk = matchMedia("(min-width: 861px)"); let cur = -1, timer = null, t0 = 0;
    const show = (i, p) => { if (i !== cur) { cur = i; wItems.forEach((li, k) => li.classList.toggle("on", k === i)); wPanels.forEach((pn, k) => pn.classList.toggle("on", k === i)); } if (wItems[i]) wItems[i].style.setProperty("--p", (p * 100).toFixed(1) + "%"); };
    const onScroll = () => { if (!desk.matches) return; const r = waysPin.getBoundingClientRect(), total = waysPin.offsetHeight - innerHeight, pr = Math.min(0.9999, Math.max(0, -r.top / Math.max(1, total))) * wItems.length; show(Math.floor(pr), pr % 1); };
    const auto = () => { clearInterval(timer); if (desk.matches || reduce) return; t0 = performance.now(); timer = setInterval(() => { const p = (performance.now() - t0) / 5000; if (p >= 1) { t0 = performance.now(); show((cur + 1) % wItems.length, 0); } else show(cur, p); }, 50); };
    wItems.forEach((li, k) => li.querySelector("button").addEventListener("click", () => {
      if (desk.matches) { const top = waysPin.getBoundingClientRect().top + scrollY, total = waysPin.offsetHeight - innerHeight; scrollTo({ top: top + total * (k + 0.15) / wItems.length, behavior: reduce ? "auto" : "smooth" }); }
      else { show(k, 0); auto(); li.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }
    }));
    addEventListener("scroll", onScroll, { passive: true }); desk.addEventListener("change", () => { onScroll(); auto(); });
    show(0, 0); onScroll(); auto();
  }
})();
