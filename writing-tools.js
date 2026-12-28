/* Mero Diary · लेख्ने औजार
   - "✦ स्वतः लेख" panel: the day's summary, पञ्चाङ्ग, मौसम, स्थान, आम्दानी/खर्च, महिनाको हिसाब, आजका काम, बैठक, यात्रा,
     FTTH साइट, हप्ताको समीक्षा, भविष्यको पत्र … — nothing is written into a page until one is tapped
   - "✎ कविता": the page becomes a clean poem (title + lines), with its own book layout
   - शीर्षकबाट सुझाव: a title like "आजको खर्च" offers the matching template
   - वर्ग (category) for every page, guessed if not chosen, and a filter row on the diary list
   - share a page as clean text (all day details stay saved behind the red dot) */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = () => window.MeroApp;
  const toast = m => app()?.toast?.(m);
  const np = v => String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const num = v => +String(v).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).replace(/,/g, "");
  const ok = v => v != null && v !== "" && !/--|लोड|उपलब्ध छैन|गणना|अनुमति|पर्खँदै|^—$/.test(String(v));
  const hm = v => { const m = String(v || "").match(/(?:T|^)(\d{1,2}):(\d{2})/); if (!m) return ""; const h = +m[1]; return (h < 12 ? "बिहान " : h < 17 ? "दिउँसो " : "साँझ ") + np((h % 12 || 12) + ":" + m[2]); };

  const CATS = [["diary", "दैनिकी"], ["poem", "कविता"], ["money", "हिसाब"], ["work", "काम"], ["health", "स्वास्थ्य"], ["travel", "यात्रा"], ["learn", "सिकाइ"], ["note", "विचार / नोट"], ["letter", "पत्र"]];
  const catName = k => (CATS.find(c => c[0] === k) || CATS[0])[1];
  function guess(title, content, type) {
    if (type === "poem") return "poem";
    const t = (title || "") + "\n" + (content || "");
    if (/आम्दानी|खर्च|हिसाब|रु\.?\s*[\d०-९]/.test(t)) return "money";
    if (/FTTH|साइट|बैठक|कार्यालय|अफिस|ग्राहक|meeting/i.test(t)) return "work";
    if (/व्यायाम|workout|निद्रा|औषधि|डाक्टर|जिम|योग/i.test(t)) return "health";
    if (/यात्रा|घुम्न|ट्रेक|बाटो|गन्तव्य/.test(t)) return "travel";
    if (/सिकाइ|सिकेँ|किताब|पढेको/.test(t)) return "learn";
    if (/प्रिय |भविष्यको म/.test(t)) return "letter";
    return "diary";
  }
  const catOf = e => e.category || guess(e.title, e.content, e.type);
  let activeCat = "all";

  /* ---- generators ---- */
  const ctx = () => app()?.editorContext || {};
  function panchang() {
    const c = ctx(), parts = [];
    if (ok(c.bsDate)) parts.push("वि.सं. " + c.bsDate + (ok(c.weekday) ? ", " + c.weekday : ""));
    if (ok(c.tithi)) parts.push((ok(c.paksha) ? String(c.paksha).replace(/\s*पक्ष$/, "") + " पक्षको " : "") + c.tithi + " तिथि");
    if (ok(c.nakshatra)) parts.push(c.nakshatra + " नक्षत्र" + (ok(c.nakshatraPada) ? " (" + c.nakshatraPada + ")" : ""));
    if (ok(c.yoga)) parts.push(c.yoga + " योग"); if (ok(c.karana)) parts.push(c.karana + " करण");
    if (ok(c.moonRashi)) parts.push("चन्द्रमा " + c.moonRashi + " राशिमा"); if (ok(c.sunRashi)) parts.push("सूर्य " + c.sunRashi + " राशिमा");
    const sun = [ok(c.sunrise) && "सूर्योदय " + hm(c.sunrise), ok(c.sunset) && "सूर्यास्त " + hm(c.sunset)].filter(Boolean);
    if (sun.length) parts.push(sun.join(", "));
    const season = String(c.season || "").replace(/^ऋतु\s*[·:：]?\s*/, "").trim(); if (season) parts.push(season + " ऋतु");
    return parts.length ? "# आजको पञ्चाङ्ग\n" + parts.join("। ") + "।" : "";
  }
  function weather() {
    const c = ctx(), p = [];
    if (ok(c.weatherTemp)) p.push("तापक्रम " + c.weatherTemp + (c.apparentTemperature != null ? " (महसुस " + np(Math.round(c.apparentTemperature)) + "°C)" : ""));
    if (ok(c.weatherCondition)) p.push((window.MeroStory?.icon(c.weatherCondition) + " " + c.weatherCondition).trim());
    if (c.tempMin != null && c.tempMax != null) p.push("न्यूनतम " + np(Math.round(c.tempMin)) + "° / अधिकतम " + np(Math.round(c.tempMax)) + "°");
    if (c.humidity != null) p.push("आर्द्रता " + np(Math.round(c.humidity)) + "%");
    if (c.windKmh != null) p.push("हावा " + np(Math.round(c.windKmh)) + " km/h");
    if (c.usAqi != null) p.push("AQI " + np(Math.round(c.usAqi)));
    return p.length ? "# आजको मौसम\n" + p.join(" · ") : "";
  }
  function place() {
    const c = ctx(), p = [];
    if (ok(c.place)) p.push(c.place);
    if (Number.isFinite(c.altitudeM)) p.push(np(Math.round(c.altitudeM)) + " मिटर उचाइ");
    if (Number.isFinite(c.latitude)) p.push(np(Number(c.latitude).toFixed(4)) + ", " + np(Number(c.longitude).toFixed(4)));
    const Y = window.MeroStory, l = Y?.gps(todayYmd()) || [], go = l.length ? Y.placesOf(l) : [], m = l.length > 1 && window.MeroTrips?.metrics(l), way = go.length > 1 || m && m.dist >= .5 ? "आज गएको बाटो: " + go.join(" → ") + (m && m.dist >= .5 ? " (करिब " + np(m.dist.toFixed(1)) + " कि.मि.)" : "") : "";
    return p.length || way ? "# आज म यहाँ छु\n" + [p.join(" · "), way].filter(Boolean).join("\n") : "";
  }
  function moneyMonth() {
    const month = new Date().toISOString().slice(0, 7), list = (app()?.state.entries || []).filter(e => (e.date || "").startsWith(month));
    let inc = 0, exp = 0; const items = [], own = (app()?.state.expenses || []).filter(x => !x.fromDiary && String(x.date).startsWith(month) && x.type !== "transfer");
    own.forEach(x => { const v = +x.amount || 0; if (x.type === "income") inc += v; else { exp += v; items.push([window.MeroExpenses?.catName("expense", x.cat) || "अन्य", v]); } });
    if (!own.length) list.forEach(e => String(e.content || "").split("\n").forEach(l => {
      const m = l.match(/रु\.?\s*([\d०-९,]+(?:\.\d+)?)/); if (!m) return; const v = num(m[1]); if (!v) return;
      if (/आम्दानी|कमाइ|तलब/.test(l)) inc += v; else if (!/बचत|जम्मा|बाँकी/.test(l)) { exp += v; items.push([l.replace(/^[-•\s]+/, "").replace(/:?\s*रु.*/, "").trim() || "अन्य", v]); }
    }));
    if (!inc && !exp) return "# यो महिनाको हिसाब\nयो महिनाका पानामा “रु ५००” जस्तो लेखिएको रकम भेटिएन।";
    const by = {}; items.forEach(([k, v]) => by[k] = (by[k] || 0) + v);
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => "- " + k + ": रु " + np(v.toLocaleString("en-IN")));
    const f = v => "रु " + np(v.toLocaleString("en-IN"));
    return "# यो महिनाको हिसाब\nजम्मा आम्दानी: " + f(inc) + "\nजम्मा खर्च: " + f(exp) + "\nबाँकी: " + f(inc - exp) + (top.length ? "\nसबैभन्दा धेरै खर्च:\n" + top.join("\n") : "");
  }
  function todayTasks() {
    const T = app()?.state.tasks, items = Array.isArray(T) ? T : (T?.items || []);
    const open = items.filter(x => x && !x.done).slice(0, 10), done = items.filter(x => x && x.done && (x.doneAt || 0) > Date.now() - 864e5).slice(0, 6);
    return "# आजका काम\n" + (open.length ? open.map(x => "☐ " + (x.title || x.text || "")).join("\n") : "☐ \n☐ \n☐ ") + (done.length ? "\nसकिएका:\n" + done.map(x => "☑ " + x.title).join("\n") : "");
  }
  function habitsToday() {
    const H = app()?.state.habits; if (!H?.list?.length) return "# आजका बानी\n☐ पानी\n☐ हिँडाइ\n☐ पढाइ";
    const d = new Date().toISOString().slice(0, 10), log = H.log?.[d] || [];
    return "# आजका बानी\n" + H.list.map(h => (log.includes(h.id) ? "☑ " : "☐ ") + h.name).join("\n");
  }
  function moon() {
    const age = (((Date.now() - 947182440000) / 864e5) % 29.530588 + 29.530588) % 29.530588;
    const ill = Math.round((1 - Math.cos(2 * Math.PI * age / 29.530588)) / 2 * 100);
    const name = age < 1.5 ? "औँसी नजिक" : age < 7 ? "बढ्दो जुन (शुक्ल)" : age < 8.5 ? "आधा जुन (शुक्ल अष्टमी नजिक)" : age < 14 ? "बढ्दो जुन, पूर्णिमातिर" : age < 16 ? "पूर्णिमा नजिक" : age < 22 ? "घट्दो जुन (कृष्ण)" : age < 23.5 ? "आधा जुन (कृष्ण अष्टमी नजिक)" : age < 28 ? "घट्दो जुन, औँसीतिर" : "औँसी नजिक";
    const c = ctx();
    return "# आजको जुन र आकाश\nचन्द्रमा " + name + ", करिब " + np(ill) + "% उज्यालो, उमेर " + np(age.toFixed(1)) + " दिन।" + (ok(c.moonRashi) ? " चन्द्रमा " + c.moonRashi + " राशिमा।" : "") + (ok(c.sunset) ? " सूर्यास्त " + hm(c.sunset) + "।" : "");
  }
  function planets() {
    const pl = (ctx().planets || []).filter(g => g?.name);
    return pl.length ? "# नवग्रह\n" + pl.map(g => "- " + g.name + ": " + [g.rashi, g.degreeText, g.retrograde ? "वक्री" : ""].filter(Boolean).join(" · ")).join("\n") : "";
  }
  function festival() {
    try {
      const P = window.MeroPatro; if (!P?.dayInfo) return "";
      const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date());
      const info = P.dayInfo(Date.parse(ymd + "T00:00:00Z")), names = (info.items || []).map(i => i.name + (i.holiday ? " (बिदा)" : ""));
      return "# आजको दिन\n" + (ctx().bsDate || "") + (names.length ? "\nआज: " + names.join(", ") : "\nआज पात्रोमा कुनै पर्व छैन।");
    } catch { return ""; }
  }
  function yearAgo() {
    const md = new Date().toISOString().slice(5, 10), y = new Date().getFullYear();
    const old = (app()?.state.entries || []).filter(e => (e.date || "").slice(5, 10) === md && +(e.date || "").slice(0, 4) < y).sort((a, b) => (b.date > a.date ? 1 : -1));
    if (!old.length) return "# यही दिन पहिले\nपहिलेका वर्षमा यही दिन कुनै पाना लेखिएको छैन।";
    return "# यही दिन पहिले\n" + old.slice(0, 3).map(e => "- " + np(e.date.slice(0, 4)) + ": " + (e.title || "") + (e.content ? " — " + String(e.content).replace(/\s+/g, " ").slice(0, 90) + "…" : "")).join("\n");
  }
  const T = (title, lines) => "# " + title + "\n" + lines.join("\n");
  /* ---- लामो दिनको विवरण: एपमा भएका साँचो डाटाबाट मात्र (नक्कली कुरा लेखिँदैन) ---- */
  const todayYmd = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date());
  const strip = t => String(t || "").replace(/^# .*\n?/, "").trim();
  // रकम "रु" बिना लेखिन्छ, ताकि हिसाबमा दोहोरो नगनियोस्
  const amt = v => np(Math.round(+v || 0).toLocaleString("en-IN"));
  // today's real amounts, those read from bank messages too; without "रु" so the money page does not count them again
  function moneyNow() {
    if (window.MeroExpenses?.elsewhere() === false) return "";
    const xs = (app()?.state.expenses || []).filter(x => x.date === todayYmd() && !x.fromDiary && x.type !== "transfer"); if (!xs.length) return ""; const name = x => window.MeroMoneyAI?.told(x) || window.MeroExpenses?.catName(x.type, x.cat) || "अन्य";
    const part = (type, h) => { const by = {}; xs.filter(x => x.type === type).forEach(x => { const k = name(x); by[k] = (by[k] || 0) + (+x.amount || 0); }); const l = Object.entries(by).sort((a, b) => b[1] - a[1]); return l.length ? [h + " जम्मा " + amt(l.reduce((n, q) => n + q[1], 0)), ...l.map(([k, v]) => "- " + k + " " + amt(v))] : []; };
    return T("आम्दानी / खर्च", [...part("income", "आम्दानी"), ...part("expense", "खर्च")]);
  }
  function todayMoney() {
    if (window.MeroExpenses?.elsewhere() === false) return "";
    const d = todayYmd(), xs = (app()?.state.expenses || []).filter(x => x.date === d && !x.fromDiary);
    if (!xs.length) return "";
    const ex = xs.filter(x => x.type !== "income"), inc = xs.filter(x => x.type === "income"), sum = a => a.reduce((n, x) => n + (+x.amount || 0), 0);
    const parts = [];
    if (inc.length) parts.push("आज " + inc.map(x => (window.MeroMoneyAI?.told(x) || "आम्दानी") + " " + amt(x.amount)).join(", ") + " गरी जम्मा " + amt(sum(inc)) + " आम्दानी भयो।");
    if (ex.length) parts.push("खर्चतर्फ " + ex.map(x => (window.MeroMoneyAI?.told(x) || "खर्च") + " " + amt(x.amount)).join(", ") + " गरी जम्मा " + amt(sum(ex)) + " खर्च भयो।");
    return parts.join(" ");
  }
  function todayTrip() {
    const t = (app()?.state.trips || []).find(x => !x.end); if (!t) return "";
    const day = Math.floor((Date.now() - t.start) / 864e5) + 1, ups = (t.updates || []).filter(u => u.day === todayYmd());
    return "अहिले “" + t.name + "” यात्राको " + np(day) + " औँ दिन हो" + (t.plannedDays ? " (योजना " + np(t.plannedDays) + " दिन)" : "") + "।" + (ups.length ? " आज यात्रामा " + np(ups.length) + " वटा अपडेट लेखिएको छ।" : "");
  }
  function todayWork() {
    const T0 = app()?.state.tasks, items = Array.isArray(T0) ? T0 : (T0?.items || []);
    const open = items.filter(x => x && !x.done), done = items.filter(x => x && x.done && (x.doneAt || 0) > Date.now() - 864e5);
    if (!open.length && !done.length) return "";
    return (done.length ? "आज " + done.slice(0, 5).map(x => x.title || x.text).filter(Boolean).join(", ") + " काम सकियो। " : "") + (open.length ? "अझै " + np(open.length) + " वटा काम बाँकी छन्: " + open.slice(0, 5).map(x => x.title || x.text).filter(Boolean).join(", ") + "।" : "");
  }
  function fullDay() {
    const c = ctx(), paras = [];
    const intro = (app()?.introText?.() || "").trim(); if (intro) paras.push(intro);
    const pj = strip(panchang()); if (pj) paras.push(pj);
    const wx = strip(weather()), pl = strip(place());
    if (wx || pl) paras.push([pl && "स्थान: " + pl + "।", wx && "मौसम: " + wx + "।"].filter(Boolean).join(" "));
    const mo = strip(moon()).replace(/\s*सूर्यास्त[^।]*।/g, ""); if (mo) paras.push(mo);
    const tr = todayTrip(); if (tr) paras.push(tr);
    const mn = todayMoney(); if (mn) paras.push(mn);
    const wk = todayWork(); if (wk) paras.push(wk);
    paras.push("आज मनमा: ", "राम्रो भएको कुरा: ", "भोलिका लागि: ");
    return "# " + (ok(c.bsDate) ? c.bsDate + " को दिन" : "आजको पूरा दिन") + "\n" + paras.join("\n\n");
  }

  /* ---- स्वतः #tags: विषय, ठाउँ, ऋतु र महिनाबाट ---- */
  const GEN_TAGS = { day: ["दैनिकी"], fullday: ["दैनिकी", "दिनको_विवरण"], panchang: ["पञ्चाङ्ग"], weather: ["मौसम"], place: ["स्थान"], moon: ["जुन", "आकाश"], planets: ["नवग्रह"], fest: ["पर्व"], ago: ["सम्झना"],
    money: ["हिसाब", "खर्च"], month: ["हिसाब", "मासिक"], bills: ["बिल"], loan: ["सापटी"], save: ["बचत"], tasks: ["काम"], ftthday: ["FTTH", "रिपोर्ट"], call: ["ग्राहक"], meet: ["बैठक"], win: ["उपलब्धि"],
    workout: ["व्यायाम", "स्वास्थ्य"], habits: ["बानी"], sleep: ["निद्रा", "खाना"], med: ["स्वास्थ्य"], trip: ["यात्रा"], learn: ["सिकाइ"], book: ["पढाइ"], family: ["परिवार"], farm: ["खेती"], recipe: ["रेसिपी"], dream: ["सपना"], story: ["कथा"] };
  const tagWord = v => String(v || "").replace(/[#,]/g, "").trim().split(/[\s,·]+/)[0];
  function autoTags(id) {
    const c = ctx(), out = [...(GEN_TAGS[id] || [])];
    const pl = ok(c.place) && !/^GPS|स्थान$/.test(String(c.place).trim()) && tagWord(c.place); if (pl && pl.length > 1 && !/^[\d०-९.,-]+$/.test(pl)) out.push(pl);
    const season = String(c.season || "").replace(/^ऋतु\s*[·:：]?\s*/, "").trim(); if (season) out.push(tagWord(season));
    const m = String(c.bsDate || "").match(/[\u0900-\u097F]{3,}/g)?.find(w => !/[०-९]/.test(w)); if (m) out.push(m);
    return [...new Set(out.filter(Boolean))].slice(0, 6);
  }
  function addTags(id) {
    const tags = autoTags(id); if (!tags.length) return "";
    const f = $("#entryTags"); if (f) { const have = f.value.split(/[,\s]+/).map(x => x.replace(/^#/, "")).filter(Boolean); f.value = [...new Set([...have, ...tags])].join(", "); }
    return tags.map(t => "#" + t).join(" ");
  }
  const GEN = [
    ["दिनको विवरण", [
      ["fullday", "पूरा दिनको विवरण (लामो)", "पञ्चाङ्ग, मौसम, ठाउँ, जुन, यात्रा, हिसाब, काम एकैठाउँ", fullDay],
      ["day", "दिनको सारांश", "ऋतु, समय, पञ्चाङ्ग, ठाउँ, मौसम एकै अनुच्छेदमा", () => (app()?.introText?.() || "").trim()],
      ["panchang", "पञ्चाङ्ग सारांश", "तिथि, नक्षत्र, योग, राशि, सूर्योदय", panchang],
      ["weather", "मौसम", "तापक्रम, आर्द्रता, हावा, AQI", weather],
      ["place", "स्थान", "ठाउँ, उचाइ, निर्देशाङ्क", place],
      ["moon", "जुन र आकाश", "जुनको आकार, उज्यालो, राशि", moon],
      ["planets", "नवग्रह", "ग्रहहरू कुन राशिमा", planets],
      ["fest", "आजको पर्व", "पात्रोअनुसार आजको दिन", festival],
      ["ago", "यही दिन पहिले", "अघिल्ला वर्षको यही दिनको पाना", yearAgo]]],
    ["हिसाब", [
      ["money", "आम्दानी / खर्च", "आजको आम्दानी र खर्च", () => moneyNow() || T("आम्दानी / खर्च", ["आम्दानी: रु ", "खर्च:", "- खाना: रु ", "- यातायात: रु ", "- मोबाइल / इन्टरनेट: रु ", "- बजार: रु ", "- अन्य: रु "]), "money"],
      ["month", "यो महिनाको हिसाब", "पानामा लेखेका रकमबाट आफैँ जोडेर", moneyMonth, "money"],
      ["bills", "बिल भुक्तानी", "बिजुली, पानी, इन्टरनेट, भाडा", () => T("बिल भुक्तानी", ["☐ बिजुली: रु ", "☐ पानी: रु ", "☐ इन्टरनेट: रु ", "☐ घरभाडा: रु ", "☐ मोबाइल रिचार्ज: रु "]), "money"],
      ["loan", "सापटी / ऋण", "कसलाई दिएँ, कसबाट लिएँ", () => T("सापटी", ["दिएको (पाउनुपर्ने):", "- नाम: रु  (मिति: )", "लिएको (तिर्नुपर्ने):", "- नाम: रु  (मिति: )"]), "money"],
      ["save", "बचत लक्ष्य", "लक्ष्य, जम्मा, बाँकी", () => T("बचत लक्ष्य", ["लक्ष्य: ", "जम्मा गर्नुपर्ने: रु ", "यो महिना छुट्याएको: रु ", "अर्को कदम: "]), "money"]]],
    ["काम", [
      ["tasks", "आजका काम", "बाँकी र सकिएका काम", todayTasks, "work"],
      ["ftthday", "FTTH दैनिक रिपोर्ट", "जडान, मर्मत, टिकट, सामग्री", () => T("FTTH दैनिक रिपोर्ट", ["नयाँ जडान: ", "मर्मत / गुनासो समाधान: ", "बाँकी टिकट: ", "प्रयोग भएको सामग्री (ड्रप केबल, ONU, कनेक्टर): ", "समस्या: ", "भोलिको योजना: "]), "work"],
      ["site", "FTTH साइट भ्रमण", "ग्राहक, काम, सामग्री, स्थिति", () => { $('[data-f3="site"]')?.click(); return null; }, "work"],
      ["call", "ग्राहक कल नोट", "को, के समस्या, के गरियो", () => T("ग्राहक कल", ["ग्राहक / ID: ", "फोन: ", "समस्या: ", "के गरियो: ", "स्थिति: ☐ समाधान भयो", "फेरि सम्पर्क: "]), "work"],
      ["meet", "बैठक नोट", "विषय, सहभागी, निर्णय, अर्को काम", () => T("बैठक", ["विषय: ", "सहभागी: ", "मुख्य कुरा:", "- ", "निर्णय:", "- ", "अर्को काम:", "☐ "]), "work"],
      ["win", "आजको उपलब्धि", "के सकेँ, के सिकेँ", () => T("आजको उपलब्धि", ["आज सकेको काम: ", "राम्रो भएको कुरा: ", "अझ राम्रो गर्न सकिने: "]), "work"]]],
    ["स्वास्थ्य", [
      ["workout", "व्यायाम / Workout", "के गरेँ, कति बेर, कस्तो लाग्यो", () => T("व्यायाम", ["प्रकार: (हिँडाइ / दौड / योग / जिम)", "समय: ___ मिनेट", "दूरी / दोहोर्‍याइ: ", "कस्तो लाग्यो: ", "पानी: ___ गिलास"]), "health"],
      ["habits", "आजका बानी", "बानी पेजबाट आजको स्थिति", habitsToday, "health"],
      ["sleep", "निद्रा र खाना", "कति सुतेँ, के खाएँ", () => T("निद्रा र खाना", ["सुतेको: ___ घण्टा", "बिहान: ", "दिउँसो: ", "बेलुका: ", "शरीर कस्तो छ: "]), "health"],
      ["med", "औषधि / जाँच", "औषधि, डाक्टर, जाँच", () => T("स्वास्थ्य नोट", ["औषधि: ", "समय: ", "डाक्टर / जाँच: ", "अर्को भेट: "]), "health"]]],
    ["जीवन र मन", [
      ["trip", "यात्रा", "कहाँबाट कहाँ, साधन, खर्च, राम्रो क्षण", () => T("यात्रा", ["कहाँबाट – कहाँसम्म: " + (ok(ctx().place) ? ctx().place : ""), "साधन: ", "सँगै को को: ", (Number.isFinite(ctx().altitudeM) ? "उचाइ: " + np(Math.round(ctx().altitudeM)) + " मिटर" : "उचाइ: "), "मौसम: " + strip(weather()), todayTrip() || "यात्राको दिन: ", "खर्च: रु ", "बाटोमा देखेको: ", "भेटेका मानिस: ", "खाएको खाना: ", "सबैभन्दा राम्रो क्षण: ", "गाह्रो भएको कुरा: ", "अर्को पटक के गर्ने: "]), "travel"],
      ["learn", "आजको सिकाइ", "नयाँ कुरा, कहाँबाट, कसरी प्रयोग", () => T("आजको सिकाइ", ["के सिकेँ: ", "कहाँबाट / कसबाट: ", "कसरी काममा लगाउने: "]), "learn"],
      ["book", "पढेको / हेरेको", "किताब, फिल्म, मन परेको कुरा", () => T("पढेको / हेरेको", ["नाम: ", "लेखक / निर्देशक: ", "मन परेको भनाइ वा दृश्य: ", "मेरो विचार: ", "अङ्क: ★★★★☆"]), "learn"],
      ["family", "परिवार", "घरका कुरा, बच्चा, आमाबुबा", () => T("परिवारसँग", ["आज घरमा: ", "कसको के खबर: ", "सँगै बिताएको क्षण: "]), "diary"],
      ["farm", "खेती / बगैँचा", "रोपेको, फलेको, मल-पानी", () => T("खेती / बगैँचा", ["रोपेको / गोडेको: ", "मल / पानी: ", "फलेको / टिपेको: ", "अर्को काम: "]), "diary"],
      ["recipe", "रेसिपी", "सामग्री र बनाउने तरिका", () => T("रेसिपी", ["नाम: ", "सामग्री:", "- ", "- ", "बनाउने तरिका:", "१. ", "२. "]), "note"],
      ["dream", "सपना", "के देखेँ, कस्तो लाग्यो", () => T("सपना", ["सपनामा के देखेँ: ", "कस्तो महसुस भयो: ", "यसले के सम्झायो: "])],
      ["week", "हप्ताको समीक्षा", "राम्रो, सिकाइ, अर्को हप्ताको काम", () => { $('[data-f2c="week"]')?.click(); return null; }],
      ["letter", "भविष्यको पत्र", "तोकेको दिनमा मात्र खुल्ने", () => { $('[data-f2c="letter"]')?.click(); return null; }, "letter"],
      ["q", "आजको प्रश्न", "लेख्न सुरु गर्ने एउटा प्रश्न", () => { $("[data-ft-prompt]")?.click(); return null; }]]],
    ["सिर्जना", [
      ["poem", "कविता", "शीर्षक र हरफ मात्र, सफा पाना", () => { setPoem(true); return null; }, "poem"],
      ["gajal", "गजल", "मतला, शेरहरू, मक्ता (दुई-दुई हरफ)", () => { setPoem(true, true); return "मतला – पहिलो हरफ\nमतला – दोस्रो हरफ (काफिया, रदिफ)\n\nशेर – पहिलो हरफ\nशेर – दोस्रो हरफ\n\nमक्ता – पहिलो हरफ\nमक्ता – दोस्रो हरफ"; }, "poem"],
      ["muktak", "मुक्तक", "चार हरफ, पहिलो-दोस्रो-चौथो मिल्ने", () => { setPoem(true, true); return "पहिलो हरफ\nदोस्रो हरफ\nतेस्रो हरफ\nचौथो हरफ"; }, "poem"],
      ["haiku", "हाइकु", "५-७-५ अक्षर, तीन हरफ", () => { setPoem(true, true); return "(५ अक्षर)\n(७ अक्षर)\n(५ अक्षर)"; }, "poem"],
      ["song", "गीत", "स्थायी र अन्तरा", () => { setPoem(true, true); return "स्थायी:\nपहिलो हरफ\nदोस्रो हरफ\n\nअन्तरा १:\nहरफ\nहरफ\n\nअन्तरा २:\nहरफ\nहरफ"; }, "poem"],
      ["story", "सानो कथा", "सुरु, घटना, अन्त्य", () => T("कथा", ["सुरु: ", "", "घटना: ", "", "अन्त्य: "]), "note"]]]
  ];
  const RECENT = "mero.write.recent";
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT) || "[]"); } catch { return []; } };
  const remember = id => { try { localStorage.setItem(RECENT, JSON.stringify([id, ...recent().filter(x => x !== id)].slice(0, 4))); } catch {} };
  // title words → template (शीर्षकबाट)
  const TITLE_HINTS = [
    [/खर्च|आम्दानी|हिसाब|बजेट/, "money"], [/महिनाको हिसाब/, "month"], [/बैठक|meeting/i, "meet"], [/यात्रा|घुम्न|ट्रेक/, "trip"],
    [/रिपोर्ट/, "ftthday"], [/साइट|FTTH/i, "site"], [/पञ्चाङ्ग|तिथि/, "panchang"], [/मौसम/, "weather"], [/सपना/, "dream"], [/काम|todo/i, "tasks"],
    [/गजल/, "gajal"], [/मुक्तक/, "muktak"], [/हाइकु/, "haiku"], [/गीत/, "song"], [/कविता/, "poem"], [/व्यायाम|workout|जिम|दौड|योग/i, "workout"], [/बिल/, "bills"],
    [/सापटी|ऋण/, "loan"], [/बचत/, "save"], [/सिकाइ|सिकेँ/, "learn"], [/किताब|फिल्म/, "book"], [/रेसिपी|परिकार/, "recipe"], [/खेती|बगैँचा/, "farm"], [/जुन|चन्द्र/, "moon"], [/कथा/, "story"]
  ];
  const genById = id => { for (const [, items] of GEN) { const g = items.find(x => x[0] === id); if (g) return g; } return null; };

  function insertBlock(text) {
    const body = $("#entryContent"); if (!body || !text) return;
    const s = body.selectionStart ?? body.value.length, before = body.value.slice(0, s), after = body.value.slice(body.selectionEnd ?? s);
    const pre = before.trim() ? (before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n") : "";
    body.value = before + pre + text + (after.trim() ? "\n\n" : "") + after;
    // the pen stands at the first blank of the form ("नाम: ▮", "- ▮", "☐ ▮"), or after the text when nothing is left to fill
    const gap = text.match(/(?:[:：]|(?:^|\n)[-•☐])[ ]?(?=\n|$)/), from = (before + pre).length, pos = from + (gap ? gap.index + gap[0].length : text.length); body.dispatchEvent(new Event("input", { bubbles: true })); body.focus(); body.setSelectionRange(pos, pos);
  }
  function setCat(k) { const c = $("#entryCategory"); if (c && k && !c.value) c.value = k; }
  function runGen(id) {
    const g = genById(id); if (!g) return; remember(id);
    const text = g[3](); if (text === null) { setCat(g[4]); closePanel(); return; }
    if ($("#editorDialog").classList.contains("poem-mode") && g[4] === "poem") { const body = $("#entryContent"); if (body && !body.value.trim()) { body.value = text; body.dispatchEvent(new Event("input", { bubbles: true })); body.focus(); body.setSelectionRange(0, 0); } closePanel(); toast(g[1] + "को ढाँचा राखियो। हरेक नमुना हरफको ठाउँमा आफ्नै हरफ लेख्नुहोस्।"); return; }
    if (!text) { toast("यसका लागि दिनको विवरण अझै आएको छैन।"); return; }
    const tagLine = addTags(id);
    insertBlock(tagLine && !/(^|\s)#[^\s#]/.test(text) ? text + "\n\n" + tagLine : text); setCat(g[4]);
    const ti = $("#entryTitle"); if (ti && !ti.value.trim() && /^# /.test(text)) ti.value = text.split("\n")[0].slice(2);
    closePanel(); toast(g[1] + " राखियो।");
  }

  /* ---- AI ले लेख्ने (server.py मा API key भए मात्र) ---- */
  async function aiWrite(btn) {
    const body = $("#entryContent"), title = ($("#entryTitle")?.value || "").trim(), draft = (body?.value || "").trim();
    const alone = () => { closePanel(); return window.MeroDayLines?.gen(1); };   // no key, no internet: the diary writes from its own records
    if (!title && !draft) { if (!alone()) { toast("पहिले शीर्षक वा केही शब्द लेख्नुहोस्।"); $("#entryTitle")?.focus(); } return; }
    const note = $("#wtAiNote"), old = btn.textContent; btn.disabled = true; btn.textContent = "AI लेख्दै छ…";
    try {
      const facts = strip(fullDay()).replace(/\n*(आज मनमा|राम्रो भएको कुरा|भोलिका लागि):\s*/g, "").trim();
      const r = await fetch("/api/ai/write", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, draft, facts, topic: guess(title, draft) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.text) throw new Error(d.error || (r.status === 404 ? "server.py चलिरहेको छैन वा पुरानो छ।" : "AI ले उत्तर दिएन।"));
      const text = d.text.trim(), tags = (text.match(/(^|\s)#[^\s#.,।]+/g) || []).map(t => t.trim().slice(1));
      body.value = text; body.dispatchEvent(new Event("input", { bubbles: true }));
      const f = $("#entryTags"); if (f && tags.length) { const have = f.value.split(/[,\s]+/).map(x => x.replace(/^#/, "")).filter(Boolean); f.value = [...new Set([...have, ...tags])].join(", "); }
      setCat(guess(title, text)); closePanel(); toast("AI ले पाना लेख्यो। जाँचेर आवश्यक भए सच्याउनुहोस्।");
    } catch (err) { if (alone()) toast("इन्टरनेटको AI भेटिएन, तपाईंकै रेकर्डबाट लेखियो।"); else { if (note) note.textContent = err.message; toast(err.message); } }
    finally { btn.disabled = false; btn.textContent = old; }
  }

  /* ---- panel ---- */
  let panel = null, anchor = null;
  // a small window right at the button that was tapped; the page itself does not move
  function place() {
    if (!panel) return; const a = (anchor?.isConnected && anchor.offsetWidth ? anchor : $('#editorDialog [data-wt="gen"]')).getBoundingClientRect(), v = window.visualViewport, H = v?.height || innerHeight, W = v?.width || innerWidth;
    panel.style.left = panel.style.top = "0px"; const o = panel.getBoundingClientRect(), z = o.width / panel.offsetWidth || 1, under = H - a.bottom - 20, over = a.top - 20, below = under >= Math.min(300 * z, over), room = Math.max(150, Math.min(360 * z, below ? under : over)); panel.style.maxHeight = room / z + "px";
    const h = panel.getBoundingClientRect().height, w = o.width, x = Math.max(10, Math.min(W - w - 10, a.left + a.width / 2 - w / 2)), y = below ? Math.min(a.bottom + 9, H - h - 8) : Math.max(8, a.top - 9 - h);
    panel.style.left = (x - o.left) / z + "px"; panel.style.top = (y - o.top) / z + "px"; panel.dataset.at = below ? "under" : "over"; panel.style.setProperty("--tip", Math.max(18, Math.min(w - 18, a.left + a.width / 2 - x)) / z + "px");
  }
  const away = e => { if (panel && !panel.contains(e.target) && !e.target.closest?.('[data-wt="gen"],[data-forms]')) closePanel(); }, esc_ = e => { if (panel && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePanel(); } }, slid = e => { if (panel && !panel.contains(e.target)) place(); };
  const watch = on => { const f = on ? "addEventListener" : "removeEventListener"; document[f]("pointerdown", away, true); document[f]("keydown", esc_, true); document[f]("scroll", slid, true); window[f]("resize", place); window.visualViewport?.[f]("resize", place); };
  function closePanel() { if (panel) watch(false); panel?.remove(); panel = null; anchor = null; $("#dayLines")?.classList.remove("on"); $('[data-wt="gen"]')?.classList.remove("on"); }
  function openPanel(by) {
    if (panel) return closePanel();
    const host = $("#editorDialog .ft-chips"); if (!host) return;
    panel = document.createElement("div"); panel.className = "wt-panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "ढाँचा"); anchor = by || null;
    const btn = ([id, name, sub]) => `<button type="button" data-gen="${id}" data-q="${(name + " " + sub).toLowerCase()}"><b>${name}</b><small>${sub}</small></button>`;
    const rec = recent().map(genById).filter(Boolean);
    const K = $("#dayLines") && !$("#dayLines").hidden ? [["tale", "कथा"], ["points", "बुँदा"], ...(window.MeroKinds?.KINDS || []).map(k => [k[0], k[1]])] : [];
    panel.innerHTML = `<div class="wt-top"><div class="wt-panel-head"><input type="search" class="wt-find" placeholder="के थप्ने? खर्च, गजल…" aria-label="ढाँचा खोज्नुहोस्"><button type="button" class="wt-ai-btn" data-ai title="शीर्षक वा केही शब्द लेखेर थिच्नुहोस्">✦ AI</button><button type="button" class="wt-x" aria-label="बन्द">×</button></div><small class="wt-ai-note" id="wtAiNote" role="status"></small>
      <div class="wt-tabs">${["सबै", ...GEN.map(g => g[0])].map((g, i) => `<button type="button" data-tab="${i ? g : ""}" class="${i ? "" : "on"}">${g}</button>`).join("")}</div></div><div class="wt-body">` +
      (K.length ? `<div class="wt-group" data-group="__auto"><p>आजको रेकर्डबाट आफैँ लेखिने</p><div class="wt-grid">${K.map(([k, n]) => `<button type="button" data-gen="" data-kind="${k}" data-q="${n}"><b>✦ ${n}</b></button>`).join("")}<button type="button" data-gen="" data-kind="week" data-q="दिनको कथा हप्ता अघिल्लो दिन"><b>अघिल्ला दिनको कथा ›</b></button></div><label class="wt-auto dl-sw"><span>सुरक्षित गर्दा आजका कुरा आफैँ थप्ने</span><input type="checkbox" role="switch" data-auto${window.MeroDayLines?.auto() ? " checked" : ""}><i></i></label></div>` : "") +
      (rec.length ? `<div class="wt-group" data-group="__recent"><p>हालै प्रयोग गरेका</p><div class="wt-grid">${rec.map(btn).join("")}</div></div>` : "") +
      GEN.map(([g, items]) => `<div class="wt-group" data-group="${g}"><p>${g}</p><div class="wt-grid">${items.map(btn).join("")}</div></div>`).join("") + "</div>";
    $("#editorDialog").append(panel); $('[data-wt="gen"]')?.classList.add("on"); place(); watch(true);
    panel.addEventListener("click", e => {
      if (e.target.closest(".wt-x")) return closePanel();
      const t = e.target.closest("[data-tab]");
      if (t) { panel.querySelectorAll("[data-tab]").forEach(x => x.classList.toggle("on", x === t)); const k = t.dataset.tab; panel.querySelector(".wt-find").value = ""; panel.querySelectorAll("[data-gen]").forEach(x => x.hidden = false); panel.querySelectorAll(".wt-group").forEach(gr => gr.hidden = !!k && gr.dataset.group !== k); return; }
      if (e.target.closest("[data-ai]")) return aiWrite(e.target.closest("[data-ai]"));
      const b = e.target.closest("[data-gen]"); if (!b) return; if (b.dataset.kind) { closePanel(); const k = b.dataset.kind; if (k === "week") return window.MeroStory?.open(); window.MeroDayLines.kind(k); $("#entryContent").focus({ preventScroll: true }); return; } runGen(b.dataset.gen);
    });
    panel.addEventListener("change", e => { if ("auto" in e.target.dataset) window.MeroDayLines.auto(e.target.checked); });
    panel.querySelector(".wt-find").addEventListener("input", e => {
      const q = e.target.value.trim().toLowerCase();
      panel.querySelectorAll("[data-tab]").forEach((x, i) => x.classList.toggle("on", !i));
      panel.querySelectorAll(".wt-group").forEach(gr => { if (gr.dataset.group === "__recent") { gr.hidden = !!q; return; } let any = false; gr.querySelectorAll("[data-gen]").forEach(x => { const hit = !q || x.dataset.q.includes(q); x.hidden = !hit; if (hit) any = true; }); gr.hidden = !any; });
    });
  }

  /* ---- poem mode ---- */
  function setPoem(on, quiet) {
    const dlg = $("#editorDialog"), type = $("#entryType"), body = $("#entryContent"), title = $("#entryTitle"), cat = $("#entryCategory");
    if (!dlg || !type) return;
    type.value = on ? "poem" : "diary";
    dlg.classList.toggle("poem-mode", on);
    $('[data-wt="poem"]')?.classList.toggle("on", on);
    if (cat) { if (on) cat.value = "poem"; else if (cat.value === "poem") cat.value = ""; }
    if (title) title.placeholder = on ? "कविताको शीर्षक" : (title.dataset.ph || title.placeholder);
    if (body) body.placeholder = on ? "कविताका हरफ… (खाली लाइनले नयाँ श्लोक)" : (body.dataset.ph || body.placeholder);
    closePanel();
    if (!quiet) toast(on ? "कविता मोड: शीर्षक र हरफ मात्र। दिनको विवरण भने पछाडि सुरक्षित रहन्छ।" : "सामान्य डायरी मोड।");
  }

  /* ---- title suggestion ---- */
  function titleHint() {
    const ti = $("#entryTitle"), chip = $('[data-wt="hint"]'); if (!ti || !chip) return;
    const v = ti.value.trim(), dlg = $("#editorDialog");
    const hit = v && !dlg.classList.contains("poem-mode") && TITLE_HINTS.find(([re]) => re.test(v));
    if (!hit || chip.dataset.used === v) { chip.hidden = true; return; }
    const id = hit[1], name = id === "poem" ? "कविता मोड" : genById(id)?.[1];
    chip.hidden = false; chip.dataset.gen = id; chip.textContent = "✦ शीर्षकअनुसार: " + name;
  }

  /* ---- share ---- */
  async function share(e) {
    const c = e.context || {}, poem = e.type === "poem";
    const lines = [e.title || "आजको डायरी", "", String(e.content || "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#{1,3}\s+/gm, "").trim()];
    if (!poem && e.gratitude?.length) lines.push("", "कृतज्ञता:", ...e.gratitude.map((g, i) => np(i + 1) + ". " + g));
    const stamp = [c.bsDate, !poem && c.place].filter(v => v && ok(v)).join(" · ");
    lines.push("", "— " + (stamp ? stamp + " · " : "") + "Mero Diary");
    const text = lines.join("\n");
    try { if (navigator.share) { await navigator.share({ title: e.title || "Mero Diary", text }); return; } } catch (x) { if (x?.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(text); toast("पाना प्रति भयो, जहाँ चाहियो त्यहीँ टाँस्नुहोस्।"); } catch { toast("साझा गर्न सकिएन।"); }
  }

  /* ---- diary list category filter ---- */
  function bootFilter() {
    const list = $("#diaryList"); if (!list || $("#wtCats")) return;
    const row = document.createElement("div"); row.id = "wtCats"; row.className = "wt-cats";
    row.innerHTML = [["all", "सबै"], ...CATS].map(([k, l]) => `<button type="button" data-cat="${k}" class="${k === activeCat ? "on" : ""}">${l}</button>`).join("");
    list.before(row);
    row.addEventListener("click", e => {
      const b = e.target.closest("[data-cat]"); if (!b) return; activeCat = b.dataset.cat;
      row.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
      $("#diarySearch")?.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function bootComposer() {
    const bar = $("#editorDialog .ft-chips"), dlg = $("#editorDialog"); if (!bar || bar.dataset.wt) return false;
    bar.dataset.wt = "1";
    bar.insertAdjacentHTML("afterbegin", `<button type="button" data-wt="hint" class="wt-hint" hidden></button><button type="button" data-wt="gen" class="wt-keep">▤ ढाँचा</button><button type="button" data-wt="poem" class="wt-keep">✎ कविता</button><span class="wt-forms wt-keep">${[["gajal", "गजल"], ["muktak", "मुक्तक"], ["haiku", "हाइकु"], ["song", "गीत"]].map(([k, l]) => `<button type="button" data-wt="form" data-gen="${k}" class="wt-keep">${l}</button>`).join("")}</span>`);
    // the templates now live inside the स्वतः लेख panel, so the chip row stays short
    bar.querySelectorAll('[data-ft-tpl],[data-ft-prompt],[data-f2c="week"],[data-f2c="letter"],[data-f3="site"]').forEach(b => b.classList.add("wt-moved"));
    bar.addEventListener("click", e => {
      const b = e.target.closest("[data-wt]"); if (!b) return;
      if (b.dataset.wt === "gen") openPanel(b);
      if (b.dataset.wt === "poem") setPoem(!dlg.classList.contains("poem-mode"));
      if (b.dataset.wt === "form") runGen(b.dataset.gen);
      if (b.dataset.wt === "hint") { b.dataset.used = $("#entryTitle").value.trim(); b.hidden = true; runGen(b.dataset.gen); }
    });
    const ti = $("#entryTitle"), body = $("#entryContent");
    if (ti) { ti.dataset.ph = ti.placeholder; ti.addEventListener("input", titleHint); }
    if (body) body.dataset.ph = body.placeholder;
    $("#entryType")?.addEventListener("change", e => setPoem(e.target.value === "poem", true));
    dlg.addEventListener("cancel", e => { if (e.target === dlg && panel) { e.preventDefault(); closePanel(); } });   // back closes the forms first
    new MutationObserver(() => {
      if (dlg.open) { setPoem($("#entryType").value === "poem", true); const h = $('[data-wt="hint"]'); if (h) { h.hidden = true; h.dataset.used = ""; } }
      else closePanel();
    }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
    return true;
  }

  window.MeroWriting = { forms: openPanel, closeForms: () => panel ? (closePanel(), true) : false, guess, catOf, catLabel: e => catName(catOf(e)), get activeCat() { return activeCat; }, share, setPoem, run: runGen };
  function boot() {
    const tryC = () => { if (!bootComposer()) setTimeout(tryC, 400); };
    tryC(); bootFilter();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
