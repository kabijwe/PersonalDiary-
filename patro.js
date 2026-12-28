/* Mero Diary · नेपाली पात्रो (Hamro Patro style)
   - Bikram Sambat month lengths 2000–2099 (table), anchored at 1 Baisakh 2083 = 14 April 2026.
     2078–2099 cross-checked against Hamro Patro / rat32 (e.g. 1 Mangsir 2082 = 17 Nov 2025, 1 Mangsir 2083 = 17 Nov 2026).
   - Tithi, festivals and vrat from the offline panchang engine (udaya tithi at sunrise).
   Loads after panchang.js and extras.js, before app.js. */
(function () {
  "use strict";
  const P = window.KabijwePanchang;
  const BS = {
    2070: [31,31,31,32,31,31,29,30,30,29,30,30], 2071: [31,31,32,31,31,31,30,29,30,29,30,30],
    2072: [31,32,31,32,31,30,30,29,30,29,30,30], 2073: [31,32,31,32,31,30,30,30,29,29,30,31],
    2074: [31,31,31,32,31,31,30,29,30,29,30,30], 2075: [31,31,32,31,31,31,30,29,30,29,30,30],
    2076: [31,32,31,32,31,30,30,30,29,29,30,30], 2077: [31,32,31,32,31,30,30,30,29,30,29,31],
    2078: [31,31,31,32,31,31,30,29,30,29,30,30], 2079: [31,31,32,31,31,31,30,29,30,29,30,30],
    2080: [31,32,31,32,31,30,30,30,29,29,30,30], 2081: [31,32,31,32,31,30,30,30,29,30,29,31],
    2082: [31,31,32,31,31,31,30,29,30,29,30,30], 2083: [31,31,32,31,31,31,30,29,30,29,30,30],
    2084: [31,31,32,31,31,30,30,30,29,30,30,30], 2085: [31,32,31,32,30,31,30,30,29,30,30,30],
    2086: [30,32,31,32,31,30,30,30,29,30,30,30], 2087: [31,31,32,31,31,31,30,30,29,30,30,30],
    2088: [30,31,32,32,30,31,30,30,29,30,30,30], 2089: [30,32,31,32,31,30,30,30,29,30,30,30],
    2090: [30,32,31,32,31,30,30,30,29,30,30,30], 2091: [31,31,32,31,31,31,30,30,29,30,30,30],
    2092: [30,31,32,32,31,30,30,30,29,30,30,30], 2093: [30,32,31,32,31,30,30,30,29,30,30,30],
    2094: [31,31,32,31,31,30,30,30,29,30,30,30], 2095: [31,31,32,31,31,31,30,29,30,30,30,30],
    2096: [30,31,32,32,31,30,30,29,30,29,30,30], 2097: [31,32,31,32,31,30,30,30,29,30,30,30],
    2098: [31,31,32,31,31,31,29,30,29,30,29,31], 2099: [31,31,32,31,31,31,30,29,29,30,30,30]
  };
  // 2000–2069, twelve digits a year (days − 29). Four published tables agree (2062: three of the four)
  const OLD =
    "132321110102223222101011223321101011232321110012132321110102223222101011223321101011232321110012222322011002223222101011" +
    "223321101011232321110012222322011011223222101011223321101011232321110012222322011011223222101011232321101011232321110102" +
    "222322101011223222101011232321110011232321110102222322101011223222101011232321110012132321110102223222101011223231101011" +
    "232321110012132321110102223222101011223321101011232321110012132322011002223222101011223321101011232321110012222322011011" +
    "223222101011223321101011232321110012222322011011223222101011232321101011232321110012222322101011223222101011232321110011" +
    "232321110102222322101011223222101011232321110011232321110102223222101011223231101011232321110012132321110102223222101011" +
    "223321101011232321110012132322010102223222101011223321101011232321110012222322011002223222101011223321101011232321110012";
  for (let y = 2000; y < 2070; y++) BS[y] = [...OLD.substr((y - 2000) * 12, 12)].map(d => 29 + +d);
  const MIN_Y = 2000, MAX_Y = 2099, ANCHOR_Y = 2083, ANCHOR_UTC = Date.UTC(2026, 3, 14), DAY = 864e5;
  const MONTHS = ["वैशाख","जेठ","असार","साउन","भदौ","असोज","कात्तिक","मङ्सिर","पुस","माघ","फागुन","चैत"];
  const WEEK = ["आइतबार","सोमबार","मङ्गलबार","बुधबार","बिहीबार","शुक्रबार","शनिबार"];
  const AD_MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const yearLen = y => BS[y].reduce((a, b) => a + b, 0);

  // day number (UTC midnight ms) of 1 Baisakh of year y
  const yearStart = {};
  (function build() {
    yearStart[ANCHOR_Y] = ANCHOR_UTC;
    for (let y = ANCHOR_Y + 1; y <= MAX_Y + 1; y++) yearStart[y] = yearStart[y - 1] + yearLen(y - 1) * DAY;
    for (let y = ANCHOR_Y - 1; y >= MIN_Y; y--) yearStart[y] = yearStart[y + 1] - yearLen(y) * DAY;
  })();

  function bsToAd(y, m, d) {                     // → UTC-midnight ms, or null
    if (!BS[y] || m < 1 || m > 12 || d < 1 || d > BS[y][m - 1]) return null;
    let ms = yearStart[y];
    for (let i = 0; i < m - 1; i++) ms += BS[y][i] * DAY;
    return ms + (d - 1) * DAY;
  }
  function adToBs(utcMs) {                       // utcMs: any time on that civil day (UTC midnight preferred)
    const day = Math.floor(utcMs / DAY) * DAY;
    if (day < yearStart[MIN_Y] || day >= yearStart[MAX_Y + 1]) return null;
    let y = MIN_Y; while (day >= yearStart[y + 1]) y++;
    let rest = Math.round((day - yearStart[y]) / DAY), m = 0;
    while (rest >= BS[y][m]) { rest -= BS[y][m]; m++; }
    return { year: y, month: m + 1, day: rest + 1, monthName: MONTHS[m] };
  }
  const todayUtc = () => { const p = P.nptDateParts(Date.now()); return Date.UTC(p.y, p.m - 1, p.d); };

  // तालिका (२०००–२०९९) बाहिर: वि.सं. १८००–२२२२ सम्म सूर्य सङ्क्रान्तिमा आधारित अनुमान (±१ दिन फरक हुन सक्छ)
  const EST_MIN = 1800, EST_MAX = 2222;
  // २०७०–२०९९ को तालिकासँग जाँच्दा: ११:३० भन्दा अघिको सङ्क्रान्तिले सोही दिन महिना सुरु गर्दा ७५% ठ्याक्कै, बाँकी ±१ दिन
  const EST_CUT = 11.5;
  const origEstimate = P && P.bsEstimate;
  function adToBsAny(utcMs) {
    const r = adToBs(utcMs); if (r) return Object.assign(r, { estimated: false });
    if (!origEstimate) return null;
    const e = origEstimate(Math.floor(utcMs / DAY) * DAY + 6 * 3600e3, EST_CUT);
    return e && e.year >= EST_MIN && e.year <= EST_MAX ? Object.assign(e, { monthName: MONTHS[e.month - 1], estimated: true }) : null;
  }
  function bsToAdAny(y, m, d) {
    if (BS[y]) { const ms = bsToAd(y, m, d); return ms == null ? null : { ms, estimated: false }; }
    if (!origEstimate || y < EST_MIN || y > EST_MAX || m < 1 || m > 12 || d < 1 || d > 32) return null;
    let g = Date.UTC(y - 57, 3, 13) + Math.round((m - 1) * 30.44 + d - 1) * DAY;
    for (let i = 0; i < 8; i++) {
      const r = origEstimate(g + 6 * 3600e3, EST_CUT); if (!r) return null;
      const diff = Math.round((y - r.year) * 365.25 + (m - r.month) * 30.44 + (d - r.day));
      if (r.year === y && r.month === m && r.day === d) return { ms: g, estimated: true };
      if (diff === 0) return null;                       // त्यो महिनामा यति गते छैन
      g += diff * DAY;
    }
    return null;
  }

  // The panchang engine's sankranti-based estimate can be ±1 day; use the table wherever it covers.
  if (P && P.bsEstimate) {
    const orig = P.bsEstimate;
    P.bsEstimate = function (ms, cut) {
      const p = P.nptDateParts(ms), r = adToBs(Date.UTC(p.y, p.m - 1, p.d));
      return r ? { year: r.year, month: r.month, day: r.day, monthName: r.monthName, estimated: false } : orig(ms, cut);
    };
  }

  /* ---------- festivals, holidays and national days ---------- */
  const BS_FIXED = {                              // "month-day" in BS
    "1-1": ["नयाँ वर्ष", true], "1-11": ["लोकतन्त्र दिवस", false], "2-15": ["गणतन्त्र दिवस", true],
    "3-15": ["राष्ट्रिय धान दिवस / दही चिउरा खाने दिन", false], "3-29": ["भानु जयन्ती", false],
    "4-1": ["साउने सङ्क्रान्ति", false], "4-15": ["खीर खाने दिन", false], "6-3": ["संविधान दिवस", true],
    "9-27": ["पृथ्वी जयन्ती · राष्ट्रिय एकता दिवस", true], "10-1": ["माघे सङ्क्रान्ति", true], "10-16": ["सहिद दिवस", false],
    "11-7": ["प्रजातन्त्र दिवस", true]
  };
  const AD_FIXED = {                              // "MM-DD"
    "01-01": ["अङ्ग्रेजी नयाँ वर्ष", false], "02-14": ["भ्यालेन्टाइन डे", false], "03-08": ["अन्तर्राष्ट्रिय नारी दिवस", true],
    "05-01": ["अन्तर्राष्ट्रिय मजदुर दिवस", true], "06-05": ["विश्व वातावरण दिवस", false], "06-21": ["अन्तर्राष्ट्रिय योग दिवस", false],
    "10-24": ["संयुक्त राष्ट्रसङ्घ दिवस", false], "12-25": ["क्रिसमस", true]
  };
  const LUNAR = [                                 // [amanta month, tithi 1–30, name, public holiday?]
    ["चैत्र", 8, "चैते दसैँ", true], ["चैत्र", 9, "रामनवमी", true], ["चैत्र", 30, "मातातीर्थ औँसी · आमाको मुख हेर्ने दिन", false],
    ["वैशाख", 3, "अक्षय तृतीया", false], ["वैशाख", 9, "जानकी नवमी", false], ["वैशाख", 15, "बुद्ध जयन्ती", true],
    ["ज्येष्ठ", 10, "गङ्गा दशहरा", false], ["आषाढ", 11, "हरिशयनी एकादशी", false], ["आषाढ", 15, "गुरु पूर्णिमा", false],
    ["श्रावण", 5, "नागपञ्चमी", false], ["श्रावण", 15, "जनै पूर्णिमा · रक्षाबन्धन", true], ["श्रावण", 16, "गाईजात्रा", false],
    ["श्रावण", 23, "श्रीकृष्ण जन्माष्टमी", true], ["श्रावण", 30, "कुशे औँसी · बुबाको मुख हेर्ने दिन", false],
    ["भाद्रपद", 2, "दर खाने दिन", false], ["भाद्रपद", 3, "हरितालिका तीज", true], ["भाद्रपद", 5, "ऋषि पञ्चमी", false],
    ["भाद्रपद", 14, "इन्द्रजात्रा", false], ["भाद्रपद", 16, "सोह्र श्राद्ध आरम्भ", false],
    ["आश्विन", 1, "घटस्थापना", true], ["आश्विन", 7, "फूलपाती", true], ["आश्विन", 8, "महाअष्टमी", true], ["आश्विन", 9, "महानवमी", true],
    ["आश्विन", 10, "विजया दशमी", true], ["आश्विन", 11, "पापाङ्कुशा एकादशी", true], ["आश्विन", 15, "कोजाग्रत पूर्णिमा", false],
    ["आश्विन", 28, "काग तिहार", false], ["आश्विन", 29, "कुकुर तिहार · नरक चतुर्दशी", true], ["आश्विन", 30, "लक्ष्मी पूजा", true],
    ["कार्तिक", 1, "गोवर्धन पूजा · म्हः पूजा", true], ["कार्तिक", 2, "भाइटीका", true], ["कार्तिक", 6, "छठ पर्व", true],
    ["कार्तिक", 11, "हरिबोधिनी एकादशी", false], ["कार्तिक", 15, "कार्तिक पूर्णिमा", false], ["कार्तिक", 29, "बाला चतुर्दशी", false],
    ["मार्गशीर्ष", 5, "विवाह पञ्चमी", false], ["मार्गशीर्ष", 15, "उधौली पर्व · योमरी पुन्ही", true],
    ["पौष", 15, "पुस पूर्णिमा", false], ["माघ", 1, "सोनाम ल्होसार", true], ["माघ", 5, "श्रीपञ्चमी · सरस्वती पूजा", false],
    ["माघ", 15, "माघी पूर्णिमा", false], ["माघ", 29, "महाशिवरात्रि", true], ["फाल्गुन", 1, "ग्याल्पो ल्होसार", true],
    ["फाल्गुन", 15, "फागु पूर्णिमा · होली", true], ["फाल्गुन", 29, "घोडेजात्रा", false]
  ];
  const VRAT = { 4: "विनायक चतुर्थी", 8: "अष्टमी व्रत", 11: "एकादशी व्रत", 13: "प्रदोष व्रत", 15: "पूर्णिमा व्रत", 19: "सङ्कष्टी चतुर्थी", 26: "एकादशी व्रत", 28: "प्रदोष व्रत", 29: "मासिक शिवरात्रि", 30: "औँसी" };
  const SANK = ["मेष","वृष","मिथुन","कर्कट","सिंह","कन्या","तुला","वृश्चिक","धनु","मकर","कुम्भ","मीन"];

  const loc = () => { try { const f = JSON.parse(localStorage.getItem("kabijwe.location.fix") || "null"); if (f && isFinite(f.lat)) return [f.lat, f.lon]; } catch {} return [27.7172, 85.324]; };

  const dayCache = new Map(), srCache = new Map();
  /* तिथिअनुसार हरेक वर्ष आउने दिन: जन्मदिन (जन्म मितिको तिथि), श्राद्ध, अरू */
  const TE_KEY = "mero.tithiEvents";
  function tithiEvents() {
    let list = []; try { list = JSON.parse(localStorage.getItem(TE_KEY) || "[]"); } catch {}
    try {
      const acc = window.MeroAuth?.account?.();
      if (acc?.dob) { const k = lunarKey(Date.parse(acc.dob + "T00:00:00Z")); if (k) list = list.concat({ id: "birth", name: "मेरो जन्मदिन (तिथिअनुसार)", kind: "birthday", ...k }); }
    } catch {}
    return list;
  }
  function lunarKey(utcDay) {
    if (!Number.isFinite(utcDay)) return null;
    const { sr } = sunriseOf(utcDay), pc = P.panchang(sr), lm = P.lunarMonth(sr);
    return { amanta: lm.amanta, tithi: pc.tithi.number, label: `${lm.amanta} ${pc.tithi.paksha} ${pc.tithi.name}` };
  }
  function saveTithiEvent(ev) { let list = []; try { list = JSON.parse(localStorage.getItem(TE_KEY) || "[]"); } catch {} list.push(ev); localStorage.setItem(TE_KEY, JSON.stringify(list)); dayCache.clear(); }
  function removeTithiEvent(id) { let list = []; try { list = JSON.parse(localStorage.getItem(TE_KEY) || "[]"); } catch {} localStorage.setItem(TE_KEY, JSON.stringify(list.filter(e => e.id !== id))); dayCache.clear(); }
  function sunriseOf(utcDay) {
    if (srCache.has(utcDay)) return srCache.get(utcDay);
    const g = new Date(utcDay), [lat, lon] = loc();
    let r;
    try { const t = P.sunTimes(g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate(), lat, lon); r = { sr: t.sunriseMs, ss: t.sunsetMs }; }
    catch { r = { sr: utcDay + 75 * 60e3, ss: null }; }
    r.tithi = P.panchang(r.sr).tithi.number;
    srCache.set(utcDay, r);
    return r;
  }
  function dayInfo(utcDay) {                      // utcDay = UTC midnight ms of the civil date
    if (dayCache.has(utcDay)) return dayCache.get(utcDay);
    const g = new Date(utcDay), bs = adToBs(utcDay);
    const { sr, ss } = sunriseOf(utcDay);
    const pc = P.panchang(sr), t = pc.tithi, lm = P.lunarMonth(sr, t.shukla);
    const prevT = sunriseOf(utcDay - DAY).tithi, nextT = sunriseOf(utcDay + DAY).tithi;
    // tithis observed today: the sunrise tithi (unless it already ruled yesterday's sunrise) plus any
    // tithi that starts and ends before tomorrow's sunrise (क्षय तिथि), so no festival is skipped
    const observed = [];
    if (t.number !== prevT) observed.push(t.number);
    if (nextT !== t.number) for (let n = t.number % 30 + 1; n !== nextT && observed.length < 3; n = n % 30 + 1) observed.push(n);
    const items = [];
    if (bs) {
      const f = BS_FIXED[bs.month + "-" + bs.day]; if (f) items.push({ name: f[0], holiday: f[1], kind: "nat" });
      if (bs.day === 1 && !items.some(i => /सङ्क्रान्ति/.test(i.name))) items.push({ name: SANK[bs.month - 1] + " सङ्क्रान्ति", holiday: false, kind: "sank" });
    }
    const af = AD_FIXED[String(g.getUTCMonth() + 1).padStart(2, "0") + "-" + String(g.getUTCDate()).padStart(2, "0")];
    if (af) items.push({ name: af[0], holiday: af[1], kind: "intl" });
    if (!lm.isAdhika) LUNAR.forEach(([mo, n, name, hol]) => { if (mo === lm.amanta && observed.includes(n)) items.push({ name, holiday: hol, kind: "fest" }); });
    if (!lm.isAdhika) tithiEvents().forEach(ev => { if (ev.amanta === lm.amanta && observed.includes(ev.tithi)) items.unshift({ name: (ev.kind === "shraddha" ? "श्राद्ध: " : ev.kind === "birthday" ? "🎂 " : "↻ ") + ev.name, holiday: false, kind: "mine", te: ev.id }); });
    const vr = observed.map(n => VRAT[n]).find(Boolean);
    if (vr && !items.some(i => i.kind === "fest")) items.push({ name: vr, holiday: false, kind: "vrat" });
    const tEnd = t.endMs, nextName = P.panchang(tEnd + 60e3).tithi.name;
    const info = {
      utcDay, bs, ad: g, weekday: g.getUTCDay(), tithi: t.name, tithiEnd: tEnd, nextTithi: nextName, tithiNo: t.number, paksha: t.paksha,
      nakshatra: pc.nakshatra?.name || "", yoga: pc.yoga?.name || "", karana: pc.karana?.name || "",
      moonRashi: pc.moonRashi?.name || "", sunrise: sr, sunset: ss, lunar: lm,
      items, holiday: g.getUTCDay() === 6 || items.some(i => i.holiday)
    };
    dayCache.set(utcDay, info);
    return info;
  }

  /* ---------- UI ---------- */
  let view = null, events = [], suppressTap = 0;
  const $ = s => document.querySelector(s);
  const hm = ms => {
    if (!ms) return "—";
    const p = P.nptDateParts(ms), h = p.hh, part = h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "बेलुका" : "राति";
    return `${part} ${np((h % 12) || 12)}:${np(String(p.mm).padStart(2, "0"))}`;
  };
  const dayTag = (ms, u) => { const p = P.nptDateParts(ms), d = Math.round((Date.UTC(p.y, p.m - 1, p.d) - u) / DAY); return d === 1 ? "भोलि " : d === -1 ? "हिजो " : ""; };
  const isoOf = utcDay => new Date(utcDay).toISOString().slice(0, 10);

  function ensureShell() {
    const panel = document.querySelector("#page-calendar .calendar-panel");
    if (!panel || panel.dataset.patro) return panel;
    panel.dataset.patro = "1";
    panel.classList.add("patro-panel");
    panel.innerHTML = `
      <div class="patro-head">
        <button class="icon-btn" type="button" id="ptPrev" aria-label="अघिल्लो महिना">‹</button>
        <button type="button" class="patro-title" id="ptTitle"><b id="ptMonth"></b><small id="ptAd"></small></button>
        <button class="icon-btn" type="button" id="ptNext" aria-label="अर्को महिना">›</button>
      </div>
      <div class="patro-jump" id="ptJump" hidden>
        <select id="ptYear"></select><select id="ptMon">${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("")}</select>
        <button class="btn secondary" type="button" id="ptGo">जानुहोस्</button>
      </div>
      <div class="patro-today-row"><span id="ptTodayText"></span><button class="small-btn" type="button" id="ptToday">आज</button></div>
      <div class="patro-week">${["आइत","सोम","मङ्गल","बुध","बिही","शुक्र","शनि"].map((w, i) => `<span class="${i === 6 ? "sat" : ""}">${w}</span>`).join("")}</div>
      <div class="patro-grid" id="ptGrid"></div>
      <div class="patro-legend"><span><i class="dot hol"></i>बिदा</span><span><i class="dot fest"></i>पर्व</span><span><i class="dot mine"></i>मेरो दिन</span><label class="pt-vrat"><input type="checkbox" id="ptVrat"> व्रतको दिन सूचना</label><span class="muted">तिथि सूर्योदयअनुसार हिसाब गरिएको हो। सूर्योदयको लगत्तै तिथि फेरिने दिन आधिकारिक पात्रोभन्दा एक दिन फरक पर्न सक्छ।</span></div>
      <div class="patro-list" id="ptList"></div>
      <details class="patro-conv"><summary>मिति रूपान्तरण · वि.सं. ↔ ई.सं.</summary>
        <div class="patro-conv-row"><label>वि.सं.<span><select id="cvBy"></select><select id="cvBm">${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("")}</select><input id="cvBd" type="number" min="1" max="32" value="1"></span></label><button class="btn secondary" type="button" id="cvToAd">ई.सं. मा</button></div>
        <div class="patro-conv-row"><label>ई.सं.<input id="cvAd" type="date"></label><button class="btn secondary" type="button" id="cvToBs">वि.सं. मा</button></div>
        <p class="patro-conv-out" id="cvOut"></p>
      </details>
      <div class="patro-upcoming"><h3>आउँदा दिनहरू</h3><div id="ptUpcoming"></div></div>`;
    const vr = panel.querySelector("#ptVrat"); if (vr) { vr.checked = localStorage.getItem("mero.vratNotify") === "1"; vr.onchange = () => { localStorage.setItem("mero.vratNotify", vr.checked ? "1" : "0"); window.MeroApp?.toast?.(vr.checked ? "व्रतका दिन बिहान सूचना आउनेछ।" : "व्रत सूचना बन्द।"); }; }
    const years = Object.keys(BS).map(y => `<option value="${y}">${np(y)}</option>`).join("");
    $("#ptYear").innerHTML = years;
    { const cy = $("#cvBy"), cur = adToBs(todayUtc())?.year || 2083; let o = ""; for (let y = EST_MIN; y <= EST_MAX; y++) o += `<option value="${y}"${y === cur ? " selected" : ""}>${np(y)}${BS[y] ? "" : " ≈"}</option>`; cy.innerHTML = o; }
    { const ad = $("#cvAd"); if (ad) { ad.min = "1743-04-01"; ad.max = "2166-04-12"; } }
    $("#ptPrev").onclick = () => { closePop(); shift(-1); }; $("#ptNext").onclick = () => { closePop(); shift(1); };
    $("#ptToday").onclick = () => { view = null; render(); }; document.addEventListener("mero:enter", e => { if (e.detail === "calendar") { view = null; } });
    $("#ptTitle").onclick = () => { const j = $("#ptJump"); j.hidden = !j.hidden; $("#ptYear").value = view.y; $("#ptMon").value = view.m; };
    $("#ptGo").onclick = () => { view = { y: +$("#ptYear").value, m: +$("#ptMon").value }; $("#ptJump").hidden = true; render(); };
    $("#cvToAd").onclick = () => {
      const res = bsToAdAny(+$("#cvBy").value, +$("#cvBm").value, +$("#cvBd").value), ms = res ? res.ms : null;
      $("#cvOut").textContent = ms == null ? "यो मिति त्यस महिनामा छैन।" : (res.estimated ? "≈ " : "") + `${np($("#cvBd").value)} ${MONTHS[$("#cvBm").value - 1]} ${np($("#cvBy").value)} = ${new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} · ${WEEK[new Date(ms).getUTCDay()]}`;
    };
    $("#cvToBs").onclick = () => {
      const v = $("#cvAd").value; if (!v) return;
      const r = adToBsAny(Date.parse(v + "T00:00:00Z"));
      $("#cvOut").textContent = r ? `${r.estimated ? "≈ " : ""}${v} = ${np(r.day)} ${r.monthName} ${np(r.year)} · ${WEEK[new Date(v + "T00:00:00Z").getUTCDay()]}${r.estimated ? " (अनुमानित, ±१ दिन)" : ""}` : "वि.सं. १८००–२२२२ (ई.सं. १७४३–२१६६) भित्रको मिति मात्र।";
    };
    // swipe left/right on the grid to change month
    // deliberate swipe only: long, clearly horizontal and quick; a swipe never also counts as a tap
    let sw = null;
    $("#ptGrid").addEventListener("touchstart", e => { if (e.touches.length !== 1) { sw = null; return; } const t = e.touches[0]; sw = { x: t.clientX, y: t.clientY, t: Date.now() }; }, { passive: true });
    $("#ptGrid").addEventListener("touchend", e => {
      if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y, dt = Date.now() - sw.t; sw = null;
      if (Math.abs(dx) > 12 || Math.abs(dy) > 12) suppressTap = Date.now();
      if (Math.abs(dx) > 110 && Math.abs(dx) > Math.abs(dy) * 2.2 && dt < 700) { closePop(); shift(dx < 0 ? 1 : -1); }
    }, { passive: true });
    return panel;
  }

  function shift(n) {
    let { y, m } = view; m += n;
    if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
    if (!BS[y]) return;
    view = { y, m }; render();
  }

  function render(evts) {
    if (Array.isArray(evts)) events = evts;
    const panel = ensureShell(); if (!panel) return;
    const today = todayUtc(), tb = adToBs(today);
    if (!view) view = tb ? { y: tb.year, m: tb.month } : { y: ANCHOR_Y, m: 1 };
    const { y, m } = view, first = bsToAd(y, m, 1), len = BS[y][m - 1], last = first + (len - 1) * DAY;
    const a = new Date(first), b = new Date(last);
    $("#ptMonth").textContent = `${MONTHS[m - 1]} ${np(y)}`;
    $("#ptAd").textContent = a.getUTCMonth() === b.getUTCMonth() ? `${AD_MON[a.getUTCMonth()]} ${a.getUTCFullYear()}` : `${AD_MON[a.getUTCMonth()]}/${AD_MON[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
    if (tb) { const ti = dayInfo(today); $("#ptTodayText").textContent = `आज: ${np(tb.day)} ${tb.monthName} ${np(tb.year)}, ${WEEK[ti.weekday]} · ${ti.tithi}`; }
    let html = "";
    for (let i = 0; i < a.getUTCDay(); i++) html += `<span class="pt-blank"></span>`;
    const monthItems = [];
    for (let d = 1; d <= len; d++) {
      const u = first + (d - 1) * DAY, info = dayInfo(u), iso = isoOf(u);
      const mine = events.filter(e => e.date === iso), hasRem = remindersOn(iso).length > 0, wrote = (window.MeroApp?.state?.entries || []).some(e => e.date === iso);
      const label = mine[0]?.title || info.items[0]?.name || "";
      info.items.forEach(it => monthItems.push({ d, info, it }));
      mine.forEach(e => monthItems.push({ d, info, it: { name: e.title, mine: true } }));
      html += `<button type="button" class="pt-day${info.holiday ? " hol" : ""}${u === today ? " today" : ""}${info.items.some(i => i.kind === "fest" || i.kind === "nat") ? " fest" : ""}${mine.length ? " mine" : ""}${hasRem ? " rem" : ""}${wrote ? " wrote" : ""}" data-ptday="${u}">
        <span class="pt-tithi">${esc(info.tithi)}</span><b>${np(d)}</b><span class="pt-ad">${info.ad.getUTCDate()}</span>
        <span class="pt-ev">${esc(label)}</span></button>`;
    }
    $("#ptGrid").innerHTML = html;
    $("#ptGrid").querySelectorAll("[data-ptday]").forEach(btn => btn.onclick = () => { if (Date.now() - suppressTap < 450) return; openPop(+btn.dataset.ptday, btn); });
    $("#ptList").innerHTML = monthItems.filter(x => x.it.kind !== "vrat").length
      ? `<h3>${MONTHS[m - 1]} ${np(y)} का पर्व, बिदा र दिनहरू</h3>` + monthItems.filter(x => x.it.kind !== "vrat").map(({ d, info, it }) =>
        `<button type="button" class="pt-li${it.holiday || (info.weekday === 6 && false) ? " hol" : ""}${it.mine ? " mine" : ""}" data-ptday="${info.utcDay}"><span class="pt-li-d"><b>${np(d)}</b><small>${WEEK[info.weekday].replace("बार", "")}</small></span><span>${esc(it.name)}${it.holiday ? ` <em>बिदा</em>` : ""}</span></button>`).join("")
      : "";
    $("#ptList").querySelectorAll("[data-ptday]").forEach(btn => btn.onclick = () => openPop(+btn.dataset.ptday, btn));
    renderUpcoming(today);
  }

  function renderUpcoming(today) {
    const out = [];
    for (let k = 0; k < 45 && out.length < 8; k++) {
      const info = dayInfo(today + k * DAY);
      info.items.filter(i => i.kind !== "vrat").forEach(it => out.push({ k, info, it }));
      events.filter(e => e.date === isoOf(info.utcDay)).forEach(e => out.push({ k, info, it: { name: e.title, mine: true } }));
    }
    $("#ptUpcoming").innerHTML = out.slice(0, 8).map(({ k, info, it }) =>
      `<button type="button" class="pt-li${it.holiday ? " hol" : ""}${it.mine ? " mine" : ""}" data-ptday="${info.utcDay}"><span class="pt-li-d"><b>${np(info.bs?.day ?? "")}</b><small>${info.bs?.monthName ?? ""}</small></span><span>${esc(it.name)}<small class="muted"> · ${k === 0 ? "आज" : k === 1 ? "भोलि" : np(k) + " दिन पछि"}</small></span></button>`).join("") || `<p class="muted small">आउँदा ४५ दिनमा केही छैन।</p>`;
    $("#ptUpcoming").querySelectorAll("[data-ptday]").forEach(btn => btn.onclick = () => openPop(+btn.dataset.ptday, btn));
  }

  function observedOn(u) {
    const t = sunriseOf(u).tithi, prev = sunriseOf(u - DAY).tithi, next = sunriseOf(u + DAY).tithi, out = [];
    if (t !== prev) out.push(t);
    if (next !== t) for (let n = t % 30 + 1; n !== next && out.length < 3; n = n % 30 + 1) out.push(n);
    return out;
  }
  function nextOccurrence(k, fromUtc) {
    for (let i = 0; i < 420; i++) {
      const u = fromUtc + i * DAY, lm = P.lunarMonth(sunriseOf(u).sr);
      if (!lm.isAdhika && lm.amanta === k.amanta && observedOn(u).includes(k.tithi)) return dayInfo(u);
    }
    return null;
  }
  function notifyTithiToday() {
    try {
      const u = todayUtc(), info = dayInfo(u), list = info.items.filter(i => i.kind === "mine"); if (!list.length) return;
      const key = "mero.tithiEvents.notified", d = new Date(u).toISOString().slice(0, 10); if (localStorage.getItem(key) === d) return;
      localStorage.setItem(key, d); const body = list.map(i => i.name).join(" · ");
      if ("Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r ? r.showNotification("आज तिथिअनुसार", { body, tag: "mero-tithi", icon: "icons/icon.svg" }) : window.MeroApp?.toast?.("आज: " + body));
      else window.MeroApp?.toast?.("आज: " + body);
    } catch {}
  }
  function notifyAhead() {
    try {
      const u = todayUtc(), key = "mero.patro.ahead", d = new Date(u).toISOString().slice(0, 10); if (localStorage.getItem(key) === d) return;
      const h = Number(P.nptDateParts(Date.now()).hh); if (h < 7) return; localStorage.setItem(key, d);
      const tm = dayInfo(u + DAY), hol = tm.items.filter(i => i.holiday || i.kind === "fest").map(i => i.name);
      const msg = [];
      if (hol.length) msg.push("भोलि: " + hol.join(", "));
      if (localStorage.getItem("mero.vratNotify") === "1") { const t = dayInfo(u).items.filter(i => i.kind === "vrat" || /व्रत|एकादशी/.test(i.name)).map(i => i.name); if (t.length) msg.push("आज: " + t.join(", ")); }
      if (!msg.length) return;
      const body = msg.join(" · ");
      if ("Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r ? r.showNotification("पात्रो", { body, tag: "mero-ahead", icon: "icons/icon.svg" }) : window.MeroApp?.toast?.(body));
      else window.MeroApp?.toast?.(body);
    } catch {}
  }
  setTimeout(notifyTithiToday, 6000); setInterval(notifyTithiToday, 3600e3);
  setTimeout(notifyAhead, 9000); setInterval(notifyAhead, 3600e3);

  const FEST_INFO = {
    "घटस्थापना": "दसैँको पहिलो दिन; जमरा राखिन्छ र नवदुर्गाको पूजा सुरु हुन्छ।", "फूलपाती": "दसैँको सातौँ दिन; फूलपाती भित्र्याइन्छ।",
    "महाअष्टमी": "दुर्गाको विशेष पूजा गरिने दिन।", "महानवमी": "हतियार र सवारी साधनको पूजा गरिने दिन।",
    "विजया दशमी": "ठुलाबडाबाट टीका, जमरा र आशीर्वाद थापिने दसैँको मुख्य दिन।", "लक्ष्मी पूजा": "धनकी देवी लक्ष्मीको पूजा; घर-घरमा दियो बालिन्छ।",
    "भाइटीका": "दिदीबहिनीले दाजुभाइलाई सप्तरङ्गी टीका लगाई दीर्घायुको कामना गर्ने दिन।", "काग तिहार": "तिहारको पहिलो दिन; कागलाई खाना दिइन्छ।",
    "कुकुर तिहार": "कुकुरलाई माला र टीका लगाई सम्मान गरिन्छ।", "गोवर्धन पूजा": "गाईगोरु र गोवर्धनको पूजा; नेवार समुदायमा म्हः पूजा गरिन्छ।",
    "छठ पर्व": "सूर्य र छठी माताको पूजा; अस्ताउँदो र उदाउँदो सूर्यलाई अर्घ्य दिइन्छ।", "हरितालिका तीज": "महिलाहरूले व्रत बसी शिव-पार्वतीको पूजा गर्ने पर्व।",
    "ऋषि पञ्चमी": "सप्तऋषिको पूजा र स्नान गरिने दिन।", "जनै पूर्णिमा": "जनै फेरिने, रक्षाबन्धन बाँधिने र क्वाँटी खाइने दिन।",
    "श्रीकृष्ण जन्माष्टमी": "भगवान् कृष्णको जन्मोत्सव।", "गाईजात्रा": "दिवङ्गत परिवारजनको सम्झनामा गाईजात्रा निकालिने पर्व।",
    "महाशिवरात्रि": "भगवान् शिवको रात्रि; पशुपतिमा ठुलो मेला लाग्छ।", "फागु पूर्णिमा": "रङ र अबिरको पर्व होली।",
    "बुद्ध जयन्ती": "भगवान् बुद्धको जन्म, बुद्धत्व र महापरिनिर्वाणको दिन।", "माघे सङ्क्रान्ति": "घिउ, चाकु, तिल र तरुल खाइने; थारू समुदायको माघी।",
    "नयाँ वर्ष": "वि.सं. नयाँ वर्षको पहिलो दिन।", "श्रीपञ्चमी": "विद्याकी देवी सरस्वतीको पूजा; बालबालिकाको अक्षरारम्भ।",
    "मातातीर्थ औँसी": "आमाको मुख हेर्ने दिन।", "कुशे औँसी": "बुबाको मुख हेर्ने दिन।", "सोनाम ल्होसार": "तामाङ समुदायको नयाँ वर्ष।",
    "ग्याल्पो ल्होसार": "शेर्पा समुदायको नयाँ वर्ष।", "उधौली पर्व": "किराँत समुदायको पर्व; प्रकृति र पुर्खाको पूजा।", "रामनवमी": "भगवान् रामको जन्मोत्सव।",
    "चैते दसैँ": "चैत शुक्ल अष्टमीमा मनाइने दसैँ।", "इन्द्रजात्रा": "काठमाडौँमा इन्द्र र कुमारीको जात्रा।", "नागपञ्चमी": "ढोकामा नागको चित्र टाँसी पूजा गरिने दिन।"
  };
  const festInfo = name => { const k = Object.keys(FEST_INFO).find(k => name.includes(k)); return k ? FEST_INFO[k] : ""; };
  /* ---------- small popover on a date ---------- */
  let popEl = null;
  function closePop() { if (popEl) { popEl.remove(); popEl = null; document.removeEventListener("pointerdown", outside, true); window.removeEventListener("scroll", closePop, true); document.removeEventListener("keydown", escKey, true); } document.querySelectorAll(".pt-day.sel").forEach(x => x.classList.remove("sel")); }
  function outside(e) { if (popEl && !popEl.contains(e.target) && !e.target.closest("[data-ptday]")) closePop(); }
  function escKey(e) { if (e.key === "Escape") { e.preventDefault(); closePop(); } }
  function remindersOn(iso) { try { return (window.MeroApp?.state?.reminders || []).filter(r => !r.done && !(r.dismissed && !r.repeat) && (() => { const d = new Date(r.dueAt); const p = P.nptDateParts(d.getTime()); return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}` === iso; })()); } catch { return []; } }
  function openPop(u, anchor) {
    const same = popEl && popEl.dataset.u === String(u); closePop(); if (same) return;
    const info = dayInfo(u), iso = isoOf(u), mine = events.filter(e => e.date === iso), rems = remindersOn(iso), bs = info.bs;
    anchor?.classList.contains("pt-day") && anchor.classList.add("sel");
    const el = document.createElement("div"); el.className = "pt-pop" + (info.holiday ? " hol" : ""); el.dataset.u = u; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "मितिको छोटो विवरण");
    const lines = info.items.filter(i => i.kind !== "vrat").slice(0, 4).map(i => `<li class="${i.holiday ? "hol" : i.kind === "mine" ? "mine" : ""}">${esc(i.name)}${i.holiday ? " · बिदा" : ""}${festInfo(i.name) ? `<small class="pt-fi">${esc(festInfo(i.name))}</small>` : ""}${i.te && i.te !== "birth" ? ` <button type="button" class="pt-te-del" data-te-del="${esc(i.te)}" aria-label="हटाउनुहोस्">×</button>` : ""}</li>`).join("") +
      mine.map(e => `<li class="mine">★ ${esc(e.title)}</li>`).join("") + rems.map(r => `<li class="rem">⏰ ${esc(r.title)} <small>${hm(new Date(r.dueAt).getTime())}</small></li>`).join("");
    el.innerHTML = `<div class="pt-pop-head"><b>${np(bs.day)} ${bs.monthName}</b><span>${WEEK[info.weekday]} · ${info.ad.getUTCDate()} ${AD_MON[info.ad.getUTCMonth()]}</span><button type="button" class="pt-pop-x" aria-label="बन्द">×</button></div>
      <p class="pt-pop-tithi">${esc(info.paksha ? info.paksha.replace(" पक्ष", "") + " " : "")}${esc(info.tithi)} · ${esc(info.nakshatra)}</p>
      ${lines ? `<ul class="pt-pop-list">${lines}</ul>` : ""}
      <div class="pt-pop-btns"><button type="button" data-pp="rem">⏰ रिमाइन्डर</button><button type="button" data-pp="ev">★ मेरो दिन</button><button type="button" data-pp="tithi">↻ हरेक वर्ष यही तिथि</button><button type="button" data-pp="full">पूरा विवरण</button></div>
      <form class="pt-pop-form pt-pop-te" hidden><small>${esc(lunarKey(u)?.label || "")} — हरेक वर्ष यही तिथिमा देखिन्छ</small><input maxlength="80" placeholder="नाम: जस्तै आमाको जन्मदिन, बुबाको श्राद्ध" required aria-label="नाम"><div><select aria-label="प्रकार"><option value="birthday">जन्मदिन</option><option value="shraddha">श्राद्ध</option><option value="other">अरू</option></select><button type="submit">सुरक्षित</button></div></form>
      <form class="pt-pop-form" hidden><input maxlength="120" placeholder="के सम्झाउने?" required aria-label="रिमाइन्डर"><div><input type="time" value="08:00" aria-label="समय"><button type="submit">राख्नुहोस्</button></div></form>`;
    // shown right under the month grid (not floating over the dates), so the tapped day's details sit in view
    el.classList.add("inline");
    const grid = $("#ptGrid"); (grid || document.body).after(el); popEl = el;
    requestAnimationFrame(() => { const r = el.getBoundingClientRect(); if (r.bottom > window.innerHeight - 80 || r.top < 70) el.scrollIntoView({ behavior: "smooth", block: "center" }); });
    el.querySelector(".pt-pop-x").onclick = closePop;
    el.querySelector('[data-pp="full"]').onclick = () => { closePop(); openDay(u); };
    el.querySelector('[data-pp="ev"]').onclick = () => { closePop(); const f = $("#eventForm"), d = $("#eventDialog"); if (f && d) { f.reset(); $("#eventDate").value = iso; d.showModal(); } };
    const teForm = el.querySelector(".pt-pop-te"), form = el.querySelector(".pt-pop-form:not(.pt-pop-te)");
    el.querySelector('[data-pp="tithi"]').onclick = () => { teForm.hidden = !teForm.hidden; form.hidden = true; if (!teForm.hidden) teForm.querySelector("input").focus(); };
    teForm.onsubmit = e => {
      e.preventDefault(); const k = lunarKey(u), name = teForm.querySelector("input").value.trim(); if (!k || !name) return;
      saveTithiEvent({ id: "t" + Date.now().toString(36), name, kind: teForm.querySelector("select").value, amanta: k.amanta, tithi: k.tithi, from: iso });
      closePop(); render(); const nx = nextOccurrence(k, u + DAY); window.MeroApp?.toast?.(`सुरक्षित · अर्को पटक ${nx ? np(nx.bs.day) + " " + nx.bs.monthName + " " + np(nx.bs.year) : ""}`);
    };
    el.querySelectorAll("[data-te-del]").forEach(b => b.onclick = async () => { if (await MeroAsk.yes("यो तिथि सम्झना हटाउने?")) { removeTithiEvent(b.dataset.teDel); closePop(); render(); } });
    el.querySelector('[data-pp="rem"]').onclick = () => { form.hidden = !form.hidden; if (!form.hidden) form.querySelector("input").focus(); };
    form.onsubmit = e => {
      e.preventDefault();
      const title = form.querySelector("input").value.trim(), time = form.querySelector('input[type="time"]').value || "08:00";
      if (!title) return;
      const due = new Date(iso + "T" + time + ":00+05:45");
      if (window.MeroApp?.addReminder) { window.MeroApp.addReminder({ title, dueAt: due.toISOString() }); closePop(); render(); }
    };
    setTimeout(() => document.addEventListener("keydown", escKey, true), 0);
  }

  function openDay(u) {
    const info = dayInfo(u), iso = isoOf(u), mine = events.filter(e => e.date === iso);
    let dlg = $("#ptDayDialog");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "ptDayDialog"; dlg.className = "pt-dialog"; document.body.appendChild(dlg); }
    const bs = info.bs;
    dlg.innerHTML = `<div class="pt-dlg-head${info.holiday ? " hol" : ""}">
        <div><b>${np(bs.day)}</b><span>${bs.monthName} ${np(bs.year)}<small>${WEEK[info.weekday]} · ${info.ad.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</small></span></div>
        <button class="icon-btn" type="button" data-close aria-label="बन्द">×</button></div>
      <div class="pt-dlg-body">
        ${info.items.length || mine.length ? `<ul class="pt-items">${info.items.map(i => `<li class="${i.holiday ? "hol" : ""}">${esc(i.name)}${i.holiday ? " <em>बिदा</em>" : ""}</li>`).join("")}${mine.map(e => `<li class="mine">★ ${esc(e.title)}${e.note ? `<small>${esc(e.note)}</small>` : ""}</li>`).join("")}</ul>` : ""}
        <div class="pt-grid2">
          <div class="wide"><small>तिथि</small><b>${esc(info.lunar.purnimanta || "")} ${esc((info.paksha || "").replace(" पक्ष", ""))} ${esc(info.tithi)}</b><small>${dayTag(info.tithiEnd, info.utcDay)}${hm(info.tithiEnd)} सम्म, त्यसपछि ${esc(info.nextTithi)}</small></div>
          <div><small>चान्द्र मास (अमान्त)</small><b>${esc(info.lunar.amanta || "")}${info.lunar.isAdhika ? " (अधिक)" : ""}</b></div>
          <div><small>नक्षत्र</small><b>${esc(info.nakshatra)}</b></div>
          <div><small>योग</small><b>${esc(info.yoga)}</b></div>
          <div><small>करण</small><b>${esc(info.karana)}</b></div>
          <div><small>चन्द्र राशि</small><b>${esc(info.moonRashi || "—")}</b></div>
          <div><small>सूर्योदय</small><b>${hm(info.sunrise)}</b></div>
          <div><small>सूर्यास्त</small><b>${hm(info.sunset)}</b></div>
        </div>
        <div class="button-row"><button class="btn primary" type="button" id="ptAddEv">＋ यो दिनमा मेरो दिन थप्नुहोस्</button></div>
      </div>`;
    dlg.querySelector("[data-close]").onclick = () => dlg.close();
    dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
    dlg.querySelector("#ptAddEv").onclick = () => {
      dlg.close();
      const f = $("#eventForm"), d = $("#eventDialog");
      if (f && d) { f.reset(); $("#eventDate").value = iso; d.showModal(); }
    };
    dlg.showModal();
  }

  window.MeroPatro = { render, bsToAd, adToBs, adToBsAny, bsToAdAny,  dayInfo, BS, MONTHS, openDay, tithiEvents, lunarKey, nextOccurrence };
})();
