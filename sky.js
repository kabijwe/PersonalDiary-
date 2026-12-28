/* Mero Diary · आकाश — live solar system (heliocentric) and Nepali rashi/nakshatra chakra (geocentric, Lahiri).
   Heliocentric positions: JPL approximate Keplerian elements (Standish, valid 1800–2050), precessed to the ecliptic of date.
   Jupiter and Saturn also get their mutual pull (panchang.js). Checked against Swiss Ephemeris (Lahiri), 1950–2045: every body within 3′.
   Geocentric sidereal positions: the panchang engine (KabijwePanchang.planetaryPositions). */
(function (root) {
  "use strict";
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const norm = x => ((x % 360) + 360) % 360;
  // a(AU), e, I, L, varpi, Omega  — and rates per Julian century
  const EL = {
    "बुध":    [[0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
    "शुक्र":  [[0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255], [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418]],
    "पृथ्वी": [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0]],
    "मङ्गल":  [[1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
    "बृहस्पति": [[5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
    "शनि":    [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
    "अरुण": [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
    "वरुण": [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.01262724]],
    "प्लुटो": [[39.48168677, 0.24880766, 17.14175, 238.92881, 224.06616, 110.30347], [0, 0, 0, 145.20780515, 0, 0]]
  };
  const PERIOD = { "बुध": 87.97, "शुक्र": 224.70, "पृथ्वी": 365.26, "मङ्गल": 686.98, "बृहस्पति": 4332.6, "शनि": 10759, "अरुण": 30687, "वरुण": 60190, "प्लुटो": 90560 };

  function helio(name, ms) {
    const T = (ms / 864e5 + 2440587.5 - 2451545) / 36525;
    const [b, r] = EL[name], v = b.map((x, i) => x + r[i] * T);
    const [a, e, I, L, wb, O] = v;
    const w = wb - O; let M = norm(L - wb); if (M > 180) M -= 360;
    let E = M * D2R + e * Math.sin(M * D2R);
    for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M * D2R) / (1 - e * Math.cos(E));
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const cw = Math.cos(w * D2R), sw = Math.sin(w * D2R), cO = Math.cos(O * D2R), sO = Math.sin(O * D2R), cI = Math.cos(I * D2R), sI = Math.sin(I * D2R);
    const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
    const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
    const z = (sw * sI) * xp + (cw * sI) * yp;
    // rotate J2000 ecliptic → ecliptic of date (precession), so the Lahiri ayanamsa applies correctly
    const pr = (5029.0966 / 3600 * T + (root.KabijwePanchang?._internals.pull?.(name, T) || 0)) * D2R, cp = Math.cos(pr), sp = Math.sin(pr), X = x * cp - y * sp, Y = x * sp + y * cp;
    return { x: X, y: Y, z, r: Math.hypot(x, y, z), lon: norm(Math.atan2(Y, X) * R2D), a };
  }
  function solarSystem(ms) {
    const out = {};
    for (const n of Object.keys(EL)) out[n] = helio(n, ms);
    const E = out["पृथ्वी"];
    for (const n of Object.keys(out)) {             // distance from Earth (AU) and geocentric tropical longitude
      const p = out[n]; const dx = p.x - E.x, dy = p.y - E.y, dz = p.z - E.z;
      p.fromEarth = n === "पृथ्वी" ? 0 : Math.hypot(dx, dy, dz);
      p.geoLonTropical = norm(Math.atan2(dy, dx) * R2D);
    }
    return out;
  }
  // Ascendant (लग्न), tropical, then sidereal via the engine's ayanamsa
  function ascendant(ms, lat, lon) {
    const jd = ms / 864e5 + 2440587.5, T = (jd - 2451545) / 36525;
    const gmst = norm(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T);
    const lst = norm(gmst + lon) * D2R, eps = (23.4392911 - 0.0130042 * T) * D2R, phi = lat * D2R;
    const asc = norm(Math.atan2(Math.cos(lst), -(Math.sin(lst) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) * R2D);
    return asc;
  }
  root.MeroSolar = { helio, solarSystem, ascendant, PERIOD };
  if (typeof module !== "undefined") module.exports = root.MeroSolar;
})(typeof window !== "undefined" ? window : globalThis);

/* ---------- आकाश page UI ---------- */
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  const P = window.KabijwePanchang, S = window.MeroSolar;
  const $ = s => document.querySelector(s);
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const RASHI = ["मेष","वृष","मिथुन","कर्कट","सिंह","कन्या","तुला","वृश्चिक","धनु","मकर","कुम्भ","मीन"];
  const NAK = ["अश्विनी","भरणी","कृत्तिका","रोहिणी","मृगशिरा","आर्द्रा","पुनर्वसु","पुष्य","आश्लेषा","मघा","पूर्वाफाल्गुनी","उत्तराफाल्गुनी","हस्त","चित्रा","स्वाती","विशाखा","अनुराधा","ज्येष्ठा","मूल","पूर्वाषाढा","उत्तराषाढा","श्रवण","धनिष्ठा","शतभिषा","पूर्वभाद्रपद","उत्तरभाद्रपद","रेवती"];
  const SHORT = { "अरुण": "अ", "वरुण": "व", "प्लुटो": "प्लु", "सूर्य": "सू", "चन्द्र": "चं", "मङ्गल": "मं", "बुध": "बु", "बृहस्पति": "गु", "शुक्र": "शु", "शनि": "श", "राहु": "रा", "केतु": "के" };
  const COLOR = { "अरुण": "#7fd3e0", "वरुण": "#3f6fd8", "प्लुटो": "#b59a84", "सूर्य": "#ffb300", "चन्द्र": "#cfd8dc", "बुध": "#9e9e9e", "शुक्र": "#f5d6a0", "पृथ्वी": "#42a5f5", "मङ्गल": "#e53935", "बृहस्पति": "#d7a86e", "शनि": "#e8cf8a", "अरुण": "#80deea", "वरुण": "#5c6bc0", "राहु": "#7e57c2", "केतु": "#8d6e63" };
  const V = window.MeroSolarView;
  let tab = "solar", view = "sun", solarView = null, pick = "पृथ्वी", lastTable = 0, lastEvents = 0, d3 = null, flat = false, big = null;

  const loc = () => { try { const f = JSON.parse(localStorage.getItem("kabijwe.location.fix") || "null"); if (f && isFinite(f.lat)) return [f.lat, f.lon]; } catch {} return [27.7172, 85.324]; };
  const ayan = ms => P._internals.lahiriAyanamsa(ms / 864e5 + 2440587.5 + 69 / 86400);
  const n1 = x => np(x.toFixed(x < 10 ? 2 : 1));
  const dms = d => { const a = Math.floor(d), m = Math.floor((d - a) * 60); return np(a) + "° " + np(String(m).padStart(2, "0")) + "′"; };
  const nakOf = lon => { const i = Math.floor(lon / (360 / 27)); return { name: NAK[i % 27], pada: Math.floor((lon % (360 / 27)) / (360 / 108)) + 1 }; };
  function fmtTime(ms) {
    const p = P.nptDateParts(ms), bs = P.bsEstimate(ms, 12);
    return `${np(bs.day)} ${bs.monthName} ${np(bs.year)} · ${np(p.hh % 12 || 12)}:${np(String(p.mm).padStart(2, "0"))} ${p.hh < 12 ? "बिहान" : p.hh < 17 ? "दिउँसो" : "साँझ/राति"}`;
  }

  const ICON = {
    dd: '<svg viewBox="0 0 24 24"><path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/></svg>', d: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
    now: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    u: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>', uu: '<svg viewBox="0 0 24 24"><path d="M13 17l5-5-5-5M6 17l5-5-5-5"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>', tilt: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="9" ry="3.6"/><path d="M12 3v6M12 15v6"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>', pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>'
  };
  // the parts of the page, one at a time ("all" shows everything under one another)
  const MENU = [["now", "अहिले", '<circle cx="12" cy="12" r="9"/><path d="M12 6.500l2.300 5.500L12 17.500 9.700 12z"/>'], ["rashi", "राशि", '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><path d="M12 3.500V8M12 16v4.500M3.500 12H8M16 12h4.500"/>'], ["sky", "आकाश", '<circle cx="12" cy="12" r="3.500"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-24 12 12)"/>'], ["graha", "ग्रह", '<circle cx="12" cy="12" r="5"/><path d="M4 16c4 1.500 14-3.500 16-8"/>'], ["night", "आजको रात", '<path d="M19.500 14.500A8 8 0 1 1 10 4.200a6.500 6.500 0 0 0 9.500 10.300Z"/>']];
  let part = localStorage.getItem("mero.sky.menu") === "all" ? "all" : "now";
  document.addEventListener("mero:enter", e => { if (e.detail === "sky") { menu("now"); $('[data-skytab="solar"]')?.click(); } });
  function menu(k) { const page = $("#page-sky"); if (!page) return; if (k && part !== "all") { part = k; } page.dataset.part = part; page.querySelectorAll("[data-sm]").forEach(b => b.setAttribute("aria-current", b.dataset.sm === part)); if (part === "sky") requestAnimationFrame(() => layout()); if ($("#skyNowBox") && page.classList.contains("active") && part === "now") window.MeroSkyNow?.show($("#skyNowBox")); else window.MeroSkyNow?.hide(); if (part === "night") try { events(); } catch (e) { console.warn("sky", e); } }
  function shell() {
    const page = $("#page-sky"); if (!page || page.dataset.ready) return page;
    page.dataset.ready = "1";
    page.innerHTML = `<div class="page-heading"><div><h1>आकाश</h1></div></div>
      <nav class="sky-menu" aria-label="आकाशका भाग">${MENU.map(m => `<button type="button" data-sm="${m[0]}"><svg viewBox="0 0 24 24" aria-hidden="true">${m[2]}</svg>${m[1]}</button>`).join("")}</nav>
      <div class="sky-card sn" data-part="now" id="skyNowBox" data-no-i18n></div>
      <div class="sky-card" data-part="rashi" id="rashiCard"></div>
      <div class="sky-card" data-part="sky" id="skyMain">
        <button type="button" class="sky-ar-open" id="skyAROpen"><span class="orb"></span><span><b>3D आकाश दृश्य</b><small>फोन आकाशतिर फर्काउनुहोस् — GPS र गाइरोले ग्रह खोज्छ</small></span><span class="go">खोल्नुहोस्</span></button>
        <div class="sky-tabs sky-tabs3"><button type="button" data-skytab="solar" class="on">सौर्यमण्डल</button><button type="button" data-skytab="chakra">राशि चक्र</button><button type="button" data-skytab="birth">जन्म कुण्डली</button></div>
        <div id="skyBox"><div class="s2-clock"><div><div class="t" id="skyClock"></div><div class="d" id="skyTime"></div></div><span class="s2-badge" id="skyBadge"><i></i><span></span></span></div>
        <div class="s2-view" id="skyView"><button type="button" class="sun on" data-skyview="sun"><i></i>सूर्य केन्द्र</button><button type="button" class="earth" data-skyview="earth"><i></i>पृथ्वी केन्द्र</button></div>
        <div class="sky-stage s3" id="sky3d" hidden><canvas class="gl"></canvas><canvas class="tx" role="img" aria-label="ग्रहहरूको 3D दृश्य"></canvas>
          <div class="s3-top"><button type="button" id="s3Flat" aria-label="2D नक्सा">2D</button><button type="button" id="s3Full" aria-label="ठुलो पर्दा">${ICON.full}</button></div>
          <div class="s3-side"><button type="button" id="s3In" aria-label="ठुलो">+</button><button type="button" id="s3Out" aria-label="सानो">−</button><button type="button" id="s3Tilt" aria-label="माथिबाट वा छेउबाट">${ICON.tilt}</button></div>
          <button type="button" class="s3-near" id="s3Near">नजिक जानुहोस्</button></div>
        <div class="sky-stage s2" id="skyFlat"><svg id="skySvg" viewBox="-180 -180 360 360" role="img" aria-label="ग्रहहरूको स्थिति"></svg><button type="button" class="s3-back" id="s3Back" hidden>3D</button></div>
        <div class="gr-row s3-chips" id="skyChips" aria-label="ग्रह छान्नुहोस्"></div>
        <div class="s2-info" id="skyInfo"></div>
        <div class="s2-live" id="skyLive">
          <div class="s2-scrub"><input type="range" id="skyScrub" min="-72" max="72" step="1" value="0" aria-label="समय (घण्टा)"><div class="ticks"><span>−३ दिन</span><span>अहिले</span><span>+३ दिन</span></div></div>
          <div class="s2-ctrl">
            <button type="button" data-skyjump="-86400000">${ICON.dd}−१ दिन</button><button type="button" data-skyjump="-3600000">${ICON.d}−१ घण्टा</button>
            <button type="button" id="skyNow" class="on">${ICON.now}अहिले</button>
            <button type="button" data-skyjump="3600000">${ICON.u}+१ घण्टा</button><button type="button" data-skyjump="86400000">${ICON.uu}+१ दिन</button>
          </div>
          <div class="s2-play"><button type="button" class="pp" id="skyPlay"></button>
            <div class="s2-speed"><button type="button" data-skyspeed="3600000" class="on">घण्टा/से</button><button type="button" data-skyspeed="86400000">दिन/से</button><button type="button" data-skyspeed="604800000">हप्ता/से</button><button type="button" data-skyspeed="2592000000">महिना/से</button><button type="button" data-skyspeed="31557600000">वर्ष/से</button></div>
          </div>
          <label class="s3-date">मिति र समय छान्नुहोस्<input type="datetime-local" id="skyDate" min="1900-01-01T00:00" max="2050-01-01T00:00"></label>
        </div></div>
        <p class="sky-note" id="skyNote"></p>
      </div>
      <div class="sky-card" data-part="graha" id="grahaCard" data-no-i18n></div>
      <div class="sky-card" data-part="graha" id="grahaDay" data-no-i18n></div>
      <div class="sky-card" data-part="night"><h3>चन्द्रमाका कला (आउँदा ३० दिन)</h3><div id="skyMoon" class="sky-moon"></div></div>
      <div class="sky-card" data-part="night"><h3>आजको रात</h3><div id="skyTonight" class="sky-events"></div></div>
      <div class="sky-card" data-part="night"><h3>आउँदा घटना</h3><div id="skyUpcoming" class="sky-events"></div><p class="sky-note">ग्रहणको सही समय यहाँ हिसाब गरिँदैन; पूर्णिमा/औँसीमा ग्रहण पर्न सक्छ, आधिकारिक पात्रो हेर्नुहोस्।</p></div>
      <div class="sky-card" data-part="graha"><h3>ग्रह स्थिति (निरयन, लाहिरी)</h3><div class="sky-table-wrap"><table class="sky-table" id="skyTable"></table></div></div>`;
    page.querySelector(".sky-menu").onclick = e => { const b = e.target.closest("[data-sm]"); if (b) { menu(b.dataset.sm); window.scrollTo(0, 0); } };
    page.querySelectorAll("[data-skytab]").forEach(b => b.onclick = () => { tab = b.dataset.skytab; page.querySelectorAll("[data-skytab]").forEach(x => x.classList.toggle("on", x === b)); solarView = null; layout(); });
    page.querySelectorAll("[data-skyview]").forEach(b => b.onclick = () => { view = b.dataset.skyview; page.querySelectorAll("[data-skyview]").forEach(x => x.classList.toggle("on", x === b)); solarView = null; d3?.setView(view); chips(); near(); clk.refresh(); });
    page.querySelectorAll("[data-skyjump]").forEach(b => b.onclick = () => clk.jump(+b.dataset.skyjump));
    page.querySelectorAll("[data-skyspeed]").forEach(b => b.onclick = () => { page.querySelectorAll("[data-skyspeed]").forEach(x => x.classList.toggle("on", x === b)); clk.play(+b.dataset.skyspeed); });
    $("#skyNow").onclick = () => clk.now();
    $("#skyAROpen").onclick = () => window.MeroSkyARView ? window.MeroSkyARView.open() : null;
    $("#skyPlay").onclick = () => clk.mode === "play" ? clk.pause() : clk.play();
    $("#skyScrub").oninput = e => clk.goto(Date.now() + e.target.value * 3600e3);
    if (!flat && window.MeroSky3D) try { $("#sky3d").hidden = false; d3 = window.MeroSky3D.create($("#sky3d"), { S, P, ayan, onPick: n => choose(n), onLost: () => { d3 = null; closeBig(); layout(); } }); } catch (e) { console.warn(e); d3 = null; }
    if (d3) { d3.mine = window.MeroGraha?.myRashi(); $("#s3Back").hidden = false; } else flat = true;
    $("#s3Flat").onclick = () => { flat = true; layout(); }; $("#s3Back").onclick = () => { flat = false; layout(); };
    $("#s3In").onclick = () => d3.zoom(.75); $("#s3Out").onclick = () => d3.zoom(1.34); $("#s3Tilt").onclick = () => d3.tilt();
    $("#s3Near").onclick = () => { d3.go(d3.focus ? null : pick); near(); }; $("#s3Full").onclick = () => big?.open ? closeBig() : openBig();
    $("#skyDate").onchange = e => { const t = Date.parse(e.target.value + ":00+05:45"); if (Number.isFinite(t)) clk.goto(t); };
    menu(); return page;
  }

  /* ── the 3D drawing: chips, near / whole, full screen ── */
  const ctr = () => view === "sun" ? "सूर्य" : "पृथ्वी";
  function near() { if (d3) $("#s3Near").textContent = d3.focus ? "सबै हेर्नुहोस्" : pick + " नजिकबाट"; }
  function chips() {
    const row = $("#skyChips"), names = d3 ? d3.names : [], key = names.join() + pick; if (row.dataset.k === key) return; row.dataset.k = key;
    row.innerHTML = names.map(n => `<button type="button" data-n="${n}" aria-pressed="${n === pick}"><i class="gr-orb" style="--c:${COLOR[n]}"></i>${n}</button>`).join(""); row.querySelectorAll("button").forEach(b => b.onclick = () => choose(b.dataset.n));
    const on = row.querySelector('[aria-pressed="true"]'); if (on) row.scrollLeft = on.offsetLeft - row.clientWidth / 2 + on.offsetWidth / 2;
  }
  function choose(n) { pick = n; d3?.select(n); if (d3?.focus) d3.go(n); solarView?.select(n); chips(); near(); info(clk.sim); window.MeroGraha?.show(n); }
  function openBig() {
    if (!big) { big = document.createElement("dialog"); big.id = "skyBig"; big.setAttribute("aria-label", "3D आकाश"); document.body.append(big); big.addEventListener("close", () => { $("#skyNote").before($("#skyBox")); $("#sky3d").classList.remove("full"); }); }
    big.append($("#skyBox")); $("#sky3d").classList.add("full"); big.showModal(); $("#skyChips").dataset.k = ""; chips();
  }
  function closeBig() { if (big?.open) big.close(); }

  const polar = (r, degSid) => { const a = (180 + degSid) * Math.PI / 180; return [r * Math.cos(a), -r * Math.sin(a)]; };   // मेष on the left, anticlockwise

  // exact geocentric sidereal (Lahiri) position — the number the patro/kundali uses
  function geo(name, ms) {
    const pp = P.planetaryPositions(ms).find(p => p.name === name);
    if (pp) return { lon: pp.longitude, retro: pp.retrograde && name !== "राहु" && name !== "केतु", dist: pp.distanceAU };
    const f = t => { const ss = S.solarSystem(t); return { lon: ((ss[name].geoLonTropical - ayan(t)) % 360 + 360) % 360, dist: ss[name].fromEarth }; };
    const a = f(ms), b = f(ms + 864e5); return { lon: a.lon, dist: a.dist, retro: ((b.lon - a.lon + 540) % 360) - 180 < 0 };
  }
  function info(ms) {
    const col = COLOR[pick] || "#ccc";
    if (pick === "पृथ्वी") { const e = S.solarSystem(ms)["पृथ्वी"]; $("#skyInfo").innerHTML = `<span class="dot" style="background:${col}"></span><span><b>पृथ्वी</b> · सूर्यबाट ${np(e.r.toFixed(3))} AU (${np((e.r * 1496).toFixed(0))} लाख कि.मि.)</span>`; return; }
    const g = geo(pick, ms), k = nakOf(g.lon);
    const d = pick === "चन्द्र" ? "~३.८ लाख कि.मि." : g.dist ? n1(g.dist) + " AU" : pick === "सूर्य" ? n1(S.solarSystem(ms)["पृथ्वी"].r) + " AU" : "";
    $("#skyInfo").innerHTML = `<span class="dot" style="background:${col}"></span><span><b>${pick}</b>${g.retro ? " <em>वक्री</em>" : ""} · ${k.name} (${np(k.pada)})${d ? " · पृथ्वीबाट " + d : ""}</span><span class="deg">${RASHI[Math.floor(g.lon / 30)]} ${dms(g.lon % 30)}</span>`;
  }
  const NOTE3 = {
    sun: "सूर्य केन्द्र: ग्रहहरू साँचो दिशा र साँचो गतिमा सूर्य वरिपरि घुम्छन्। घेराको राशि यहाँ सूर्यबाट देखिने दिशा हो; पात्रोको राशि “पृथ्वी केन्द्र”मा। औँलाले तानेर घुमाउनुहोस्, दुई औँलाले नजिक ल्याउनुहोस्। दूरी र आकार देखिने गरी मिलाइएको छ।",
    earth: "पृथ्वी केन्द्र: पृथ्वीबाट ग्रह जुन राशिमा देखिन्छ (निरयन, लाहिरी), पात्रो र कुण्डलीसँग मिल्ने। छानेको ग्रहको धर्सो अघिपछिका ७ महिनाको बाटो हो; घुम्ती परेको ठाउँ वक्री चाल हो। रातो थोप्लो नेपाल हो।"
  };
  const NOTE = {
    sun: "सूर्य केन्द्र: माथिबाट हेर्दा सूर्य वरिपरि ग्रहहरू (दूरी र आकार मिलाएर देखाइएको)। यहाँ घेराको राशि सूर्यबाट देखिने दिशा हो; पात्रो/कुण्डलीको राशि हेर्न “पृथ्वी केन्द्र” छान्नुहोस्। ग्रहमा थिच्नुहोस्।",
    earth: "पृथ्वी केन्द्र: पृथ्वीबाट ग्रह जुन राशिमा देखिन्छ (निरयन, लाहिरी) — पात्रो र कुण्डलीसँग मिल्ने। घेरामा रङ्गीन धर्सो = ठ्याक्कै अंश। पछाडिको धर्सो = पछिल्ला ३० दिनको बाटो (वक्री हुँदा उल्टो घुम्छ)।"
  };
  function drawSolar(ms) {
    if (d3 && !flat) { if (!d3.names.includes(pick)) pick = view === "sun" ? "पृथ्वी" : "सूर्य"; d3.update(ms); chips(); near(); info(ms); $("#skyNote").textContent = NOTE3[view]; return; }
    if (!solarView || solarView.view !== view) {
      if (view === "earth" && pick === "पृथ्वी") pick = "सूर्य";
      if (view === "sun" && ["चन्द्र", "राहु", "केतु"].includes(pick)) pick = "पृथ्वी";
      solarView = V.create($("#skySvg"), { S, P, ayan, view, onPick: n => { pick = n; solarView.select(n); info(clk.sim); } });
      solarView.select(pick);
    }
    solarView.update(ms); info(ms);
    $("#skyNote").textContent = NOTE[view];
  }

  function drawChakra(ms, w) {
    const pp = P.planetaryPositions(ms), [lat, lon] = w ? [w.lat, w.lon] : loc(), ay = ayan(ms);
    const lagna = (S.ascendant(ms, lat, lon) - ay + 360) % 360;
    let g = `<circle r="172" class="sky-ring"/><circle r="140" class="sky-ring"/><circle r="118" class="sky-ring thin"/><circle r="62" class="sky-ring thin"/>`;
    for (let i = 0; i < 12; i++) {
      const [x1, y1] = polar(172, i * 30), [x2, y2] = polar(118, i * 30), [tx, ty] = polar(156, i * 30 + 15);
      g += `<line x1="${x2.toFixed(1)}" y1="${y2.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" class="sky-div"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" class="sky-rashi">${RASHI[i]}</text>`;
    }
    for (let i = 0; i < 27; i++) {
      const [x1, y1] = polar(140, i * 360 / 27), [x2, y2] = polar(118, i * 360 / 27), [tx, ty] = polar(129, i * 360 / 27 + 360 / 54);
      g += `<line x1="${x2.toFixed(1)}" y1="${y2.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" class="sky-div thin"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" class="sky-nak">${NAK[i].slice(0, 4)}</text>`;
    }
    const [lx, ly] = polar(172, lagna), [lx2, ly2] = polar(62, lagna);
    g += `<line x1="${lx2.toFixed(1)}" y1="${ly2.toFixed(1)}" x2="${lx.toFixed(1)}" y2="${ly.toFixed(1)}" class="sky-lagna"/>`;
    const [lt, lty] = polar(52, lagna); g += `<text x="${lt.toFixed(1)}" y="${lty.toFixed(1)}" class="sky-lagna-t">ल</text>`;
    // planets on two tracks so close ones don't overlap
    const placed = [];
    pp.slice().sort((a, b) => a.longitude - b.longitude).forEach(p => {
      const near = placed.filter(q => Math.abs(((q.lon - p.longitude + 540) % 360) - 180) < 9).length;
      const r = 104 - near * 18; placed.push({ lon: p.longitude });
      const [x, y] = polar(r, p.longitude), [tx, ty] = polar(118, p.longitude);
      g += `<line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="sky-tick"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10" fill="${COLOR[p.name] || "#aaa"}" class="sky-gl"/><text x="${x.toFixed(1)}" y="${(y + 3.6).toFixed(1)}" class="sky-gl-t">${SHORT[p.name] || p.name[0]}</text>${p.retrograde ? `<text x="${(x + 11).toFixed(1)}" y="${(y - 7).toFixed(1)}" class="sky-vak">व</text>` : ""}`;
    });
    g += `<circle r="13" fill="#42a5f5"/><text y="4" class="sky-gl-t">पृ</text>`;
    $("#skySvg").removeAttribute("class"); $("#skySvg").innerHTML = g;
    $("#skyNote").textContent = `बीचमा पृथ्वी। बाहिरी घेरा १२ राशि, भित्री घेरा २७ नक्षत्र। “ल” = यस ठाउँको लग्न (${RASHI[Math.floor(lagna / 30)]} ${dms(lagna % 30)})। “व” = वक्री।`;
  }

  function table(ms, w) {
    const pp = P.planetaryPositions(ms), [lat, lon] = w ? [w.lat, w.lon] : loc(), ay = ayan(ms);
    const lagna = (S.ascendant(ms, lat, lon) - ay + 360) % 360, ss = S.solarSystem(ms);
    const rows = [{ name: "लग्न", longitude: lagna, retrograde: false }].concat(pp);
    $("#skyTable").innerHTML = `<thead><tr><th>ग्रह</th><th>राशि</th><th>अंश</th><th>नक्षत्र (पाद)</th><th>पृथ्वीबाट</th></tr></thead><tbody>` +
      rows.map(p => {
        const k = nakOf(p.longitude), dist = ss[p.name]?.fromEarth;
        return `<tr><td><b class="sky-pn" style="--pc:${COLOR[p.name] || "currentColor"}">${p.name}</b>${p.retrograde ? " <em>वक्री</em>" : ""}</td><td>${RASHI[Math.floor(p.longitude / 30)]}</td><td>${dms(p.longitude % 30)}</td><td>${k.name} (${np(k.pada)})</td><td>${dist ? n1(dist) + " AU" : p.name === "सूर्य" ? n1(ss["पृथ्वी"].r) + " AU" : p.name === "चन्द्र" ? "~३.८ लाख कि.मि." : "—"}</td></tr>`;
      }).join("") + `</tbody>`;
  }

  const DIR = ["उत्तर", "उत्तर-पूर्व", "पूर्व", "दक्षिण-पूर्व", "दक्षिण", "दक्षिण-पश्चिम", "पश्चिम", "उत्तर-पश्चिम"];
  const hmN = ms => { const p = P.nptDateParts(ms), h = p.hh; return (h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "बेलुका" : "राति") + " " + np((h % 12) || 12) + ":" + np(String(p.mm).padStart(2, "0")); };
  function events() {
    const [lat, lon] = loc(), now = Date.now(), out = [];
    try {
      const vis = window.MeroSky.visiblePlanets(now, lat, lon);
      const lines = vis.map(v => v.evening ? `<li><b>${v.name}</b> साँझ ${DIR[Math.round(v.evening.az / 45) % 8]} आकाशमा${v.set ? `, ${hmN(v.set)} सम्म` : ""}</li>` : v.morning ? `<li><b>${v.name}</b> बिहान सूर्योदयअघि ${DIR[Math.round(v.morning.az / 45) % 8]} तिर</li>` : "").filter(Boolean);
      let moon = ""; try { const md = window.MeroSky.moonDay(now, lat, lon); moon = `<li><b>चन्द्रमा</b> ${md.rise ? "उदाउने " + hmN(md.rise) : ""}${md.set ? " · अस्ताउने " + hmN(md.set) : ""}</li>`; } catch {}
      $("#skyTonight").innerHTML = `<ul>${moon}${lines.join("") || "<li>आज साँझ खाली आँखाले देखिने ग्रह छैनन्।</li>"}</ul>`;
    } catch { $("#skyTonight").innerHTML = `<p class="sky-note">हिसाब गर्न सकिएन।</p>`; }
    try {
      const M = window.MeroPatro, DAY = 864e5, p = P.nptDateParts(now), today = Date.UTC(p.y, p.m - 1, p.d);
      for (let i = 0; i < 70 && out.length < 8; i++) {
        const info = M.dayInfo(today + i * DAY), when = i === 0 ? "आज" : i === 1 ? "भोलि" : np(i) + " दिनपछि";
        const label = `${np(info.bs.day)} ${info.bs.monthName}`;
        if (info.tithiNo === 15) out.push(`<li><b>पूर्णिमा</b> ${label} · ${when}</li>`);
        if (info.tithiNo === 30) out.push(`<li><b>औँसी</b> ${label} · ${when}</li>`);
        if (info.bs.day === 1) out.push(`<li><b>${info.items.find(x => /सङ्क्रान्ति/.test(x.name))?.name || "सङ्क्रान्ति"}</b> ${label} · ${when}</li>`);
      }
      $("#skyUpcoming").innerHTML = `<ul>${out.join("")}</ul>`;
      const icon = t => { const k = t <= 15 ? t : 30 - t + 0; const f = t === 30 ? 0 : t <= 15 ? t / 15 : (30 - t) / 15; return f < .07 ? "🌑" : f < .3 ? (t <= 15 ? "🌒" : "🌘") : f < .6 ? (t <= 15 ? "🌓" : "🌗") : f < .93 ? (t <= 15 ? "🌔" : "🌖") : "🌕"; };
      $("#skyMoon").innerHTML = Array.from({ length: 30 }, (_, i) => { const info = M.dayInfo(today + i * DAY); return `<span title="${info.tithi}"><i>${icon(info.tithiNo)}</i><small>${np(info.bs.day)}</small></span>`; }).join("");
    } catch { $("#skyUpcoming").innerHTML = ""; }
  }

  const clockText = (ms, live) => { const p = P.nptDateParts(ms), h = p.hh; return np((h % 12) || 12) + ":" + np(String(p.mm).padStart(2, "0")) + (live ? ":" + np(String(new Date(ms).getSeconds()).padStart(2, "0")) : "") + " " + (h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "बेलुका" : "राति"); };
  function frame(ms, mode) {
    const page = shell(); if (!page || tab === "birth") return;
    const bs = P.bsEstimate(ms, 12), diffH = Math.round((ms - Date.now()) / 3600e3), b = $("#skyBadge");
    $("#skyClock").textContent = clockText(ms, mode === "live");
    $("#skyTime").textContent = `${np(bs.day)} ${bs.monthName} ${np(bs.year)}`;
    b.className = "s2-badge " + (mode === "live" ? "live" : mode === "play" ? "play" : "");
    b.lastChild.textContent = mode === "live" ? "लाइभ" : mode === "play" ? "चलिरहेको" : diffH === 0 ? "अहिले" : (diffH > 0 ? "+" : "−") + np(Math.abs(diffH) < 72 ? Math.abs(diffH) : Math.round(Math.abs(diffH) / 24)) + (Math.abs(diffH) < 72 ? " घण्टा" : " दिन");
    if (document.activeElement !== $("#skyScrub")) $("#skyScrub").value = Math.max(-72, Math.min(72, diffH));
    $("#skyNow").classList.toggle("on", mode === "live");
    if (document.activeElement !== $("#skyDate")) $("#skyDate").value = new Date(ms + 207e5).toISOString().slice(0, 16);
    window.MeroGraha?.tick(ms, mode);
    $("#skyPlay").innerHTML = mode === "play" ? ICON.pause + "रोक्नुहोस्" : ICON.play + "चलाउनुहोस्";
    try {
      tab === "solar" ? drawSolar(ms) : drawChakra(ms);
      const now = performance.now();   // the table is heavy-ish: refresh it a few times a second, not every frame
      if (mode !== "play" && mode !== "tween" || now - lastTable > 400) { table(ms); lastTable = now; }
      if (mode === "live" && now - lastEvents > 60000) { events(); lastEvents = now; }
    } catch (e) { $("#skyNote").textContent = "गणना गर्न सकिएन: " + e.message; }
  }
  const clk = V.clock(frame);
  function layout() {
    const page = shell(); if (!page) return;
    const birth = tab === "birth", on3 = tab === "solar" && d3 && !flat;
    $("#sky3d").hidden = !on3; $("#skyFlat").hidden = !!on3; $("#skyChips").hidden = !on3; page.querySelector(".sky-need")?.remove(); $("#s3Back").hidden = !(d3 && tab === "solar"); if (on3) { d3.start(); d3.setView(view); d3.select(pick); near(); } else d3?.stop();
    $("#skyView").hidden = tab !== "solar"; $("#skyInfo").hidden = tab !== "solar"; $("#skyLive").hidden = birth; $("#skyBadge").hidden = birth; $("#skyClock").hidden = birth;
    if (!birth) { clk.start(); clk.refresh(); return; }
    clk.stop();
    const G = window.MeroGraha, acc = G?.birth(), w = G?.where(acc);
    if (!acc?.dob) {
      $("#skySvg").innerHTML = $("#skyTime").textContent = $("#skyNote").textContent = ""; $("#skyFlat").hidden = true;
      $("#skyFlat").insertAdjacentHTML("afterend", `<div class="sky-need"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M4 4h92v92H4zM4 4l92 92M96 4L4 96M50 4L4 50l46 46 46-46z"/></svg><p>जन्म मिति राखेपछि कुण्डली यहीँ देखिन्छ।</p><button type="button">जन्म मिति राख्नुहोस्</button></div>`);
      page.querySelector(".sky-need button").onclick = () => { menu("rashi"); const c = $("#rashiCard"), go = n => { const w = c.querySelector('[data-way="birth"]'); if (w) w.click(); else if (n) { c.querySelector("[data-change]")?.click(); setTimeout(go, 60, n - 1); } }; go(3); window.scrollTo(0, 0); }; return;
    }
    const bms = G.momentOf(acc.dob, acc.tob);
    $("#skyTime").textContent = "जन्म · " + fmtTime(bms);
    try { drawChakra(bms, w); table(bms, w); $("#skyNote").textContent += acc.tob ? ` (जन्मस्थान: ${w.name})` : " जन्म समय नभएकाले दिउँसो १२ बजे मानियो; लग्न ठ्याक्कै नहुन सक्छ।"; } catch (e) { $("#skyNote").textContent = e.message; }
  }
  function draw() { layout(); }

  function boot() {
    const page = $("#page-sky"); if (!page) return;
    new MutationObserver(() => {
      if (page.classList.contains("active")) { lastEvents = 0; if (part === "now") menu(); layout(); window.MeroRashi?.draw(); }
      else { window.MeroSkyNow?.hide(); clk.stop(); d3?.stop(); closeBig(); }
    }).observe(page, { attributes: true, attributeFilter: ["class"] });
  }
  window.MeroSky2 = {
    menu,
    draw, pick: n => { if (view === "sun" && ["चन्द्र", "राहु", "केतु"].includes(n) && tab === "solar") setView("earth"); choose(n); },
    fly(ms, n) { menu("sky"); if (tab !== "solar") $('[data-skytab="solar"]').click(); setView("earth"); choose(n); clk.goto(ms); $("#skyMain").scrollIntoView({ behavior: "smooth", block: "start" }); },
    mine: r => { if (d3) d3.mine = r; }, get _3d() { return d3; }, get clock() { return clk; }
  };
  function setView(v) { if (view !== v) $(`[data-skyview="${v}"]`).click(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
