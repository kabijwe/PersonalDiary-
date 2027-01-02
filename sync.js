/* Mero Diary · केन्द्रीय डाटाबेस sync.
   डायरीका पाना, खर्च, रिमाइन्डर, पाइला आदि server.py को PostgreSQL (diary_items तालिका) मा बस्छन्।
   फोन, PC वा जुनसुकै browser बाट उही अनलाइन खाताले खोल्दा सबै उही देखिन्छ।
   हरेक item को छाप (hash) सम्झिन्छ: बदलिएका मात्र पठाउँछ, अरूले बदलेका मात्र ल्याउँछ। */
(function () {
  "use strict";
  const KINDS = ["entries", "events", "memories", "templates", "reminders", "expenses", "loans", "assets", "locationHistory", "habits", "tasks", "trips"];
  const MAP_KEY = "mero.sync.map", CUR_KEY = "mero.sync.cursor", DEV_KEY = "mero.sync.device", ON_KEY = "mero.sync.on", LAST_KEY = "mero.sync.last";
  const CHUNK = 800, MEDIA_INLINE_MAX = 1500000;
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const app = () => window.MeroApp, st = () => app()?.state;
  const tok = () => localStorage.getItem("mero.server.token") || "";
  const ls = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const on = () => window.MeroNet ? localStorage.getItem(ON_KEY) === "1" : localStorage.getItem(ON_KEY) !== "0";   // in the app private pages go nowhere until the person turns this on
  function device() {
    let d = localStorage.getItem(DEV_KEY);
    if (!d) { d = (/Android|iPhone/i.test(navigator.userAgent) ? "phone-" : "pc-") + Math.random().toString(36).slice(2, 8); localStorage.setItem(DEV_KEY, d); }
    return d;
  }
  function hash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + "." + str.length.toString(36); }
  const idOf = it => it && it.id != null && it.id !== "" ? String(it.id) : "h" + hash(JSON.stringify(it));
  // ठुलो इनलाइन मिडिया (data:…) पठाउँदा हटाउने; IndexedDB का मिडिया यही डिभाइसमा रहन्छन्
  function slim(kind, it) {
    if (kind !== "entries" || !Array.isArray(it.media) || !it.media.some(m => m && m.data && m.data.length > MEDIA_INLINE_MAX)) return it;
    return Object.assign({}, it, { media: it.media.map(m => m && m.data && m.data.length > MEDIA_INLINE_MAX ? Object.assign({}, m, { data: undefined, tooBig: true }) : m) });
  }

  /* which records both sides agree on, kind by kind. (It was one long list with the kind before every name; with sixty thousand places that no longer fitted into the browser's small store.) */
  function readMap() { const v = ls.get(MAP_KEY, {}), o = {}; if (v && v.v === 2) { for (const k in v.m) for (const id in v.m[k]) o[k + "|" + id] = v.m[k][id]; return o; } return v || {}; }
  function keepMap(map) { const m = {}; for (const key in map) { const i = key.indexOf("|"); (m[key.slice(0, i)] ||= {})[key.slice(i + 1)] = map[key]; } const t = JSON.stringify({ v: 2, m }); try { localStorage.setItem(MAP_KEY, t); } catch { try { localStorage.removeItem(MAP_KEY); localStorage.setItem(MAP_KEY, t); } catch { console.warn("sync: the list of sent records was not kept"); } } }
  let busy = false, again = false, status = "", lastErr = "";
  function setStatus(t) { status = t; const el = document.getElementById("sySt"); if (el) el.textContent = t; }

  async function post(body) {
    const r = await fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok() }, body: JSON.stringify(body) });
    let d = {}; try { d = await r.json(); } catch {}
    if (!r.ok) { const e = new Error(d.error || ("सिंक भएन (" + r.status + ")")); e.status = r.status; throw e; }
    return d;
  }

  async function sync(manual) {
    if (!st() || !tok() || (!on() && !manual)) { if (manual && !tok()) setStatus("पहिले “साथीहरू” पानामा अनलाइन खाता जोड्नुहोस्।"); return false; }
    if (busy) { again = true; return false; }
    busy = true; lastErr = "";
    const s = st(), map = readMap(), dev = device();
    try {
      // १. यो डिभाइसमा बदलिएका item छुट्याउने
      const items = [], seen = new Set(), names = new Map(), now = Date.now(); let renamed = false;
      for (const kind of KINDS) {
        const arr = Array.isArray(s[kind]) ? s[kind] : null; if (!arr) continue;
        for (const it of arr) {
          if (!it || typeof it !== "object") continue;
          let id = idOf(it), key = kind + "|" + id; const data = slim(kind, it), h = hash(JSON.stringify(data));
          // two records under one name would push each other out at every sync: the same twice counts once; two places that only share the name get names of their own
          if (seen.has(key)) { if (kind !== "locationHistory" || map[key] === h || names.get(key) === h) continue; it.id = id + "~" + h.split(".")[0]; id = it.id; key = kind + "|" + id; renamed = true; if (seen.has(key)) continue; names.set(key, hash(JSON.stringify(it))); }
          else names.set(key, h);
          seen.add(key);
          if (map[key] === names.get(key)) continue;
          // पहिलो पटक: आफ्नै मिति; पछि बदलिएको भए: अहिलेको समय (नयाँ बदलाव जित्छ)
          const upd = key in map ? Math.max(now, +it.updated || 0) : (+it.updated || +it.updatedAt || +it.created || 1);
          items.push({ kind, id, data: renamed && it.id === id ? slim(kind, it) : data, updated: upd, h: names.get(key) });
        }
      }
      for (const key of Object.keys(map)) if (!seen.has(key)) { const [kind, ...rest] = key.split("|"); items.push({ kind, id: rest.join("|"), deleted: true, updated: now }); }
      // २. पठाउने र ल्याउने (टुक्रा टुक्रा गरेर)
      let cursor = +localStorage.getItem(CUR_KEY) || 0, changed = renamed, pushed = 0, pulled = 0, first = true;
      const again_ = new Set(), pushedH = new Map(items.map(i => [i.kind + "|" + i.id, i.deleted ? null : i.h]));
      const at = {}, where = (k, arr, id) => { if (!at[k] || at[k].of !== arr) { at[k] = new Map(); arr.forEach((x, i) => { if (x) { const q = idOf(x); if (!at[k].has(q)) at[k].set(q, i); } }); at[k].of = arr; } return at[k].get(id) ?? -1; };
      while (first || items.length) {
        first = false;
        const part = items.splice(0, CHUNK).map(({ h, ...rest }) => rest);
        let r = await post({ since: cursor, device: dev, items: part }); pushed += part.length;
        // the server had the same, or a newer one, of some: the newer side wins, and both remember it
        const sent = new Map(part.map(i => [i.kind + "|" + i.id, i]));
        for (const x of r.kept || []) {
          const key = x.kind + "|" + x.id, mine = sent.get(key); if (!mine) continue; const arr = Array.isArray(s[x.kind]) ? s[x.kind] : (s[x.kind] = []), h = x.deleted || !x.data ? null : hash(JSON.stringify(x.data));
          if (mine.deleted ? x.deleted : h === pushedH.get(key)) { mine.deleted ? delete map[key] : map[key] = h; continue; }
          if (x.updated > mine.updated) { const i = where(x.kind, arr, x.id); if (x.deleted) { if (i >= 0) { arr.splice(i, 1); delete at[x.kind]; } delete map[key]; } else { if (i >= 0) { const cur = arr[i]; if (cur.media && x.data.media) x.data.media = x.data.media.map(m => { const l = (cur.media || []).find(y => y && m && y.id === m.id); return l && l.store === "idb" ? l : m; }); arr[i] = x.data; } else { arr.push(x.data); at[x.kind].set(x.id, arr.length - 1); } map[key] = hash(JSON.stringify(slim(x.kind, x.data))); } changed = true; pulled++; continue; }
          if (!(mine.tries > 0)) { again_.add(key); items.push({ ...mine, updated: Math.max(Date.now(), x.updated + 1), tries: 1, h: pushedH.get(key) }); }      // of the same moment but not the same: what is on this phone counts
        }
        // an older server does not say so: what it took came back, or comes with the next page; the rest it had already
        if (!r.kept) { const back = new Set((r.items || []).map(x => x.kind + "|" + x.id)); if (!r.more) for (const [key, i] of sent) if (!back.has(key)) i.deleted ? delete map[key] : map[key] = pushedH.get(key); }
        for (;;) {
          for (const it of r.items || []) {
            const key = it.kind + "|" + it.id;
            if (!KINDS.includes(it.kind)) continue; if (again_.has(key) && it.device !== dev) continue;      // this phone's own goes up next
            const arr = Array.isArray(s[it.kind]) ? s[it.kind] : (s[it.kind] = []);
            if (it.device === dev && pushedH.has(key)) { // आफैँले पठाएको फर्केर आयो
              if (it.deleted) delete map[key]; else map[key] = pushedH.get(key) || hash(JSON.stringify(it.data));
              continue;
            }
            const idx = where(it.kind, arr, it.id);   // looked up in an index, not by walking tens of thousands of records
            if (it.deleted) { if (idx >= 0) { arr.splice(idx, 1); delete at[it.kind]; changed = true; pulled++; } delete map[key]; continue; }
            if (!it.data || typeof it.data !== "object") continue;
            if (idx >= 0) { const cur = arr[idx]; if (cur.media && it.data.media) it.data.media = it.data.media.map(m => { const local = (cur.media || []).find(x => x && m && x.id === m.id); return local && local.store === "idb" ? local : m; }); arr[idx] = it.data; }
            else { arr.push(it.data); at[it.kind].set(it.id, arr.length - 1); }
            map[key] = hash(JSON.stringify(slim(it.kind, it.data))); changed = true; pulled++;
          }
          cursor = Math.max(cursor, +r.cursor || 0);
          if (!r.more) break;
          r = await post({ since: cursor, device: dev, items: [] });
        }
      }
      keepMap(map); localStorage.setItem(CUR_KEY, String(cursor)); localStorage.setItem(LAST_KEY, String(Date.now()));
      if (changed) {
        if (Array.isArray(s.entries)) s.entries.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")) || (+a.created || 0) - (+b.created || 0));
        try { app().persist(); } catch {}
        try { app().renderAll?.(); } catch {}
      }
      dispatchEvent(new Event("mero:safe")); setStatus(`अन्तिम सिंक: ${np(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }))}` + (pushedH.size || pulled ? ` · पठाइयो ${np(pushedH.size)}, आयो ${np(pulled)}` : " · सबै मिलेको छ"));
      if (manual) app()?.toast?.(pulled ? `${np(pulled)} वटा नयाँ/बदलिएका कुरा आए।` : "सबै डिभाइस मिलेका छन्।");
      return true;
    } catch (e) {
      lastErr = e.message;
      if (e.status === 401) setStatus("अनलाइन खाताको लगइन सकियो। “साथीहरू” पानामा फेरि लगइन गर्नुहोस्।");
      else setStatus("सिंक भएन: " + (e.message || "सर्भर भेटिएन") + " · पछि आफैँ फेरि प्रयास हुन्छ।");
      if (manual) app()?.toast?.("सिंक भएन: " + e.message);
      return false;
    } finally {
      busy = false; lastSnap = snap();
      if (again) { again = false; setTimeout(() => sync(false), 1500); }
    }
  }

  /* ---- सेटिङ → डाटा मा "केन्द्रीय डाटाबेस सिंक" ---- */
  async function renderBox(box) {
    let info = null;
    if (tok()) { try { const r = await fetch("/api/sync/info", { headers: { Authorization: "Bearer " + tok() } }); if (r.ok) info = await r.json(); } catch {} }
    const k = info?.kinds || {}, total = Object.values(k).reduce((a, b) => a + b, 0);
    box.innerHTML = `
      <label class="st-row st-toggle"><span>सबै उपकरणमा उही डायरी<small>लेख्दा र मेटाउँदा आफैँ मिल्छ</small></span><input type="checkbox" id="syOn" ${on() ? "checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>
      <div class="sy-row"><span><b>${tok() ? "सर्भरमा " + np(k.entries || 0) + " पाना, जम्मा " + np(total) + " कुरा" : "अनलाइन खाता जोडिएको छैन"}</b><small id="sySt">${status || (tok() ? "तयार" : "“साथीहरू” पानामा अनलाइन खाता जोडेपछि सिंक सुरु हुन्छ।")}</small></span><button type="button" class="btn secondary sm" id="syNow">अहिले सिंक</button></div>
      <p class="st-note">ठुला फोटो र भिडियो यसबाट जाँदैनन्, ताल्चा लागेको प्रतिमा जान्छन्। यो उपकरण: ${device()}</p>`;
    box.querySelector("#syOn").onchange = e => { localStorage.setItem(ON_KEY, e.target.checked ? "1" : "0"); if (e.target.checked) sync(true); dispatchEvent(new Event("mero:safe")); };
    box.querySelector("#syNow").onclick = async () => { const b = box.querySelector("#syNow"); b.disabled = true; b.textContent = "सिंक हुँदै छ…"; await sync(true); renderBox(box); };
  }
  function mount() {
    const body = document.querySelector('.st-sec[data-sec="data"] .st-sec-body'); if (!body) return false;
    if (document.getElementById("sySync")) return true;
    body.insertAdjacentHTML("afterbegin", `<h4 class="st-title">सबै उपकरणमा उही डायरी</h4><div class="st-group sy-group" id="sySync"><p class="st-note">जाँच्दै छ…</p></div>`);
    const box = document.getElementById("sySync"); renderBox(box);
    body.closest(".st-sec")?.addEventListener("toggle", e => { if (e.target.open) renderBox(box); });
    return true;
  }

  /* ---- कहिले sync गर्ने ---- */
  let lastSnap = "", timer = 0;
  const snap = () => String(window.MeroStore.rev);
  function watch() {
    // हरेक ४ सेकेन्डमा डायरी बदलियो कि हेर्ने; बदलिए ३ सेकेन्डपछि पठाउने। हरेक ६० सेकेन्डमा अरूका बदलाव ल्याउने।
    setInterval(() => { if (document.hidden) return; const s = snap(); if (s !== lastSnap) { lastSnap = s; clearTimeout(timer); timer = setTimeout(() => sync(false), 3000); } }, 4000);
    setInterval(() => { if (!document.hidden) sync(false); }, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(false); });
    window.addEventListener("online", () => sync(false));
    window.addEventListener("mero:unlocked", () => setTimeout(() => sync(false), 800));
    window.addEventListener("mero:entry-deleted", () => setTimeout(() => sync(false), 500));
  }
  function boot() {
    if (!st()) return setTimeout(boot, 400);
    lastSnap = snap(); watch();
    const t = () => { if (!mount()) setTimeout(t, 600); }; t();
    setTimeout(() => sync(false), 1500);
  }
  window.MeroSync = { get last() { return +localStorage.getItem(LAST_KEY) || 0; }, get error() { return lastErr; }, set on(v) { localStorage.setItem(ON_KEY, v ? "1" : "0"); if (v) sync(false); }, get on() { return on(); }, run: () => sync(false), sync: () => sync(true), status: () => ({ status, lastErr, device: device(), on: on() }) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
