/* Mero Diary · मेरा पाइलाहरू — manage GPS records.
   Delete (one / selected / all), name + note, saved places, filters and search, day groups with route
   and distance, full दिनपत्र details for every record (red dot), GPX / CSV export.
   Uses window.MeroApp (state, persist, openDaySheet) exposed by app.js. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAY = 864e5, WEEK = ["आइतबार", "सोमबार", "मङ्गलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"];
  const COLORS = ["var(--theme-accent,#C40014)", "#1e88e5", "#2e7d32", "#f57c00", "#6a1b9a", "#00838f", "#ad1457", "#5d4037"];
  let filter = "all", query = "", pickDay = "", range = null, selecting = false, selected = new Set(), map = null, layer = null, openDay = null;

  const app = () => window.MeroApp;
  const toast = m => (app()?.toast ? app().toast(m) : alert(m));
  const npt = ms => { const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms)); const g = t => p.find(x => x.type === t).value; return { date: `${g("year")}-${g("month")}-${g("day")}`, hh: +g("hour"), mm: +g("minute") }; };
  const clock = ms => { const p = npt(ms), h = p.hh; return (h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "बेलुका" : "राति") + " " + np((h % 12) || 12) + ":" + np(String(p.mm).padStart(2, "0")); };
  const bsOf = ms => { try { const b = window.KabijwePanchang.bsEstimate(ms, 12); return `${np(b.day)} ${b.monthName} ${np(b.year)}`; } catch { return ""; } };
  const la = p => p.latitude ?? p.lat, lo = p => p.longitude ?? p.lon;   // records say latitude, saved places lat
  function km(a, b) {
    const R = 6371, t = x => x * Math.PI / 180, dLat = t(la(b) - la(a)), dLon = t(lo(b) - lo(a));
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(t(la(a))) * Math.cos(t(la(b))) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const fmtKm = d => d < 1 ? np(Math.round(d * 1000)) + " मि." : np(d.toFixed(d < 10 ? 2 : 1)) + " कि.मि.";

  function savedPlaces() { const s = app().state; s.settings ||= {}; s.settings.savedPlaces ||= []; return s.settings.savedPlaces; }
  function placeFor(r) { return savedPlaces().find(p => km(p, r) * 1000 <= (p.radius || 150)); }
  function nameOf(r) { return r.label || placeFor(r)?.name || r.place || "GPS स्थान"; }
  function allRows() {
    return (app().state.locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude) && Number.isFinite(h.longitude)).sort((a, b) => b.timestamp - a.timestamp);
  }
  function filtered() {
    const now = npt(Date.now()).date, nowMs = Date.parse(now + "T00:00:00+05:45");
    const q = query.trim().toLowerCase();
    return allRows().filter(r => {
      const d = npt(r.timestamp).date, dMs = Date.parse(d + "T00:00:00+05:45");
      if (range) { if (r.timestamp < range.start || r.timestamp > range.end) return false; }
      else if (pickDay && d !== pickDay) return false;
      if (!pickDay && !range) {
        if (filter === "today" && d !== now) return false;
        if (filter === "week" && nowMs - dMs > 6 * DAY) return false;
        if (filter === "month" && nowMs - dMs > 29 * DAY) return false;
        if (filter === "year" && nowMs - dMs > 364 * DAY) return false;
      }
      if (q && ![nameOf(r), r.place, r.note, r.context?.bsDate].filter(Boolean).join(" ").toLowerCase().includes(q)) return false;
      return true;
    });
  }
  function groupByDay(rows) {
    const map = new Map();
    rows.forEach(r => { const d = npt(r.timestamp).date; if (!map.has(d)) map.set(d, []); map.get(d).push(r); });
    return [...map.entries()].map(([date, list]) => {
      const asc = list.slice().sort((a, b) => a.timestamp - b.timestamp);
      let dist = 0; for (let i = 1; i < asc.length; i++) { const d = km(asc[i - 1], asc[i]); if (d < 300) dist += d; }
      return { date, list, asc, dist };
    });
  }

  /* ---------- page shell ---------- */
  function shell() {
    const page = $("#page-records"); if (!page || page.dataset.rec) return page;
    page.dataset.rec = "1";
    page.innerHTML = `
      <h1 class="st-sr">मेरा पाइलाहरू</h1>
      <div class="rc-wrap">
        <div class="rc-tabs" role="tablist" aria-label="यात्रा वा पाइलाहरू">
          <button type="button" role="tab" id="rcTabTrips" data-rctab="trips" aria-controls="rcTripsPane">यात्रा</button>
          <button type="button" role="tab" id="rcTabSteps" data-rctab="steps" aria-controls="rcStepsPane">पाइलाहरू</button>
        </div>
        <div class="rc-ov" id="rcOv">
          <div class="rc-map-card"><div id="locationMap" class="rc-map" role="region" aria-label="GPS स्थान नक्सा"></div><button type="button" class="rc-map-size" id="rcMapSize" aria-label="नक्सा ठुलो बनाउनुहोस्" aria-expanded="false">⤢</button><p class="rc-map-note" id="rcMapNote"></p></div>
          <div id="rcPeriod"></div><div id="trPeriod"></div>
        </div>
        <div id="rcTripsPane" role="tabpanel" aria-labelledby="rcTabTrips"><div id="rcTrips"></div></div>
        <div id="rcStepsPane" class="rc-pane" role="tabpanel" aria-labelledby="rcTabSteps">
        <div class="rc-picked" id="rcPicked" hidden aria-live="polite"></div>
        <div class="rc-tools">
          <div class="rc-chips" id="rcChips">
            <button type="button" data-rcf="today">आज</button><button type="button" data-rcf="week">यो हप्ता</button><button type="button" data-rcf="month">यो महिना</button><button type="button" data-rcf="year">यो वर्ष</button><button type="button" data-rcf="all" class="on">सबै</button>
            <label class="rc-daypick"><span>मिति</span><input type="date" id="rcDay"></label>
          </div>
          <div class="rc-range" id="rcRange" hidden></div>
        </div>
        <div class="rc-stats" id="rcStats"></div>
        <input type="search" id="rcSearch" class="rc-search" placeholder="ठाउँ, नाम वा टिप्पणी खोज्नुहोस्" autocomplete="off">
        <div class="rc-actions">
          <button type="button" class="small-btn" id="rcSelect">छान्नुहोस्</button>
          <button type="button" class="small-btn rc-danger" id="rcDeleteSel" hidden>छानिएका मेटाउनुहोस्</button>
          <span class="rc-spacer"></span>
          <button type="button" class="small-btn" id="rcGpx">GPX</button><button type="button" class="small-btn" id="rcCsv">CSV</button>
        </div>
        <div id="rcList" class="rc-list"></div>
        <details class="rc-saved"><summary>सुरक्षित ठाउँहरू <b id="rcSavedCount"></b></summary><div id="rcSavedList"></div><p class="rc-hint">कुनै रेकर्ड “सम्पादन” गरेर “यो ठाउँ सुरक्षित गर्नुहोस्” छान्दा त्यहाँ वरिपरि (१५० मिटरभित्र) का सबै रेकर्डमा त्यही नाम आफैँ देखिन्छ।</p></details>
        <button type="button" class="rc-clear" id="rcClearAll">सबै GPS रेकर्ड मेटाउनुहोस्</button>
        </div>
      </div>`;
    // ट्याब: यात्रा चलिरहेको भए यात्रा, नत्र पछिल्लो पटक खोलेको
    const setTab = t => {
      page.dataset.tab = t; try { localStorage.setItem("mero.rc.tab", t); } catch {}
      page.querySelectorAll("[data-rctab]").forEach(b => { const on = b.dataset.rctab === t; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
      $("#rcTripsPane").hidden = t !== "trips"; $("#rcStepsPane").hidden = t !== "steps";
      $("#rcOv").dataset.tab = t; fitOverview();
    };
    let lastW = innerWidth; addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; fitOverview(); } });   // किबोर्ड खुल्दा होइन, घुमाउँदा मात्र
    page.querySelectorAll("[data-rctab]").forEach(b => b.addEventListener("click", () => setTab(b.dataset.rctab)));
    const activeTrip = (window.MeroApp?.state?.trips || []).some(t => !t.end);
    let saved = ""; try { saved = localStorage.getItem("mero.rc.tab") || ""; } catch {}
    setTab(activeTrip ? "trips" : (saved === "trips" ? "trips" : "steps"));
    // the map starts small; ⤢ or a tap on the empty map makes it fill the screen, ⤢ again shrinks it
    $("#rcMapSize").addEventListener("click", () => bigMap(!$("#rcOv").classList.contains("map-big")));
    window.MeroRecordsTab = setTab;
    $("#rcSearch").addEventListener("input", e => { query = e.target.value; render(); });
    page.querySelectorAll("[data-rcf]").forEach(b => b.addEventListener("click", () => { filter = b.dataset.rcf; pickDay = ""; range = null; $("#rcDay").value = ""; render(); }));
    $("#rcDay").addEventListener("change", e => { pickDay = e.target.value; range = null; render(); });
    $("#rcRange").addEventListener("click", e => { if (e.target.closest("[data-rc-range-x]")) { range = null; render(); } });
    $("#rcSelect").addEventListener("click", () => { selecting = !selecting; selected.clear(); render(); });
    $("#rcDeleteSel").addEventListener("click", () => {
      if (!selected.size || !confirm(`${np(selected.size)} वटा रेकर्ड मेटाउने?`)) return;
      const s = app().state; s.locationHistory = s.locationHistory.filter(h => !selected.has(h.id));
      app().persist(); toast(`${np(selected.size)} रेकर्ड मेटाइयो।`); selected.clear(); selecting = false; render();
    });
    $("#rcClearAll").addEventListener("click", () => {
      const n = allRows().length; if (!n) return toast("मेटाउने रेकर्ड छैन।");
      if (!confirm(`सबै ${np(n)} GPS रेकर्ड सधैँका लागि मेटाउने?`)) return;
      const s = app().state; s.locationHistory = s.locationHistory.filter(h => h.source !== "gps"); app().persist(); toast("सबै GPS रेकर्ड मेटाइयो।"); render();
    });
    $("#rcGpx").addEventListener("click", () => exportFile("gpx"));
    $("#rcCsv").addEventListener("click", () => exportFile("csv"));
    $("#rcList").addEventListener("click", onListClick);
    $("#rcPicked").addEventListener("click", e => {
      if (e.target.closest("[data-rc-close]")) return pickRow(null);
      const go = e.target.closest("[data-rc-go]");
      if (go) { const it = document.querySelector(`#rcList [data-rc="${CSS.escape(go.dataset.rcGo)}"]`); if (it) { const all = it.closest("details"); if (all) all.open = true; it.scrollIntoView({ behavior: "smooth", block: "center" }); it.classList.add("is-flash"); setTimeout(() => it.classList.remove("is-flash"), 1600); } return; }
      onListClick(e);
    });
    return page;
  }

  /* पाइलाहरू ट्याबमा नक्सा + ग्राफ एउटै कार्डमा, एउटै स्क्रिनमा अटाउने गरी */
  function refit() {
    if (!map) return; map.invalidateSize();
    try { const ls = layer?.getLayers() || []; if (ls.length) { const b = L.featureGroup(ls).getBounds(); if (b.isValid()) map.fitBounds(b, { padding: [28, 28], maxZoom: 16 }); } } catch {}
  }
  function bigMap(on) {
    $("#rcOv").classList.toggle("map-big", on); const b = $("#rcMapSize"); b.setAttribute("aria-expanded", String(on)); b.setAttribute("aria-label", on ? "नक्सा सानो बनाउनुहोस्" : "नक्सा ठुलो बनाउनुहोस्");
    fitOverview();
  }
  function fitOverview() {
    const ov = $("#rcOv"); if (!ov) return;
    requestAnimationFrame(() => {
      const nav = document.querySelector(".mobile-nav"), navH = nav && getComputedStyle(nav).display !== "none" ? nav.getBoundingClientRect().height : 0;
      const head = document.querySelector(".topbar")?.getBoundingClientRect().height || 0;
      const tabs = $("#page-records .rc-tabs")?.getBoundingClientRect().height || 44;
      const h = Math.max(440, Math.round(innerHeight - head - navH - tabs - 40));
      ov.style.setProperty("--ov-h", h + "px");
      setTimeout(refit, 80);
    });
  }

  /* ---------- render ---------- */
  /* दिन / हप्ता / महिना सारांश: रेकर्ड सङ्ख्याको मुलायम वक्र + त्यस अवधिको उचाइ, दिन र ठाउँ */
  function periodCard() {
    const rows = allRows();
    window.MeroPeriod?.mount($("#rcPeriod"), {
      id: "steps", title: "पाइलाको सारांश", compact: true, metric: "GPS रेकर्ड", fmt: v => np(v) + " रेकर्ड", short: v => np(v),
      compute: b => {
        const xs = rows.filter(r => r.timestamp >= b.start && r.timestamp <= b.end), alts = xs.map(r => r.altitudeM).filter(Number.isFinite);
        const days = new Set(xs.map(r => npt(r.timestamp).date)).size, places = new Set(xs.map(nameOf).filter(n => n && n !== "GPS स्थान")).size;
        return { value: xs.length, stats: [["रेकर्ड", np(xs.length)], ["सक्रिय दिन", np(days)], ["ठाउँ", np(places)], ["अग्लो", alts.length ? np(Math.round(Math.max(...alts))) + " मि." : "—"], ["होचो", alts.length ? np(Math.round(Math.min(...alts))) + " मि." : "—"], ["उचाइ फरक", alts.length > 1 ? np(Math.round(Math.max(...alts) - Math.min(...alts))) + " मि." : "—"]] };
      }
    });
  }
  function render() {
    if (!app()) return;
    const page = shell(); if (!page) return;
    page.querySelectorAll("[data-rcf]").forEach(b => b.classList.toggle("on", !pickDay && !range && b.dataset.rcf === filter));
    const rg = $("#rcRange"); rg.hidden = !range; if (range) rg.innerHTML = `<span>यात्रा: <b>${esc(range.label || "")}</b></span><button type="button" data-rc-range-x aria-label="हटाउनुहोस्">×</button>`;
    $("#rcSelect").textContent = selecting ? "रद्द" : "छान्नुहोस्";
    $("#rcDeleteSel").hidden = !selecting;
    $("#rcDeleteSel").textContent = selected.size ? `छानिएका ${np(selected.size)} मेटाउनुहोस्` : "छानिएका मेटाउनुहोस्";
    const rows = filtered(), groups = groupByDay(rows);
    const total = groups.reduce((a, g) => a + g.dist, 0);
    const high = rows.reduce((m, r) => Number.isFinite(r.altitudeM) && (!m || r.altitudeM > m.altitudeM) ? r : m, null);
    const low = rows.reduce((m, r) => Number.isFinite(r.altitudeM) && (!m || r.altitudeM < m.altitudeM) ? r : m, null);
    $("#rcStats").innerHTML = [
      ["रेकर्ड", np(rows.length)], ["दिन", np(groups.length)],
      ["सबैभन्दा अग्लो", high ? np(Math.round(high.altitudeM)) + " मि." : "—"],
      ["सबैभन्दा होचो", low ? np(Math.round(low.altitudeM)) + " मि." : "—"]
    ].map(([k, v]) => `<div class="rc-stat"><small>${k}</small><b>${v}</b></div>`).join("");
    $("#rcList").innerHTML = groups.length ? groups.map((g, gi) => dayHTML(g, gi)).join("") :
      `<div class="rc-empty"><b>${allRows().length ? "यो छनोटमा कुनै रेकर्ड छैन।" : "अहिलेसम्म GPS रेकर्ड छैन।"}</b><span>${allRows().length ? "अर्को मिति वा “सबै” छान्नुहोस्।" : "गृहपृष्ठको “यो क्षण सुरक्षित गर्नुहोस्” थिच्दा यहाँ सुरक्षित हुन्छ।"}</span></div>`;
    renderSaved();
    renderMap(groups);
    periodCard(); window.MeroPaila?.card(); fitOverview();
    // जिल्लाको अनुमान गलत आउने भएकाले देखाइँदैन र खोजिँदैन
  }

  /* ---------- जिल्ला: ठेगाना नभएका रेकर्डको जिल्ला BigDataCloud बाट खोजेर रेकर्डमै राख्ने ---------- */
  const normDistrict = d => String(d || "").replace(/\s*(District|जिल्ला)\s*$/i, "").trim();
  function districtOf(r) { return normDistrict(r.context?.address?.district || r.district); }
  let filling = false; const cellCache = new Map();
  async function backfill() {
    if (filling || !navigator.onLine) return; filling = true;
    try {
      const todo = allRows().filter(r => !districtOf(r)); let calls = 0, changed = 0;
      for (const r of todo) {
        const key = r.latitude.toFixed(2) + "," + r.longitude.toFixed(2);
        let info = cellCache.get(key);
        if (info === undefined) {
          if (calls >= 25) break; calls++;
          try {
            const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${r.latitude}&longitude=${r.longitude}&localityLanguage=ne`);
            const g = await res.json(), admin = g.localityInfo?.administrative || [];
            const dist = admin.find(x => x.adminLevel === 6) || admin.find(x => /district|जिल्ला/i.test((x.description || "") + " " + (x.name || "")));
            const muni = admin.find(x => x.adminLevel === 7) || admin.find(x => /municipal|पालिका/i.test((x.description || "") + " " + (x.name || "")));
            info = { district: dist?.name || "", municipality: muni?.name || g.city || "", province: g.principalSubdivision || "", locality: g.locality || "" };
          } catch { info = null; }
          cellCache.set(key, info); await new Promise(ok => setTimeout(ok, 350));
        }
        if (!info?.district) continue;
        r.context ||= {}; r.context.address = { ...(r.context.address || {}), district: info.district, municipality: r.context.address?.municipality || info.municipality, province: r.context.address?.province || info.province };
        if (!r.place) r.place = [info.locality || info.municipality, normDistrict(info.district)].filter(Boolean).join(", ");
        changed++;
      }
      if (changed) { app().persist(); render(); }
    } finally { filling = false; }
  }
  function dayHTML(g, gi) {
    const first = g.list[0], wd = WEEK[new Date(Date.parse(g.date + "T12:00:00+05:45")).getUTCDay()];
    const color = COLORS[gi % COLORS.length];
    return `<section class="rc-day"><header class="rc-day-head" style="--c:${color}">
        <div><b>${esc(first.context?.bsDate || bsOf(first.timestamp))}</b><small>${wd} · ${np(g.date)}</small></div>
        <span>${np(g.list.length)} रेकर्ड</span></header>
      ${spark(g.asc, color)}${daySummary(g)}
      ${window.MeroPaila ? MeroPaila.timeline(g) : ""}<details class="rc-all"${selecting || query || !window.MeroPaila ? " open" : ""}><summary data-no-i18n>${localStorage.getItem("mero.lang") === "en" ? "All records" : "सबै रेकर्ड"} (${localStorage.getItem("mero.lang") === "en" ? g.list.length : np(g.list.length)})</summary>${g.list.map(r => itemHTML(r)).join("")}</details></section>`;
  }
  function daySummary(g) {
    const a = g.asc, first = a[0], last = a[a.length - 1];
    const names = []; a.forEach(r => { const n = nameOf(r); if (n && names[names.length - 1] !== n) names.push(n); });
    const route = names.length > 1 ? names.slice(0, 1).concat(names.length > 2 ? ["…"] : [], names.slice(-1)).join(" → ") : (names[0] || "");
    const temps = a.map(r => parseFloat(String(r.context?.weatherTemp || "").replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)))).filter(Number.isFinite);
    const parts = [a.length > 1 ? clock(first.timestamp) + " – " + clock(last.timestamp) : clock(first.timestamp), route,
      temps.length ? np(Math.round(Math.min(...temps))) + "°–" + np(Math.round(Math.max(...temps))) + "°C" : ""].filter(Boolean);
    const trip = (app().state.trips || []).find(t => first.timestamp >= t.start && first.timestamp <= (t.end || Date.now()));
    return `<p class="rc-day-sum">${trip ? `<i class="rc-trip-tag">${esc(trip.name)}</i> ` : ""}${esc(parts.join(" · "))}</p>`;
  }
  function diaryOn(r) { const d = npt(r.timestamp).date; return (app().state.entries || []).filter(e => e.date === d).sort((a, b) => Math.abs((a.created || 0) - r.timestamp) - Math.abs((b.created || 0) - r.timestamp))[0] || null; }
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
  function spark(asc, color) {
    const pts = asc.filter(r => Number.isFinite(r.altitudeM)); if (pts.length < 2) return "";
    const alts = pts.map(r => r.altitudeM), lo = Math.min(...alts), hi = Math.max(...alts); if (hi - lo < 12) return "";   // a flat line tells nothing
    const W = 320, H = 64, k = hi - lo || 1, id = "rcSp" + (++curveN);
    const P = alts.map((a, i) => [8 + i / (alts.length - 1) * (W - 16), H - 10 - (a - lo) / k * (H - 26)]);
    const d = smoothPath(P), ti = P.reduce((b, p, i) => p[1] < P[b][1] ? i : b, 0), top = P[ti], L = P[P.length - 1];
    return `<div class="rc-curve" style="--c:${color || "var(--theme-accent,#ff3024)"}"><small>उचाइ ${np(Math.round(lo))}–${np(Math.round(hi))} मि. · ↕ ${np(Math.round(hi - lo))} मि. · सबैभन्दा माथि ${clock(pts[ti].timestamp)}</small>
      <svg viewBox="0 0 ${W} ${H}" aria-label="उचाइको ग्राफ ${np(Math.round(lo))}–${np(Math.round(hi))} मि.">${fadeDefs(id, W)}
      <line x1="0" x2="${W}" y1="${H - 4}" y2="${H - 4}" class="rc-cv-base"/>
      <path d="${d}L${L[0].toFixed(1)},${H - 4}L${P[0][0].toFixed(1)},${H - 4}Z" fill="url(#${id}a)"/>
      <path d="${d}" fill="none" stroke="url(#${id})" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${P[0][0].toFixed(1)}" cy="${P[0][1].toFixed(1)}" r="3.4" class="rc-cv-end"/><circle cx="${L[0].toFixed(1)}" cy="${L[1].toFixed(1)}" r="3.4" class="rc-cv-end"/>
      <circle cx="${top[0].toFixed(1)}" cy="${top[1].toFixed(1)}" r="4.6" class="rc-cv-top"/></svg></div>`;
  }
  function itemHTML(r) {
    const c = r.context || {}, saved = placeFor(r);
    const meta = [Number.isFinite(r.altitudeM) ? "उचाइ " + np(Math.round(r.altitudeM)) + " मि." : "", Number.isFinite(r.accuracyM) ? "±" + np(Math.round(r.accuracyM)) + " मि." : "", c.weatherTemp && c.weatherCondition ? c.weatherTemp + " · " + c.weatherCondition : c.weatherTemp || ""].filter(Boolean).join(" · ");
    return `<article class="rc-item${selected.has(r.id) ? " is-sel" : ""}" data-rc="${esc(r.id)}">
      ${selecting ? `<button type="button" class="rc-pick" data-rc-pick="${esc(r.id)}" aria-label="छान्नुहोस्">${selected.has(r.id) ? "✓" : ""}</button>` : `<span class="rc-time">${clock(r.timestamp)}</span>`}
      <div class="rc-body">
        <b>${esc(nameOf(r))}${saved && !r.label ? ` <i class="rc-tag">सुरक्षित</i>` : ""}</b>
        ${(r.label || saved) && r.place ? `<small class="rc-place">${esc(r.place)}</small>` : ""}
        ${meta ? `<small>${esc(meta)}</small>` : ""}
        ${r.note ? `<p class="rc-note">${esc(r.note)}</p>` : ""}
        <small class="rc-coord">${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}</small>
      </div>
      ${selecting ? "" : `<div class="rc-btns">
        <button type="button" class="rc-dot" data-rc-full="${esc(r.id)}" aria-label="यस क्षणको सम्पूर्ण विवरण" title="सम्पूर्ण विवरण"></button>
        ${diaryOn(r) ? `<button type="button" class="rc-diary" data-rc-diary="${esc(diaryOn(r).id)}" aria-label="यस दिनको डायरी" title="यस दिनको डायरी">▤</button>` : ""}
        <button type="button" class="rc-more" data-rc-edit="${esc(r.id)}" aria-label="सम्पादन">⋯</button>
      </div>`}
    </article>`;
  }
  function renderSaved() {
    const list = savedPlaces();
    $("#rcSavedCount").textContent = list.length ? np(list.length) : "";
    $("#rcSavedList").innerHTML = list.length ? list.map(p => `<div class="rc-saved-row"><span><b>${esc(p.name)}</b><small>${p.lat.toFixed(4)}, ${p.lon.toFixed(4)} · ${np(allRows().filter(r => km(p, r) * 1000 <= (p.radius || 150)).length)} रेकर्ड</small></span><button type="button" class="small-btn rc-danger" data-rc-unsave="${esc(p.id)}">हटाउनुहोस्</button></div>`).join("") : `<p class="rc-hint">अझै कुनै ठाउँ सुरक्षित छैन।</p>`;
    $("#rcSavedList").querySelectorAll("[data-rc-unsave]").forEach(b => b.onclick = () => {
      const s = app().state; s.settings.savedPlaces = savedPlaces().filter(p => p.id !== b.dataset.rcUnsave); app().persist(); render();
    });
  }

  function renderMap(groups) {
    const el = $("#locationMap"), note = $("#rcMapNote");
    if (!window.L) { el.innerHTML = `<div class="rc-map-off">नक्सा लोड हुन इन्टरनेट चाहिन्छ।</div>`; note.textContent = ""; return; }
    if (!map || map.getContainer() !== el) {
      el.innerHTML = "";
      map = L.map(el, { zoomControl: true, attributionControl: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
      layer = L.layerGroup().addTo(map);
      map.on("click", () => { if (!$("#rcOv").classList.contains("map-big")) bigMap(true); });
    }
    layer.clearLayers(); markers.clear();
    const pts = [];
    groups.forEach((g, gi) => {
      const color = COLORS[gi % COLORS.length], line = g.asc.map(r => [r.latitude, r.longitude]);
      if (line.length > 1) L.polyline(line, { color, weight: 3, opacity: .8 }).addTo(layer);
      g.asc.forEach((r, i) => {
        pts.push([r.latitude, r.longitude]);
        const m = L.circleMarker([r.latitude, r.longitude], { radius: 8, color: "#fff", weight: 2, fillColor: color, fillOpacity: 1 }).addTo(layer);
        m._rcId = r.id; m._rcColor = color; markers.set(r.id, m);
        m.on("click", () => pickRow(r.id));
      });
    });
    if (pts.length) map.fitBounds(pts, { padding: [28, 28], maxZoom: 16 }); else map.setView([28.3, 84.1], 6);
    if (picked && markers.has(picked)) pickRow(picked, true); else pickRow(null);
    setTimeout(() => map.invalidateSize(), 60);
    note.textContent = pts.length ? "हरेक रङ एउटा दिन हो; रेखाले त्यो दिनको बाटो जोड्छ। थोप्ला थिच्दा त्यसको विवरण नक्साको तल आउँछ।" : "";
  }

  /* the tapped map dot's details appear right under the map, and the dot stays highlighted */
  const markers = new Map(); let picked = null;
  function pickRow(id, quiet) {
    const box = $("#rcPicked"); if (!box) return;
    if (picked && markers.has(picked)) { const o = markers.get(picked); o.setStyle({ radius: 8, weight: 2, color: "#fff", fillColor: o._rcColor }); }
    document.querySelectorAll("#rcList .rc-item.is-picked").forEach(x => x.classList.remove("is-picked"));
    const r = id && app().state.locationHistory.find(h => h.id === id);
    if (!r) { picked = null; box.hidden = true; box.innerHTML = ""; return; }
    picked = id;
    const card = document.querySelector("#page-records .rc-map-card"); if (card && card.nextElementSibling !== box) card.after(box);
    const m = markers.get(id); if (m) { m.setStyle({ radius: 12, weight: 4, color: "var(--theme-accent,#C40014)", fillColor: "#fff" }); m.bringToFront(); }
    const c = r.context || {};
    box.innerHTML = `<div class="rc-picked-head"><span><b>${esc(c.bsDate || bsOf(r.timestamp))}</b> · ${clock(r.timestamp)}</span><button type="button" class="rc-picked-x" data-rc-close aria-label="बन्द">×</button></div>
      ${itemHTML(r)}
      <div class="rc-picked-foot"><button type="button" class="btn secondary" data-rc-go="${esc(r.id)}">सूचीमा हेर्नुहोस्</button></div>`;
    box.hidden = false;
    document.querySelector(`#rcList [data-rc="${CSS.escape(id)}"]`)?.classList.add("is-picked");
    if (!quiet) requestAnimationFrame(() => { const b = box.getBoundingClientRect(); if (b.bottom > window.innerHeight - 70) box.scrollIntoView({ behavior: "smooth", block: "end" }); });
  }

  /* ---------- actions ---------- */
  function onListClick(e) {
    const diary = e.target.closest("[data-rc-diary]");
    if (diary) return app().openPostView((app().state.entries || []).find(x => x.id === diary.dataset.rcDiary));
    const full = e.target.closest("[data-rc-full]"), edit = e.target.closest("[data-rc-edit]"), pick = e.target.closest("[data-rc-pick]");
    if (full) return openFull(full.dataset.rcFull);
    if (edit) return openEdit(edit.dataset.rcEdit);
    const id = pick?.dataset.rcPick || (selecting && e.target.closest("[data-rc]")?.dataset.rc);
    if (id) { selected.has(id) ? selected.delete(id) : selected.add(id); render(); return; }
    // tapping a row in the list shows that spot on the map
    const row = !selecting && e.currentTarget?.id === "rcList" && e.target.closest("[data-rc]");
    if (row && markers.has(row.dataset.rc)) {
      const m = markers.get(row.dataset.rc); map.setView(m.getLatLng(), Math.max(map.getZoom(), 15), { animate: true });
      pickRow(row.dataset.rc, true); $("#locationMap").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  function openFull(id) {
    const r = app().state.locationHistory.find(h => h.id === id); if (!r) return;
    if (!r.context) return toast("यो पुरानो रेकर्डमा विस्तृत विवरण छैन।");
    const ctx = Object.assign({}, r.context, { place: nameOf(r), latitude: r.latitude, longitude: r.longitude, altitudeM: r.altitudeM ?? r.context.altitudeM, accuracyM: r.accuracyM ?? r.context.accuracyM });
    app().openDaySheet({ id: r.id, title: nameOf(r), date: npt(r.timestamp).date, created: r.timestamp, context: ctx });
  }
  function openEdit(id) {
    const r = app().state.locationHistory.find(h => h.id === id); if (!r) return;
    let d = $("#rcEditDialog");
    if (!d) { d = document.createElement("dialog"); d.id = "rcEditDialog"; d.className = "rc-dialog"; document.body.appendChild(d); }
    const saved = placeFor(r);
    d.innerHTML = `<form method="dialog" class="rc-edit">
      <header><b>रेकर्ड सम्पादन</b><button type="button" class="icon-btn" data-x aria-label="बन्द">×</button></header>
      <p class="rc-edit-sub">${esc((r.context?.bsDate || bsOf(r.timestamp)) + " · " + clock(r.timestamp))}<br>${esc(r.place || "")}</p>
      <label><span>नाम</span><input id="rcEName" maxlength="60" placeholder="जस्तै: घर, अफिस, बजार" value="${esc(r.label || "")}"></label>
      <label><span>टिप्पणी</span><textarea id="rcENote" maxlength="300" rows="3" placeholder="यहाँ के गर्नुभयो, को भेटियो…">${esc(r.note || "")}</textarea></label>
      <label class="rc-check"><input type="checkbox" id="rcESave" ${saved ? "checked disabled" : ""}><span>${saved ? `“${esc(saved.name)}” का रूपमा सुरक्षित छ` : "यो ठाउँ सुरक्षित गर्नुहोस् (वरिपरिका रेकर्डमा यही नाम)"}</span></label>
      <div class="rc-edit-btns"><button type="button" class="btn secondary rc-danger" data-del>मेटाउनुहोस्</button><button type="submit" class="btn primary">सुरक्षित गर्नुहोस्</button></div>
    </form>`;
    d.querySelector("[data-x]").onclick = () => d.close();
    d.querySelector("[data-del]").onclick = () => {
      if (!confirm("यो रेकर्ड मेटाउने?")) return;
      const s = app().state; s.locationHistory = s.locationHistory.filter(h => h.id !== id); app().persist(); d.close(); toast("रेकर्ड मेटाइयो।"); render();
    };
    d.querySelector("form").onsubmit = e => {
      e.preventDefault();
      r.label = d.querySelector("#rcEName").value.trim(); r.note = d.querySelector("#rcENote").value.trim();
      const box = d.querySelector("#rcESave");
      if (box.checked && !box.disabled) {
        if (!r.label) { toast("ठाउँ सुरक्षित गर्न नाम लेख्नुहोस्।"); return; }
        savedPlaces().push({ id: "p" + Date.now().toString(36), name: r.label, lat: r.latitude, lon: r.longitude, radius: 150 });
      }
      app().persist(); d.close(); toast("सुरक्षित भयो।"); render();
    };
    d.showModal();
  }
  function exportFile(kind) {
    const rows = filtered().slice().sort((a, b) => a.timestamp - b.timestamp);
    if (!rows.length) return toast("निर्यात गर्ने रेकर्ड छैन।");
    const x = s => String(s ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
    let text, type, name;
    if (kind === "gpx") {
      const days = groupByDay(rows);
      text = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Mero Diary" xmlns="http://www.topografix.com/GPX/1/1">\n` +
        rows.map(r => `  <wpt lat="${r.latitude}" lon="${r.longitude}">${Number.isFinite(r.altitudeM) ? `<ele>${r.altitudeM}</ele>` : ""}<time>${new Date(r.timestamp).toISOString()}</time><name>${x(nameOf(r))}</name>${r.note ? `<desc>${x(r.note)}</desc>` : ""}</wpt>`).join("\n") + "\n" +
        days.map(g => `  <trk><name>${x(g.date)}</name><trkseg>\n` + g.asc.map(r => `    <trkpt lat="${r.latitude}" lon="${r.longitude}">${Number.isFinite(r.altitudeM) ? `<ele>${r.altitudeM}</ele>` : ""}<time>${new Date(r.timestamp).toISOString()}</time></trkpt>`).join("\n") + `\n  </trkseg></trk>`).join("\n") + "\n</gpx>\n";
      type = "application/gpx+xml"; name = "mero-paila.gpx";
    } else {
      const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
      text = "﻿" + ["मिति (ई.सं.)", "वि.सं.", "समय", "नाम", "ठेगाना", "अक्षांश", "देशान्तर", "उचाइ (मि.)", "शुद्धता (मि.)", "तापक्रम", "मौसम", "टिप्पणी"].map(q).join(",") + "\n" +
        rows.map(r => [npt(r.timestamp).date, r.context?.bsDate || bsOf(r.timestamp), clock(r.timestamp), nameOf(r), r.place, r.latitude, r.longitude, Number.isFinite(r.altitudeM) ? Math.round(r.altitudeM) : "", Number.isFinite(r.accuracyM) ? Math.round(r.accuracyM) : "", r.context?.weatherTemp || "", r.context?.weatherCondition || "", r.note || ""].map(q).join(",")).join("\n");
      type = "text/csv;charset=utf-8"; name = "mero-paila.csv";
    }
    const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`${np(rows.length)} रेकर्ड ${kind.toUpperCase()} मा तयार भयो।`);
  }

  window.MeroRecordsOld = { render };
  function boot() {
    const page = $("#page-records"); if (!page) return;
    new MutationObserver(() => { if (page.classList.contains("active")) { render(); setTimeout(() => map && map.invalidateSize(), 120); } }).observe(page, { attributes: true, attributeFilter: ["class"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  window.MeroRecords = { nameOf, km, render: () => render(), setRange: (start, end, label) => { range = { start, end, label }; pickDay = ""; render(); document.getElementById("locationMap")?.scrollIntoView({ behavior: "smooth", block: "start" }); } };
})();
