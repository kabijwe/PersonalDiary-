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
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, N = v => en() ? String(v) : np(v);
  let filter = "today", query = "", pickDay = "", range = null, selecting = false, selected = new Set(), map = null, layer = null;
  const STEP = 7; let groups = [], openDays = new Set(), shut = false, limit = STEP, tripAt = null, zoomDay = "";   // one day is open in the list at a time; the map keeps every record

  const app = () => window.MeroApp;
  const toast = m => (app()?.toast ? app().toast(m) : MeroAsk.say(m));
  // Nepal has been 5:45 ahead since 1986: plain arithmetic, thousands of times faster than asking the browser's calendar for every record
  const npt = ms => { const d = new Date(ms + 207e5), two = v => String(v).padStart(2, "0"); return { date: `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`, hh: d.getUTCHours(), mm: d.getUTCMinutes() }; };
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
  function placeFor(r) { return window.MeroThau.ownPlace(r); }
  function nameOf(r) { return window.MeroThau.nameOf(r); }   // own name, else what the GPS found (thau.js)
  function allRows() {
    return (app().state.locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude) && Number.isFinite(h.longitude)).sort((a, b) => b.timestamp - a.timestamp);
  }
  function filtered() {
    const now = npt(Date.now()).date, one = filter === "today" && theDay(), nowMs = Date.parse(now + "T00:00:00+05:45");
    const q = query.trim().toLowerCase();
    return allRows().filter(r => {
      const d = npt(r.timestamp).date, dMs = Date.parse(d + "T00:00:00+05:45");
      if (range) { if (r.timestamp < range.start || r.timestamp > range.end) return false; }
      else if (pickDay && d !== pickDay) return false;
      if (!pickDay && !range) {
        if (oneMode() && d !== one) return false;
        if (filter === "week" && nowMs - dMs > 6 * DAY) return false;
        if (filter === "month" && nowMs - dMs > 29 * DAY) return false;
        if (filter === "year" && nowMs - dMs > 364 * DAY) return false;
      }
      if (q && ![nameOf(r), r.place, r.note, r.context?.bsDate].filter(Boolean).join(" ").toLowerCase().includes(q)) return false;
      return true;
    });
  }
  // one day at a time: today, or the newest day that has a record; a search looks through all days
  let oneDay = ""; const oneMode = () => filter === "today" && !range && !query.trim();
  const theDay = () => { if (oneDay) return oneDay; const r = allRows()[0]; return r ? npt(r.timestamp).date : npt(Date.now()).date; };
  function drawOne() {
    const on = oneMode(), A = $("#rcOne"), B = $("#rcSums"), pane = $("#rcStepsPane"), P = $("#rcPeriod"), g = groups[0]; A.hidden = B.hidden = !on; $("#page-records").classList.toggle("rc-oneday", on);
    if (on ? P.parentElement !== pane : P.parentElement === pane) on ? $("#rcList").after(P) : $("#rcOv").append(P);      // the curve of many days stands below the day itself
    if (!on) return; const d = theDay(), at = Date.parse(d + "T12:00:00+05:45"), ago = Math.round((Date.parse(npt(Date.now()).date) - Date.parse(d)) / DAY), days = [...new Set(allRows().map(r => npt(r.timestamp).date))], prev = days.find(x => x < d), next = days.filter(x => x > d).pop();
    const wd = WEEK[new Date(at).getUTCDay()], when = ago === 0 ? T("आज", "Today") : ago === 1 ? T("हिजो", "Yesterday") : "";
    A.innerHTML = `<button type="button" data-rcone="${prev || ""}"${prev ? "" : " disabled"} aria-label="${T("अघिल्लो दिन", "Earlier day")}">‹</button><p><b>${when || inEn(wd)}</b> ${esc(inEn(bsOf(at).split(" ").slice(0, 2).join(" ")))}${when ? ", " + esc(inEn(wd)) : ""}</p><button type="button" data-rcone="${next || ""}"${next ? "" : " disabled"} aria-label="${T("पछिल्लो दिन", "Later day")}">›</button>`;
    if (!g) { B.innerHTML = `<p>${T("यो दिनको रेकर्ड छैन।", "No record on this day.")}</p>`; return; }
    const k = kmOf(g), S = window.MeroPaila?.stops(g.list, g.date) || [], alt = g.asc.map(r => r.altitudeM).filter(Number.isFinite), spent = window.MeroExpenses?.elsewhere() === false ? 0 : (app().state.expenses || []).filter(x => x.type === "expense" && x.date === d && !x.fromDiary).reduce((a, x) => a + (+x.amount || 0), 0);
    const a = g.asc[0].timestamp, z = g.asc.at(-1).timestamp, h = ms => { const p = npt(ms); return N((p.hh % 12 || 12) + ":" + String(p.mm).padStart(2, "0")); }, trip = (app().state.trips || []).find(t => z >= t.start && a <= (t.end || Date.now()));
    const c = [[k >= .05 ? kmText(k) : "—", T("दूरी", "distance")], [N(new Set(S.map(s => s.name)).size), T("ठाउँ", "places")], [z > a ? h(a) + "–" + h(z) : h(a), T("रेकर्डको समय", "recorded")], spent ? [T("रु ", "Rs ") + N(Math.round(spent).toLocaleString("en-IN")), T("खर्च", "spent")] : alt.length ? [N(Math.round(Math.max(...alt))) + T(" मि.", " m"), T("सबैभन्दा माथि", "highest")] : [N(g.list.length), T("रेकर्ड", "records")]];
    B.innerHTML = c.map(x => `<span><b>${x[0]}</b><small>${x[1]}</small></span>`).join("") + (trip ? `<button type="button" data-rctrip="${esc(trip.id)}"><span>${trip.end ? T("यो दिनको यात्रा", "Trip of this day") : T("अहिले चल्दै", "Running now")}: <b>${esc(trip.name)}</b></span><i aria-hidden="true">›</i></button>` : "");
  }
  // the same days as a film (nepal.js draws it and can make a video of it)
  function drawFilm(rows) {
    const b = $("#rcFilm"), kind = oneMode() ? "day" : ["week", "month"].includes(filter) ? filter : "all", asc = rows.filter(r => r.source === "gps" && Number.isFinite(r.latitude)); b.hidden = !!range || !!query.trim() || !window.MeroNepal?.moved || !asc.length || !window.MeroNepal.moved(asc); if (b.hidden) return;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l11-6.500z" fill="currentColor"/></svg><span>${{ day: T("यो दिनको फिल्म", "Film of this day"), week: T("हप्ताको फिल्म", "Film of the week"), month: T("महिनाको फिल्म", "Film of the month"), all: T("सबै पाइलाको फिल्म", "Film of all footsteps") }[kind]}</span>`;
    b.onclick = () => (kind === "all" ? window.MeroNepal.load().then(() => window.MeroNepal.film()) : window.MeroNepal.filmOf(kind, kind === "day" ? theDay() : "")).catch(() => app().toast(T("फिल्म खुलेन। फेरि प्रयास गर्नुहोस्।", "The film did not open. Please try again.")));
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
      <h1 class="st-sr">पाइलाहरू</h1>
      <div class="rc-wrap">
        <div class="rc-tabs" role="group" aria-label="${T("पाइलाहरूका भाग", "Parts of footsteps")}" data-no-i18n>
          <button type="button" id="rcTabSteps" data-rctab="steps" aria-controls="rcStepsPane">${T("दिनका पाइला", "Days")}</button>
          <button type="button" id="rcTabTrips" data-rctab="trips" aria-controls="rcTripsPane">${T("यात्रा", "Trips")}</button>
          <button type="button" id="rcTabNepal" data-rctab="nepal" aria-controls="rcNepalPane">${T("मेरो नेपाल", "My Nepal")}</button>
        </div>
        <div class="rc-ov" id="rcOv">
          <div class="rc-chips" id="rcChips">
            <button type="button" data-rcf="today" class="on">दिन</button><button type="button" data-rcf="week">हप्ता</button><button type="button" data-rcf="month">महिना</button><button type="button" data-rcf="year">वर्ष</button><button type="button" data-rcf="all">सबै</button>
          </div>
          <div class="rc-one" id="rcOne" data-no-i18n hidden></div>
          <div class="rc-range" id="rcRange" hidden></div>
          <div class="rc-map-card"><div id="locationMap" class="rc-map" role="region" aria-label="GPS स्थान नक्सा"></div><button type="button" class="rc-map-size" id="rcMapSize" aria-label="नक्सा ठुलो बनाउनुहोस्" aria-expanded="false">⤢</button><p class="rc-map-note" id="rcMapNote"></p><div class="rc-nav" id="rcNav" data-no-i18n></div></div>
          <div class="rc-sums" id="rcSums" data-no-i18n hidden></div>
          <button type="button" class="rc-film" id="rcFilm" data-no-i18n hidden></button>
          <div id="rcPeriod"></div>
        </div>
        <div id="rcTripsPane" role="region" aria-labelledby="rcTabTrips"><div id="rcTrips"></div><div id="trPeriod"></div></div>
        <div id="rcNepalPane" role="region" aria-labelledby="rcTabNepal" hidden></div>
        <div id="rcStepsPane" class="rc-pane" role="region" aria-labelledby="rcTabSteps">
        <div class="rc-picked" id="rcPicked" hidden aria-live="polite"></div>
        <div class="rc-tools">
          <div class="rc-find"><input type="search" id="rcSearch" class="rc-search" placeholder="ठाउँ, नाम वा टिप्पणी खोज्नुहोस्" autocomplete="off"><label class="rc-daypick" aria-label="मिति"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/></svg><input type="date" id="rcDay" aria-label="मिति"></label><button type="button" class="rc-morebtn" id="rcMore" aria-expanded="false" aria-controls="rcMorePane" data-no-i18n>⋯</button></div>
        </div>
        <div class="rc-more-pane" id="rcMorePane" hidden><div class="rc-actions">
          <button type="button" class="small-btn" id="rcSelect">छान्नुहोस्</button>
          <button type="button" class="small-btn rc-danger" id="rcDeleteSel" hidden>छानिएका मेटाउनुहोस्</button>
          <span class="rc-spacer"></span>
          <button type="button" class="small-btn" id="rcGoogle">Google बाट ल्याउनुहोस्</button><button type="button" class="small-btn" id="rcGpx">GPX</button><button type="button" class="small-btn" id="rcCsv">CSV</button>
        </div>
        <details class="rc-saved"><summary>सुरक्षित ठाउँहरू <b id="rcSavedCount"></b></summary><div id="rcSavedList"></div><p class="rc-hint">कुनै रेकर्ड “सम्पादन” गरेर “यो ठाउँ सुरक्षित गर्नुहोस्” छान्दा त्यहाँ वरिपरि (१५० मिटरभित्र) का सबै रेकर्डमा त्यही नाम आफैँ देखिन्छ।</p></details>
        <button type="button" class="rc-clear" id="rcClearAll">सबै GPS रेकर्ड मेटाउनुहोस्</button></div>
        <p class="rc-sum" id="rcStats" data-no-i18n></p>
        <div id="rcList" class="rc-list"></div>
        </div>
      </div>`;
    // the day first, then the trips, then Mero Nepal
    const setTab = t => {
      page.dataset.tab = t;
      page.querySelectorAll("[data-rctab]").forEach(b => { const on = b.dataset.rctab === t; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      $("#rcTripsPane").hidden = t !== "trips"; $("#rcStepsPane").hidden = t !== "steps"; $("#rcNepalPane").hidden = t !== "nepal"; $("#rcOv").hidden = t === "nepal"; window.MeroTripStart?.fab(); if (t === "nepal") return window.MeroNepal?.render();
      $("#rcOv").dataset.tab = t; if (map) renderMap(); fitOverview();
    };
    let lastW = innerWidth; addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; fitOverview(); } });   // किबोर्ड खुल्दा होइन, घुमाउँदा मात्र
    page.querySelectorAll("[data-rctab]").forEach(b => b.addEventListener("click", () => setTab(b.dataset.rctab)));
    setTab("steps");
    document.addEventListener("mero:enter", e => { if (e.detail !== "records") return; filter = "today"; query = pickDay = oneDay = ""; range = null; $("#rcSearch").value = $("#rcDay").value = ""; openDays.clear(); shut = false; zoomDay = ""; limit = STEP; tripAt = null; if (selecting) { selecting = false; selected.clear(); } setTab("steps"); });
    // the map starts small; ⤢ or a tap on the empty map makes it fill the screen, ⤢ again shrinks it
    $("#rcMapSize").addEventListener("click", () => bigMap(!$("#rcOv").classList.contains("map-big")));
    window.MeroRecordsTab = setTab;
    $("#rcSearch").addEventListener("input", e => { query = e.target.value; again(); });
    $("#rcMore").setAttribute("aria-label", T("अरू", "More"));
    $("#rcMore").addEventListener("click", () => { const p = $("#rcMorePane"); p.hidden = !p.hidden; $("#rcMore").setAttribute("aria-expanded", String(!p.hidden)); if (p.hidden && selecting) { selecting = false; selected.clear(); render(); } });
    $("#rcNav").addEventListener("click", e => { const b = e.target.closest("[data-rcnav]"); if (!b) return; if (page.dataset.tab === "trips") { tripAt = b.dataset.rcnav; renderMap(); } else pickRow(b.dataset.rcnav); });
    page.querySelectorAll("[data-rcf]").forEach(b => b.addEventListener("click", () => { filter = b.dataset.rcf; pickDay = oneDay = ""; range = null; $("#rcDay").value = ""; again(); }));
    $("#rcOv").addEventListener("click", e => { const d = e.target.closest("[data-rcone]"), t = e.target.closest("[data-rctrip]"); if (d && d.dataset.rcone) { oneDay = d.dataset.rcone; again(); } if (t) { tripAt = t.dataset.rctrip; setTab("trips"); scrollTo(0, 0); } });
    $("#rcDay").addEventListener("change", e => { oneDay = e.target.value; filter = "today"; range = null; again(); });
    $("#rcRange").addEventListener("click", e => { if (e.target.closest("[data-rc-range-x]")) { range = null; again(); } });
    $("#rcSelect").addEventListener("click", () => { selecting = !selecting; selected.clear(); render(); });
    $("#rcDeleteSel").addEventListener("click", async () => {
      if (!selected.size || !await MeroAsk.yes(`${np(selected.size)} वटा रेकर्ड मेटाउने?`)) return;
      const s = app().state; s.locationHistory = s.locationHistory.filter(h => !selected.has(h.id));
      app().persist(); toast(`${np(selected.size)} रेकर्ड मेटाइयो।`); selected.clear(); selecting = false; render();
    });
    $("#rcClearAll").addEventListener("click", async () => {
      const n = allRows().length; if (!n) return toast("मेटाउने रेकर्ड छैन।");
      if (!await MeroAsk.yes(`सबै ${np(n)} GPS रेकर्ड सधैँका लागि मेटाउने?`)) return;
      const s = app().state; s.locationHistory = s.locationHistory.filter(h => h.source !== "gps"); app().persist(); toast("सबै GPS रेकर्ड मेटाइयो।"); render();
    });
    $("#rcGoogle").addEventListener("click", () => window.MeroGoogle.open());
    $("#rcGpx").addEventListener("click", () => exportFile("gpx"));
    $("#rcCsv").addEventListener("click", () => exportFile("csv"));
    $("#rcList").addEventListener("click", onListClick);
    $("#rcPicked").addEventListener("click", e => {
      if (e.target.closest("[data-rc-close]")) return pickRow(null);
      const go = e.target.closest("[data-rc-go]");
      if (go) { const w = app().state.locationHistory.find(h => h.id === go.dataset.rcGo); if (w) openOnly(npt(w.timestamp).date); const it = document.querySelector(`#rcList [data-rc="${CSS.escape(go.dataset.rcGo)}"]`); if (it) { const all = it.closest("details"); if (all) all.open = true; it.scrollIntoView({ behavior: "smooth", block: "center" }); it.classList.add("is-flash"); setTimeout(() => it.classList.remove("is-flash"), 1600); } return; }
      onListClick(e);
    });
    return page;
  }

  /* पाइलाहरू ट्याबमा नक्सा + ग्राफ एउटै कार्डमा, एउटै स्क्रिनमा अटाउने गरी */
  function refit() {
    if (!map) return; map.invalidateSize();
    try { if (fitTo.length) { const b = L.latLngBounds(fitTo); if (b.isValid()) map.fitBounds(b, { padding: [28, 28], maxZoom: 16 }); } } catch {}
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
    const by = groupByDay(allRows()).map(g => ({ ...g, km: kmOf(g), at: Date.parse(g.date + "T12:00:00+05:45") }));
    window.MeroPeriod?.mount($("#rcPeriod"), {
      id: "steps", title: "पाइलाको सारांश", compact: true, auto: true, metric: "हिँडेको दूरी", fmt: v => fmtKm(v), short: v => fmtKm(v),
      compute: b => {
        const ds = by.filter(g => g.at >= b.start && g.at <= b.end), xs = ds.flatMap(g => g.list), alts = xs.map(r => r.altitudeM).filter(Number.isFinite);
        const places = new Set(xs.map(nameOf).filter(n => n && n !== "GPS स्थान")).size, hi = Math.round(Math.max(...alts)), up = hi - Math.round(Math.min(...alts));
        return { value: ds.reduce((a, g) => a + g.km, 0), stats: xs.length ? [["रेकर्ड", np(xs.length)], ["सक्रिय दिन", np(ds.length)], ["ठाउँ", np(places)], ...(alts.length ? [["अग्लो", np(hi) + " मि."], ["होचो", np(hi - up) + " मि."], ["उचाइ फरक", np(up) + " मि."]] : [])] : [] };
      }
    });
  }
  const kmOf = g => window.MeroTrips?.metrics?.(g.list)?.dist ?? g.dist, again = () => { openDays.clear(); shut = false; zoomDay = ""; limit = STEP; render(); };   // a new choice starts from its newest day
  function openOnly(d) { openDays = new Set([d]); shut = false; const i = groups.findIndex(g => g.date === d); if (i < 0 && oneMode()) { oneDay = d; return render(); } if (i >= limit) limit = i + 1; drawList(); renderMap(); }
  function drawList() {
    if (!shut && ![...openDays].some(d => groups.some(g => g.date === d)) && groups[0]) openDays = new Set([groups[0].date]);
    const rest = groups.length - limit;
    $("#rcList").innerHTML = groups.length ? groups.slice(0, limit).map(g => dayHTML(g)).join("") + (rest > 0 ? `<button type="button" class="rc-older" data-rc-older data-no-i18n>${T(`अझै पुराना ${np(rest)} दिन`, `${rest} older days`)}</button>` : "") :
      `<div class="rc-empty"><b>${allRows().length ? "यो छनोटमा कुनै रेकर्ड छैन।" : "अहिलेसम्म GPS रेकर्ड छैन।"}</b><span>${allRows().length ? "अर्को मिति वा “सबै” छान्नुहोस्।" : "गृहपृष्ठको “यो ठाउँको विवरण राख्नुहोस्” थिच्दा यहाँ सुरक्षित हुन्छ।"}</span></div>`;
  }
  function render() {
    if (!app()) return;
    const page = shell(); if (!page) return;
    page.querySelectorAll("[data-rcf]").forEach(b => b.classList.toggle("on", !pickDay && !range && b.dataset.rcf === filter));
    const rg = $("#rcRange"); rg.hidden = !range; if (range) rg.innerHTML = `<span>यात्रा: <b>${esc(range.label || "")}</b></span><button type="button" data-rc-range-x aria-label="हटाउनुहोस्">×</button>`;
    $("#rcSelect").textContent = selecting ? "रद्द" : "छान्नुहोस्";
    $("#rcDeleteSel").hidden = !selecting;
    $("#rcDeleteSel").textContent = selected.size ? `छानिएका ${np(selected.size)} मेटाउनुहोस्` : "छानिएका मेटाउनुहोस्";
    const rows = filtered(), alts = rows.map(r => r.altitudeM).filter(Number.isFinite), lo = Math.round(Math.min(...alts)), hi = Math.round(Math.max(...alts)); groups = groupByDay(rows);
    $("#rcStats").textContent = rows.length ? [T(`${np(groups.length)} दिन`, `${groups.length} ${groups.length === 1 ? "day" : "days"}`), T(`${np(rows.length)} रेकर्ड`, `${rows.length} records`), alts.length ? T("उचाइ ", "height ") + (hi - lo < 5 ? N(hi) : N(lo) + "–" + N(hi)) + T(" मि.", " m") : ""].filter(Boolean).join(" · ") : "";
    drawOne(); drawFilm(rows); drawList();
    renderSaved();
    renderMap();
    periodCard(); window.MeroPaila?.card(); fitOverview(); window.MeroThau.soon(1500);
    // जिल्लाको अनुमान गलत आउने भएकाले देखाइँदैन र खोजिँदैन
  }

  function dayHTML(g) {
    const first = g.list[0], wd = WEEK[new Date(Date.parse(g.date + "T12:00:00+05:45")).getUTCDay()], on = openDays.has(g.date), today = npt(Date.now()).date, ago = Math.round((Date.parse(today) - Date.parse(g.date)) / DAY);
    const names = [...new Set(g.asc.map(nameOf).filter(n => n && n !== "GPS स्थान").map(n => n.split(",")[0].trim()))], k = kmOf(g), trip = (app().state.trips || []).find(t => first.timestamp >= t.start && first.timestamp <= (t.end || Date.now()));
    const facts = [names.length > 2 ? esc(names[0]) + T(` र अरू ${np(names.length - 1)} ठाउँ`, ` and ${names.length - 1} more`) : esc(names.join(" → ")) || T(`${np(g.list.length)} रेकर्ड`, `${g.list.length} records`)].filter(Boolean).join(" · ");
    const temps = g.asc.map(r => parseFloat(String(r.context?.weatherTemp || "").replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)))).filter(Number.isFinite), t0 = Math.round(Math.min(...temps)), t1 = Math.round(Math.max(...temps));
    return `<section class="rc-day${on ? " is-open" : ""}"><button type="button" class="rc-day-head" data-rc-day="${g.date}" aria-expanded="${on}">
        <span class="rc-dh"><b>${ago === 0 ? "आज · " : ago === 1 ? "हिजो · " : ""}${esc(String(first.context?.bsDate || bsOf(first.timestamp)).replace(/\s*[०-९]{4}\s*$/, ""))} <small>${wd}</small></b><span class="rc-dw" data-no-i18n>${trip ? `<i class="rc-trip-tag">${esc(trip.name)}</i> ` : ""}${facts}</span></span>
        <span class="rc-dk" data-no-i18n>${k >= .05 ? kmText(k) : ""}<small>${T(`${np(g.list.length)} रेकर्ड`, `${g.list.length} records`)}</small></span><i class="rc-chev" aria-hidden="true"></i></button>
      ${on ? `<div class="rc-day-body">${window.MeroPaila ? MeroPaila.timeline(g) : ""}${spark(g.asc)}<p class="rc-day-sum" data-no-i18n>${window.MeroPaila && en() ? "" : esc(clock(g.asc[0].timestamp) + (g.asc.length > 1 ? " – " + clock(g.asc[g.asc.length - 1].timestamp) : ""))}${temps.length ? `${en() ? "" : " · "}${T("तापक्रम ", "Temperature ")}${N(t0)}${t1 > t0 ? "–" + N(t1) : ""}°C` : ""}</p><details class="rc-all"${selecting || query || !window.MeroPaila ? " open" : ""}><summary data-no-i18n>${T("सबै रेकर्ड", "All records")} (${N(g.list.length)})</summary>${g.list.map(r => itemHTML(r)).join("")}</details></div>` : ""}</section>`;
  }
  const kmText = d => d < 1 ? N(Math.round(d * 1000)) + T(" मि.", " m") : N(d.toFixed(d < 100 ? 1 : 0)) + T(" कि.मि.", " km");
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
    return `<div class="rc-curve" ><small>उचाइ ${np(Math.round(lo))}–${np(Math.round(hi))} मि. · ↕ ${np(Math.round(hi - lo))} मि. · सबैभन्दा माथि ${clock(pts[ti].timestamp)}</small>
      <svg viewBox="0 0 ${W} ${H}" aria-label="उचाइको ग्राफ ${np(Math.round(lo))}–${np(Math.round(hi))} मि.">${fadeDefs(id, W)}
      <line x1="0" x2="${W}" y1="${H - 4}" y2="${H - 4}" class="rc-cv-base"/>
      <path d="${d}L${L[0].toFixed(1)},${H - 4}L${P[0][0].toFixed(1)},${H - 4}Z" fill="url(#${id}a)"/>
      <path d="${d}" fill="none" stroke="url(#${id})" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${P[0][0].toFixed(1)}" cy="${P[0][1].toFixed(1)}" r="3.4" class="rc-cv-end"/><circle cx="${L[0].toFixed(1)}" cy="${L[1].toFixed(1)}" r="3.4" class="rc-cv-end"/>
      <circle cx="${top[0].toFixed(1)}" cy="${top[1].toFixed(1)}" r="4.6" class="rc-cv-top"/></svg></div>`;
  }
  function itemHTML(r) {
    const c = r.context || {};
    const meta = [Number.isFinite(r.altitudeM) ? "उचाइ " + np(Math.round(r.altitudeM)) + " मि." : "", Number.isFinite(r.accuracyM) ? "±" + np(Math.round(r.accuracyM)) + " मि." : "", c.weatherTemp && c.weatherCondition ? c.weatherTemp + " · " + c.weatherCondition : c.weatherTemp || ""].filter(Boolean).join(" · ");
    return `<article class="rc-item${selected.has(r.id) ? " is-sel" : ""}" data-rc="${esc(r.id)}">
      ${selecting ? `<button type="button" class="rc-pick" data-rc-pick="${esc(r.id)}" aria-label="छान्नुहोस्">${selected.has(r.id) ? "✓" : ""}</button>` : `<span class="rc-time">${clock(r.timestamp)}</span>`}
      <div class="rc-body">
        ${selecting ? `<b>${esc(nameOf(r))}</b>` : window.MeroThau.tag(r)}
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
    $("#rcSavedList").innerHTML = list.length ? list.map(p => `<div class="rc-saved-row"><span><b>${window.MeroThau.icon(p.k || window.MeroThau.kindOf(p.name))}${esc(p.name)}</b><small>${p.lat.toFixed(4)}, ${p.lon.toFixed(4)} · ${np(allRows().filter(r => km(p, r) * 1000 <= (p.radius || 150)).length)} रेकर्ड</small></span><button type="button" class="small-btn rc-danger" data-rc-unsave="${esc(p.id)}">हटाउनुहोस्</button></div>`).join("") : `<p class="rc-hint">अझै कुनै ठाउँ सुरक्षित छैन।</p>`;
    $("#rcSavedList").querySelectorAll("[data-rc-unsave]").forEach(b => b.onclick = () => {
      const s = app().state; s.settings.savedPlaces = savedPlaces().filter(p => p.id !== b.dataset.rcUnsave); app().persist(); render();
    });
  }

  /* पाइला: every record of the chosen time as a dot, joined one after another; ‹ › walks from record to record. यात्रा: only the way of that trip. */
  function mapView() {
    const trips = (app().state.trips || []).slice().sort((a, b) => b.start - a.start), day = t => { const d = (bsOf(t) || "").split(" "); return d.slice(0, 2).join(" "); };
    if ($("#page-records").dataset.tab === "trips") {
      const way = t => allRows().filter(r => r.timestamp >= t.start && r.timestamp <= (t.end || Date.now())).reverse(); let i = trips.findIndex(t => t.id === tripAt);
      if (i < 0) i = trips.some(t => !t.end) ? trips.findIndex(t => !t.end) : Math.max(0, trips.findIndex(t => way(t).length));   // the running trip, else the newest that has a way
      const t = trips[i]; if (!t) return { lines: [], dots: [] };
      const l = way(t), k = window.MeroTrips?.metrics?.(l)?.dist || 0;
      return { lines: [l], dots: l, title: t.name, sub: [day(t.start), k >= .05 ? kmText(k) : ""], prev: trips[i + 1]?.id, next: trips[i - 1]?.id };
    }
    const asc = l => l.flatMap(g => g.asc);
    const all = asc(groups.slice().reverse()); return { lines: [all], dots: all, bold: groups.filter(g => openDays.has(g.date)).map(g => g.asc), steps: true };
  }
  const inEn = s => window.MeroLang?.t && en() ? String(s).split(" ").map(w => window.MeroLang.t(w) || w).join(" ").replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)) : s;
  function drawNav(v) {
    let { title, sub = [], prev, next } = v; const n = v.dots.length;
    if (v.steps) {
      const i = v.dots.findIndex(r => r.id === picked), r = v.dots[i];
      if (r) { title = `${N(i + 1)} / ${N(n)}`; sub = [bsOf(r.timestamp).split(" ").slice(0, 2).join(" "), clock(r.timestamp)]; prev = v.dots[i - 1]?.id; next = v.dots[i + 1]?.id; }
      else { title = n ? T(`${np(n)} रेकर्ड`, `${n} records`) : ""; sub = [range?.label || T(`${np(groups.length)} दिन`, `${groups.length} ${groups.length === 1 ? "day" : "days"}`)]; prev = v.dots[n - 1]?.id; next = v.dots[0]?.id; }   // ‹ from the latest back, › from the first on
    }
    const L1 = v.steps ? T("अघिल्लो रेकर्ड", "Earlier record") : T("अघिल्लो यात्रा", "Earlier trip"), L2 = v.steps ? T("पछिल्लो रेकर्ड", "Later record") : T("पछिल्लो यात्रा", "Later trip");
    $("#rcNav").innerHTML = title ? `<button type="button" data-rcnav="${esc(prev || "")}"${prev ? "" : " disabled"} aria-label="${L1}">‹</button><p><b>${esc(title)}</b> ${esc(sub.filter(Boolean).map(inEn).join(" · "))}</p><button type="button" data-rcnav="${esc(next || "")}"${next ? "" : " disabled"} aria-label="${L2}">›</button>` : "";
  }
  function renderMap() {
    const v = view = mapView(), trips = $("#page-records").dataset.tab === "trips";
    if ($("#page-records").dataset.tab === "nepal") { $("#rcOv").hidden = true; return void window.MeroNepal?.render(); }
    $("#rcOv").hidden = !v.dots.length && trips;   // no way walked yet: no empty map
    drawNav(v);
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
    const pts = v.dots.map(r => [r.latitude, r.longitude]), last = v.lines.length ? v.dots[v.dots.length - 1] : null;
    const many = v.dots.length > MANY; crowd = null;
    if (many) way(v); else v.lines.forEach(l => { if (l.length < 2) return; const c = l.map(r => [r.latitude, r.longitude]); L.polyline(c, { color: "#fff", weight: 7, opacity: .9 }).addTo(layer); L.polyline(c, { color: "#111", weight: v.steps ? 2.2 : 3.4, opacity: v.steps ? .75 : 1 }).addTo(layer); });
    // the days on the page once more along the roads, as soon as there was internet to ask; until then the straight line stands
    const roads = v.steps && !many && window.MeroGps ? groups.slice(0, 21).map(g => [g, window.MeroGps.way(g, () => { clearTimeout(renderMap.t); renderMap.t = setTimeout(() => { if ($("#page-records.active") && !picked) renderMap(); }, 900); })]).filter(x => x[1]) : [], laid = new Set(roads.map(x => x[0].date));
    if (laid.size && groups.every(g => laid.has(g.date) || g.asc.length < 2)) layer.clearLayers();      // every day has its road: the straight lines go
    roads.forEach(([, c]) => { L.polyline(c, { color: "#fff", weight: 8, opacity: .85, interactive: false }).addTo(layer); L.polyline(c, { className: "rc-road", color: getComputedStyle(document.body).getPropertyValue("--theme-accent").trim() || "#2e7d32", weight: 4, opacity: .95, interactive: false }).addTo(layer); });
    (v.bold || []).forEach(l => l.length > 1 && !laid.has(groups.find(g => g.asc === l)?.date) && L.polyline(l.map(r => [r.latitude, r.longitude]), { color: "#111", weight: 5, opacity: 1 }).addTo(layer));   // the day open in the list
    glow = null; if (last) halo([last.latitude, last.longitude]).addTo(layer);   // where the way ended
    if (many) crowd = v.dots; else v.dots.forEach(r => {   // black way, the same red dot at every record
      const m = dot([r.latitude, r.longitude]).addTo(layer);
      m._rcId = r.id; markers.set(r.id, m);
      m.on("click", () => pickRow(r.id));
    });
    const near = zoomDay && groups.find(g => g.date === zoomDay)?.asc.map(r => [r.latitude, r.longitude]); fitTo = near?.length ? near : pts;
    if (pts.length) map.fitBounds(fitTo, { padding: [28, 28], maxZoom: 16 }); else map.setView([28.3, 84.1], 6);
    if (many) people();
    if (picked && markers.has(picked)) pickRow(picked, true); else pickRow(null);
    setTimeout(() => map.invalidateSize(), 60);
    note.textContent = "";
  }

  /* A map cannot carry ten thousand touchable dots. Past MANY the whole way is one drawing, and of dots that would lie on each other
     only one is drawn; coming nearer or moving the map brings out the others. */
  const MANY = 700; let crowd = null, crowdLayer = null;
  function way(v) {
    if (!map.getPane("rcway")) { const p = map.createPane("rcway"); p.style.zIndex = 390; p.style.pointerEvents = "none"; map._rcWay = L.canvas({ pane: "rcway", padding: .3 }); map.on("moveend", people); }
    const c = v.lines.filter(l => l.length > 1).map(l => l.map(r => [r.latitude, r.longitude])), o = { renderer: map._rcWay, pane: "rcway", interactive: false, smoothFactor: 2.5 };
    L.polyline(c, { ...o, color: "#fff", weight: 5, opacity: .8 }).addTo(layer); L.polyline(c, { ...o, color: "#111", weight: 1.8, opacity: .7 }).addTo(layer);
  }
  function people() {
    if (!crowd || !map) return; if (!crowdLayer || !layer.hasLayer(crowdLayer)) crowdLayer = L.layerGroup().addTo(layer); crowdLayer.clearLayers(); markers.clear();
    const b = map.getBounds().pad(.15), S = b.getSouth(), N0 = b.getNorth(), W = b.getWest(), E = b.getEast(), z = 256 * 2 ** map.getZoom() / 360, k = Math.cos(map.getCenter().lat * Math.PI / 180) || 1, inn = crowd.filter(r => r.latitude > S && r.latitude < N0 && r.longitude > W && r.longitude < E);
    let cell = 9, keep; do { keep = new Map(); for (const r of inn) keep.set(Math.floor(r.longitude * z / cell) + "," + Math.floor(r.latitude * z / k / cell), r); cell *= 1.5; } while (keep.size > MANY);
    const put = r => { const m = dot([r.latitude, r.longitude]).addTo(crowdLayer); m._rcId = r.id; markers.set(r.id, m); m.on("click", () => pickRow(r.id)); }; keep.forEach(put);
    if (picked && !markers.has(picked)) { const r = crowd.find(x => x.id === picked); if (r) put(r); }
  }

  /* one sign for a recorded place, on every map and in every list: a red dot with a white rim, 12 px across (.rc-dot and --gps in theme.css).
     The last or the chosen one keeps its size and only gets a soft ring around it. */
  const DOT = { radius: 5, weight: 2, color: "#fff", fillColor: "#e5202b", fillOpacity: 1, className: "gps-dot" };
  const dot = (ll, more) => L.circleMarker(ll, { ...DOT, ...more }), halo = (ll, strong) => L.circleMarker(ll, { radius: strong ? 13 : 10, stroke: !!strong, weight: 2, color: "#e5202b", fillColor: "#e5202b", fillOpacity: .24, interactive: false, className: "gps-halo" });

  /* the tapped map dot's details appear right under the map, and the dot stays highlighted */
  const markers = new Map(); let glow = null, picked = null, view = null, fitTo = [];
  function pickRow(id, quiet) {
    const box = $("#rcPicked"); if (!box) return;
    glow?.remove(); glow = null;
    document.querySelectorAll("#rcList .rc-item.is-picked").forEach(x => x.classList.remove("is-picked"));
    const r = id && app().state.locationHistory.find(h => h.id === id);
    if (!r) { picked = null; box.hidden = true; box.innerHTML = ""; if (view) drawNav(view); return; }
    picked = id;
    const card = document.querySelector("#page-records .rc-map-card"); if (card && card.nextElementSibling !== box) card.after(box);
    if (crowd && map && !markers.has(id)) { map.panTo([r.latitude, r.longitude], { animate: false }); people(); }
    if (view) drawNav(view); const m = markers.get(id); if (m && !quiet && map && !map.getBounds().pad(-.12).contains(m.getLatLng())) map.panTo(m.getLatLng()); if (m && layer) { glow = halo(m.getLatLng(), true).addTo(layer); m.bringToFront(); }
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
    const day = e.target.closest("[data-rc-day]"), more = e.target.closest("[data-rc-older]");
    if (more) { limit += 14; return drawList(); }
    if (day) {
      const d = day.dataset.rcDay, y = day.getBoundingClientRect().top;
      if (openDays.has(d)) { openDays.delete(d); shut = !openDays.size; } else { if (!selecting) openDays.clear(); openDays.add(d); shut = false; }
      zoomDay = openDays.has(d) ? d : ""; drawList(); renderMap(); const h = document.querySelector(`#rcList [data-rc-day="${d}"]`); if (h) { scrollBy(0, h.getBoundingClientRect().top - y); h.focus({ preventScroll: true }); } return;   // the tapped line stays under the finger
    }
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
    const ctx = Object.assign({}, r.context || {}, { place: nameOf(r), latitude: r.latitude, longitude: r.longitude, altitudeM: r.altitudeM ?? r.context?.altitudeM, accuracyM: r.accuracyM ?? r.context?.accuracyM });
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
    d.querySelector("[data-del]").onclick = async () => {
      if (!await MeroAsk.yes("यो रेकर्ड मेटाउने?")) return;
      const s = app().state; s.locationHistory = s.locationHistory.filter(h => h.id !== id); app().persist(); d.close(); toast("रेकर्ड मेटाइयो।"); render();
    };
    d.querySelector("form").onsubmit = e => {
      e.preventDefault();
      r.label = d.querySelector("#rcEName").value.trim(); r.note = d.querySelector("#rcENote").value.trim();
      const box = d.querySelector("#rcESave");
      if (box.checked && !box.disabled) {
        if (!r.label) { toast("ठाउँ सुरक्षित गर्न नाम लेख्नुहोस्।"); return; }
        savedPlaces().push({ id: "p" + Date.now().toString(36), name: r.label, k: window.MeroThau.kindOf(r.label), lat: r.latitude, lon: r.longitude, radius: 150 });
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
  window.MeroRecords = { dot, halo, full: id => openFull(id), nameOf, km, render: () => render(), tripMoved: () => { tripAt = null; if (map) render(); }, setRange: (start, end, label) => { range = { start, end, label }; pickDay = ""; again(); document.getElementById("locationMap")?.scrollIntoView({ behavior: "smooth", block: "start" }); } };
})();
