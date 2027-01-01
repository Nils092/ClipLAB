// Fertige Clips von selbst laden: entweder in einen einmal gewählten Ordner (Chrome und Edge am Rechner) oder als ZIP in den Download-Ordner.
// Gilt je Gerät und nur, solange ClipLab in einem Tab offen ist. Eingebunden über nav.js; Oberfläche dazu unter „Einstellungen“ und „Clips“.
(() => {
  const RUN = ["wartet", "rendern"];
  const canFolder = "showDirectoryPicker" in window;
  let key = null, busy = false, handle = null;
  const read = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  const write = (s) => { try { localStorage.setItem(key, JSON.stringify(s)); } catch {} document.dispatchEvent(new CustomEvent("cl-autoload")); };
  const json = async (url) => { const r = await fetch(url, { credentials: "same-origin" }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j; };

  // Der gewählte Ordner überlebt nur in IndexedDB
  const idb = (mode, fn) => new Promise((ok, no) => {
    const o = indexedDB.open("cliplab", 1);
    o.onupgradeneeded = () => o.result.createObjectStore("kv");
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction("kv", mode), q = fn(t.objectStore("kv")); t.oncomplete = () => { ok(q.result); o.result.close(); }; t.onerror = () => { no(t.error); o.result.close(); }; };
  });

  // Hinweis unten am Rand
  let box;
  function toast(text, action, fn) {
    if (!box) {
      box = document.createElement("div"); box.setAttribute("role", "status");
      box.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:80;display:flex;gap:14px;align-items:center;max-width:min(560px,calc(100vw - 32px));padding:13px 18px;border-radius:14px;background:#17131F;color:#F4F4F4;border:1px solid rgba(255,255,255,.16);box-shadow:0 16px 40px rgba(0,0,0,.5);font:500 14px/1.45 Poppins,system-ui,sans-serif";
      document.body.append(box);
    }
    box.hidden = false; box.style.display = "flex"; box.replaceChildren(document.createTextNode(text));
    if (action) { const b = document.createElement("button"); b.type = "button"; b.textContent = action; b.style.cssText = "flex:none;font:inherit;font-weight:700;background:#F4F4F4;color:#0A0A0A;border:0;border-radius:999px;padding:9px 15px;cursor:pointer"; b.onclick = fn; box.append(b); }
    clearTimeout(toast.t);
    if (!action) toast.t = setTimeout(() => { box.style.display = "none"; }, 7000);
  }

  const finished = (p) => p.status === "fertig" && p.ready > 0;
  const zipUrl = (id) => `/api/projects/${encodeURIComponent(id)}/zip`;
  function download(url) { const a = document.createElement("a"); a.href = url; a.download = ""; a.hidden = true; document.body.append(a); a.click(); a.remove(); }

  async function put(dir, name, source) {
    const f = await dir.getFileHandle(name, { create: true }), w = await f.createWritable();
    if (typeof source === "string") { await w.write(source); return w.close(); }
    await source.body.pipeTo(w);   // schließt die Datei selbst
  }
  async function toFolder(p) {
    const ex = await json(`/api/projects/${encodeURIComponent(p.id)}/export`);
    const dir = await handle.getDirectoryHandle(ex.folder, { create: true });
    for (const f of ex.files) { const r = await fetch(f.url, { credentials: "same-origin" }); if (!r.ok) throw new Error("Clip nicht erreichbar"); await put(dir, f.name, r); }
    await put(dir, "Texte.txt", "\ufeff" + ex.texts);
    return ex.files.length;
  }

  // Wird bei jeder Statusabfrage mit der aktuellen Projektliste aufgerufen
  async function check(projects) {
    if (!key || busy) return;
    // Clips werden auf dem Server nicht aufbewahrt, deshalb lädt ClipLab sie von Anfang an selbst (als ZIP), bis man es abstellt
    if (read().on === undefined) write({ on: true, mode: "zip", done: projects.filter(finished).map((p) => p.id) });
    if (!read().on) return;
    busy = true;
    try {
      const work = async () => {
        const s = read(), done = new Set(s.done || []);
        const due = projects.filter((p) => finished(p) && !done.has(p.id));
        if (!due.length) return;
        if (s.mode === "folder") {
          handle = handle || await idb("readonly", (o) => o.get(key)).catch(() => null);
          if (!handle) { write({ ...s, mode: "zip" }); return toast("Der gewählte Ordner ist nicht mehr bekannt. Clips kommen ab jetzt als ZIP in den Download-Ordner."); }
          if ((await handle.queryPermission({ mode: "readwrite" })) !== "granted") {
            return toast(`Neue Clips warten. Der Browser braucht wieder die Freigabe für „${handle.name}“.`, "Freigeben", async () => {
              if ((await handle.requestPermission({ mode: "readwrite" })) === "granted") { box.style.display = "none"; check((await json("/api/projects")).projects); }
            });
          }
        }
        for (const p of due.reverse()) {
          if (s.mode === "folder") { const n = await toFolder(p); toast(`${n} ${n === 1 ? "Clip" : "Clips"} gespeichert in „${handle.name}“: ${p.name}`); }
          else { await json(`/api/projects/${encodeURIComponent(p.id)}/export`); download(zipUrl(p.id));   // erst prüfen, sonst läge bei einem Fehler eine Fehlermeldung im Download-Ordner
            toast(`Clips werden geladen: ${p.name}`); await new Promise((r) => setTimeout(r, 1500)); }
          const cur = read(), ids = new Set(projects.map((x) => x.id));
          write({ ...cur, done: [...(cur.done || []).filter((x) => ids.has(x)), p.id] });
        }
      };
      // Bei mehreren offenen Tabs lädt nur einer
      if (navigator.locks) await navigator.locks.request("cl-autoload", { ifAvailable: true }, async (l) => { if (l) await work(); });
      else await work();
    } catch (e) { toast(`Automatisches Laden hat nicht geklappt: ${e.message}. Der nächste Versuch läuft von selbst.`); }
    finally { busy = false; }
  }

  async function enable(mode) {
    if (mode === "folder") {
      const h = await window.showDirectoryPicker({ id: "cliplab", mode: "readwrite", startIn: "videos" });
      handle = h; await idb("readwrite", (o) => o.put(h, key));
    }
    // Was schon fertig ist, gilt als erledigt – geladen wird nur Neues
    const cur = read();
    const { projects } = await json("/api/projects");
    const done = cur.on ? cur.done || [] : projects.filter(finished).map((p) => p.id);
    write({ on: true, mode, folder: mode === "folder" ? handle.name : null, done });
    window.clipLabNav && window.clipLabNav.pollScan();
  }
  const disable = () => write({ ...read(), on: false });

  window.clipLabAutoload = { init(userId) { key = "cl-autoload-" + userId; }, check, enable, disable, state: read, active: () => Boolean(key && read().on !== false), canFolder, zipUrl };
})();
