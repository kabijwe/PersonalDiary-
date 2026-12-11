/* Mero Diary · यात्रा (१ दिनदेखि ७+ दिनसम्म)
   - यात्रा सुरु गर्दा: तुरुन्तै एउटा पूरा रेकर्ड (GPS + मौसम + ठाउँ), त्यसपछि हरेक N मिनेटमा (पूर्वनिर्धारित १ घण्टा)।
   - एप खुला हुँदा: एपले नै रेकर्ड गर्छ; बन्द भएर फेरि खोल्दा छुटेको समय भए तुरुन्तै एउटा रेकर्ड।
   - एप बन्द/पृष्ठभूमिमा: browser ले GPS रोक्छ, त्यसैले Termux मा चलिरहेको server.py ले Termux:API को
     termux-location बाट हरेक N मिनेटमा ठाउँ र open-meteo बाट मौसम सुरक्षित गर्छ; एप खोल्दा ती बिन्दु आफैँ आउँछन्।
   - स्क्रिन खुला राख्ने विकल्प (Screen Wake Lock) — एप अगाडि रहँदासम्म।
   - दिन-दिनको सारांश, नक्सामा हेर्ने, पुराना यात्राको सूची। */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const app = () => window.MeroApp, st = () => app().state;
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toast = m => app()?.toast?.(m);
  const DAY = 864e5, IMPORT_KEY = "mero.track.since";
  const ymd = t => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(t));
  const hm = t => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t)).split(":").map(Number); return (p[0] < 4 ? "राति " : p[0] < 12 ? "बिहान " : p[0] < 16 ? "दिउँसो " : p[0] < 19 ? "बेलुका " : "राति ") + np((p[0] % 12 || 12) + ":" + String(p[1]).padStart(2, "0")); };
  const bs = t => { try { const b = window.KabijwePanchang.bsEstimate(t, 12); return np(b.day) + " " + b.monthName; } catch { return np(ymd(t).slice(5)); } };
  const WX = { 0: "सफा आकाश", 1: "मुख्यतः सफा", 2: "आंशिक बादल", 3: "बादल लागेको", 45: "कुहिरो", 48: "कुहिरो", 51: "हल्का झरी", 53: "झरी", 55: "बाक्लो झरी", 61: "हल्का वर्षा", 63: "वर्षा", 65: "भारी वर्षा", 71: "हल्का हिउँ", 73: "हिउँ", 75: "भारी हिउँ", 80: "बौछार", 81: "बौछार", 82: "भारी बौछार", 95: "चट्याङसहित वर्षा" };
  function km(a, b) { const R = 6371, t = x => x * Math.PI / 180, dLat = t(b.latitude - a.latitude), dLon = t(b.longitude - a.longitude); const h = Math.sin(dLat / 2) ** 2 + Math.cos(t(a.latitude)) * Math.cos(t(b.latitude)) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
  const fmtKm = d => d < 1 ? np(Math.round(d * 1000)) + " मि." : np(d.toFixed(d < 10 ? 1 : 0)) + " कि.मि.";
  const trips = () => (st().trips ||= []);
  const active = () => trips().find(t => !t.end);
  const gps = () => (st().locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude));
  let bg = { available: null, on: false }, wake = null, timer = 0, formOpen = false, openTrip = null;

  /* ---------- summaries ---------- */
  function summary(t) {
    const end = t.end || Date.now(), pts = gps().filter(h => h.timestamp >= t.start && h.timestamp <= end).sort((a, b) => a.timestamp - b.timestamp);
    const days = new Map(); pts.forEach(p => { const d = ymd(p.timestamp); if (!days.has(d)) days.set(d, []); days.get(d).push(p); });
    const d0 = ymd(t.start), d1 = ymd(end);
    const es = (st().entries || []).filter(e => (e.created || 0) >= t.start && (e.created || 0) <= end);
    const exAll = (st().expenses || []).filter(x => x.tripId === t.id || (!x.tripId && x.date >= d0 && x.date <= d1));
    const ex = exAll.filter(x => x.type !== "income");
    // days with pages or expenses but no GPS still get a row
    es.forEach(e => { const d = ymd(e.created); if (!days.has(d)) days.set(d, []); });
    ex.forEach(x => { if (!days.has(x.date)) days.set(x.date, []); });
    const ups = t.updates || [];
    ups.forEach(u => { if (!days.has(u.day)) days.set(u.day, []); });
    const dayRows = [...days.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, list]) => {
      const dayUps = ups.filter(u => u.day === d);
      let dist = 0; for (let i = 1; i < list.length; i++) { const k = km(list[i - 1], list[i]); if (k < 300) dist += k; }
      const alts = list.map(p => p.altitudeM).filter(Number.isFinite);
      const names = []; list.forEach(p => { const n = p.label || p.place; if (n && names[names.length - 1] !== n) names.push(n); });
      const pages = es.filter(e => ymd(e.created) === d).length, spentDay = ex.filter(x => x.date === d).reduce((a, x) => a + (+x.amount || 0), 0);
      return { d, list, dist, hi: alts.length ? Math.max(...alts) : null, lo: alts.length ? Math.min(...alts) : null, names, pages, spentDay, dayUps };
    });
    const dist = dayRows.reduce((a, r) => a + r.dist, 0);
    const photos = es.reduce((n, e) => n + (e.media || []).filter(m => (m.type || "").startsWith("image/")).length, 0) + ups.reduce((n, u) => n + (u.photos || []).length, 0);
    const spent = ex.reduce((a, x) => a + (+x.amount || 0), 0);
    const nDays = Math.max(1, Math.round((Date.parse(ymd(end) + "T00:00:00Z") - Date.parse(ymd(t.start) + "T00:00:00Z")) / DAY) + 1);
    return { pts, dayRows, dist, es: es.length, photos, spent, nDays };
  }

  /* ---------- capturing ---------- */
  const lastCapture = () => { const t = active(); const p = gps().filter(h => t && h.timestamp >= t.start); return p.length ? Math.max(...p.map(h => h.timestamp)) : 0; };
  function captureNow(quiet) {
    const b = document.getElementById("timeLocationBtn");
    if (b && !b.disabled) { b.click(); if (!quiet) toast("यात्राको रेकर्ड लिँदैछ: GPS, ठाउँ र मौसम…"); setTimeout(render, 6000); return true; }
    return false;
  }
  function tick() {
    if (!document.hidden && Date.now() - (tick.lastImport || 0) > 5 * 60000) { tick.lastImport = Date.now(); importPoints(); }
    const t = active(); if (!t || document.hidden) return;
    const due = (t.interval || 60) * 60000;
    if (Date.now() - lastCapture() >= due && !(bg.on && bg.last && Date.now() - bg.last < due)) captureNow(true);
    if (t.plannedDays && Date.now() > t.start + t.plannedDays * DAY && !t.overdueShown) { t.overdueShown = true; app().persist(); render(); }
    if (bg.on && Date.now() - (tick.lastImport || 0) > 5 * 60000) { tick.lastImport = Date.now(); importPoints(); bgStatus(); }
    renderActiveMeta();
  }
  async function wakeOn() { try { if (active()?.wake && navigator.wakeLock && !document.hidden) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => { wake = null; renderActiveMeta(); }); } } catch { wake = null; } renderActiveMeta(); }
  function wakeOff() { try { wake?.release(); } catch {} wake = null; }

  async function api(path, body) {
    const r = await fetch("/api/track/" + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "सर्भर उत्तर दिएन"); return d;
  }
  async function bgStatus() { try { bg = await api("status"); } catch { bg = { available: false, on: false, offline: true }; } renderActiveMeta(); return bg; }
  async function importPoints() {
    let since = +localStorage.getItem(IMPORT_KEY) || 0, d;
    try { d = await api("points?since=" + since); } catch { return 0; }
    const s = st(); s.locationHistory ||= []; const have = new Set(s.locationHistory.map(h => h.id)); let n = 0;
    (d.points || []).forEach(p => {
      since = Math.max(since, p.t); const id = "bg-" + p.id; if (have.has(id)) return;
      if (s.locationHistory.some(h => h.source === "gps" && !h.background && Math.abs(h.timestamp - p.t) < 10 * 60000 && km(h, { latitude: p.lat, longitude: p.lon }) < 0.3)) return;
      const w = p.weather || {};
      s.locationHistory.push({ id, source: "gps", background: true, tripId: p.trip, latitude: p.lat, longitude: p.lon, altitudeM: p.alt ?? null, accuracyM: p.acc ?? null, timestamp: p.t, place: "",
        context: { capturedAt: p.t, bsDate: bs(p.t), latitude: p.lat, longitude: p.lon, altitudeM: p.alt, accuracyM: p.acc, speedKmh: Number.isFinite(p.speed) ? p.speed * 3.6 : undefined,
          weatherTemp: Number.isFinite(w.temperature_2m) ? np(Math.round(w.temperature_2m)) + "°C" : "", weatherCondition: WX[w.weather_code] || "", apparentTemperature: w.apparent_temperature, humidity: w.relative_humidity_2m,
          windKmh: w.wind_speed_10m, windDirection: w.wind_direction_10m, pressureHpa: w.surface_pressure, precipitation: w.precipitation, cloudCover: w.cloud_cover, locationMode: "पृष्ठभूमि (Termux GPS)" } });
      n++;
    });
    localStorage.setItem(IMPORT_KEY, String(since));
    if (n) { app().persist(); window.MeroRecords?.render?.(); toast(np(n) + " वटा पृष्ठभूमि GPS रेकर्ड थपियो।"); }
    return n;
  }

  async function start(f) {
    const t = { id: "t" + Date.now().toString(36), name: f.name || "मेरो यात्रा", start: Date.now(), budget: f.budget || 0, plannedDays: f.days, interval: f.interval, wake: f.wake, bgWanted: f.bg };
    trips().push(t); app().persist(); formOpen = false;
    captureNow(true);
    if (t.wake) wakeOn();
    if (f.bg) { try { bg = await api("start", { trip: t.id, name: t.name, interval: t.interval }); toast("यात्रा सुरु भयो। एप बन्द भए पनि Termux ले हरेक " + label(t.interval) + " GPS रेकर्ड गर्छ।"); } catch (e) { bg.on = false; toast("एप खुला हुँदा रेकर्ड हुन्छ। पृष्ठभूमि रेकर्ड: " + e.message); } }
    else toast("यात्रा सुरु भयो। एप खुला हुँदा हरेक " + label(t.interval) + " रेकर्ड हुन्छ।");
    render(); setTimeout(() => { importPoints(); bgStatus(); }, 8000);
  }
  // यात्रा सकाउनु अघि एउटा ताजा GPS लिन्छ र त्यो आएसम्म (अधिकतम २५ सेकेन्ड) पर्खन्छ
  async function finalFix() {
    const before = new Set(gps().map(h => h.id)), t0 = Date.now();
    if (!captureNow(true)) return false;
    const until = t0 + 25000;
    while (Date.now() < until) {
      await new Promise(r => setTimeout(r, 800));
      if (gps().some(h => !before.has(h.id) && h.timestamp >= t0)) return true;
    }
    return false;
  }
  async function stop() {
    const t = active(); if (!t) return; if (!confirm(`“${t.name}” यात्रा सकाउने?`)) return;
    toast("अन्तिम GPS लिँदैछ…");
    let fixed = false; try { fixed = await finalFix(); } catch {}
    if (!fixed) toast("अन्तिम GPS आएन। यात्रा भने सकिन्छ।");
    t.end = Date.now(); app().persist(); wakeOff();
    try { await api("stop", {}); } catch {}
    try { await importPoints(); } catch {}
    bg.on = false; toast("यात्रा सकियो। तल यसको दिन-दिनको सारांश छ।"); openTrip = t.id; render();
  }
  const label = m => m >= 60 ? np(m / 60) + " घण्टामा" : np(m) + " मिनेटमा";

  /* ---------- दिनको अपडेट: पाठ, फोटो, खर्च ---------- */
  let updOpen = null, pendingPhotos = [];
  function shrinkPhoto(file) {
    return new Promise((resolve, reject) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1024, k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); resolve(c.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("फोटो पढ्न सकिएन")); };
      img.src = url;
    });
  }
  function saveUpdate(t) {
    const text = ($("#trUpdText")?.value || "").trim(), amount = +($("#trUpdAmt")?.value || 0), note = ($("#trUpdNote")?.value || "").trim();
    const day = $("#trUpdDay")?.value || ymd(Date.now());
    if (!text && !pendingPhotos.length && !(amount > 0)) { toast("पाठ, फोटो वा खर्च मध्ये कुनै एक लेख्नुहोस्।"); return; }
    const u = { id: "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), created: Date.now(), day, text, photos: pendingPhotos.slice() };
    if (amount > 0) {
      const x = { id: "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), created: Date.now(), date: day, type: "expense", cat: "travel", amount, note: note || text.slice(0, 40) || "यात्रा खर्च", tripId: t.id };
      (st().expenses ||= []).push(x); u.expenseId = x.id;
    }
    (t.updates ||= []).push(u);
    pendingPhotos = []; updOpen = null; app().persist(); render(); toast("दिनको अपडेट थपियो।");
  }
  function deleteUpdate(t, id) {
    const u = (t.updates || []).find(x => x.id === id); if (!u || !confirm("यो दिनको अपडेट हटाउने?")) return;
    t.updates = t.updates.filter(x => x !== u);
    if (u.expenseId) st().expenses = (st().expenses || []).filter(x => x.id !== u.expenseId);
    app().persist(); render();
  }
  function updateForm(t) {
    return `<form class="tr-upd" id="trUpdForm">
      <div class="tr-row"><label><span>कुन दिनको</span><input type="date" id="trUpdDay" value="${ymd(Date.now())}"></label>
      <label><span>खर्च (रु, ऐच्छिक)</span><input id="trUpdAmt" type="number" inputmode="decimal" min="0" step="any" placeholder="०"></label></div>
      <label><span>आजको विवरण</span><textarea id="trUpdText" rows="4" maxlength="2000" placeholder="कहाँ पुग्नुभयो, के देख्नुभयो, कस्तो अनुभव भयो…"></textarea></label>
      <label><span>खर्चको नोट (ऐच्छिक)</span><input id="trUpdNote" maxlength="80" placeholder="जस्तै: होटल, चिया, गाडी भाडा"></label>
      <label><span>फोटो (ऐच्छिक)</span><input id="trUpdPhoto" type="file" accept="image/*" multiple></label>
      <div class="tr-thumbs" id="trUpdThumbs">${pendingPhotos.map((p, i) => `<img src="${p}" alt="फोटो ${np(i + 1)}">`).join("")}</div>
      <p class="tr-note">भिडियो र आवाज यहाँ थपिँदैन (यन्त्रको भण्डारण भरिन्छ)। फोटो स्वतः सानो बनाइन्छ।</p>
      <div class="tr-btns"><button type="button" class="btn secondary" id="trUpdCancel">रद्द</button><button type="button" class="btn primary" id="trUpdSave">सुरक्षित</button></div>
    </form>`;
  }
  function updatesList(t, d) {
    const ups = (t.updates || []).filter(u => u.day === d);
    return ups.map(u => `<div class="tr-upd-item"><div class="tr-upd-head"><small>${hm(u.created)}${u.expenseId ? " · खर्च रु " + np(Math.round((st().expenses || []).find(x => x.id === u.expenseId)?.amount || 0).toLocaleString("en-IN")) : ""}</small>
      <button type="button" class="tr-upd-del" data-tr-upd-del="${u.id}" data-tr-trip="${t.id}" aria-label="अपडेट हटाउनुहोस्">×</button></div>
      ${u.text ? `<p>${esc(u.text)}</p>` : ""}
      ${(u.photos || []).length ? `<div class="tr-thumbs">${u.photos.map((p, i) => `<img src="${p}" alt="फोटो ${np(i + 1)}" loading="lazy">`).join("")}</div>` : ""}</div>`).join("");
  }
  function bindUpdate(host, t) {
    host.querySelectorAll("[data-tr-upd-del]").forEach(b => b.onclick = () => deleteUpdate(trips().find(x => x.id === b.dataset.trTrip), b.dataset.trUpdDel));
    if (!t) return;
    host.querySelector("#trUpdPhoto")?.addEventListener("change", async e => {
      try { for (const f of [...e.target.files].slice(0, 10)) pendingPhotos.push(await shrinkPhoto(f)); } catch (err) { toast(err.message); }
      e.target.value = "";
      const th = document.getElementById("trUpdThumbs");
      if (th) th.innerHTML = pendingPhotos.map((p, i) => `<img src="${p}" alt="फोटो ${np(i + 1)}">`).join("");
    });
    host.querySelector("#trUpdSave")?.addEventListener("click", () => saveUpdate(t));
    host.querySelector("#trUpdCancel")?.addEventListener("click", () => { pendingPhotos = []; updOpen = null; render(); });
    host.querySelector("#trUpdOpen")?.addEventListener("click", () => { updOpen = t.id; render(); });
  }

  /* ---------- UI ---------- */
  function renderActiveMeta() {
    const el = document.getElementById("trMeta"), t = active(); if (!el || !t) return;
    const last = lastCapture(), next = last ? last + (t.interval || 60) * 60000 - Date.now() : 0;
    const bgTxt = !t.bgWanted && !bg.on ? "पृष्ठभूमि: छानिएको छैन" : bg.on ? `पृष्ठभूमि: चालु (Termux${bg.last ? " · पछिल्लो " + hm(bg.last) : ""})` : bg.available === false ? (bg.offline ? "पृष्ठभूमि: सर्भर भेटिएन" : "पृष्ठभूमि: Termux:API छैन") : t.bgWanted ? "पृष्ठभूमि: बन्द" : "पृष्ठभूमि: छानिएको छैन";
    el.innerHTML = `<span>पछिल्लो रेकर्ड ${last ? hm(last) : "—"}</span><span>${next > 0 ? "अर्को करिब " + np(Math.ceil(next / 60000)) + " मिनेटमा" : "अर्को: अहिले"}</span><span>${esc(bgTxt)}</span>${t.wake ? `<span>स्क्रिन: ${wake ? "खुला राखिएको" : "सामान्य"}</span>` : ""}`;
  }
  /* पूरा दैनिक विवरण: हरेक GPS बिन्दु, त्यस दिनका पाना र खर्च (सारांश मा देखिँदैन) */
  let openDay = null;
  function dayDetail(t, r) {
    const ents = (st().entries || []).filter(e => (e.created || 0) >= t.start && ymd(e.created) === r.d).sort((a, b) => a.created - b.created);
    const ex = (st().expenses || []).filter(x => x.type !== "income" && x.date === r.d && (x.tripId === t.id || !x.tripId));
    const ptsHtml = r.list.length ? r.list.slice().sort((a, b) => a.timestamp - b.timestamp).map(p => {
      const c = p.context || {}, w = [c.weatherTemp, c.weatherCondition].filter(Boolean).join(" · ");
      return `<div class="tr-pt"><b>${hm(p.timestamp)}</b><small>${esc(p.place || p.label || "ठाउँ उल्लेख छैन")} · ${np(p.latitude.toFixed(5))}, ${np(p.longitude.toFixed(5))}</small>
        <small>${Number.isFinite(p.altitudeM) ? "उचाइ " + np(Math.round(p.altitudeM)) + " मि. · " : ""}${Number.isFinite(p.accuracyM) ? "शुद्धता ±" + np(Math.round(p.accuracyM)) + " मि." : ""}${w ? " · " + esc(w) : ""}</small></div>`;
    }).join("") : `<p class="tr-empty">यो दिनको GPS रेकर्ड छैन।</p>`;
    const entHtml = ents.length ? ents.map(e => `<div class="tr-pt"><b>${hm(e.created)} · ${esc(e.title || "शीर्षकविहीन")}</b>${(e.content || "").trim() ? `<small class="tr-txt">${esc(e.content.trim().slice(0, 400))}</small>` : ""}${(e.media || []).length ? `<small>${np(e.media.length)} वटा मिडिया</small>` : ""}</div>`).join("") : `<p class="tr-empty">यो दिनमा पाना छैन।</p>`;
    const exHtml = ex.length ? ex.map(x => `<div class="tr-pt"><b>रु ${np(Math.round(+x.amount || 0).toLocaleString("en-IN"))}</b><small>${esc(x.note || "खर्च")}</small></div>`).join("") : `<p class="tr-empty">यो दिनको खर्च छैन।</p>`;
    return `<div class="tr-detail">
      <p class="tr-sub">GPS रेकर्ड (${np(r.list.length)})</p>${ptsHtml}
      <p class="tr-sub">पाना (${np(ents.length)})</p>${entHtml}
      <p class="tr-sub">खर्च (${np(ex.length)})</p>${exHtml}</div>`;
  }
  function dayList(t, s) {
    return `<div class="tr-days">${s.dayRows.map((r, i) => `<div class="tr-dayw"><button type="button" class="tr-day" data-tr-day="${r.d}"><b>दिन ${np(i + 1)} · ${bs(Date.parse(r.d + "T12:00:00+05:45"))}</b>
      <small>${np(r.list.length)} GPS रेकर्ड · ${fmtKm(r.dist)}${r.hi != null ? " · उचाइ " + np(Math.round(r.lo)) + "–" + np(Math.round(r.hi)) + " मि." : ""}</small>
      ${r.pages || r.spentDay ? `<small>${r.pages ? np(r.pages) + " पाना" : ""}${r.pages && r.spentDay ? " · " : ""}${r.spentDay ? "खर्च रु " + np(Math.round(r.spentDay).toLocaleString("en-IN")) : ""}</small>` : ""}
      ${r.names.length ? `<small>${esc(r.names.slice(0, 4).join(" → "))}${r.names.length > 4 ? " …" : ""}</small>` : ""}</button>${updatesList(t, r.d)}<button type="button" class="tr-dtl" data-tr-dtl="${t.id}|${r.d}">${openDay === t.id + "|" + r.d ? "विवरण बन्द गर्नुहोस् ▴" : "पूरा विवरण हेर्नुहोस् ▾"}</button>${openDay === t.id + "|" + r.d ? dayDetail(t, r) : ""}</div>`).join("") ||`<p class="tr-empty">अहिलेसम्म कुनै GPS रेकर्ड छैन।</p>`}</div>`;
  }
  function render() {
    const host = document.getElementById("rcTrips"); if (!host || !app()) return;
    const t = active();
    let html = `<section class="tr-card"><div class="tr-head"><b>यात्रा</b>${t ? "" : `<button type="button" class="btn ${formOpen ? "secondary" : "primary"} sm" id="trNew">${formOpen ? "रद्द" : "＋ यात्रा सुरु"}</button>`}</div>`;
    if (!t && formOpen) html += `<form class="tr-form" id="trForm">
        <label><span>यात्राको नाम</span><input id="trName" maxlength="60" placeholder="जस्तै: डडेल्धुरा–धनगढी यात्रा" required></label>
        <div class="tr-row"><label><span>कति दिनको</span><select id="trDays">${[1, 2, 3, 4, 5, 6, 7, 10, 14].map(d => `<option value="${d}"${d === 1 ? " selected" : ""}>${np(d)} दिन</option>`).join("")}<option value="0">थाहा छैन</option></select></label>
        <label><span>कति बेरमा रेकर्ड</span><select id="trInt"><option value="30">३० मिनेट</option><option value="60" selected>१ घण्टा</option><option value="120">२ घण्टा</option><option value="180">३ घण्टा</option></select></label></div>
        <label><span>अनुमानित खर्च (रु, ऐच्छिक)</span><input id="trBudget" type="number" inputmode="numeric" min="0" step="100" placeholder="जस्तै: ५०००"></label>
        <label class="tr-check"><input type="checkbox" id="trBg" checked><span>एप बन्द हुँदा पनि रेकर्ड (Termux:API चाहिन्छ)</span></label>
        <label class="tr-check"><input type="checkbox" id="trWake"><span>एप खुला हुँदा स्क्रिन बन्द नहुने</span></label>
        <p class="tr-note">सुरु गर्नेबित्तिकै GPS, ठाउँ र मौसम रेकर्ड हुन्छ, त्यसपछि तोकेको समयमा। हरेक रेकर्डमा सम्पूर्ण विवरण (रातो थोप्ला) रहन्छ।</p>
        <button class="btn primary" type="submit">यात्रा सुरु गर्नुहोस्</button></form>`;
    if (t) {
      const s = summary(t), dayN = Math.floor((Date.now() - t.start) / DAY) + 1, over = t.plannedDays && Date.now() > t.start + t.plannedDays * DAY;
      html += `<div class="tr-active"><div class="tr-live"><i></i><b>${esc(t.name)}</b><span>दिन ${np(dayN)}${t.plannedDays ? " / " + np(t.plannedDays) : ""}</span></div>
        <div class="tr-stats"><div><small>रेकर्ड</small><b>${np(s.pts.length)}</b></div><div><small>दूरी</small><b>${fmtKm(s.dist)}</b></div><div><small>पाना</small><b>${np(s.es)}</b></div><div><small>खर्च${t.budget ? " / अनुमान" : ""}</small><b>${s.spent ? "रु " + np(Math.round(s.spent).toLocaleString("en-IN")) : "—"}${t.budget ? `<i class="tr-of"> / ${np(Math.round(t.budget).toLocaleString("en-IN"))}</i>` : ""}</b></div></div>
        ${t.budget ? `<div class="tr-budget${s.spent > t.budget ? " over" : ""}"><i style="width:${Math.min(100, s.spent / t.budget * 100)}%"></i></div><small class="tr-budget-t">${s.spent > t.budget ? "अनुमानभन्दा रु " + np(Math.round(s.spent - t.budget).toLocaleString("en-IN")) + " बढी" : "बाँकी रु " + np(Math.round(t.budget - s.spent).toLocaleString("en-IN"))}</small>` : ""}
        <div class="tr-meta" id="trMeta"></div>
        ${over ? `<p class="tr-over">योजना गरेको ${np(t.plannedDays)} दिन पुग्यो। यात्रा सकियो भने तल थिच्नुहोस्।</p>` : ""}
        <div class="tr-btns tr-btns4"><button type="button" class="btn secondary" id="trNow">अहिले रेकर्ड</button><button type="button" class="btn secondary" id="trExp">＋ खर्च</button><button type="button" class="btn secondary" id="trMap">नक्सामा</button><button type="button" class="btn primary" id="trStop">यात्रा सकियो</button></div>
        ${updOpen === t.id ? updateForm(t) : `<button type="button" class="btn secondary tr-full" id="trUpdOpen">＋ दिनको अपडेट (विवरण, फोटो, खर्च)</button>`}
        ${dayList(t, s)}</div>`;
    }
    const past = trips().filter(x => x.end).sort((a, b) => b.start - a.start);
    if (past.length) html += `<div class="tr-past"><p class="tr-sub">पुराना यात्रा</p>${past.map(p => {
      const s = summary(p), open = openTrip === p.id;
      return `<div class="tr-item${open ? " open" : ""}"><button type="button" class="tr-item-head" data-tr-open="${p.id}"><b>${esc(p.name)}</b>
        <small>${bs(p.start)}${s.nDays > 1 ? " – " + bs(p.end) : ""} · ${np(s.nDays)} दिन · ${fmtKm(s.dist)} · ${np(s.pts.length)} रेकर्ड · ${np(s.es)} पाना${s.photos ? " · " + np(s.photos) + " तस्बिर" : ""}${s.spent ? " · खर्च रु " + np(Math.round(s.spent).toLocaleString("en-IN")) : ""}${p.budget ? " (अनुमान " + np(Math.round(p.budget).toLocaleString("en-IN")) + ")" : ""}</small></button>
        ${open ? `${dayList(p, s)}<div class="tr-actrow"><button type="button" class="btn secondary sm" data-tr-map="${p.id}">नक्सामा हेर्नुहोस्</button><button type="button" class="tr-x" data-tr-del="${p.id}" title="यात्रा हटाउनुहोस्" aria-label="यात्रा हटाउनुहोस्">×</button></div>` : ""}</div>`;
    }).join("")}</div>`;
    host.innerHTML = html + `</section>`;
    bind(host); bindUpdate(host, t || null); renderActiveMeta();
  }
  function bind(host) {
    host.querySelector("#trNew")?.addEventListener("click", () => { formOpen = !formOpen; render(); if (formOpen) setTimeout(() => $("#trName")?.focus(), 50); });
    host.querySelector("#trForm")?.addEventListener("submit", e => { e.preventDefault(); start({ name: $("#trName").value.trim(), budget: Math.max(0, +$("#trBudget").value || 0), days: +$("#trDays").value || 0, interval: +$("#trInt").value || 60, bg: $("#trBg").checked, wake: $("#trWake").checked }); });
    host.querySelector("#trNow")?.addEventListener("click", () => { if (!captureNow()) toast("GPS बटन तयार छैन, गृहपृष्ठ एक पटक खोल्नुहोस्।"); });
    host.querySelector("#trStop")?.addEventListener("click", stop);
    host.querySelector("#trExp")?.addEventListener("click", () => { window.MeroApp?.showPage("expenses"); setTimeout(() => document.getElementById("exAmount")?.focus(), 300); toast("यहाँ थपेको खर्च “" + active().name + "” यात्रामा आफैँ जोडिन्छ।"); });
    host.querySelector("#trMap")?.addEventListener("click", () => { const t = active(); window.MeroRecords?.setRange(t.start, Date.now(), t.name); });
    host.querySelectorAll("[data-tr-open]").forEach(b => b.onclick = () => { openTrip = openTrip === b.dataset.trOpen ? null : b.dataset.trOpen; render(); });
    host.querySelectorAll("[data-tr-map]").forEach(b => b.onclick = () => { const t = trips().find(x => x.id === b.dataset.trMap); window.MeroRecords?.setRange(t.start, t.end || Date.now(), t.name); });
    host.querySelectorAll("[data-tr-del]").forEach(b => b.onclick = () => { const t = trips().find(x => x.id === b.dataset.trDel); if (!t || !confirm(`“${t.name}” यात्रा सूचीबाट हटाउने? (GPS रेकर्ड रहन्छन्)`)) return; st().trips = trips().filter(x => x !== t); app().persist(); render(); });
    host.querySelectorAll("[data-tr-dtl]").forEach(b => b.onclick = () => { const k = b.dataset.trDtl; openDay = openDay === k ? null : k; render(); });
    host.querySelectorAll("[data-tr-day]").forEach(b => b.onclick = () => { const d = b.dataset.trDay, s = Date.parse(d + "T00:00:00+05:45"); window.MeroRecords?.setRange(s, s + DAY - 1, bs(s)); });
  }

  window.MeroTrips = { render, captureNow, importPoints };
  function boot() {
    const page = document.getElementById("page-records"); if (!page) return;
    new MutationObserver(() => { if (page.classList.contains("active")) { render(); importPoints(); bgStatus(); } }).observe(page, { attributes: true, attributeFilter: ["class"] });
    const wait = () => { if (!app()?.state) return setTimeout(wait, 400); render(); bgStatus(); importPoints(); };
    wait();
    timer = setInterval(tick, 60000); setTimeout(tick, 4000);
    document.addEventListener("visibilitychange", () => { if (document.hidden) return; tick(); if (active()?.wake) wakeOn(); importPoints(); bgStatus(); });
    // re-render when records change (records.js rebuilds its page)
    new MutationObserver(() => { const h = document.getElementById("rcTrips"); if (h && !h.firstChild) render(); }).observe(page, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
