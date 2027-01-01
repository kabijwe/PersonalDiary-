// Mero Diary — sky, twilight and festival calculations (no network).
// Moon: low-precision series (Paul Schlyter), good to a few arc-minutes; rise/set times are estimates (±2–5 min).
(function () {
  "use strict";
  const P = window.KabijwePanchang;
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const norm = x => ((x % 360) + 360) % 360;
  const jd = ms => ms / 864e5 + 2440587.5;

  function eclToEq(lon, lat, d) {
    const e = (23.4393 - 3.563e-7 * d) * RAD, l = lon * RAD, b = lat * RAD;
    const x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l), z = Math.sin(b);
    const ye = y * Math.cos(e) - z * Math.sin(e), ze = y * Math.sin(e) + z * Math.cos(e);
    return { ra: norm(Math.atan2(ye, x) * DEG), dec: Math.atan2(ze, Math.hypot(x, ye)) * DEG };
  }
  function altAz(ms, ra, dec, lat, lon) {
    const gmst = norm(280.46061837 + 360.98564736629 * (jd(ms) - 2451545));
    const H = (gmst + lon - ra) * RAD, f = lat * RAD, dd = dec * RAD;
    const alt = Math.asin(Math.sin(f) * Math.sin(dd) + Math.cos(f) * Math.cos(dd) * Math.cos(H));
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dd) * Math.cos(f));
    return { alt: alt * DEG, az: norm(az * DEG + 180) };
  }
  function moonPos(ms) {
    const d = jd(ms) - 2451543.5;
    const N = 125.1228 - 0.0529538083 * d, i = 5.1454, w = 318.0634 + 0.1643573223 * d, a = 60.2666, e = 0.0549, M = norm(115.3654 + 13.0649929509 * d);
    const Ms = norm(356.0470 + 0.9856002585 * d), Ls = norm(282.9404 + 4.70935e-5 * d + Ms);
    let E = M + e * DEG * Math.sin(M * RAD) * (1 + e * Math.cos(M * RAD));
    for (let k = 0; k < 5; k++) E = E - (E - e * DEG * Math.sin(E * RAD) - M) / (1 - e * Math.cos(E * RAD));
    const xv = a * (Math.cos(E * RAD) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E * RAD);
    const v = Math.atan2(yv, xv) * DEG; let r = Math.hypot(xv, yv);
    const Nr = N * RAD, vw = (v + w) * RAD, ir = i * RAD;
    const xh = r * (Math.cos(Nr) * Math.cos(vw) - Math.sin(Nr) * Math.sin(vw) * Math.cos(ir));
    const yh = r * (Math.sin(Nr) * Math.cos(vw) + Math.cos(Nr) * Math.sin(vw) * Math.cos(ir));
    const zh = r * Math.sin(vw) * Math.sin(ir);
    let lon = norm(Math.atan2(yh, xh) * DEG), lat = Math.atan2(zh, Math.hypot(xh, yh)) * DEG;
    const Lm = norm(N + w + M), D = norm(Lm - Ls), F = norm(Lm - N), s = x => Math.sin(x * RAD), c = x => Math.cos(x * RAD);
    lon += -1.274 * s(M - 2 * D) + 0.658 * s(2 * D) - 0.186 * s(Ms) - 0.059 * s(2 * M - 2 * D) - 0.057 * s(M - 2 * D + Ms) + 0.053 * s(M + 2 * D) + 0.046 * s(2 * D - Ms) + 0.041 * s(M - Ms) - 0.035 * s(D) - 0.031 * s(M + Ms) - 0.015 * s(2 * F - 2 * D) + 0.011 * s(M - 4 * D);
    lat += -0.173 * s(F - 2 * D) - 0.055 * s(M - F - 2 * D) - 0.046 * s(M + F - 2 * D) + 0.033 * s(F + 2 * D) + 0.017 * s(2 * M + F);
    r += -0.58 * c(M - 2 * D) - 0.46 * c(2 * D);
    return { lon: norm(lon), lat, distKm: r * 6378.14, ...eclToEq(norm(lon), lat, d), d };
  }
  // Nepal-midnight of the day containing ms
  const nptMidnight = ms => { const p = P.nptDateParts(ms); return P.nptMidnightMs(p.y, p.m, p.d); };

  // scan a day for crossings of altitude h0 (per-body function)
  function crossings(altFn, from, to, h0, step = 600000) {
    const out = []; let t0 = from, a0 = altFn(t0) - h0;
    for (let t = from + step; t <= to; t += step) {
      const a1 = altFn(t) - h0;
      if ((a0 < 0) !== (a1 < 0)) { let lo = t - step, hi = t; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; ((altFn(m) - h0 < 0) === (a0 < 0)) ? lo = m : hi = m; } out.push({ t: (lo + hi) / 2, rising: a0 < 0 }); }
      t0 = t; a0 = a1;
    }
    return out;
  }

  function moonDay(ms, lat, lon) {
    const m0 = nptMidnight(ms), m1 = m0 + 864e5;
    const alt = t => { const p = moonPos(t), par = Math.asin(6378.14 / p.distKm) * DEG; return altAz(t, p.ra, p.dec, lat, lon).alt - (0.7275 * par - 0.5667); };
    const xs = crossings(alt, m0, m1, 0);
    const now = moonPos(ms), aa = altAz(ms, now.ra, now.dec, lat, lon);
    const perigee = 356500, apogee = 406700, near = (now.distKm - perigee) / (apogee - perigee);
    return { rise: xs.find(x => x.rising)?.t ?? null, set: xs.find(x => !x.rising)?.t ?? null, alt: aa.alt, az: aa.az, distKm: now.distKm, closeness: near };
  }

  function sunAlt(t, lat, lon) { return P._internals.sunAltitude(t, lat, lon); }
  function twilight(ms, lat, lon) {
    const m0 = nptMidnight(ms), m1 = m0 + 864e5, f = t => sunAlt(t, lat, lon), out = {};
    const pick = (h, rising) => crossings(f, m0, m1, h, 300000).find(x => x.rising === rising)?.t ?? null;
    out.dawnAstro = pick(-18, true); out.dawnNaut = pick(-12, true); out.dawnCivil = pick(-6, true);
    out.duskCivil = pick(-6, false); out.duskNaut = pick(-12, false); out.duskAstro = pick(-18, false);
    out.goldenMorningEnd = pick(6, true); out.goldenEveningStart = pick(6, false);
    out.blueMorningStart = out.dawnCivil; out.blueMorningEnd = pick(-4, true);
    out.blueEveningStart = pick(-4, false); out.blueEveningEnd = out.duskCivil;
    return out;
  }

  function dayLengthChange(y, m, d, lat, lon) {
    try {
      const t = P.sunTimes(y, m, d, lat, lon), dt = new Date(Date.UTC(y, m - 1, d) - 864e5);
      const p = P.sunTimes(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), lat, lon);
      return ((t.sunsetMs - t.sunriseMs) - (p.sunsetMs - p.sunriseMs)) / 60000;
    } catch { return null; }
  }

  // planets visible tonight / this morning (latitude of planets ignored → estimate)
  function visiblePlanets(ms, lat, lon) {
    const out = [];
    const st = (() => { const p = P.nptDateParts(ms); return P.sunTimes(p.y, p.m, p.d, lat, lon); })();
    const evening = st.sunsetMs + 3600e3, morning = st.sunriseMs - 3600e3 + 864e5;
    const pos = P.planetaryPositions(ms + 0), ay = P.panchang(ms).ayanamsa, d = jd(ms) - 2451543.5;
    const sun = pos.find(g => g.name === "सूर्य");
    for (const g of pos) {
      if (!["बुध", "शुक्र", "मङ्गल", "बृहस्पति", "शनि"].includes(g.name)) continue;
      const eq = eclToEq(norm(g.longitude + ay), 0, d);
      const elong = Math.abs(((g.longitude - sun.longitude + 540) % 360) - 180);
      const ev = altAz(evening, eq.ra, eq.dec, lat, lon), mo = altAz(morning, eq.ra, eq.dec, lat, lon);
      const m0 = nptMidnight(ms), f = t => altAz(t, eq.ra, eq.dec, lat, lon).alt;
      const xs = crossings(f, m0, m0 + 864e5, -0.5);
      out.push({ name: g.name, elong, evening: elong > 12 && ev.alt > 8 ? ev : null, morning: elong > 12 && mo.alt > 8 ? mo : null,
        rise: xs.find(x => x.rising)?.t ?? null, set: xs.find(x => !x.rising)?.t ?? null });
    }
    return out;
  }

  // ---- vrat and festival days (udaya tithi at sunrise, amanta month) ----
  const FEST = [
    ["चैत्र", 9, "रामनवमी"], ["वैशाख", 15, "बुद्ध जयन्ती"], ["आषाढ", 15, "गुरु पूर्णिमा"], ["श्रावण", 5, "नागपञ्चमी"],
    ["श्रावण", 15, "जनै पूर्णिमा / रक्षाबन्धन"], ["श्रावण", 16, "गाईजात्रा"], ["श्रावण", 23, "श्रीकृष्ण जन्माष्टमी"],
    ["भाद्रपद", 3, "हरितालिका तीज"], ["भाद्रपद", 5, "ऋषि पञ्चमी"], ["भाद्रपद", 7, "गौरा पर्व"], ["भाद्रपद", 14, "इन्द्रजात्रा (सुरु)"],
    ["आश्विन", 1, "घटस्थापना (दसैँ सुरु)"], ["आश्विन", 7, "फूलपाती"], ["आश्विन", 8, "महाअष्टमी"], ["आश्विन", 9, "महानवमी"], ["आश्विन", 10, "विजया दशमी"],
    ["आश्विन", 15, "कोजाग्रत पूर्णिमा"], ["आश्विन", 28, "काग तिहार"], ["आश्विन", 29, "कुकुर तिहार"], ["आश्विन", 30, "लक्ष्मीपूजा"],
    ["कार्तिक", 1, "गोवर्धन पूजा / म्हपूजा"], ["कार्तिक", 2, "भाइटीका"], ["कार्तिक", 6, "छठ"], ["कार्तिक", 11, "हरिबोधिनी एकादशी"], ["कार्तिक", 29, "बालाचतुर्दशी"],
    ["मार्गशीर्ष", 5, "विवाह पञ्चमी"], ["माघ", 1, "सोनाम ल्होसार"], ["माघ", 5, "श्रीपञ्चमी (सरस्वती पूजा)"], ["माघ", 29, "महाशिवरात्रि"],
    ["फाल्गुन", 1, "ग्याल्पो ल्होसार"], ["फाल्गुन", 15, "होली (फागु पूर्णिमा)"], ["फाल्गुन", 30, "घोडेजात्रा"]
  ];
  const SANK = { 9: "माघे सङ्क्रान्ति (मकर)", 3: "साउने सङ्क्रान्ति (कर्कट)", 0: "मेष सङ्क्रान्ति · नयाँ वर्ष" };
  const VRAT = { 4: "विनायक चतुर्थी", 11: "एकादशी", 13: "प्रदोष", 15: "पूर्णिमा", 19: "सङ्कष्टी चतुर्थी", 26: "एकादशी", 28: "प्रदोष", 29: "मासिक शिवरात्रि", 30: "औँसी" };
  const FIXED = { "01-01": "अङ्ग्रेजी नयाँ वर्ष", "03-08": "अन्तर्राष्ट्रिय नारी दिवस", "05-01": "मजदुर दिवस", "06-05": "विश्व वातावरण दिवस", "12-25": "क्रिसमस" };
  function daysAhead(ms, lat, lon, count = 7) {
    const out = [];
    for (let k = 0; k < count; k++) {
      const p = P.nptDateParts(ms + k * 864e5);
      let sr; try { sr = P.sunTimes(p.y, p.m, p.d, lat, lon).sunriseMs; } catch { sr = Date.UTC(p.y, p.m - 1, p.d, 1, 15); }
      const t = P.panchang(sr).tithi, lm = P.lunarMonth(sr), items = [];
      if (!lm.isAdhika) FEST.forEach(([mo, n, name]) => { if (mo === lm.amanta && n === t.number) items.push({ kind: "fest", name }); });
      if (VRAT[t.number]) items.push({ kind: "vrat", name: VRAT[t.number] });
      try { const s0 = Math.floor(P.longitudes(sr).sun / 30), s1 = Math.floor(P.longitudes(sr + 864e5).sun / 30); if (s0 !== s1) items.push({ kind: s1 in SANK ? "fest" : "sank", name: SANK[s1] || "सङ्क्रान्ति" }); } catch {}
      const fx = FIXED[String(p.m).padStart(2, "0") + "-" + String(p.d).padStart(2, "0")]; if (fx) items.push({ kind: "day", name: fx });
      out.push({ ms: sr, y: p.y, m: p.m, d: p.d, tithi: t.name, paksha: t.paksha, month: lm.amanta, items });
    }
    return out;
  }
  // tithi start time and how much has passed
  function tithiProgress(ms) {
    const el = t => P.elongation(t), cur = Math.floor(el(ms) / 12), start = cur * 12;
    let lo = ms - 2 * 864e5, hi = ms;
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; const v = ((el(m) - start + 540) % 360) - 180; v < 0 ? lo = m : hi = m; }
    const end = P.panchang(ms).tithi.endMs, s = hi;
    return { start: s, end, pct: Math.max(0, Math.min(100, (ms - s) / (end - s) * 100)) };
  }

  window.MeroSky = { moonPos, moonDay, twilight, dayLengthChange, visiblePlanets, daysAhead, tithiProgress, altAz };
})();

/* A finger leaves no mark: the grey patch a phone lays over what was touched, the hover look that stays behind after a tap, and the ring around a button
   that a window chose by itself. Who moves with the keys of a keyboard still sees the ring. */
(() => {
  "use strict";
  const H = document.documentElement; addEventListener("keydown", e => { if (/^(Tab|Arrow)/.test(e.key) && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) H.classList.add("keys"); else if (e.key === "Tab") H.classList.add("keys"); }, true); addEventListener("pointerdown", () => H.classList.remove("keys"), true);
  if (!matchMedia("(hover:none)").matches) return;
  const clean = l => { for (let i = l.length - 1; i >= 0; i--) { const r = l[i]; if (r.cssRules?.length && !r.selectorText) { clean2(r); continue; } if (r.selectorText?.includes(":hover")) { const keep = r.selectorText.split(/,(?![^(]*\))/).filter(x => !x.includes(":hover")).join(","); if (keep) r.selectorText = keep; else (r.parentRule || r.parentStyleSheet).deleteRule(i); } } }, clean2 = r => clean(r.cssRules);
  const all = () => { for (const s of document.styleSheets) try { clean(s.cssRules); } catch {} }; if (document.readyState === "complete") all(); else addEventListener("load", all);
})();
