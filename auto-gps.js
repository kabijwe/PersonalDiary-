/* Mero Diary · the place kept by itself every so often, and the way between the points laid along the roads once there is internet.
   Nothing of this begins without a yes. In the Android app the phone keeps the points while the diary is closed, with a notification in sight; elsewhere only while the diary is open.
   The points stay on this phone; for the line on the road they are asked of the routing service named in the privacy policy. */
(() => {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), call = () => window.MeroNative?.call;
  const KEY = "mero.autogps", ASKED = "mero.autogps.asked", every = () => { try { return +JSON.parse(localStorage.getItem(KEY)) || 0; } catch { return 0; } }, trip = () => (app()?.state?.trips || []).some(t => !t.end); let busy = false;
  // a running trip keeps its own points; when it ends this goes on by itself
  async function keep() {
    if (!call() || busy || trip()) return; busy = true; try { const s = await call()("track.status"), min = every(); if (min && localStorage.getItem(ASKED) === "1") { if (!s.on || s.trip || +localStorage.getItem("mero.autogps.set") !== min) { await call()("track.start", { trip: "", name: T("आफैँ GPS", "Automatic GPS"), interval: min }); localStorage.setItem("mero.autogps.set", min); } await window.MeroTrips?.importPoints(true); } else if (s.on && !s.trip) { await call()("track.stop"); localStorage.removeItem("mero.autogps.set"); } } catch {} busy = false;
  }
  async function set(min) {
    localStorage.setItem(KEY, JSON.stringify(min)); localStorage.setItem(ASKED, "1"); window.MeroFeatures?.autoGps?.(); const e = $("#ftAutoGps"); if (e) e.value = String(min);
    if (min && call()) { try { await call()("trip.allow"); } catch {} } localStorage.removeItem("mero.autogps.set"); await keep(); if (min && call()) { let on = false; try { on = (await call()("track.status")).on; } catch {} if (!on && !trip()) return app().toast(T("लोकेसनको अनुमति छैन। फोनको सेटिङमा Mero Diary लाई लोकेसन दिनुहोस्।", "Location is not allowed. Allow it for Mero Diary in the phone settings.")); }
    app().toast(min ? T(`अब हरेक ${np(min)} मिनेटमा ठाउँ आफैँ रेकर्ड हुन्छ${call() ? "" : " (एप खुला हुँदा)"}।`, `The place is now kept every ${min} minutes${call() ? "" : " (while the app is open)"}.`) : T("आफैँ GPS रेकर्ड बन्द भयो।", "Automatic GPS is off."));
  }
  function ask() {
    if (localStorage.getItem(ASKED) || document.hidden || $("dialog[open]") || $(".auth-wrap") || !$("#page-home.active") || trip() || !(app()?.state?.entries || []).length && !(app()?.state?.locationHistory || []).length) return; const d = document.createElement("dialog"); d.className = "sf ag"; d.setAttribute("data-no-i18n", "");
    d.innerHTML = `<form method="dialog"><h2>${T("बाटो आफैँ रेकर्ड गर्ने?", "Keep your way by itself?")}</h2><p>${call() ? T("हरेक ३० मिनेटमा तपाईंको ठाउँ रेकर्ड हुन्छ, एप बन्द हुँदा पनि। त्यति बेला फोनमा सूचना देखिरहन्छ।", "Your place is kept every 30 minutes, also while the app is closed. A notification stays in sight meanwhile.") : T("एप खुला हुँदा हरेक ३० मिनेटमा तपाईंको ठाउँ रेकर्ड हुन्छ।", "Your place is kept every 30 minutes while the app is open.")}</p><p>${T("रेकर्ड यही फोनमा रहन्छ। इन्टरनेट आएपछि पाइलाहरूमा हिँडेको बाटोको रेखा बन्छ। सेटिङबाट जहिले पनि बन्द गर्न मिल्छ, ब्याट्री अलि बढी लाग्छ।", "The records stay on this phone. With internet, the line of your way is drawn in Footsteps. You can turn it off in settings at any time; it uses a little more battery.")}</p><button type="button" class="btn primary" data-y>${T("हुन्छ, रेकर्ड गर्नुहोस्", "Yes, keep it")}</button><button type="button" class="btn secondary" data-n>${T("अहिले पर्दैन", "Not now")}</button></form>`;
    document.body.append(d); d.addEventListener("close", () => { if (!localStorage.getItem(ASKED)) localStorage.setItem(ASKED, "0"); d.remove(); }); d.querySelector("[data-n]").onclick = () => { localStorage.setItem(ASKED, "0"); d.close(); }; d.querySelector("[data-y]").onclick = () => { localStorage.setItem(ASKED, "1"); d.close(); set(30); }; d.showModal();
  }

  /* ── the way along the roads, one day at a time ── */
  const WAYS = "mero.ways", mem = (() => { try { return JSON.parse(localStorage.getItem(WAYS)) || {}; } catch { return {}; } })(), dead = new Map(), km = (a, b) => window.MeroRecords.km(a, b); let line = Promise.resolve();
  const slim = l => l.reduce((o, r) => (!o.length || km(o[o.length - 1], r) > .08) && (r.accuracyM ?? 0) <= 500 ? [...o, r] : o, []), id = p => p.length + ":" + p[p.length - 1].timestamp;
  /* {date, asc} → [[lat, lon]…] kept before, or null; asks for it behind and tells when it has come */
  function way(g, came) {
    const p = slim(g.asc); if (p.length < 2) return null; const k = id(p), m = mem[g.date]; if (m?.k === k) return m.c; if (dead.get(g.date) === k || navigator.onLine === false) return null; dead.set(g.date, k);
    line = line.then(async () => { const c = await lay(p); if (c) { mem[g.date] = { k, c, at: Date.now() }; const old = Object.entries(mem).sort((a, b) => b[1].at - a[1].at).slice(60); old.forEach(x => delete mem[x[0]]); try { localStorage.setItem(WAYS, JSON.stringify(mem)); } catch {} came?.(); } await new Promise(r => setTimeout(r, 1200)); }); return null;
  }
  async function lay(p) {
    const speed = p.slice(1).map((r, i) => km(p[i], r) / Math.max(.02, (r.timestamp - p[i].timestamp) / 36e5)).sort((a, b) => a - b), foot = speed[Math.floor(speed.length * .8)] < 7, base = foot ? "https://routing.openstreetmap.de/routed-foot/route/v1/foot/" : "https://routing.openstreetmap.de/routed-car/route/v1/driving/", out = [];
    for (let i = 0; i < p.length - 1; i += 24) {
      const q = p.slice(i, i + 25); let c = null; try { const t = new AbortController(), w = setTimeout(() => t.abort(), 12000), r = await fetch(base + q.map(r => r.longitude.toFixed(5) + "," + r.latitude.toFixed(5)).join(";") + "?overview=full&geometries=geojson", { signal: t.signal }); clearTimeout(w); if (r.status === 429 || r.status >= 500) throw 0; const d = await r.json(), R = d.routes?.[0], direct = q.slice(1).reduce((s, r, j) => s + km(q[j], r), 0);
        // no road near a point, or a road three times as long: the straight line is nearer to the truth
        if (R && (d.waypoints || []).every(w => w.distance < 600) && R.distance / 1000 < direct * 3 + 2) c = R.geometry.coordinates.map(([lo, la]) => [+la.toFixed(5), +lo.toFixed(5)]); } catch { setTimeout(() => dead.clear(), 6e4); return null; }
      out.push(...(c || q.map(r => [r.latitude, r.longitude]))); if (i + 24 < p.length - 1) await new Promise(r => setTimeout(r, 1100));
    }
    const n = Math.ceil(out.length / 700); return out.filter((_, i) => i % n === 0 || i === out.length - 1);
  }
  addEventListener("online", () => { dead.clear(); keep(); if ($("#page-records.active")) window.MeroRecords?.render?.(); });
  function boot() { if (!app()?.state || !window.MeroTrips) return setTimeout(boot, 400); setTimeout(keep, 5000); setInterval(() => { if (!document.hidden) { keep(); ask(); } }, 6e4); setTimeout(ask, 14000); document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(keep, 1500); }); }
  window.MeroGps = { set, keep, ask, way, every }; boot();
})();
