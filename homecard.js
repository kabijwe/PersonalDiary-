/* Mero Diary · गृहपृष्ठ समय कार्ड (प्रयोगकर्ताले स्वीकृत गरेको ढाँचा ५):
   माथि: रातो गते + ठुलो सेतो बार, मुनि सेकेन्डसहित ठुलो घडी; दायाँ मौसम चिह्न र ठुलो तापक्रम।
   त्यसपछि महिना/ई.सं., मौसम र न्यून/अधिकतम, तिथि; स्थानका सबै विवरण साना रातो चिह्नसहित एकै लाइनमा;
   अन्त्यमा "ऋतु विचार": ऋतु र अहिलेको मौसमअनुसार १५–२० शब्दको सुझाव।
   app.js ले पुराना id (clock, timeBsDate …) मा नै लेख्छ; ती लुकाइन्छन् र यहाँ पढेर देखाइन्छ। बाकस वा रेखा छैन। */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const NE = "०१२३४५६७८९", np = v => String(v).replace(/\d/g, d => NE[d]), toEn = s => String(s).replace(/[०-९]/g, d => NE.indexOf(d));
  const txt = id => ($("#" + id)?.textContent || "").trim();
  const wx = () => { try { const w = JSON.parse(localStorage.getItem("kabijwe.weather") || "null"); return w && (!w.fetched || Date.now() - w.fetched < 6 * 3600e3) ? w : null; } catch { return null; } };
  const ok = v => v && !/--|लोड|पर्खँदै|उपलब्ध छैन|गणना|loading|unavailable|not available/i.test(v);

  // साना stroke चिह्न (इन्टरनेट नचाहिने)
  const P = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
    cloud: '<path d="M7 18h10a4 4 0 00.5-8A6 6 0 006 9.5 4.3 4.3 0 007 18z"/>',
    fog: '<path d="M7 13h10a4 4 0 00.5-8A6 6 0 006 4.5 4.3 4.3 0 007 13z"/><path d="M4 17h16M6 21h12"/>',
    rain: '<path d="M7 14h10a4 4 0 00.5-8A6 6 0 006 5.5 4.3 4.3 0 007 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>',
    storm: '<path d="M7 14h10a4 4 0 00.5-8A6 6 0 006 5.5 4.3 4.3 0 007 14z"/><path d="M12 14l-2 4h4l-2 4"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    mount: '<path d="M3 20l6-11 4 7 3-4 5 8z"/>',
    target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z"/>',
    wind: '<path d="M3 8h10a3 3 0 10-3-3M3 12h15a3 3 0 11-3 3M3 16h7"/>',
    walk: '<circle cx="13" cy="4" r="2"/><path d="M10 21l2-6 3 3v3M9 12l2-4 4 2 2 3M11 8l-2 4"/>',
    therm: '<path d="M14 14V5a2 2 0 00-4 0v9a4 4 0 104 0z"/>',
    leaf: '<path d="M5 19c8 0 14-6 14-14-8 0-14 6-14 14z"/><path d="M5 19l7-7"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    umb: '<path d="M3 12a9 9 0 0118 0z"/><path d="M12 12v7a2 2 0 004 0"/>',
    gust: '<path d="M3 7h9a2.5 2.5 0 10-2.5-2.5M3 12h14a2.5 2.5 0 11-2.5 2.5M3 17h5M12 17h3"/>',
    stars: '<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>'
  };
  // रातिको मौसम चिह्न: आजको चन्द्र-उमेरअनुसार भरिँदै जाने जून (औँसी खाली, पूर्णिमा पूरा)
  function moonPhase() { const age = (((Date.now() - 947182440000) / 864e5) % 29.530588 + 29.530588) % 29.530588; return age / 29.530588; }
  // जून: बाहिरी गोलो रेखा छैन, उज्यालो भाग मात्र। औँसीमा छेउमा पातलो रातो धर्का, अर्धचन्द्रमा आधा गोलो, पूर्णिमामा पूरा गोलो।
  function moonShape(p, r) {
    if (p < 0.034 || p > 0.966) return `<path d="M0 ${-r}A${r} ${r} 0 0 ${p < 0.5 ? 1 : 0} 0 ${r}" fill="none" stroke-width="1.8" stroke-linecap="round" class="hc-moon-edge"/>`;
    if (Math.abs(p - 0.5) < 0.017) return `<circle r="${r}"/>`;
    const q = p < 0.5 ? Math.max(p, 0.06) : Math.min(p, 0.94);     // पातलो जून पनि देखियोस्
    const rx = (r * Math.abs(Math.cos(2 * Math.PI * q))).toFixed(2);
    return q < 0.5 ? `<path d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${q < 0.25 ? 0 : 1} 0 ${-r}z"/>` : `<path d="M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${rx} ${r} 0 0 ${q < 0.75 ? 0 : 1} 0 ${-r}z"/>`;
  }
  function moonSvg(cls) {
    return `<svg class="${cls} hc-moon" viewBox="-12 -12 24 24" aria-hidden="true"><g class="hc-moon-f">${moonShape(moonPhase(), 9)}</g></svg>`;
  }
  window.MeroMoonShape = moonShape;
  function moonStatus() {
    const p = moonPhase(), ill = Math.round((1 - Math.cos(2 * Math.PI * p)) / 2 * 100);
    const name = p < 0.034 || p > 0.966 ? "औँसी" : p < 0.22 ? "बढ्दो पातलो जून" : p < 0.28 ? "अर्धचन्द्र (बढ्दो)" : p < 0.47 ? "बढ्दो जून" : p < 0.53 ? "पूर्णिमा" : p < 0.72 ? "घट्दो जून" : p < 0.78 ? "अर्धचन्द्र (घट्दो)" : "घट्दो पातलो जून";
    return { name, ill };
  }
  const ic = (k, cls = "hc-i") => k === "moonphase" ? moonSvg(cls) : `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
  const isNight = w => { const now = Date.now(), sr = w?.sunrise ? Date.parse(w.sunrise + "+05:45") : NaN, ss = w?.sunset ? Date.parse(w.sunset + "+05:45") : NaN; if (Number.isFinite(sr) && Number.isFinite(ss)) { const d = new Date(now), base = Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(d) + "T00:00:00+05:45"), off = x => (x - Date.parse(new Date(x).toISOString().slice(0, 10) + "T00:00:00+05:45")); return now - base < off(sr) || now - base > off(ss); } const h = +new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", hourCycle: "h23" }).format(new Date()); return h >= 18 || h < 6; };
  function wxIcon(w, cond) {
    const c = w?.code, n = isNight(w);
    if (c >= 95 || /चट्याङ/.test(cond)) return "storm";
    if ((c >= 71 && c <= 77) || c === 85 || c === 86 || /हिउँ/.test(cond)) return "snow";
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || /वर्षा|झरी|बौछार/.test(cond)) return "rain";
    if (c === 45 || c === 48 || /कुहिरो/.test(cond)) return "fog";
    if (c === 2 || c === 3 || /बादल/.test(cond)) return "cloud";
    return n ? "stars" : "sun";
  }

  const SEASON = { "वसन्त": "न धेरै जाडो न गर्मी, रमाइलो समय", "ग्रीष्म": "चर्को घाम र गर्मीको समय", "वर्षा": "झरी, पहिरो र बाढीको समय",
    "शरद": "सफा आकाश र स्वच्छ हावाको समय", "हेमन्त": "चिसो बढ्दो, बिहान कुहिरो लाग्ने समय", "शिशिर": "कठ्याङ्ग्रिने चिसो र शीतलहरको समय" };
  // ऋतु विचार: ऋतु + अहिलेको मौसम विवरण + सुझाव, करिब २० शब्द (१८–२२)
  const SEASON_SHORT = { "वसन्त": "वसन्तमा न जाडो न गर्मी", "ग्रीष्म": "ग्रीष्ममा घाम चर्को हुन्छ", "वर्षा": "वर्षामा झरी र पहिरोको डर हुन्छ",
    "शरद": "शरदमा आकाश सफा हुन्छ", "हेमन्त": "हेमन्तमा चिसो बढ्दो छ", "शिशिर": "शिशिरमा कठ्याङ्ग्रिने चिसो हुन्छ" };
  const words = s => s.trim().split(/\s+/).filter(Boolean).length;
  function tip(season, t, cond, w) {
    const night = isNight(w), rain = Number.isFinite(w?.rainProbability) ? w.rainProbability : 0;
    const hum = Number.isFinite(w?.hum) ? Math.round(w.hum) : null, wind = Number.isFinite(w?.wind) ? w.wind : null;
    const facts = [Number.isFinite(t) ? "अहिले " + np(Math.round(t)) + "°C" : "", ok(cond) ? cond : "", hum != null ? "आर्द्रता " + np(hum) + "%" : "", rain >= 30 ? "वर्षाको सम्भावना " + np(Math.round(rain)) + "%" : ""].filter(Boolean);
    const adv = [];                                                     // महत्त्वको क्रममा
    const wet = /वर्षा|झरी|बौछार|चट्याङ/.test(cond) || rain >= 60;
    if (wet) adv.push("बाहिर जाँदा छाता बोक्नुहोस्");
    if (Number.isFinite(t)) adv.push(t < 5 ? "बाक्लो न्यानो लुगा, टोपी र पन्जा लगाउनुहोस्" : t < 12 ? "न्यानो लुगा लगाउनुहोस्" : t < 20 ? "हल्का न्यानो लुगा लगाउनुहोस्" : t < 28 ? (wet ? "चिप्लो बाटोमा होसियार हुनुहोस्" : "बाहिर घुम्न राम्रो मौसम छ") : "पानी धेरै पिउनुहोस् र टोपी लगाउनुहोस्");
    if (/कुहिरो/.test(cond) || ((season === "हेमन्त" || season === "शिशिर") && Number.isFinite(t) && t < 15)) adv.push("बिहान कुहिरोमा सवारी बिस्तारै चलाउनुहोस्");
    if (/हिउँ/.test(cond)) adv.push("बाटो चिप्लो हुन सक्छ, होसियार हुनुहोस्");
    if (wind != null && wind > 25) adv.push("हावा चल्ने भएकाले होसियार हुनुहोस्");
    if (Number.isFinite(t) && t < 12) adv.push(night ? "सुत्नुअघि तातो पानी पिउनुहोस्" : "दिउँसो घाम ताप्नुहोस्");
    else if (Number.isFinite(t) && t >= 28) adv.push("दिउँसो चर्को घाममा कम निस्कनुहोस्");
    else adv.push(night ? "राति राम्रोसँग आराम गर्नुहोस्" : "ताजा फलफूल र पानी लिनुहोस्");
    const head = SEASON_SHORT[season] || "", fact = facts.length ? facts.join(", ") : "";
    let out = [head, fact].filter(Boolean).join("; ") + "। ";
    const picked = [];
    for (const a of adv) { if (words(out + picked.concat(a).join(", ")) > 22) continue; picked.push(a); if (words(out + picked.join(", ")) >= 18) break; }
    out += picked.join(", ") + "।";
    return out.trim();
  }
  // आउँदा कुरा: रिमाइन्डर, आफ्ना विशेष दिन र पात्रोका पर्व (नजिकका २ वटा)
  // देखाउने नियम: रिमाइन्डर सुरु हुनु १५ मिनेटअघिदेखि सकिने समयसम्म मात्र (सकिने समय नभए सुरु भएको ३० मिनेटसम्म);
  // आफ्ना विशेष दिन र पात्रोका पर्व/बिदा त्यही दिन मात्र। अग्रिम दिनहरूमा केही नदेखाउने।
  function upcoming() {
    const S = window.MeroApp?.state || {}, now = Date.now(), out = [];
    const ymdN = ms => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(ms)), today = ymdN(now);
    const part = ms => { const h = +new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", hourCycle: "h23" }).format(new Date(ms)); return h < 4 ? "राति " : h < 12 ? "बिहान " : h < 16 ? "दिउँसो " : h < 19 ? "बेलुका " : "राति "; };
    const clock = ms => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms)).split(":").map(Number); return np((p[0] % 12 || 12) + ":" + String(p[1]).padStart(2, "0")); };
    const CAT = { work: "काम", medicine: "औषधि", meeting: "भेटघाट", bill: "बिल", birthday: "जन्मदिन", other: "रिमाइन्डर" }, REP = { daily: "हरेक दिन", weekly: "हरेक हप्ता", monthly: "हरेक महिना", yearly: "हरेक वर्ष" };
    (S.reminders || []).forEach(r => {
      if (r.done || (r.dismissed && !r.repeat)) return;
      const t = +new Date(r.dueAt); if (!Number.isFinite(t)) return;
      const endT = Number.isFinite(+new Date(r.endAt)) && +new Date(r.endAt) > t ? +new Date(r.endAt) : t + 30 * 60000;
      if (now < t - 15 * 60000 || now > endT) return;
      const m = Math.round((t - now) / 60000), state = m > 0 ? np(m) + " मिनेटपछि सुरु" : now <= endT ? "चलिरहेको" + (r.endAt ? " · " + part(endT) + clock(endT) + " सम्म" : "") : "";
      out.push({ t, icon: "bell", title: r.title || "रिमाइन्डर", when: [part(t) + clock(t), state, CAT[r.category || r.cat] || "रिमाइन्डर", REP[r.repeat], (r.note || "").trim()].filter(Boolean).join(" · "), page: "reminders" });
    });
    (S.events || []).forEach(e => { if (e.date === today) out.push({ t: now + 1, icon: "cal", title: e.title || "विशेष दिन", when: ["आज", (e.note || "").trim()].filter(Boolean).join(" · "), page: "calendar" }); });
    try { const M = window.MeroPatro; if (M?.dayInfo) { const u = Date.parse(today + "T00:00:00Z"), items = (M.dayInfo(u).items || []).filter(x => x.kind !== "intl" || x.holiday); if (items.length) out.push({ t: now + 2, icon: "star", title: items[0].name, when: ["आज", items[0].holiday ? "बिदा" : "पर्व", items.slice(1, 3).map(x => x.name).join(", ")].filter(Boolean).join(" · "), page: "calendar" }); } } catch {}
    return out.sort((a, b) => a.t - b.t).slice(0, 1);
  }
  let block = null, last = "";
  function paint() {
    if (!block) return;
    const w = wx(), weekday = txt("timeCardTitle"), clock = txt("clock");
    const bsTxt = txt("timeBsDate").replace(/\s*\(अनुमानित\)/, ""), bsM = bsTxt.match(/^([0-9०-९]{1,2})\s+(.*)$/);
    const gate = bsM ? bsM[1] : "", monthYear = bsM ? bsM[2] : bsTxt, ad = txt("timeAdDate");
    const tTxt = txt("weatherTemp"), said = txt("weatherCondition"), cond = !ok(said) && ok(w?.condition) && Number.isFinite(w?.temp) ? w.condition : said, t = Number.isFinite(w?.temp) ? w.temp : parseFloat(toEn(tTxt).replace(/[^\d.-]/g, ""));
    const season = txt("seasonName").replace(/^ऋतु\s*[·:：]?\s*/, "").trim();
    const alt = (txt("locationAltitude").match(/[0-9०-९][0-9०-९.,]*/) || [""])[0], acc = (txt("locationAccuracy").match(/±\s*[0-9०-९][0-9०-९.,]*/) || [""])[0];
    const coords = txt("locationCoordinates").replace(/^निर्देशा[ङ्]+क[:\s]*/, "");
    // GPS गति: app.js को पाठबाट, नभए पछिल्लो GPS fix बाट, नभए "—"
    let speed = (txt("locationMotion").match(/मेरो गति\s*([^·(]*)/) || [])[1] || "";
    if (!speed.trim()) { try { const f = JSON.parse(localStorage.getItem("kabijwe.location.fix") || "null"); if (f && Number.isFinite(f.speed)) speed = np((f.speed * 3.6).toFixed(1)).replace(/\.०$/, "") + " km/h"; } catch {} }
    speed = "गति " + (speed.trim() || "—");
    const n1 = v => np(Number(v).toFixed(1)).replace(/\.०$/, ""), DIRS = ["उत्तर", "उत्तर-पूर्व", "पूर्व", "दक्षिण-पूर्व", "दक्षिण", "दक्षिण-पश्चिम", "पश्चिम", "उत्तर-पश्चिम"];
    const wind = w && Number.isFinite(w.wind) ? n1(w.wind) + " km/h" : "";
    const gust = w && Number.isFinite(w.gust) ? "झोक्का " + n1(w.gust) : "";
    const minmax = w && Number.isFinite(w.tempMin) && Number.isFinite(w.tempMax) ? np(Math.round(w.tempMin)) + "°/" + np(Math.round(w.tempMax)) + "°" : "";
    const tempOk = Number.isFinite(w?.temp) || ok(tTxt) && Number.isFinite(t);      // while newer weather is on its way, what is known stays in its place
    const key = [JSON.stringify(upcoming()), txt("pNakshatra"), moonPhase().toFixed(3), w?.visibility, w?.apparent, w?.rainProbability, w?.cloud, w?.gust, weekday, gate, monthYear, ad, tTxt, cond, minmax, txt("timeTithi"), txt("placeName"), alt, acc, coords, speed, wind, w?.hum, season, isNight(w)].join("|");
    // the button that keeps this moment says where one is
    const place = () => { const b = $("#timeLocationBtn"), t = b?.querySelector(".loc-text"); if (!t || b.disabled) return; const n = txt("placeName"), good = ok(n) && !/^(GPS|स्थान)/.test(n), l = window.MeroTools?.last(), own = good && l && l.place === n && window.MeroThau?.own(l), s = good ? own || n.split(",")[0].trim() : ""; if (s && t.dataset.placed !== s + document.documentElement.lang || s && !t.firstElementChild) { const w = localStorage.getItem("mero.lang") === "en" ? "Keep the details of this place" : "यो ठाउँको विवरण राख्नुहोस्"; t.dataset.placed = s + document.documentElement.lang; t.dataset.noI18n = ""; t.innerHTML = `<b>${esc(s)}</b><small>${w}</small>`; b.setAttribute("aria-label", s + ": " + w); } };
    place();
    const clk = block.querySelector(".hc-clock"); if (clk && clk.textContent !== clock) clk.textContent = clock;
    if (key === last) { if (!grown) grow(); return; } last = key; grown = 0;
    const item = (k, v, strong) => v ? `<span>${ic(k)}${strong ? `<b>${esc(v)}</b>` : esc(v)}</span>` : "";
    const eng = /^(\d\d?) (\S+) (\d{4})$/.exec(toEn(ad)), tithi = (/(?:पक्ष|paksha)\s+(\S+)/i.exec(txt("timeTithi")) || [])[1] || "";
    const ms = moonStatus(), ups = upcoming();
    const tp = tip(season, Number.isFinite(t) ? t : NaN, cond, w);
    block.innerHTML = `
      <div class="hc-top">
        <div class="hc-l1"><span class="hc-gate">${esc(gate)}</span><span class="hc-day">${esc(weekday)}</span></div>
        ${tempOk ? `<div class="hc-temp"><span class="hc-mn">${tithi ? `<i>${esc(tithi)}</i>` : ""}<i aria-label="जूनको उज्यालो भाग">${np(ms.ill)}%</i></span>${ic("moonphase", "hc-wi hc-mi")}${ic(wxIcon(w, cond), "hc-wi")}<span class="hc-tn">${esc(np(Math.round(t)))}</span><span class="hc-tu">°C</span></div>` : "<span></span>"}
        <div class="hc-clock" aria-live="off">${esc(clock)}</div>
        <div class="hc-cond">${ok(cond) ? `<span>${esc(cond)}</span>` : ""}${w && Number.isFinite(w.tempMax) && Number.isFinite(w.tempMin) ? `<span class="hc-hl"><b>↑${esc(np(Math.round(w.tempMax)))}°</b> ↓${esc(np(Math.round(w.tempMin)))}°</span>` : ""}</div>
      </div>
      ${ups.length ? `<div class="hc-up hc-upline">${ups.map(u => `<button type="button" class="hc-upi" data-hc-page="${u.page}">${ic(u.icon)}<span class="hc-upt">${esc(u.title.split(/\s+/).slice(0, 3).join(" "))}</span><small>${esc(u.when)}</small></button>`).join("")}</div>` : ""}
      <div class="hc-row"><span>${esc(monthYear)}</span>${eng ? `<span class="hc-en" lang="en" aria-label="${eng[1]} ${eng[2]} ${eng[3]}"><b>${eng[1]}</b><span><i>${eng[2]}</i><i>${eng[3]}</i></span></span>` : ad ? `<span>${esc(ad)}</span>` : ""}</div>
      ${ok(txt("timeTithi")) ? `<div class="hc-tithi">${ic("moon")}${esc(txt("timeTithi"))}${ok(txt("pNakshatra")) && txt("pNakshatra") !== "—" ? " · " + esc(txt("pNakshatra").replace(/\s*नक्षत्र$/, "")) + " नक्षत्र" : ""}</div>` : ""}
      <div class="hc-items">${item("pin", (n => { const l = window.MeroTools?.last(), o = l && l.place === n && window.MeroThau?.own(l); return o ? o + " · " + n : n; })(txt("placeName")), true)}${item("mount", alt ? alt + " मि." : "")}${item("target", acc ? acc + " मि." : "")}${item("walk", speed)}${item("therm", w && Number.isFinite(w.apparent) ? "महसुस " + np(Math.round(w.apparent)) + "°" : "")}${item("wind", wind)}${item("gust", gust)}${item("umb", w && Number.isFinite(w.rainProbability) ? "वर्षा " + np(Math.round(w.rainProbability)) + "%" : "")}${item("cloud", w && Number.isFinite(w.cloud) ? "बादल " + np(Math.round(w.cloud)) + "%" : "")}${item("drop", w && Number.isFinite(w.hum) ? "आर्द्रता " + np(Math.round(w.hum)) + "%" : "")}${item("eye", w && Number.isFinite(w.visibility) ? "दृश्यता " + (w.visibility >= 1000 ? np(Math.round(w.visibility / 1000)) + " कि.मि." : np(Math.round(w.visibility)) + " मि.") : "")}${item("globe", coords && ok(coords) ? coords + " · Asia/Kathmandu" : "")}</div>
      ${season || tp ? `<div class="hc-ritu"><span class="hc-rl">${ic(Number.isFinite(t) && t < 12 ? "snow" : Number.isFinite(t) && t > 27 ? "therm" : "leaf")}ऋतु विचार${season ? " · " + esc(season) : ""}</span> ${esc(tp)}</div>` : ""}`;
    grow();
    place();
  }
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  /* Larger letters, and nothing else: the card keeps its lines, their order, what stands on each, and its height. The small size is measured first;
     then every part grows as long as the same words stay on the same line */
  const PARTS = [["--g1", [".hc-tithi"], 15], ["--g2", [".hc-items"], 14], ["--g3", [".hc-ritu"], 14.6]];
  function rows(e) {      // what begins each line
    if (!e) return ""; const r = document.createRange(), w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), o = []; let last = null, i = 0;
    while (w.nextNode()) for (const m of w.currentNode.data.matchAll(/\S+/g)) { r.setStart(w.currentNode, m.index); r.setEnd(w.currentNode, m.index + m[0].length); const q = r.getBoundingClientRect(); if (last == null || q.top > last + q.height * .6) { o.push(i); last = q.top; } i++; } return o.join();
  }
  let grown = 0;
  function grow() {
    const card = $("#timeCard"); if (!block?.offsetWidth || !card) return; grown = block.offsetWidth; const on = s => block.querySelector(s), set = (k, v) => block.style.setProperty(k, v + "px"); block.classList.remove("big"); set("--gp", 0);
    const high = block.offsetHeight, was = PARTS.map(([k, l]) => [parseFloat(getComputedStyle(on(l[0]) || block).fontSize), l.map(s => rows(on(s)))]), now = was.map(x => x[0]); was.forEach((x, i) => set(PARTS[i][0], x[0])); block.classList.add("big");
    PARTS.forEach(([k, l, most], i) => { if (!on(l[0])) return; let a = was[i][0], b = most, same = () => l.every((s, j) => rows(on(s)) === was[i][1][j]); for (let n = 0; n < 5; n++) { const m = (a + b) / 2; set(k, m); same() ? a = m : b = m; } now[i] = a; set(k, a); });
    for (let n = 0; n < 12 && block.offsetHeight > high; n++) PARTS.forEach(([k], i) => { now[i] = Math.max(was[i][0], now[i] - .25); set(k, now[i]); }); if (block.offsetHeight > high) return block.classList.remove("big");
    const n = new Set([...block.querySelectorAll(".hc-items>span")].map(x => x.offsetTop)).size + (on(".hc-ritu") ? 1 : 0); if (n) { set("--gp", Math.max(0, high - 9 - block.offsetHeight) / n); if (block.offsetHeight > high) set("--gp", 0); }      // and the card stays as tall as it was
  }
  document.fonts?.ready.then(() => grow());
  function boot() {
    const card = $("#timeCard"), grid = $("#timeCard .time-overview-grid"); if (!card || !grid || !$("#clock")) return setTimeout(boot, 300);
    if (!$("#hcBlock")) { block = document.createElement("div"); block.id = "hcBlock"; block.className = "hc5"; grid.prepend(block); } else block = $("#hcBlock");
    card.classList.add("hc5-on");
    block.addEventListener("click", e => { const b = e.target.closest("[data-hc-page]"); if (b) document.querySelector(`.nav-item[data-page="${b.dataset.hcPage}"]`)?.click(); });
    if (window.ResizeObserver) new ResizeObserver(() => { if (block.offsetWidth && Math.abs(block.offsetWidth - grown) > 1) requestAnimationFrame(grow); }).observe(block);      // another width, or the page shown for the first time
    paint(); setInterval(paint, 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
