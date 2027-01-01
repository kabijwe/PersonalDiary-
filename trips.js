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
  const ymd = t => { const x = new Date(t); return Number.isNaN(+x) ? "" : +x > 6e11 ? new Date(+x + 207e5).toISOString().slice(0, 10) : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(x); };
  const hm = t => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t)).split(":").map(Number); return (p[0] < 4 ? "राति " : p[0] < 12 ? "बिहान " : p[0] < 16 ? "दिउँसो " : p[0] < 19 ? "बेलुका " : "राति ") + np((p[0] % 12 || 12) + ":" + String(p[1]).padStart(2, "0")); };
  const bs = t => { try { const b = window.KabijwePanchang.bsEstimate(t, 12); return np(b.day) + " " + b.monthName; } catch { return np(ymd(t).slice(5)); } };
  const WX = { 0: "सफा आकाश", 1: "मुख्यतः सफा", 2: "आंशिक बादल", 3: "बादल लागेको", 45: "कुहिरो", 48: "कुहिरो", 51: "हल्का झरी", 53: "झरी", 55: "बाक्लो झरी", 61: "हल्का वर्षा", 63: "वर्षा", 65: "भारी वर्षा", 71: "हल्का हिउँ", 73: "हिउँ", 75: "भारी हिउँ", 80: "बौछार", 81: "बौछार", 82: "भारी बौछार", 95: "चट्याङसहित वर्षा" };
  function km(a, b) { const R = 6371, t = x => x * Math.PI / 180, dLat = t(b.latitude - a.latitude), dLon = t(b.longitude - a.longitude); const h = Math.sin(dLat / 2) ** 2 + Math.cos(t(a.latitude)) * Math.cos(t(b.latitude)) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
  const fmtKm = d => d < 1 ? np(Math.round(d * 1000)) + " मि." : np(d.toFixed(d < 10 ? 1 : 0)) + " कि.मि.";
  const trips = () => (st().trips ||= []);
  const active = () => trips().find(t => !t.end);
  const gps = () => (st().locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude));
  let bg = { available: null, on: false }, wake = null, timer = 0, formOpen = false, openTrip = null;

  /* ---------- यात्राका प्रकार (प्रकारअनुसार पूर्वनिर्धारित रेकर्ड अन्तराल, मिनेटमा) ---------- */
  const TYPES = [["hike", "पैदल / हाइकिङ", 5], ["trek", "ट्रेकिङ", 5], ["road", "सडक यात्रा", 10], ["moto", "मोटरसाइकल", 10], ["cycle", "साइकल", 5],
    ["pilgrim", "तीर्थयात्रा", 15], ["family", "परिवारसँग घुमघाम", 15], ["work", "कार्यालय / फिल्ड भ्रमण", 15], ["intl", "अन्तर्राष्ट्रिय", 30], ["camp", "क्याम्पिङ", 15]];
  const typeOf = k => TYPES.find(x => x[0] === k);
  const n1 = v => np((Math.round(v * 10) / 10).toFixed(1)).replace(/\.०$/, "");
  const rs = v => "रु " + np(Math.round(+v || 0).toLocaleString("en-IN"));
  /* ---------- शुद्ध नाप: कमजोर GPS (±१०० मि. भन्दा बढी) हटाउने, उभिँदाको हल्लाइ नगन्ने, उचाइ ३ बिन्दुको मध्यिकाले सफा ---------- */
  function metrics(list) {
    const pts = list.filter(p => !Number.isFinite(p.accuracyM) || p.accuracyM <= 100).sort((a, b) => a.timestamp - b.timestamp);
    let dist = 0, moving = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], k = km(a, b), dt = (b.timestamp - a.timestamp) / 36e5;
      const jitter = Math.max(0.015, ((+a.accuracyM || 0) + (+b.accuracyM || 0)) / 2000);
      if (k < 300 && k > jitter) { dist += k; if (dt > 0 && k / dt > 0.8 && k / dt < 250) moving += dt; }
    }
    const altPts = pts.filter(p => Number.isFinite(p.altitudeM)), raw = altPts.map(p => p.altitudeM);
    const alt = raw.map((v, i) => i === 0 || i === raw.length - 1 ? v : [raw[i - 1], v, raw[i + 1]].sort((x, y) => x - y)[1]);
    let up = 0, down = 0; for (let i = 1; i < alt.length; i++) { const d = alt[i] - alt[i - 1]; if (d > 3) up += d; else if (d < -3) down -= d; }
    const hiI = alt.length ? alt.indexOf(Math.max(...alt)) : -1;
    return { pts, dist, moving, up, down, alt, altT: altPts.map(p => p.timestamp), hi: alt.length ? Math.max(...alt) : null, lo: alt.length ? Math.min(...alt) : null, cur: alt.length ? alt[alt.length - 1] : null, hiPlace: hiI >= 0 ? (altPts[hiI].place || altPts[hiI].label || "") : "" };
  }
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
      const dayUps = ups.filter(u => u.day === d), mt = metrics(list), dist = mt.dist;
      const names = []; list.forEach(p => { const n = p.label || p.place; if (n && names[names.length - 1] !== n) names.push(n); });
      const pages = es.filter(e => ymd(e.created) === d).length, spentDay = ex.filter(x => x.date === d).reduce((a, x) => a + (+x.amount || 0), 0);
      return { d, list, dist, hi: mt.hi, lo: mt.lo, names, pages, spentDay, dayUps };
    });
    const all = metrics(pts), dist = all.dist;
    const photos = es.reduce((n, e) => n + (e.media || []).filter(m => (m.type || "").startsWith("image/")).length, 0) + ups.reduce((n, u) => n + (u.photos || []).length, 0);
    const spent = ex.reduce((a, x) => a + (+x.amount || 0), 0);
    const nDays = Math.max(1, Math.round((Date.parse(ymd(end) + "T00:00:00Z") - Date.parse(ymd(t.start) + "T00:00:00Z")) / DAY) + 1);
    return { pts, dayRows, dist, es: es.length, photos, spent, nDays, all, ex, ents: es };
  }

  /* ---------- capturing ---------- */
  const lastCapture = () => { const t = active(); const p = gps().filter(h => t && h.timestamp >= t.start); return p.length ? Math.max(...p.map(h => h.timestamp)) : 0; };
  function captureNow(quiet) {
    const b = document.getElementById("timeLocationBtn");
    if (b && !b.disabled) { b.click(); if (!quiet) toast("यात्राको रेकर्ड लिँदै छ: GPS, ठाउँ र मौसम…"); setTimeout(render, 6000); return true; }
    return false;
  }
  function tick() {
    tellHome();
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

  // inside the Android app the phone itself records while the diary is closed, only as long as a trip runs
  const phone = () => window.MeroNative?.call;
  async function api(path, body) {
    if (phone()) return path === "start" ? phone()("track.start", body) : path === "stop" ? phone()("track.stop") : path === "status" ? phone()("track.status") : phone()("track.points", { since: +path.split("=")[1] || 0 });
    const r = await fetch("/api/track/" + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "सर्भर उत्तर दिएन"); return d;
  }
  async function bgStatus() { try { bg = await api("status"); if (phone() && bg.on && !bg.trip) bg = { ...bg, on: false }; if (phone() && bg.on && !active()) bg = await api("stop", {}); } catch { bg = { available: false, on: false, offline: true }; } renderActiveMeta(); return bg; }
  async function importPoints(quiet) {
    let since = +localStorage.getItem(IMPORT_KEY) || 0, d;
    try { d = await api("points?since=" + since); } catch { return 0; }
    const s = st(); s.locationHistory ||= []; const have = new Set(s.locationHistory.map(h => h.id)); let n = 0;
    (d.points || []).forEach(p => {
      since = Math.max(since, p.t); const id = "bg-" + p.id; if (have.has(id)) return;
      if (s.locationHistory.some(h => Math.abs(h.timestamp - p.t) < 10 * 60000 && h.source === "gps" && !h.background && km(h, { latitude: p.lat, longitude: p.lon }) < 0.3)) return;
      const w = p.weather || {};
      s.locationHistory.push({ id, source: "gps", background: true, tripId: p.trip, latitude: p.lat, longitude: p.lon, altitudeM: p.alt ?? null, accuracyM: p.acc ?? null, timestamp: p.t, place: "",
        context: { capturedAt: p.t, bsDate: bs(p.t), latitude: p.lat, longitude: p.lon, altitudeM: p.alt, accuracyM: p.acc, speedKmh: Number.isFinite(p.speed) ? p.speed * 3.6 : undefined,
          weatherTemp: Number.isFinite(w.temperature_2m) ? np(Math.round(w.temperature_2m)) + "°C" : "", weatherCondition: WX[w.weather_code] || "", apparentTemperature: w.apparent_temperature, humidity: w.relative_humidity_2m,
          windKmh: w.wind_speed_10m, windDirection: w.wind_direction_10m, pressureHpa: w.surface_pressure, precipitation: w.precipitation, cloudCover: w.cloud_cover, locationMode: phone() ? "पृष्ठभूमि (फोनको GPS)" : "पृष्ठभूमि (Termux GPS)" } });
      n++;
    });
    localStorage.setItem(IMPORT_KEY, String(since));
    window.MeroTools?.check(); if (n) { app().persist(); window.MeroRecords?.render?.(); window.MeroThau?.soon(500); if (!quiet) toast(np(n) + " वटा पृष्ठभूमि GPS रेकर्ड थपियो।"); }
    return n;
  }

  async function start(f) {
    const ty = typeOf(f.type), interval = f.interval || (ty ? ty[2] : 15);
    const t = { id: "t" + Date.now().toString(36), name: f.name || "मेरो यात्रा", type: ty ? ty[0] : "", plan: (f.plan || []).map((x, i) => ({ id: "p" + i + Date.now().toString(36), text: x, done: false })), pack: f.pack || [], start: Date.now(), budget: f.budget || 0, plannedDays: f.days, interval, wake: f.wake, bgWanted: f.bg, lock: f.lock !== false, ...(f.quick ? { told: [] } : {}) }; if (t.lock) window.MeroTripNow?.permit();
    trips().push(t); app().persist(); formOpen = false;  if (f.quick) render();
    captureNow(true);
    if (t.wake) wakeOn();
    if (f.bg) { try { bg = await api("start", { trip: t.id, name: t.name, interval: t.interval }); toast("यात्रा सुरु भयो। एप बन्द भए पनि " + (phone() ? "फोनले" : "Termux ले") + " हरेक " + label(t.interval) + " GPS रेकर्ड गर्छ।"); } catch (e) { bg.on = false; toast("एप खुला हुँदा रेकर्ड हुन्छ। पृष्ठभूमि रेकर्ड: " + e.message); } }
    else toast("यात्रा सुरु भयो। एप खुला हुँदा हरेक " + label(t.interval) + " रेकर्ड हुन्छ।");
    render(); setTimeout(() => { importPoints(); bgStatus(); }, 8000);
  }
  // one tap: everything else is asked later on the running trip
  function begin() { if (active()) return; formOpen = false; return start({ name: en() ? "Trip of " + bs(Date.now()) : bs(Date.now()) + "को यात्रा", bg: true, quick: true }); }
  // begun by mistake: the trip goes, the place recorded stays among the footsteps
  async function cancel(t) {
    st().trips = trips().filter(x => x !== t); app().persist(); wakeOff(); window.MeroTripNow?.notify(); render(); toast("यात्रा रद्द भयो।");
    try { await api("stop", {}); } catch {} bg.on = false; renderActiveMeta();
  }
  // the kind of travel is told after the start: record as often as it needs
  function pace(t) { const m = typeOf(t.type)?.[2]; if (!m || m === t.interval) return; t.interval = m; if (bg.on) api("start", { trip: t.id, name: t.name, interval: m }).catch(() => {}); }
  // यात्रा सकाउनु अघि एउटा ताजा GPS लिन्छ र त्यो आएसम्म (अधिकतम २५ सेकेन्ड) पर्खन्छ
  async function finalFix() {
    const before = new Set(gps().map(h => h.id)), t0 = Date.now();
    if (!captureNow(true)) return false;
    if (!window.MeroNative) try { if ((await navigator.permissions.query({ name: "geolocation" })).state === "denied") return false; } catch {}   // no leave, nothing to wait for
    const until = t0 + 25000;
    while (Date.now() < until) {
      await new Promise(r => setTimeout(r, 800));
      if (gps().some(h => !before.has(h.id) && h.timestamp >= t0)) return true;
    }
    return false;
  }
  async function stop() {
    const t = active(); if (!t) return; if (!await MeroAsk.yes(`“${t.name}” यात्रा सकाउने?`)) return;
    toast("अन्तिम GPS लिँदै छ…");
    let fixed = false; try { fixed = await finalFix(); } catch {}
    if (!fixed) toast("अन्तिम GPS आएन। यात्रा भने सकिन्छ।");
    t.end = Date.now(); app().persist(); wakeOff(); window.MeroTripNow?.notify();
    try { await api("stop", {}); } catch {}
    try { await importPoints(); } catch {}
    bg.on = false; toast("यात्रा सकियो। यसको सम्पूर्ण विवरण खुल्दै छ।"); render(); setTimeout(() => openTripPop(t.id), 150);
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
  async function deleteUpdate(t, id) {
    const u = (t.updates || []).find(x => x.id === id); if (!u || !await MeroAsk.yes("यो दिनको अपडेट हटाउने?")) return;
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
      <div class="tr-row tr-cam"><label class="btn secondary">क्यामेरा<input type="file" accept="image/*" capture="environment" data-upd-photo hidden></label><label class="btn secondary">ग्यालरी<input id="trUpdPhoto" type="file" accept="image/*" multiple data-upd-photo hidden></label></div>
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
    host.querySelectorAll("[data-upd-photo]").forEach(i => i.addEventListener("change", async e => {
      try { for (const f of [...e.target.files].slice(0, 10)) pendingPhotos.push(await shrinkPhoto(f)); } catch (err) { toast(err.message); }
      e.target.value = "";
      const th = document.getElementById("trUpdThumbs");
      if (th) th.innerHTML = pendingPhotos.map((p, i) => `<img src="${p}" alt="फोटो ${np(i + 1)}">`).join("");
    }));
    host.querySelector("#trUpdSave")?.addEventListener("click", () => saveUpdate(t));
    host.querySelector("#trUpdCancel")?.addEventListener("click", () => { pendingPhotos = []; updOpen = null; render(); });
    host.querySelector("#trUpdOpen")?.addEventListener("click", () => { updOpen = t.id; render(); });
  }

  /* ---------- UI ---------- */
  function renderActiveMeta() {
    const el = document.getElementById("trMeta"), t = active(); if (!el || !t) return;
    const last = lastCapture(), next = last ? last + (t.interval || 60) * 60000 - Date.now() : 0;
    const bgTxt = !t.bgWanted && !bg.on ? "पृष्ठभूमि: छानिएको छैन" : bg.on ? `पृष्ठभूमि: चालु (${phone() ? "फोन" : "Termux"}${bg.last ? " · पछिल्लो " + hm(bg.last) : ""})` : bg.available === false ? (bg.offline ? "पृष्ठभूमि: सर्भर भेटिएन" : "पृष्ठभूमि: Termux:API छैन") : t.bgWanted ? "पृष्ठभूमि: बन्द" : "पृष्ठभूमि: छानिएको छैन";
    el.innerHTML = `<span>पछिल्लो रेकर्ड ${last ? hm(last) : "—"}</span><span>${next > 0 ? "अर्को करिब " + np(Math.ceil(next / 60000)) + " मिनेटमा" : "अर्को: अहिले"}</span><span>${esc(bgTxt)}</span>${t.wake ? `<span>स्क्रिन: ${wake ? "खुला राखिएको" : "सामान्य"}</span>` : ""}`;
  }
  /* ---------- एक दिनको विवरण: GPS बिन्दु, पाना, खर्च ---------- */
  function dayDetail(t, r) {
    const ents = (st().entries || []).filter(e => (e.tripId === t.id || ((e.created || 0) >= t.start && (!t.end || e.created <= t.end))) && ymd(e.created) === r.d).sort((a, b) => a.created - b.created);
    const ex = (st().expenses || []).filter(x => x.type !== "income" && x.date === r.d && (x.tripId === t.id || !x.tripId));
    const ptsHtml = r.list.length ? r.list.slice().sort((a, b) => a.timestamp - b.timestamp).map(p => {
      const c = p.context || {}, w = [c.weatherTemp, c.weatherCondition].filter(Boolean).join(" · ");
      return `<div class="tr-pt"><b>${hm(p.timestamp)}</b><small>${esc(p.place || p.label || "ठाउँ उल्लेख छैन")} · ${np(p.latitude.toFixed(5))}, ${np(p.longitude.toFixed(5))}</small>
        <small>${Number.isFinite(p.altitudeM) ? "उचाइ " + np(Math.round(p.altitudeM)) + " मि. · " : ""}${Number.isFinite(p.accuracyM) ? "शुद्धता ±" + np(Math.round(p.accuracyM)) + " मि." : ""}${w ? " · " + esc(w) : ""}</small></div>`;
    }).join("") : `<p class="tr-empty">यो दिनको GPS रेकर्ड छैन।</p>`;
    const entHtml = ents.length ? ents.map(e => `<div class="tr-pt"><b>${hm(e.created)} · ${esc(e.title || "शीर्षकविहीन")}${e.tripNote ? ' <i class="tr-tag">यात्राको पाना</i>' : ""}</b>${(e.content || "").trim() ? `<small class="tr-txt">${esc(e.content.trim().slice(0, 400))}</small>` : ""}${(e.media || []).length ? `<small>${np(e.media.length)} वटा मिडिया</small>` : ""}</div>`).join("") : `<p class="tr-empty">यो दिनमा पाना छैन।</p>`;
    const exHtml = ex.length ? ex.map(x => `<div class="tr-pt"><b>${rs(x.amount)}</b><small>${esc(x.note || "खर्च")}</small></div>`).join("") : `<p class="tr-empty">यो दिनको खर्च छैन।</p>`;
    return `<div class="tr-detail"><p class="tr-sub">GPS रेकर्ड (${np(r.list.length)})</p>${ptsHtml}<p class="tr-sub">पाना (${np(ents.length)})</p>${entHtml}<p class="tr-sub">खर्च (${np(ex.length)})</p>${exHtml}</div>`;
  }
  /* दिन-दिनको छोटो सूची (थिचेर केही नखुल्ने; पूरा विवरण यात्राको "पूरा विवरण" मा) */
  function dayList(t, s) {
    return `<div class="tr-days">${s.dayRows.map((r, i) => `<div class="tr-dayw"><div class="tr-day"><b>दिन ${np(i + 1)} · ${bs(Date.parse(r.d + "T12:00:00+05:45"))}</b>
      <small>${np(r.list.length)} GPS रेकर्ड · ${fmtKm(r.dist)}${r.hi != null ? " · उचाइ " + np(Math.round(r.lo)) + "–" + np(Math.round(r.hi)) + " मि." : ""}</small>
      ${r.pages || r.spentDay ? `<small>${r.pages ? np(r.pages) + " पाना" : ""}${r.pages && r.spentDay ? " · " : ""}${r.spentDay ? "खर्च " + rs(r.spentDay) : ""}</small>` : ""}
      ${r.names.length ? `<small>${esc(r.names.slice(0, 4).join(" → "))}${r.names.length > 4 ? " …" : ""}</small>` : ""}</div>${updatesList(t, r.d)}</div>`).join("") || `<p class="tr-empty">अहिलेसम्म कुनै GPS रेकर्ड छैन।</p>`}</div>`;
  }

  /* ---------- स्टपवाच ---------- */
  const watchText = ms => { const sec = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60; return np(String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0")); };
  const durText = h => { const m = Math.round(h * 60); return m < 60 ? np(m) + " मिनेट" : np(Math.floor(m / 60)) + " घण्टा" + (m % 60 ? " " + np(m % 60) + " मिनेट" : ""); };
  let watchTimer = 0;
  function runWatch() {
    clearInterval(watchTimer);
    watchTimer = setInterval(() => { const el = document.getElementById("trWatch"), t = active(); if (!el || !t) return clearInterval(watchTimer); if (!document.hidden) el.textContent = watchText(Date.now() - t.start); }, 1000);
  }

  /* ---------- यात्राको पाना: यात्राबाट लेखेको पाना डायरीका पानामा नदेखाउने ---------- */
  let writeTrip = null;
  function writeNote(t) {
    writeTrip = t.id; document.getElementById("homeDiaryFab")?.click();
    setTimeout(() => { const ti = document.getElementById("entryTitle"); if (ti) ti.value = t.name + " · दिन " + np(Math.floor((Date.now() - t.start) / DAY) + 1); const h = document.getElementById("editorHeading"); if (h) h.textContent = "यात्राको पाना"; }, 60);
  }
  window.addEventListener("mero:entry-saved", e => {
    if (!writeTrip) return; const id = e.detail?.id, ent = (st().entries || []).find(x => x.id === id);
    if (ent && !ent.tripId) { ent.tripId = writeTrip; ent.tripNote = true; app().persist(); try { app().renderAll?.(); } catch {} toast("पाना यात्रामा मात्र सुरक्षित भयो।"); }
    writeTrip = null; setTimeout(render, 100);
  });

  /* ---------- सारांश र हप्ताको हिसाब ---------- */
  const CATN = { food: "खाना", market: "बजार", fuel: "इन्धन", travel: "यातायात", vehicle: "सवारी मर्मत", rent: "भाडा", home: "घरायसी", util: "बिजुली/पानी", net: "मोबाइल/इन्टरनेट", bill: "बिल", health: "स्वास्थ्य", social: "सामाजिक", fun: "मनोरञ्जन", work: "काम", gift: "उपहार", other: "अन्य" };
  function summaryBlock(t, s) {
    const a = s.all, dur = ((t.end || Date.now()) - t.start) / 36e5, byCat = {};
    s.ex.forEach(x => { const k = x.note && x.cat === "other" ? x.note : CATN[x.cat] || x.note || "अन्य"; byCat[k] = (byCat[k] || 0) + (+x.amount || 0); });
    const top = Object.entries(byCat).sort((x, y) => y[1] - x[1])[0], plan = t.plan || [], done = plan.filter(p => p.done).length;
    return `<div class="tr-sum">
      <div class="tr-stats"><div><small>दूरी</small><b>${fmtKm(a.dist)}</b></div><div><small>समय</small><b>${durText(dur)}</b></div><div><small>सबैभन्दा माथि</small><b>${a.hi != null ? np(Math.round(a.hi)) + " मि." : "—"}</b></div><div><small>सबैभन्दा तल</small><b>${a.lo != null ? np(Math.round(a.lo)) + " मि." : "—"}</b></div></div>
      <p class="tr-line">हिँडेको समय ${durText(a.moving)} · रोकिएको ${durText(Math.max(0, dur - a.moving))}${a.up ? " · चढाइ ↑" + np(Math.round(a.up)) + " मि. · ओराली ↓" + np(Math.round(a.down)) + " मि." : ""}</p>
      <p class="tr-line">खर्च <b>${s.spent ? rs(s.spent) : "—"}</b>${t.budget ? (s.spent > t.budget ? ` <span class="tr-red">(अनुमानभन्दा ${rs(s.spent - t.budget)} बढी)</span>` : ` (अनुमानभन्दा ${rs(t.budget - s.spent)} कम)`) : ""}${top ? " · सबैभन्दा धेरै: " + esc(top[0]) + " " + rs(top[1]) : ""}</p>
      <p class="tr-line"><b class="tr-red">मुख्य क्षण</b> ${[plan.length ? "☑ " + np(done) + "/" + np(plan.length) + " योजना पूरा" : "", s.photos ? np(s.photos) + " तस्बिर" : "", s.es ? np(s.es) + " पाना" : "", a.hi != null ? (a.hiPlace ? "सबैभन्दा माथि: " + esc(a.hiPlace) + " (" + np(Math.round(a.hi)) + " मि.)" : "सबैभन्दा माथि " + np(Math.round(a.hi)) + " मि.") : ""].filter(Boolean).join(" · ") || "—"}</p></div>`;
  }
  /* दिन / हप्ता / महिना सारांश: त्यस अवधिमा हिँडेको दूरीको मुलायम वक्र + यात्रा, समय, चढाइ, खर्च */
  function tripPeriod() {
    const T = trips(), slot = document.getElementById("trPeriod"); if (!slot) return;
    if (!T.length) { slot.hidden = true; slot.innerHTML = ""; return; }
    const S = T.map(t => ({ t, s: summary(t) }));
    window.MeroPeriod?.mount(document.getElementById("trPeriod"), {
      id: "trips", title: "यात्राको सारांश", compact: true, auto: true, metric: "हिँडेको दूरी", fmt: v => fmtKm(v), short: v => v < 1 ? np(Math.round(v * 1000)) + " मि." : np(v.toFixed(1)) + " कि.मि.",
      compute: b => {
        let dist = 0, moving = 0, up = 0, n = 0, pts = 0, spent = 0, hi = null;
        S.forEach(({ t, s }) => {
          if (t.start > b.end || (t.end || Date.now()) < b.start) return; n++;
          const xs = s.pts.filter(p => p.timestamp >= b.start && p.timestamp <= b.end); pts += xs.length;
          if (xs.length > 1) { const m = metrics(xs); dist += m.dist; moving += m.moving; up += m.up; if (m.hi != null) hi = hi == null ? m.hi : Math.max(hi, m.hi); }
          s.ex.forEach(x => { const ms = Date.parse(x.date + "T12:00:00+05:45"); if (ms >= b.start && ms <= b.end) spent += +x.amount || 0; });
        });
        return { value: dist, stats: [n && ["यात्रा", np(n)], dist && ["दूरी", fmtKm(dist)], moving > .05 && ["हिँडेको समय", durText(moving)], up > 5 && ["चढाइ", "↑" + np(Math.round(up)) + " मि."], hi != null && ["अग्लो", np(Math.round(hi)) + " मि."], spent && ["खर्च", rs(spent)]].filter(Boolean) };
      }
    });
  }
  function weekBlock() {
    const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date()), d0 = Date.parse(p + "T00:00:00+05:45"), wd = new Date(d0 + 20700000).getUTCDay(), ws = d0 - wd * DAY;
    const list = trips().filter(t => (t.end || Date.now()) >= ws); if (!list.length) return "";
    let dist = 0, spent = 0, hi = null, lo = null;
    list.forEach(t => { const s = summary(t); dist += s.dist; spent += s.spent; if (s.all.hi != null) { hi = hi == null ? s.all.hi : Math.max(hi, s.all.hi); lo = lo == null ? s.all.lo : Math.min(lo, s.all.lo); } });
    return `<p class="tr-week"><b>यो हप्ता</b> · ${np(list.length)} यात्रा · ${fmtKm(dist)}${spent ? " · खर्च " + rs(spent) : ""}${hi != null ? " · उचाइ " + np(Math.round(lo)) + "–" + np(Math.round(hi)) + " मि." : ""}</p>`;
  }

  /* ---------- पूरा विवरण: बाटो (सडकमा मिलाइएको), GPS बिन्दु, पानाका ठाउँ, उचाइको ग्राफ, दिन-दिनको विवरण ---------- */
  let openDetail = null;
  /* मुलायम वक्र (monotone cubic): सूर्यचक्रजस्तै, तर उचाइभन्दा माथि/तल नउछिट्टिने */
  function smoothPath(P) {
    const n = P.length; if (n < 2) return "";
    if (n === 2) return `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}L${P[1][0].toFixed(1)},${P[1][1].toFixed(1)}`;
    const dx = [], m = [], t = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = P[i + 1][0] - P[i][0] || 1e-6; m[i] = (P[i + 1][1] - P[i][1]) / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += `C${(P[i][0] + h).toFixed(1)},${(P[i][1] + t[i] * h).toFixed(1)} ${(P[i + 1][0] - h).toFixed(1)},${(P[i + 1][1] - t[i + 1] * h).toFixed(1)} ${P[i + 1][0].toFixed(1)},${P[i + 1][1].toFixed(1)}`; }
    return d;
  }
  let curveN = 0;
  function fadeDefs(id, W) { return `<defs><linearGradient id="${id}" x1="0" x2="${W}" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="currentColor" stop-opacity=".15"/><stop offset=".22" stop-color="currentColor" stop-opacity=".6"/><stop offset=".5" stop-color="currentColor" stop-opacity=".95"/><stop offset=".8" stop-color="currentColor" stop-opacity=".75"/><stop offset="1" stop-color="currentColor" stop-opacity=".2"/></linearGradient><linearGradient id="${id}a" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff3024" stop-opacity=".22"/><stop offset="1" stop-color="#ff3024" stop-opacity="0"/></linearGradient></defs>`; }
  function elevSvg(a) {
    if (a.alt.length < 2) return "";
    const W = 320, H = 168, top0 = 30, bot = H - 30, L0 = 14, R0 = W - 14, id = "trEl" + (++curveN);
    const mn = a.lo, mx = a.hi, rng = Math.max(1, mx - mn), T = a.altT || [], t0 = T[0], t1 = T[T.length - 1], tr = t1 - t0;
    const X = i => tr > 0 && Number.isFinite(T[i]) ? L0 + (T[i] - t0) / tr * (R0 - L0) : L0 + i / (a.alt.length - 1) * (R0 - L0);
    const Y = v => bot - (v - mn) / rng * (bot - top0);
    const P = a.alt.map((v, i) => [X(i), Y(v)]), d = smoothPath(P), n = P.length;
    const ti = a.alt.indexOf(mx), li = a.alt.indexOf(mn);
    const f = v => np(Math.round(v)) + " मि.", tm = i => Number.isFinite(T[i]) ? hm(T[i]) : "";
    const lab = (x, y, txt, cls, anchor) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" class="${cls}">${esc(txt)}</text>`;
    const anc = x => x < 50 ? "start" : x > W - 50 ? "end" : "middle";
    // बीचका चिह्न: २५%, ५०%, ७५% समयको बिन्दु (सबैभन्दा माथि/तलको नजिक भए छोडिन्छ)
    const marks = [];
    [0.25, 0.5, 0.75].forEach(q => {
      const i = Math.round(q * (n - 1)); if (i <= 0 || i >= n - 1) return;
      if ([ti, li, ...marks].some(j => Math.abs(P[j][0] - P[i][0]) < 34)) return; marks.push(i);
    });
    const grid = [mx, (mx + mn) / 2, mn].map(v => `<line x1="${L0}" x2="${R0}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="tr-el-grid"/>`).join("");
    const midHtml = marks.map(i => `<line x1="${P[i][0].toFixed(1)}" x2="${P[i][0].toFixed(1)}" y1="${(P[i][1] + 5).toFixed(1)}" y2="${bot + 4}" class="tr-el-tick"/><circle cx="${P[i][0].toFixed(1)}" cy="${P[i][1].toFixed(1)}" r="2.8" class="tr-el-mid"/>`
      + lab(P[i][0], P[i][1] - 8, f(a.alt[i]), "tr-el-v", "middle") + lab(P[i][0], H - 14, tm(i), "tr-el-t", "middle")).join("");
    const lowHtml = li > 0 && li < n - 1 && Math.abs(P[li][0] - P[ti][0]) > 34 ? `<circle cx="${P[li][0].toFixed(1)}" cy="${P[li][1].toFixed(1)}" r="3" class="tr-el-low"/>` + lab(P[li][0], P[li][1] + 14, "↓ " + f(mn), "tr-el-v", anc(P[li][0])) : "";
    const Lp = P[n - 1];
    return `<div class="tr-elev"><small>उचाइको ग्राफ · ${f(mn)}–${f(mx)} · ↑${f(a.up)} ↓${f(a.down)}</small><svg viewBox="0 0 ${W} ${H}" aria-label="उचाइको ग्राफ">${fadeDefs(id, W)}
      ${grid}<line x1="0" x2="${W}" y1="${bot + 4}" y2="${bot + 4}" class="tr-el-base"/>
      <path d="${d}L${Lp[0].toFixed(1)},${bot + 4}L${P[0][0].toFixed(1)},${bot + 4}Z" fill="url(#${id}a)"/>
      <path d="${d}" fill="none" stroke="url(#${id})" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      ${midHtml}${lowHtml}
      <circle cx="${P[0][0].toFixed(1)}" cy="${P[0][1].toFixed(1)}" r="4" class="tr-el-end"/>${lab(P[0][0], P[0][1] - 10, "सुरु " + f(a.alt[0]), "tr-el-v tr-el-se", "start")}${lab(P[0][0], H - 14, tm(0), "tr-el-t", "start")}
      <circle cx="${Lp[0].toFixed(1)}" cy="${Lp[1].toFixed(1)}" r="4" class="tr-el-end"/>${lab(Lp[0], Lp[1] - 10, "अन्त्य " + f(a.alt[n - 1]), "tr-el-v tr-el-se", "end")}${lab(Lp[0], H - 14, tm(n - 1), "tr-el-t", "end")}
      <circle cx="${P[ti][0].toFixed(1)}" cy="${P[ti][1].toFixed(1)}" r="5" class="tr-el-top"/>${ti > 0 && ti < n - 1 ? lab(P[ti][0], P[ti][1] - 11, "▲ " + f(mx), "tr-el-v tr-el-hi", anc(P[ti][0])) + lab(P[ti][0], H - 14, tm(ti), "tr-el-t tr-el-hi", anc(P[ti][0])) : ""}
      </svg></div>`;
  }
  function tripDetail(t, s) {
    return `<div class="tr-full"><div class="tr-mapbox" id="trMapBox-${t.id}" role="region" aria-label="यात्राको बाटो नक्सामा"></div><p class="tr-mapnote" id="trMapNote-${t.id}"></p>${elevSvg(s.all)}
      <div class="tr-actrow"><button type="button" class="btn secondary sm" data-tr-gpx="${t.id}">GPX फाइल</button><button type="button" class="btn secondary sm" data-tr-pass="${t.id}">पासपोर्ट</button><button type="button" class="btn secondary sm" data-tr-map="${t.id}">पाइलाहरूमा हेर्नुहोस्</button></div>
      ${s.dayRows.map((r, i) => `<p class="tr-sub">दिन ${np(i + 1)} · ${bs(Date.parse(r.d + "T12:00:00+05:45"))}</p>${dayDetail(t, r)}`).join("")}</div>`;
  }
  const PROFILE = { hike: "foot", trek: "foot", pilgrim: "foot", camp: "foot", cycle: "bike" };
  async function snapRoute(t, pts) {
    const key = pts.length + ":" + (pts[pts.length - 1]?.timestamp || 0);
    if (t.route && t.route.key === key) return t.route.coords;
    if (pts.length < 2 || !navigator.onLine) return null;
    const step = Math.max(1, Math.ceil(pts.length / 90)), sample = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    const prof = PROFILE[t.type] || "car", base = { foot: "https://routing.openstreetmap.de/routed-foot/match/v1/foot/", bike: "https://routing.openstreetmap.de/routed-bike/match/v1/bike/", car: "https://routing.openstreetmap.de/routed-car/match/v1/driving/" }[prof];
    const url = base + sample.map(p => p.longitude.toFixed(6) + "," + p.latitude.toFixed(6)).join(";") + "?overview=full&geometries=geojson&gaps=ignore&tidy=true&radiuses=" + sample.map(p => Math.min(100, Math.max(25, Math.round(p.accuracyM || 40)))).join(";");
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
      const r = await fetch(url, { signal: ctl.signal }); clearTimeout(to); if (!r.ok) return null;
      const d = await r.json(); const coords = (d.matchings || []).flatMap(m => m.geometry?.coordinates || []).map(([lo, la]) => [la, lo]);
      if (coords.length < 2) return null;
      t.route = { key, coords }; app().persist(); return coords;
    } catch { return null; }
  }
  const maps = {};
  async function drawMap(t, s, mkey) {
    const K = mkey || t.id;
    const box = document.getElementById("trMapBox-" + t.id), note = document.getElementById("trMapNote-" + t.id); if (!box) return;
    if (!window.L) { box.hidden = true; if (note) note.textContent = "नक्सा लोड हुन इन्टरनेट चाहिन्छ।"; return; }
    const pts = s.all.pts; if (!pts.length) { box.hidden = true; if (note) note.textContent = "यो यात्रामा GPS रेकर्ड छैन।"; return; }
    try { maps[K]?.remove(); } catch {}
    const map = L.map(box, { zoomControl: true, attributionControl: true }); maps[K] = map;
    map.on("popupopen", e => e.popup.getElement()?.querySelectorAll("[data-tr-rec]").forEach(b => b.onclick = () => openFullRec(b.dataset.trRec)));
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
    const ll = pts.map(p => [p.latitude, p.longitude]);
    let line = L.polyline(ll, { className: "mr-line", color: "#ff3024", weight: 3, opacity: .55, dashArray: "6 6" }).addTo(map);
    if (ll.length > 1) window.MeroRecords.halo(ll[ll.length - 1]).addTo(map);
    pts.forEach(p => window.MeroRecords.dot([p.latitude, p.longitude]).addTo(map)
      .bindPopup(`<b>${hm(p.timestamp)}</b>${p.place ? " · " + esc(p.place) : ""}${Number.isFinite(p.altitudeM) ? "<br>उचाइ " + np(Math.round(p.altitudeM)) + " मि." : ""}<button type="button" class="rc-dot tr-popdot-only" data-tr-rec="${p.id}" aria-label="यस क्षणको सम्पूर्ण विवरण" title="सम्पूर्ण विवरण"></button>`));
    s.ents.filter(e => Number.isFinite(e.context?.latitude)).forEach(e => window.MeroRecords.dot([e.context.latitude, e.context.longitude], { fillColor: "#111", className: "gps-page" }).addTo(map).bindPopup(`<b>${esc(e.title || "पाना")}</b><br>${hm(e.created)}${(e.media || []).some(m => (m.type || "").startsWith("image/")) ? " · तस्बिर" : ""}`));
    map.fitBounds(line.getBounds().pad(0.15)); setTimeout(() => map.invalidateSize(), 150);
    if (note) note.textContent = "बाटो मिलाउँदै…";
    const snapped = await snapRoute(t, pts);
    if (snapped && maps[K] === map) { line.remove(); line = L.polyline(snapped, { className: "mr-line", color: "#ff3024", weight: 4, opacity: .9 }).addTo(map); if (note) note.textContent = "रातो रेखा: सडक/बाटोमा मिलाइएको हिँडेको बाटो · सेता थोप्ला: GPS रेकर्ड · रातो थोप्ला: पाना"; }
    else if (note) note.textContent = "बाटो सडकमा मिलाउन सकिएन (इन्टरनेट नभएको हुन सक्छ); GPS बिन्दुहरू सिधा रेखाले जोडिएका छन्।";
  }
  function gpx(t) {
    const s = summary(t), x = v => String(v).replace(/[<&>"]/g, c => ({ "<": "&lt;", "&": "&amp;", ">": "&gt;", '"': "&quot;" }[c]));
    const body = s.all.pts.map(p => `<trkpt lat="${p.latitude}" lon="${p.longitude}">${Number.isFinite(p.altitudeM) ? `<ele>${p.altitudeM}</ele>` : ""}<time>${new Date(p.timestamp).toISOString()}</time></trkpt>`).join("");
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Mero Diary" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${x(t.name)}</name><trkseg>${body}</trkseg></trk></gpx>`], { type: "application/gpx+xml" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = (t.name || "yatra").replace(/[^\p{L}\p{N} _-]/gu, "").trim() + ".gpx"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------- फारम: प्रकार र योजना ---------- */
  let formType = "", formPlan = [];
  function formHtml() {
    return `<form class="tr-form" id="trForm">
        <div class="tr-fl"><label for="trName">यात्राको नाम</label><div class="tr-plan-add"><input id="trName" maxlength="60" placeholder="जस्तै: डडेल्धुरा–धनगढी यात्रा" required>${window.MeroTripNow?.mic("#trName") || ""}</div></div>
        <div class="tr-fl"><span>यात्राको प्रकार</span><div class="tr-types" role="radiogroup" aria-label="यात्राको प्रकार">${TYPES.map(([k, l]) => `<button type="button" role="radio" aria-checked="${formType === k}" class="tr-type${formType === k ? " on" : ""}" data-tr-type="${k}">${l}</button>`).join("")}</div></div>
        <div class="tr-fl"><span>कहाँ-कहाँ जाने, के गर्ने (योजना)</span>
          <div class="tr-plan">${formPlan.map((p, i) => `<div class="tr-plan-i"><span>☐ ${esc(p)}</span><button type="button" class="tr-x sm" data-tr-pdel="${i}" aria-label="हटाउनुहोस्">×</button></div>`).join("")}</div>
          <div class="tr-plan-add"><input id="trPlanIn" maxlength="400" placeholder="जस्तै: पोखरा जाने, सारङकोट हेर्ने">${window.MeroTripNow?.mic("#trPlanIn", "#trPlanAdd") || ""}<button type="button" class="btn secondary sm" id="trPlanAdd" aria-label="थप्नुहोस्">＋</button></div></div>
        ${window.MeroYatra?.packForm(formType) || ""}
        <div class="tr-row"><label><span>कति दिनको</span><select id="trDays">${[1, 2, 3, 4, 5, 6, 7, 10, 14].map(d => `<option value="${d}"${d === 1 ? " selected" : ""}>${np(d)} दिन</option>`).join("")}<option value="0">थाहा छैन</option></select></label>
        <label><span>कति बेरमा रेकर्ड</span><select id="trInt"><option value="0" selected>स्वतः (प्रकारअनुसार)</option><option value="5">५ मिनेट</option><option value="10">१० मिनेट</option><option value="15">१५ मिनेट</option><option value="30">३० मिनेट</option><option value="60">१ घण्टा</option></select></label></div>
        <label><span>अनुमानित खर्च (रु, ऐच्छिक)</span><input id="trBudget" type="number" inputmode="numeric" min="0" step="100" placeholder="जस्तै: ५०००"></label>
        <label class="tr-check"><input type="checkbox" id="trBg" checked><span>एप बन्द हुँदा पनि रेकर्ड (${phone() ? "यात्रा चलुन्जेल मात्र, ब्याट्री अलि बढी लाग्छ" : "Termux:API चाहिन्छ"})</span></label>
        <label class="tr-check"><input type="checkbox" id="trLock" checked><span>लक स्क्रिनमा राख्ने, त्यहीँबाट लेख्न मिल्ने</span></label>
        <label class="tr-check"><input type="checkbox" id="trWake"><span>एप खुला हुँदा स्क्रिन बन्द नहुने</span></label>
        <p class="tr-note">सुरु गर्नेबित्तिकै GPS, ठाउँ र मौसम रेकर्ड हुन्छ। ट्रेकिङ/हाइकिङमा हरेक ५ मिनेट, सडक यात्रामा १० मिनेटमा रेकर्ड हुँदा बाटो र दूरी शुद्ध आउँछ।</p>
        <button class="btn primary" type="submit">यात्रा सुरु गर्नुहोस्</button></form>`;
  }

  // the button on the phone's home screen
  const quick = () => { app().showPage("records"); captureNow(); };
  /* today's way for the phone's home screen */
  let told = "";
  // the boxes on the phone's home screen wear the look of the diary
  const colours = () => { const s = st().settings || {}, dark = document.body.classList.contains("dark"), themed = s.paletteOn, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v || "") ? v : d; return { back: themed ? hex(dark ? s.darkCard : s.lightCard, "#FFFFFF") : dark ? "#17181B" : "#FFFFFF", ink: dark ? "#F2F2F2" : "#111111", soft: dark ? "#BDBDBD" : "#5C5C5C", main: themed ? hex(s.accent, "#C40014") : "#C40014", good: themed ? hex(s.two, "#15803D") : "#15803D", dark }; };
  // what the wide box and the mood box on the phone's home screen say
  function tellMore(d) {
    const t = active(), T = (n, e) => en() ? e : n, m = t && summary(t), mood = window.MeroMind?.records(d).at(-1)?.mood || "", names = ["खुसी", "शान्त", "थकित", "उदास", "चिन्तित", "कृतज्ञ"], day = t && Math.floor((Date.parse(d) - Date.parse(ymd(t.start))) / 864e5) + 1, n = gps().filter(h => ymd(h.timestamp) === d).length, k = v => en() ? v.toFixed(1) + " km" : np(v.toFixed(1)) + " कि.मि.";
    return { ...(t ? { tripline: t.name + " · " + T(`दिन ${np(day)}`, `Day ${day}`), tripkm: k(m.all?.dist || 0) } : {}), info: [T(`आज ${np(n)} रेकर्ड`, `${n} records today`), t ? T(`खर्च रु ${np(Math.round(m.spent || 0).toLocaleString("en-IN"))}`, `Spent Rs ${Math.round(m.spent || 0).toLocaleString("en-IN")}`) : ""].filter(Boolean).join(" · "), ...(t ? { tripnext: (p => p ? (window.MeroKaam.now(t, p) ? T("आज: ", "Today: ") : T("अब: ", "Next: ")) + p.text : "")(window.MeroKaam?.sort(t).find(p => !p.done)), tripheight: m.all?.cur != null ? T(np(Math.round(m.all.cur)) + " मि.", Math.round(m.all.cur) + " m") : "" } : {}), look: colours(), exp: T("खर्च", "Expense"), txt: T("लेख्नुहोस्", "Write"), mood, moods: names.map(x => window.MeroMind?.tr?.(x) || x), ask: T("आज मन कस्तो छ?", "How do you feel today?"), moodtop: T("आजको मन", "Mood today"), baro: window.MeroBaro?.last?.() || undefined };
  }
  function tellHome() { if (!phone()) return; const d = ymd(Date.now()), k = metrics(gps().filter(h => { const a = Date.parse(d + "T00:00:00Z") - 207e5; return h.timestamp >= a && h.timestamp < a + DAY; })).dist, v = { day: d, km: en() ? k.toFixed(1) + " km" : np(k.toFixed(1)) + " कि.मि.", trip: active()?.name || "", ...tellMore(d), rec: en() ? "Record" : "रेकर्ड", steps: en() ? "steps" : "पाइला", ...(window.MeroBoxes?.data() || {}), today: en() ? "Today" : "आज", np: !en() }, s = JSON.stringify(v); if (s !== told) { told = s; phone()("home.set", v).catch(() => { told = ""; }); } }
  /* a new trip like an old one: name, kind, plan, days and budget are filled in, nothing is started yet */
  function copy(id) {
    const o = trips().find(x => x.id === id); if (!o) return; if (active()) return toast("एउटा यात्रा चलिरहेको छ। त्यो सकिएपछि नयाँ सुरु गर्नुहोस्।");
    window.MeroRecordsTab?.("trips"); formOpen = true; formType = o.type || ""; formPlan = (o.plan || []).map(p => p.text); render();
    $("#trName").value = o.name; if (o.budget) $("#trBudget").value = o.budget; const n = o.plannedDays || summary(o).nDays; $("#trDays").value = [1, 2, 3, 4, 5, 6, 7, 10, 14].includes(n) ? n : 0; $("#trForm").scrollIntoView({ block: "start" }); scrollBy(0, -80);
  }

  let cardOpen = false, started = false;
  const en = () => localStorage.getItem("mero.lang") === "en", ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  /* the shape of the way walked, small: no map needed */
  function mini(pts) {
    const S = 56, m = 9; if (pts.length < 2) return `<svg class="tr-mini-way" viewBox="0 0 ${S} ${S}" aria-hidden="true"><circle cx="28" cy="28" r="4" class="e"/></svg>`;
    const c = Math.cos(pts[0].latitude * Math.PI / 180), X = pts.map(p => p.longitude * c), Y = pts.map(p => -p.latitude), x0 = Math.min(...X), y0 = Math.min(...Y), w = Math.max(...X) - x0, h = Math.max(...Y) - y0, k = (S - 2 * m) / (Math.max(w, h) || 1);
    const P = pts.map((_, i) => [(S - w * k) / 2 + (X[i] - x0) * k, (S - h * k) / 2 + (Y[i] - y0) * k]), l = P[P.length - 1];
    return `<svg class="tr-mini-way" viewBox="0 0 ${S} ${S}" aria-hidden="true"><path d="M${P.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L")}"/><circle cx="${l[0].toFixed(1)}" cy="${l[1].toFixed(1)}" r="4" class="e"/></svg>`;
  }
  function render() {
    const host = document.getElementById("rcTrips"); if (!host || !app()) return;
    const t = active(), F = "#trForm input[id],#trForm select[id],#trPlanMore,#tsIn", was = [...host.querySelectorAll(F)].map(x => [x.id, x.type === "checkbox" ? x.checked : x.value]), at = host.querySelector("#trForm :focus,#trPlanMore:focus,#tsIn:focus")?.id, asks = host.querySelector("[data-ts-q]")?.dataset.tsQ;   // a redraw from outside must not wipe a form being filled in
    let html = `${t || formOpen ? `<section class="tr-card">` : ""}${t ? "" : formOpen ? `<div class="tr-head"><b>यात्रा</b><button type="button" class="btn secondary sm" id="trNew">रद्द</button></div>` : `<button type="button" class="tr-go" id="trGo" data-no-i18n><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 20c0-7 12-5 12-12M18 8a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M6 22a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3"/></svg><span><b>${en() ? "Start a trip" : "यात्रा सुरु गर्नुहोस्"}</b><small>${en() ? "One touch. The way, places and money stay together." : "एक थिचाइमै। बाटो, ठाउँ र खर्च एकै ठाउँमा।"}</small></span></button><button type="button" class="btn secondary tr-start" id="trNew" data-no-i18n>${en() ? "Start with details" : "विवरण भरेर यात्रा सुरु"}</button>`}`;
    if (!t && formOpen) html += formHtml();
    if (t) {
      const s = summary(t), a = s.all, dayN = Math.floor((Date.now() - t.start) / DAY) + 1, over = t.plannedDays && Date.now() > t.start + t.plannedDays * DAY, ty = typeOf(t.type);
      const hrs = a.moving > 0.05 ? a.moving : (Date.now() - t.start) / 36e5, avg = hrs > 0 ? a.dist / hrs : 0;
      html += `<div class="tr-active"><div class="tr-live"><i></i><b>${esc(t.name)}<button type="button" class="th-pen" data-th-trip="${t.id}" aria-label="यात्राको नाम फेर्नुहोस्">✎</button>${ty ? ` <small class="tr-ty">· ${ty[1]}</small>` : ""}</b><span>दिन ${np(dayN)}${t.plannedDays ? " / " + np(t.plannedDays) : ""}</span>${window.MeroTripFull ? `<button type="button" class="tr-fullb" data-tr-full data-no-i18n aria-label="${en() ? "Whole screen" : "पुरै पर्दामा"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg></button>` : ""}<button type="button" class="rc-dot tr-dot" data-tr-pop="${t.id}" aria-label="यात्रा विवरण" title="यात्रा विवरण"></button></div>
        <div class="tr-hero"><p><b class="tr-km">${fmtKm(a.dist)}</b><small>दूरी</small></p><p class="tr-watch"><b id="trWatch">${watchText(Date.now() - t.start)}</b><small>यात्रा सुरु भएदेखि</small></p></div>
        ${s.pts.length || s.spent ? `<p class="tr-line tr-mini">${[a.cur != null ? "उचाइ " + np(Math.round(a.cur)) + " मि." : "", np(s.pts.length) + " रेकर्ड", s.spent ? "खर्च " + rs(s.spent) : ""].filter(Boolean).join(" · ")}</p>` : ""}${s.pts.length ? `<div class="th-at" data-no-i18n><small>${en() ? "Last place" : "पछिल्लो ठाउँ"}</small>${window.MeroThau.tag(s.pts[s.pts.length - 1])}</div>` : ""}${window.MeroTripStart?.card(t) || ""}${window.MeroYatra?.budget(t, s.spent) || ""}
        ${window.MeroTripNow ? `<button type="button" class="tr-quick" id="trQuick" data-no-i18n><span>${esc(window.MeroTripNow.ask())}</span><b>${en() ? "Write / speak" : "लेख्नुहोस् / बोल्नुहोस्"}</b></button>` : ""}
        ${window.MeroKaam?.list(t) || ""}${window.MeroTools ? window.MeroTools.says(t) : ""}
        <div class="tr-btns tr-btns4 tr-add" data-no-i18n>${["food", "stay", "ride"].map(k => ((q, l) => `<button type="button" class="btn secondary" data-tr-k="${k}">${ic(q.d)}<span>${l}</span></button>`)(window.MeroTripNow.KIND[k], window.MeroTripNow.KIND[k].n[en() ? 1 : 0])).join("")}<button type="button" class="btn secondary" id="trExp">${ic("M4 7h16v11H4zM4 11h16M15 15h2")}<span>${en() ? "Expense" : "खर्च"}</span></button><button type="button" class="btn secondary" data-tr-k="photo">${ic("M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.500 3.500 0 100-7 3.500 3.500 0 000 7z")}<span>${en() ? "Photo" : "फोटो"}</span></button><button type="button" class="btn secondary" id="trNow">${ic("M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.800 12 21 12 21zM12 7v5M9.500 9.500h5")}<span>${en() ? "Record place" : "ठाउँ रेकर्ड"}</span></button><button type="button" class="btn secondary" id="trMap">${ic("M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14")}<span>${en() ? "Map" : "नक्सा"}</span></button><button type="button" class="btn secondary" id="trStop">${ic("M6 21V4M6 5h11l-2.500 3.500L17 12H6")}<span>${en() ? "End trip" : "यात्रा सकियो"}</span></button></div>
        ${window.MeroTools ? window.MeroTools.row(t) : ""}
        ${(l => l.length ? `<div class="tr-news" data-no-i18n><p class="tr-sub">${en() ? "Today so far" : "आज अहिलेसम्म"}</p>${l.map(u => { const x = u.expenseId && (st().expenses || []).find(q => q.id === u.expenseId), k = window.MeroTripNow?.KIND[u.k]; return `<p><small>${hm(u.created)}</small><span>${k && u.k !== "note" ? `<em>${k.n[en() ? 1 : 0]}</em> ` : ""}${esc(u.text || "")}${u.photos?.length ? ` <small>${en() ? u.photos.length + " photo" : np(u.photos.length) + " फोटो"}</small>` : ""}</span>${x ? `<b>${rs(x.amount)}</b>` : ""}</p>`; }).join("")}</div>` : "")((t.updates || []).filter(u => u.day === ymd(Date.now())).slice(-3).reverse())}
        <button type="button" class="tr-more" id="trMore" aria-expanded="${cardOpen ? "true" : "false"}">${cardOpen ? "कम देखाउनुहोस् ▴" : "थप देखाउनुहोस् ▾"}</button>
        <div class="tr-extra"${cardOpen ? "" : " hidden"}>
        ${a.dist > .05 ? `<div class="tr-stats"><div><small>दूरी</small><b>${fmtKm(a.dist)}</b></div>${a.cur != null ? `<div><small>उचाइ</small><b>${np(Math.round(a.cur))} मि.</b></div>` : ""}<div><small>औसत गति</small><b>${n1(avg)} km/h</b></div>${a.up ? `<div><small>चढाइ</small><b>↑${np(Math.round(a.up))} मि.</b></div>` : ""}${a.hi != null ? `<div><small>सबैभन्दा माथि</small><b>${np(Math.round(a.hi))} मि.</b></div>` : ""}</div>` : ""}
        <p class="tr-line">${np(s.pts.length)} GPS रेकर्ड · ${np(s.es)} पाना · खर्च ${s.spent ? rs(s.spent) : "—"}${t.budget ? " / अनुमान " + rs(t.budget) : ""}</p>
        ${t.budget ? `<div class="tr-budget${s.spent > t.budget ? " over" : ""}"><i style="width:${Math.min(100, s.spent / t.budget * 100)}%"></i></div><small class="tr-budget-t">${s.spent > t.budget ? "अनुमानभन्दा " + rs(s.spent - t.budget) + " बढी" : "बाँकी " + rs(t.budget - s.spent)}</small>` : ""}
        
        <div class="tr-plan-add"><input id="trPlanMore" maxlength="400" placeholder="योजनामा थप्नुहोस्" aria-label="योजनामा थप्नुहोस्">${window.MeroTripNow?.mic("#trPlanMore", "#trPlanMoreAdd") || ""}<button type="button" class="btn secondary sm" id="trPlanMoreAdd" aria-label="थप्नुहोस्">＋</button></div>
        ${window.MeroYatra?.packLive(t) || ""}
        <div class="tr-meta" id="trMeta"></div>
        ${over ? `<p class="tr-over">योजना गरेको ${np(t.plannedDays)} दिन पुग्यो। यात्रा सकियो भने तल थिच्नुहोस्।</p>` : ""}
        ${updOpen === t.id ? updateForm(t) : ""}
        <div class="tr-writerow"><small>यहाँ लेखेको पाना यात्रामा मात्र देखिन्छ, डायरीका पानामा होइन</small><button type="button" class="tr-write" id="trWrite" aria-label="यात्राको पाना लेख्नुहोस्"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg></button></div>
        ${dayList(t, s)}</div></div>`;
    }
    if (t || formOpen) html += `</section>`;
    if (!t && !formOpen && !trips().length) html += `<p class="tr-hint" data-no-i18n>${en() ? "Start a trip and the way, the places, the money and the notes stay together here." : "यात्रा सुरु गरेपछि बाटो, ठाउँ, खर्च र टिप्पणी यहीँ एकै ठाउँमा बस्छन्।"}</p>`;
    const past = trips().filter(x => x.end).sort((a, b) => b.start - a.start);
    if (past.length) html += `<div class="tr-past"><p class="tr-sub">पुराना यात्रा</p>${past.map(p => {
      const s = summary(p), ty = typeOf(p.type);
      return `<div class="tr-item"><button type="button" class="tr-item-head" data-tr-pop="${p.id}">${mini(s.all.pts)}<span class="tr-ih"><b>${esc(p.name)}${ty ? ` <small class="tr-ty">· ${ty[1]}</small>` : ""}</b><small>${bs(p.start)}${s.nDays > 1 ? " – " + bs(p.end) : ""} · ${np(s.nDays)} दिन</small></span>
        <span class="tr-if">${[s.dist > .05 ? `<b>${fmtKm(s.dist)}</b>` : "", s.all.hi != null ? `<span>उचाइ ${np(Math.round(s.all.lo))}–${np(Math.round(s.all.hi))} मि.</span>` : "", `<span>${np(s.pts.length)} रेकर्ड</span>`, s.photos ? `<span>${np(s.photos)} तस्बिर</span>` : "", s.spent ? `<span>खर्च ${rs(s.spent)}</span>` : ""].filter(Boolean).join("")}</span></button></div>`;
    }).join("")}</div>`;
    const wrap = host.closest(".rc-wrap"), moved = wrap && wrap.classList.contains("trip-on") !== !!t; wrap?.classList.toggle("trip-on", !!t);   // while a trip runs its window stands above the map
    host.innerHTML = html;
    tripPeriod(); window.MeroTripStart?.fab();
    if (was.length) { was.forEach(([id, v]) => { if (id === "tsIn" && asks !== host.querySelector("[data-ts-q]")?.dataset.tsQ) return; const x = host.querySelector("#" + id); if (x) x[x.type === "checkbox" ? "checked" : "value"] = v; }); if (at) host.querySelector("#" + at)?.focus({ preventScroll: true }); }
    const goB = host.querySelector("#trGo"); if (goB) goB.onclick = () => { begin(); scrollTo(0, 0); };
    bind(host); bindUpdate(host, t || null); renderActiveMeta();
    if (t) runWatch();
    if (moved && started) window.MeroRecords?.tripMoved();
    if (moved && started && !host.closest("[hidden]") && document.getElementById("page-records")?.classList.contains("active")) scrollTo(0, 0); started = true;   // begun or ended just now: show the top
  }
  const split = v => { const l = window.MeroTripNow?.plans(v); return l?.length ? l : [v.slice(0, 80)]; };
  function bind(host) {
    host.querySelector("#trQuick")?.addEventListener("click", () => window.MeroTripNow.open());
    host.querySelectorAll("[data-tr-k]").forEach(b => { b.onclick = () => window.MeroTripNow.open(b.dataset.trK); });
    const more = () => { const i = $("#trPlanMore"), v = (i?.value || "").trim(), t = active(); if (!v || !t) return; split(v).forEach((x, k) => (t.plan ||= []).push({ id: "p" + k + Date.now().toString(36), text: x, done: false })); i.value = ""; app().persist(); render(); };
    host.querySelector("#trPlanMoreAdd")?.addEventListener("click", more); host.querySelector("#trPlanMore")?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); more(); } });
    host.querySelector("#trNew")?.addEventListener("click", () => { formOpen = !formOpen; formType = ""; formPlan = []; render(); if (formOpen) $("#trName")?.focus(); });   // at once: a later focus would steal what is typed elsewhere
    const keepForm = fn => { const n = $("#trName")?.value, b = $("#trBudget")?.value, d = $("#trDays")?.value, i = $("#trInt")?.value, bgc = $("#trBg")?.checked, w = $("#trWake")?.checked; fn(); render(); if ($("#trName")) { $("#trName").value = n || ""; $("#trBudget").value = b || ""; $("#trDays").value = d; $("#trInt").value = i; $("#trBg").checked = bgc; $("#trWake").checked = w; } };
    host.querySelectorAll("[data-tr-type]").forEach(b => b.onclick = () => keepForm(() => { formType = formType === b.dataset.trType ? "" : b.dataset.trType; }));
    window.MeroYatra?.packBind(host, () => $("#trForm") ? keepForm(() => {}) : render());
    const addPlan = () => { const v = ($("#trPlanIn")?.value || "").trim(); if (!v) return; keepForm(() => { formPlan.push(...split(v)); $("#trPlanIn").value = ""; }); $("#trPlanIn")?.focus(); };
    host.querySelector("#trPlanAdd")?.addEventListener("click", addPlan);
    host.querySelector("#trPlanIn")?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); addPlan(); } });
    host.querySelectorAll("[data-tr-pdel]").forEach(b => b.onclick = () => keepForm(() => { formPlan.splice(+b.dataset.trPdel, 1); }));
    host.querySelector("#trForm")?.addEventListener("submit", e => { e.preventDefault(); const pend = ($("#trPlanIn")?.value || "").trim(); if (pend) formPlan.push(...split(pend)); start({ name: $("#trName").value.trim(), type: formType, plan: formPlan.slice(), pack: window.MeroYatra?.packTake(), budget: Math.max(0, +$("#trBudget").value || 0), days: +$("#trDays").value || 0, interval: +$("#trInt").value || 0, bg: $("#trBg").checked, wake: $("#trWake").checked, lock: $("#trLock").checked }); formPlan = []; formType = ""; });
    host.querySelectorAll("[data-tr-pdone]").forEach(c => c.onchange = () => { const t = active(), p = t?.plan?.find(x => x.id === c.dataset.trPdone); if (p) { p.done = c.checked; app().persist(); render(); window.MeroTools?.aim(); } }); host.querySelectorAll("[data-kaam-day]").forEach(b => b.onclick = () => { window.MeroKaam.today(active(), b.dataset.kaamDay); render(); });
    host.querySelector("#trNow")?.addEventListener("click", () => { if (!captureNow()) toast("GPS बटन तयार छैन, गृहपृष्ठ एक पटक खोल्नुहोस्।"); });
    host.querySelector("[data-tr-full]")?.addEventListener("click", () => window.MeroTripFull.open()); host.querySelector("#trStop")?.addEventListener("click", stop);
    host.querySelector("#trMore")?.addEventListener("click", () => { cardOpen = !cardOpen; render(); });
    host.querySelector("#trWrite")?.addEventListener("click", () => { const t = active(); if (t) writeNote(t); });
    host.querySelector("#trExp")?.addEventListener("click", () => { const t = active(); if (t) quickExpense(t, false); });
    host.querySelectorAll("[data-tr-pop]").forEach(b => b.onclick = () => openTripPop(b.dataset.trPop));
    host.querySelector("#trMap")?.addEventListener("click", () => { const t = active(); window.MeroRecords?.setRange(t.start, Date.now(), t.name); });
    host.querySelectorAll("[data-tr-open]").forEach(b => b.onclick = () => { openTrip = openTrip === b.dataset.trOpen ? null : b.dataset.trOpen; render(); });
    host.querySelectorAll("[data-tr-full]").forEach(b => b.onclick = () => { openDetail = openDetail === b.dataset.trFull ? null : b.dataset.trFull; render(); });
    host.querySelectorAll("[data-tr-gpx]").forEach(b => b.onclick = () => { const t = trips().find(x => x.id === b.dataset.trGpx); if (t) gpx(t); });
    host.querySelectorAll("[data-tr-map]").forEach(b => b.onclick = () => { const t = trips().find(x => x.id === b.dataset.trMap); window.MeroRecordsTab?.("steps"); window.MeroRecords?.setRange(t.start, t.end || Date.now(), t.name); });
    host.querySelectorAll("[data-tr-del]").forEach(b => b.onclick = async () => { const t = trips().find(x => x.id === b.dataset.trDel); if (!t || !await MeroAsk.yes(`“${t.name}” यात्रा सूचीबाट हटाउने? (GPS रेकर्ड रहन्छन्)`)) return; st().trips = trips().filter(x => x !== t); app().persist(); render(); });
  }

  /* ---------- छिटो खर्च: मिति बिना (अहिलेको समय), श्रेणी, के मा, भुक्तानी ---------- */
  function sheet(html, cls = "") {
    const old = document.querySelector(".tr-modal"), reuse = !!(old && history.state && history.state.trPop);
    if (old) { old._close ? old._close("replace") : old.remove(); }
    const box = document.createElement("div"); box.className = "tr-modal " + cls; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    box.innerHTML = `<div class="tr-modal-panel">${html}${cls === "tr-pop" ? `<div class="tr-mfoot"><button type="button" class="btn primary" data-tr-close>बन्द गर्नुहोस्</button></div>` : ""}</div>`; document.body.appendChild(box);
    const hid = Date.now() + Math.random();
    try { reuse ? history.replaceState({ trPop: hid }, "") : history.pushState({ trPop: hid }, ""); } catch {}
    let done = false;
    const close = how => {
      if (done) return; done = true; box.remove(); document.removeEventListener("keydown", key); window.removeEventListener("popstate", onPop);
      Object.keys(maps).forEach(k => { if (k.startsWith("pop-")) { try { maps[k].remove(); } catch {} delete maps[k]; } });
      if (how !== "pop" && how !== "replace" && history.state && history.state.trPop === hid) { try { history.back(); } catch {} }
    };
    const onPop = () => { if (!(history.state && history.state.trPop === hid)) close("pop"); };
    const key = e => { if (e.key === "Escape" && !document.querySelector(".day-sheet")) close(); };
    document.addEventListener("keydown", key); window.addEventListener("popstate", onPop);
    box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-tr-close]")) close(); });
    if (cls === "tr-pop") {   // तल सर्दा माथिको शीर्षक सानो हुन्छ, र खण्डको शीर्षक त्यसको ठिक तल टाँसिन्छ (नछोपिने)
      const panel = box.querySelector(".tr-modal-panel"), head = box.querySelector(".tr-mhead");
      const fit = () => { if (head) panel.style.setProperty("--trhh", Math.max(0, head.offsetHeight - 14) + "px"); };
      panel.addEventListener("scroll", () => { const on = panel.scrollTop > 24; if (on !== box.classList.contains("tr-scrolled")) { box.classList.toggle("tr-scrolled", on); fit(); } }, { passive: true });
      requestAnimationFrame(fit); if (window.ResizeObserver && head) new ResizeObserver(fit).observe(head);
    }
    box._close = close; return box;
  }
  function quickExpense(t, withDate, fromPop) {
    const E = window.MeroExpenses || {}, CATS = E.CATS || [["other", "अन्य", "•"]], PAY = E.PAY || ["नगद"];
    let cat = "food"; const today = ymd(Date.now()), d0 = ymd(t.start), d1 = ymd(t.end || Date.now());
    const box = sheet(`<div class="tr-mhead"><b>खर्च थप्नुहोस्</b><small>${esc(t.name)}</small><button type="button" class="tr-x" data-tr-close aria-label="बन्द गर्नुहोस्">×</button></div>
      <label class="tr-qamt"><span>रु</span><input id="trQAmt" type="number" inputmode="decimal" min="0" step="any" placeholder="०" aria-label="रकम"></label>
      <div class="tr-qcats" role="radiogroup" aria-label="श्रेणी">${CATS.map(c => `<button type="button" role="radio" class="tr-qcat${c[0] === cat ? " on" : ""}" data-qcat="${c[0]}" aria-checked="${c[0] === cat}"><i aria-hidden="true">${c[2]}</i>${esc(c[1])}</button>`).join("")}</div>
      <label class="tr-qf"><span>के मा?</span><input id="trQNote" maxlength="80" placeholder="जस्तै: बिहानको चिया"></label>
      <div class="tr-row">${withDate ? `<label class="tr-qf"><span>मिति</span><input id="trQDate" type="date" min="${d0}" max="${d1}" value="${d1}"></label>` : ""}<label class="tr-qf"><span>भुक्तानी</span><select id="trQPay">${PAY.map(p => `<option>${esc(p)}</option>`).join("")}</select></label></div>
      <button type="button" class="btn primary tr-qsave" id="trQSave">खर्च थप्नुहोस्</button>`, "tr-sheet");
    setTimeout(() => box.querySelector("#trQAmt")?.focus(), 50);
    box.querySelectorAll("[data-qcat]").forEach(b => b.onclick = () => { cat = b.dataset.qcat; box.querySelectorAll("[data-qcat]").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", on); }); });
    box.querySelector("#trQSave").onclick = () => {
      const amount = +box.querySelector("#trQAmt").value; if (!(amount > 0)) { toast("रकम लेख्नुहोस्।"); box.querySelector("#trQAmt").focus(); return; }
      const date = withDate ? (box.querySelector("#trQDate").value || d1) : today;
      (st().expenses ||= []).push({ id: "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), created: Date.now(), type: "expense", cat, amount, note: box.querySelector("#trQNote").value.trim(), date, pay: box.querySelector("#trQPay").value, tripId: t.id });
      app().persist(); toast("खर्च " + rs(amount) + " यात्रामा थपियो।");
      if (fromPop) { render(); openTripPop(t.id); } else { box._close(); render(); }
    };
  }

  /* ---------- यात्रा विवरण (रातो थोप्ला/कार्ड थिच्दा खुल्ने पप-अप) ---------- */
  function openFullRec(id) {
    const r = (st().locationHistory || []).find(h => h.id === id); if (!r) return;
    const ctx = Object.assign({}, r.context || {}, { place: window.MeroThau.nameOf(r), latitude: r.latitude, longitude: r.longitude, altitudeM: r.altitudeM ?? r.context?.altitudeM, accuracyM: r.accuracyM ?? r.context?.accuracyM });
    app().openDaySheet?.({ id: r.id, title: ctx.place, date: ymd(r.timestamp), created: r.timestamp, context: ctx });
  }
  function openTripPop(id) {
    const t = trips().find(x => x.id === id); if (!t) return;
    const s = summary(t), a = s.all, ty = typeOf(t.type), plan = t.plan || [];
    const photos = s.ents.flatMap(e => (e.media || []).filter(m => (m.type || "").startsWith("image/")).map(m => ({ m, e })));
    const A = app(), src = m => A.mediaSrcAttr ? A.mediaSrcAttr(m) : (m.data ? `src="${m.data}"` : "");
    const recs = s.pts.slice().sort((x, y) => x.timestamp - y.timestamp);
    const box = sheet(`<div class="tr-mhead"><button type="button" class="tr-back" data-tr-close aria-label="फर्कनुहोस्">‹ फर्कनुहोस्</button><b>यात्रा विवरण</b><small>${esc(t.name)}${ty ? " · " + ty[1] : ""} · ${bs(t.start)}${s.nDays > 1 ? " – " + bs(t.end || Date.now()) : ""}${t.end ? "" : " · चलिरहेको"}</small><button type="button" class="tr-x" data-tr-close aria-label="बन्द गर्नुहोस्">×</button></div>
      <div class="tr-mbody">
        <h3 class="tr-h">नक्सा: बाटो, GPS बिन्दु र तस्बिर</h3><div class="tr-mapbox" id="trMapBox-${t.id}" role="region" aria-label="यात्राको बाटो नक्सामा"></div><p class="tr-mapnote" id="trMapNote-${t.id}"></p>${window.MeroYatra?.replayHTML(a.pts) || ""}${elevSvg(a)}
        ${window.MeroTools?.detailRow(t) || ""}
        ${(q => q && `<h3 class="tr-h">दिन दिनको कथा</h3>${q}`)(window.MeroYatra?.storyHTML(t) || "")}
        <h3 class="tr-h">सारांश</h3>${summaryBlock(t, s)}
        <h3 class="tr-h">यात्राको जानकारी</h3><dl class="tr-kvs">${tripInfoKV(t, s)}</dl>
        ${photos.length ? `<h3 class="tr-h">तस्बिरहरू (${np(photos.length)})</h3><div class="tr-photos">${photos.map(({ m, e }) => `<button type="button" class="tr-ph" data-tr-ent="${e.id}" aria-label="${esc(e.title || "तस्बिर")}"><img ${src(m)} alt="${esc(e.title || "यात्राको तस्बिर")}" loading="lazy"></button>`).join("")}</div>` : ""}
        ${plan.length ? `<h3 class="tr-h">योजना (${np(plan.filter(p => p.done).length)}/${np(plan.length)})</h3><div class="tr-plan">${plan.map(p => `<div>${p.done ? "☑" : "☐"} ${esc(p.text)}</div>`).join("")}</div>` : ""}
        <h3 class="tr-h">खर्च (${s.ex.length ? rs(s.spent) : "—"})</h3>${s.ex.length || t.budget ? `<dl class="tr-kvs">${tripCatKV(t, s)}</dl>` : ""}${s.ex.length ? s.ex.slice().sort((x, y) => (x.date > y.date ? 1 : -1)).map(x => `<div class="tr-pt"><b>${rs(x.amount)} · ${esc(CATN[x.cat] || x.cat || "अन्य")}</b><small>${bs(Date.parse(x.date + "T12:00:00+05:45"))}${x.note ? " · " + esc(x.note) : ""}${x.pay ? " · " + esc(x.pay) : ""}</small></div>`).join("") : `<p class="tr-empty">खर्च छैन।</p>`}
        <button type="button" class="btn secondary sm" id="trPopExp">＋ खर्च थप्नुहोस्${t.end ? " (मितिसहित)" : ""}</button>
        ${window.MeroTools?.detail(t) || ""}
        <h3 class="tr-h">दिनअनुसार (${np(s.dayRows.length)} दिन)</h3><dl class="tr-kvs">${tripDaysKV(t, s)}</dl>
        <h3 class="tr-h">पानाहरू (${np(s.ents.length)})</h3>${s.ents.length ? s.ents.slice().sort((x, y) => x.created - y.created).map(e => `<button type="button" class="tr-pt tr-entbtn" data-tr-ent="${e.id}"><b>${hm(e.created)} · ${esc(e.title || "शीर्षकविहीन")}${e.tripNote ? ' <i class="tr-tag">यात्राको पाना</i>' : ""}</b>${(e.content || "").trim() ? `<small class="tr-txt">${esc(e.content.trim().slice(0, 200))}</small>` : ""}</button>`).join("") : `<p class="tr-empty">पाना छैन।</p>`}
        <details class="tr-recs" open><summary>GPS रेकर्ड (${np(recs.length)})</summary>
        ${recs.length ? recs.map(p => { const c = p.context || {}, w = [c.weatherTemp, c.weatherCondition].filter(Boolean).join(" "); return `<div class="tr-rec"><button type="button" class="rc-dot tr-recdot" data-tr-rec="${p.id}" aria-label="यस क्षणको सम्पूर्ण विवरण"></button><div><b>${bs(p.timestamp)} · ${hm(p.timestamp)}</b>${window.MeroThau.tag(p)}<small>${[Number.isFinite(p.altitudeM) ? "उचाइ " + np(Math.round(p.altitudeM)) + " मि." : "", Number.isFinite(p.accuracyM) ? "±" + np(Math.round(p.accuracyM)) + " मि." : "", esc(w), p.background ? "पृष्ठभूमि" : ""].filter(Boolean).join(" · ")}</small></div></div>`; }).join("") : `<p class="tr-empty">GPS रेकर्ड छैन।</p>`}</details>
        <div class="tr-actrow"><button type="button" class="btn secondary sm" data-tr-gpx="${t.id}">GPX फाइल</button><button type="button" class="btn secondary sm" data-tr-pass="${t.id}">पासपोर्ट</button>${t.end ? `<button type="button" class="tr-x" data-tr-del="${t.id}" title="यात्रा हटाउनुहोस्" aria-label="यात्रा हटाउनुहोस्">×</button>` : ""}</div>
      </div>`, "tr-pop");
    A.hydrateMedia?.(box);
    box.querySelectorAll("[data-tr-rec]").forEach(b => b.onclick = () => openFullRec(b.dataset.trRec));
    box.querySelectorAll("[data-tr-ent]").forEach(b => b.onclick = () => { const e = (st().entries || []).find(x => x.id === b.dataset.trEnt); if (e) A.openPostView?.(e); });
    box.querySelector("[data-tr-gpx]")?.addEventListener("click", () => gpx(t));
    box.querySelector("[data-tr-del]")?.addEventListener("click", async () => { if (!await MeroAsk.yes(`“${t.name}” यात्रा सूचीबाट हटाउने? (GPS रेकर्ड रहन्छन्)`)) return; st().trips = trips().filter(x => x !== t); app().persist(); box._close(); render(); });
    box.querySelector("#trPopExp").onclick = () => quickExpense(t, !!t.end, true);
    window.MeroYatra?.replayBind(box, a.pts, () => maps["pop-" + t.id]); window.MeroYatra?.storyBind(box, t, () => box._close());
    drawMap(t, s, "pop-" + t.id);
  }

  /* ---------- यात्रा विवरण पप-अपका थप खण्ड (जानकारी, खर्च वर्ग, दिनअनुसार) ---------- */
  const KV = (k, v) => v == null || v === "" ? "" : `<div class="tr-kv"><dt>${esc(k)}</dt><dd>${v}</dd></div>`;
  function tripInfoKV(t, s) {
    const a = s.all, ty = typeOf(t.type);
    return KV("नाम", `<span data-th-tn="${esc(t.id)}">${esc(t.name)}</span> <button type="button" class="th-pen" data-th-trip="${esc(t.id)}" aria-label="यात्राको नाम फेर्नुहोस्">✎</button>`) + KV("प्रकार", ty ? ty[1] : "") + KV("साथमा", t.with ? esc(t.with) : "") + KV("अवस्था", t.end ? "सकिएको" : "चलिरहेको")
      + KV("सुरु", bs(t.start) + " · " + hm(t.start)) + KV("अन्त्य", t.end ? bs(t.end) + " · " + hm(t.end) : "")
      + KV("दिन", np(s.nDays) + (t.plannedDays ? " (योजना " + np(t.plannedDays) + " दिन)" : ""))
      + KV("GPS अन्तराल", t.interval ? "हरेक " + np(t.interval) + " मिनेट" : "")
      + KV("औसत गति", a.dist > 0.05 && a.moving > 0.05 ? np((a.dist / a.moving).toFixed(1)) + " km/h" : "")
      + KV("सबैभन्दा माथि", a.hi != null ? np(Math.round(a.hi)) + " मि." + (a.hiPlace ? " · " + esc(a.hiPlace) : "") : "")
      + KV("GPS रेकर्ड / पाना / तस्बिर", np(s.pts.length) + " / " + np(s.es) + " / " + np(s.photos || 0));
  }
  function tripCatKV(t, s) {
    const byCat = {}; s.ex.forEach(x => { const k = CATN[x.cat] || x.note || "अन्य"; byCat[k] = (byCat[k] || 0) + (+x.amount || 0); });
    return KV("कुल खर्च", s.spent ? rs(s.spent) : "—")
      + KV("अनुमान", t.budget ? rs(t.budget) + (s.spent > t.budget ? ` <span class="tr-red">(${rs(s.spent - t.budget)} बढी)</span>` : " (बाँकी " + rs(t.budget - s.spent) + ")") : "")
      + Object.entries(byCat).sort((x, y) => y[1] - x[1]).map(([k, v]) => KV("· " + k, rs(v))).join("");
  }
  function tripDaysKV(t, s) {
    return s.dayRows.map((r, i) => KV("दिन " + np(i + 1) + " · " + bs(Date.parse(r.d + "T12:00:00+05:45")),
      ([r.list.length ? fmtKm(r.dist) : "", r.hi != null ? "उचाइ " + np(Math.round(r.lo)) + "–" + np(Math.round(r.hi)) + " मि." : "", r.list.length ? np(r.list.length) + " रेकर्ड" : "", r.pages ? np(r.pages) + " पाना" : "", r.spentDay ? rs(r.spentDay) : ""].filter(Boolean).join(" · ") || "—")
      + (r.names.length ? `<small class="tr-kvsub">${esc(r.names.join(" → "))}</small>` : "")
      + r.dayUps.filter(u => u.text).map(u => `<small class="tr-kvsub">${hm(u.created)} · ${esc(u.text)}</small>`).join(""))).join("");
  }
  window.MeroTripsOpenRec = openFullRec;

  window.MeroTrips = { shrink: shrinkPhoto, render, captureNow, importPoints, metrics, summary, copy, quick, begin, cancel, pace, open: openTripPop, stop, tellHome };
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
