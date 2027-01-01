/* Making a date formatter is slow, using one is quick. With thousands of footsteps (a Google timeline brought in) making one for each point stopped the whole app for seconds; so each kind is made once. */
(() => { try { const F = Intl.DateTimeFormat, kept = new Map(), D = function (l, o) { if (!o || !o.timeZone) return new F(l, o); const k = l + "|" + JSON.stringify(o); let f = kept.get(k); if (!f) { f = new F(l, o); if (kept.size < 300) kept.set(k, f); } return f; }; D.prototype = F.prototype; D.supportedLocalesOf = F.supportedLocalesOf.bind(F); Intl.DateTimeFormat = D; } catch {} })();
/* Mero Diary · where the diary text is kept. It is the first script of the page.
   A small diary stays in localStorage "kabijwe.v1", as always. Once it passes MAX letters (the browser stops near five million)
   it moves to IndexedDB "mero-diary-state", which can hold as much as the phone has room for: written, read back and
   compared before the old copy is let go. From then on the other scripts start only after the diary has been read. */
(function () {
  "use strict";
  const KEY = "kabijwe.v1", FLAG = "mero.store", TAIL = "mero.store.tail", DB = "mero-diary-state", MAX = () => +localStorage.getItem("mero.store.max") || 2200000;
  const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  let link = null; const db = () => (link ||= open().then(d => { d.onversionchange = d.onclose = () => { link = null; }; return d; }, e => { link = null; throw e; }));
  const get = async k => { const d = await db(); return new Promise((ok, no) => { const q = d.transaction("s").objectStore("s").get(k); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
  const put = async o => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction("s", "readwrite"), s = t.objectStore("s"); for (const k in o) s.put(o[k], k); t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error || new Error("store")); }); };
  let big = localStorage.getItem(FLAG) === "idb", first = null, live = null, dirty = false, busy = null, moving = false, rev = 0;
  const good = t => { try { const v = JSON.parse(t); return v && typeof v === "object" ? v : null; } catch { return null; } };
  const fail = e => { console.error("Mero diary save failed:", e); api.onError?.(e); };

  // the diary as pieces of text, so that what changed since the last write can be told at any moment
  const idOf = (x, i) => x && typeof x === "object" && x.id != null ? "i" + x.id : "n" + i;
  const cut = s => { const o = {}; for (const k in s) { const v = s[k]; if (Array.isArray(v)) { const m = new Map(); v.forEach((x, i) => m.set(idOf(x, i), JSON.stringify(x) ?? "null")); if (m.size === v.length) { o[k] = m; continue; } } const t = JSON.stringify(v); if (t !== undefined) o[k] = t; } return o; };
  const join = o => "{" + Object.keys(o).map(k => JSON.stringify(k) + ":" + (typeof o[k] === "string" ? o[k] : "[" + [...o[k].values()].join(",") + "]")).join(",") + "}";
  let kept = null;
  // The page is closing and the last write may not finish: the changed pieces go into localStorage, which is immediate.
  function tail() {
    if (!big || !live || !(dirty || busy)) return; const now = cut(live), out = { set: {}, del: {}, whole: {} };
    for (const k in now) { const a = now[k], b = kept?.[k]; if (typeof a === "string" || !b || typeof b === "string") { if (a !== b) out.whole[k] = JSON.parse(typeof a === "string" ? a : "[" + [...a.values()].join(",") + "]"); continue; }
      const set = [], del = []; for (const [i, t] of a) if (b.get(i) !== t) set.push([i, JSON.parse(t)]); for (const i of b.keys()) if (!a.has(i)) del.push(i); if (set.length) out.set[k] = set; if (del.length) out.del[k] = del; }
    try { localStorage.setItem(TAIL, JSON.stringify(out)); } catch (e) { fail(e); }
  }
  function mend(state) {
    const t = good(localStorage.getItem(TAIL)); if (!t) return false; Object.assign(state, t.whole);
    for (const k in t.del) { const d = new Set(t.del[k]); state[k] = (state[k] || []).filter((x, i) => !d.has(idOf(x, i))); }
    for (const k in t.set) { const a = state[k] ||= [], at = new Map(a.map((x, i) => [idOf(x, i), i])); for (const [i, x] of t.set[k]) at.has(i) ? a[at.get(i)] = x : a.push(x); } return true;
  }

  async function write() {
    if (busy) return busy; dirty = false; const o = cut(live);
    busy = (async () => { try { await put({ state: join(o), at: Date.now() }); kept = o; if (!dirty) localStorage.removeItem(TAIL); } catch (e) { dirty = true; fail(e); } finally { busy = null; } })();
    await busy; if (dirty) setTimeout(flush, 400);
  }
  const flush = () => big && live && (dirty || busy) ? write() : Promise.resolve();
  async function move(text) {
    if (moving) return; moving = true;
    try {
      await put({ state: text, at: Date.now() }); if (await get("state") !== text) throw new Error("read back");
      big = true; localStorage.setItem(FLAG, "idb"); localStorage.removeItem(KEY); dirty = true; await write();   // what was written meanwhile
    } catch (e) { fail(e); } finally { moving = false; }
  }
  // returns false only when nothing could be kept
  function save(state) {
    live = state; rev++;
    if (big) { if (!dirty) { dirty = true; setTimeout(write, 25); } return true; }
    const text = JSON.stringify(state); if (text.length > MAX()) { try { localStorage.setItem(KEY, text); } catch {} move(text); return true; }
    try { localStorage.setItem(KEY, text); return true; } catch { move(text); return true; }
  }
  const load = () => first || (big ? null : good(localStorage.getItem(KEY)));
  const snapshot = () => JSON.stringify(live || window.MeroApp?.state || load() || {});
  // resolves once the last save is really kept
  async function settled() { while (moving) await new Promise(r => setTimeout(r, 40)); if (big) { while (dirty || busy) await write(); } else if (localStorage.getItem(KEY) !== JSON.stringify(live)) throw new Error("not kept"); }
  async function clear() { live = null; dirty = false; if (busy) await busy; localStorage.removeItem(KEY); localStorage.removeItem(FLAG); localStorage.removeItem(TAIL); big = false; try { const d = await db(); await new Promise(ok => { const t = d.transaction("s", "readwrite"); t.objectStore("s").clear(); t.oncomplete = t.onabort = ok; }); } catch {} }
  async function room() { const e = await navigator.storage?.estimate?.().catch(() => null); return { big, used: e?.usage || 0, quota: e?.quota || 0, kept: !!(await navigator.storage?.persisted?.().catch(() => false)) }; }

  // small diary: the scripts are written into the page and run as if they had always stood there
  function boot(list) {
    if (!big) return document.write(list.map(s => `<script src="${s}"${/^https:/.test(s) ? ' crossorigin=""' : ""}><\/script>`).join(""));
    const go = () => list.forEach(s => { const e = document.createElement("script"); e.src = s; e.async = false; if (/^https:/.test(s)) e.crossOrigin = ""; document.body.appendChild(e); });
    (async () => {
      let state = null; try { state = good(await get("state")) || good(await get("before")); } catch (e) { console.error(e); }
      if (!state) state = good(localStorage.getItem(KEY));
      if (!state) return stuck(); kept = cut(state); if (mend(state)) { live = state; dirty = true; write(); } first = state; go();
      // yesterday's text is kept beside today's
      try { const day = new Date().toDateString(); if (await get("day") !== day) await put({ before: JSON.stringify(state), day }); } catch {}
    })();
  }
  // never start with an empty diary over one that could not be read
  function stuck() {
    const d = document.createElement("div"); d.id = "storeStuck"; d.setAttribute("role", "alert"); d.style.cssText = "position:fixed;inset:0;z-index:99999;background:#000;color:#fff;display:grid;place-content:center;gap:16px;padding:28px;text-align:center;font:17px/1.6 Mukta,sans-serif";
    d.innerHTML = '<b style="font-size:22px">डायरी पढ्न सकिएन</b><span>फोनमा खाली ठाउँ कम भएको हुन सक्छ। डायरी मेटिएको छैन।<br>एप बन्द गरेर फेरि खोल्नुहोस्।</span><button type="button" style="min-height:48px;border:0;border-radius:24px;background:#C40014;color:#fff;font:inherit">फेरि प्रयास</button>'; d.querySelector("button").onclick = () => location.reload(); document.body.appendChild(d);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { tail(); flush(); } }); addEventListener("pagehide", () => { tail(); flush(); });
  /** Everything this diary keeps on the phone: pages, photos and voices, account, settings. Only names that are ours: other pages may share the address. */
  async function wipe() {
    await clear(); const ours = k => /^(mero|kabijwe)[.:_-]/i.test(k);
    for (const s of [localStorage, sessionStorage]) Object.keys(s).filter(ours).forEach(k => s.removeItem(k));
    for (const n of ["mero-diary-media", "mero-details", "mero-font", "mero-ring", "mero-before"]) await new Promise(ok => { const r = indexedDB.open(n); r.onerror = ok; r.onsuccess = () => { const d = r.result, all = [...d.objectStoreNames]; if (!all.length) { d.close(); return ok(); } const t = d.transaction(all, "readwrite"); all.forEach(x => t.objectStore(x).clear()); t.oncomplete = t.onabort = () => { d.close(); ok(); }; }; });
    try { for (const k of await caches.keys()) if (/^mero-/.test(k)) await caches.delete(k); } catch {}
    try { await window.MeroNative?.call("wipe"); } catch {}   // the Android app: the phone clears its storage and closes it
  }
  setTimeout(async () => { try { if (!await navigator.storage.persisted()) await navigator.storage.persist(); } catch {} }, 6000);   // ask the browser not to clear it when space is short
  const api = window.MeroStore = { boot, load, save, flush, snapshot, settled, clear, wipe, room, big: () => big, get rev() { return rev; }, onError: null };
})();
