/* Mero Diary · राशि र नक्षत्र मिलाएर हेर्ने: the birth star (नक्षत्र) with its nature, today's तारा from it, the Moon's house,
   what the star of the day is good for, the hours at which these change, the best days of the next two weeks, and the
   विंशोत्तरी महादशा from the moment of birth. Everything is reckoned on the phone from panchang.js. */
(function (root) {
  "use strict";
  const DAY = 864e5, node = typeof require === "function" && typeof document === "undefined", P = root.KabijwePanchang || (node ? require("./panchang.js") : null), RF = root.MeroRashi || (node ? require("./rashifal.js") : null), GR = root.MeroGraha || (node ? require("./graha.js") : null);
  const np = v => String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]), RASHI = RF.RASHI, PART = 40 / 3;
  const LORDS = [["केतु", 7], ["शुक्र", 20], ["सूर्य", 6], ["चन्द्र", 10], ["मङ्गल", 7], ["राहु", 18], ["बृहस्पति", 16], ["शनि", 19], ["बुध", 17]];
  // name, deity, sign, गण, class, nature, strong side, to watch
  const N = [
    ["अश्विनी", "अश्विनीकुमार", "घोडाको टाउको", "देव", "ksh", "छिटो सोच्ने, छिटो सुरु गर्ने र अरूलाई निको पार्न मन पराउने", "नयाँ काम थाल्ने आँट, उपचार, सवारी", "हतारमा अधुरो छाड्ने बानी"],
    ["भरणी", "यम", "योनि", "मनुष्य", "ugr", "जिम्मेवारी बोक्न सक्ने, मनको कुरा दह्रोसँग राख्ने", "सहने शक्ति, कला, न्याय", "जिद्दी र धेरै अपेक्षा"],
    ["कृत्तिका", "अग्नि", "छुरा वा आगोको ज्वाला", "राक्षस", "mis", "स्पष्ट बोल्ने, तेजिलो र काम टुङ्ग्याउने", "नेतृत्व, पकाउने कला, सत्य बोल्ने", "रिस र तीखो बोली"],
    ["रोहिणी", "ब्रह्मा", "गाडा", "मनुष्य", "dhr", "सुन्दर कुरा मन पराउने, स्थिर र मायालु", "खेती, कला, घर बसाल्ने काम", "मन परेको कुरामा धेरै टाँसिने"],
    ["मृगशिरा", "चन्द्रमा", "मृगको टाउको", "देव", "mri", "खोजी गरिरहने, नरम स्वभावको, घुम्न मन पराउने", "अनुसन्धान, लेखाइ, यात्रा", "मन एकै ठाउँ नटिक्ने"],
    ["आर्द्रा", "रुद्र", "आँसुको थोपा", "मनुष्य", "tik", "गहिरो सोच्ने, आँधीपछि झन् बलियो हुने", "प्रविधि, जाँचबुझ, समस्या सुल्झाउने", "भावनाको उतारचढाव"],
    ["पुनर्वसु", "अदिति", "काँडको थैलो", "देव", "cha", "लडेर पनि फेरि उठ्ने, उदार र आशावादी", "पढाउने, घर फर्काउने, नयाँ सुरुवात", "एउटै कुरा दोहोर्‍याइरहने"],
    ["पुष्य", "बृहस्पति", "गाईको थुन", "देव", "ksh", "पालनपोषण गर्ने, भरपर्दो र धार्मिक", "सेवा, सल्लाह, शुभ काम", "अरूका लागि आफैँलाई बिर्सने"],
    ["आश्लेषा", "नाग", "बेरिएको सर्प", "राक्षस", "tik", "मनको कुरा छिट्टै बुझ्ने, चलाख र गहिरो", "रणनीति, औषधि, मनोविज्ञान", "शङ्का र मनमै कुरा खेलाउने"],
    ["मघा", "पितृ", "राजाको सिंहासन", "राक्षस", "ugr", "कुल र मान राख्ने, ठुलो मनको", "नेतृत्व, परम्परा, पुर्ख्यौली काम", "अहङ्कार र मान खोज्ने"],
    ["पूर्वाफाल्गुनी", "भग", "खाटको अगाडिका खुट्टा", "मनुष्य", "ugr", "रमाइलो, मिलनसार र कलाप्रेमी", "सङ्गीत, सम्बन्ध, आराम", "आलस र धेरै खर्च"],
    ["उत्तराफाल्गुनी", "अर्यमा", "खाटको पछाडिका खुट्टा", "मनुष्य", "dhr", "वचन पूरा गर्ने, साथ दिने", "साझेदारी, विवाह, सम्झौता", "अरूको बोझ आफैँ बोक्ने"],
    ["हस्त", "सविता", "हात", "देव", "ksh", "सिपालु हात र रमाइलो बोली भएको", "हस्तकला, लेखाइ, व्यापार", "चिन्ता र धेरै नियन्त्रण खोज्ने"],
    ["चित्रा", "त्वष्टा", "चम्किलो रत्न", "राक्षस", "mri", "सुन्दर बनाउने, नयाँ ढाँचा सोच्ने", "डिजाइन, निर्माण, गहना", "बाहिरी रूपमा अल्झिने"],
    ["स्वाती", "वायु", "हावामा हल्लिएको टुसा", "देव", "cha", "स्वतन्त्र, विनम्र र मिल्न सक्ने", "व्यापार, यात्रा, कुराकानी", "निर्णय ढिलो गर्ने"],
    ["विशाखा", "इन्द्र र अग्नि", "सजाइएको ढोका", "राक्षस", "mis", "लक्ष्य नपाई नछोड्ने", "लामो लक्ष्य, प्रतिस्पर्धा, पढाइ", "अरूसँग धेरै तुलना गर्ने"],
    ["अनुराधा", "मित्र", "कमल", "देव", "mri", "मित्रता जोगाउने, मिलेर काम गर्ने", "समूहको काम, भक्ति, परदेश", "मनको चोट लामो समय राख्ने"],
    ["ज्येष्ठा", "इन्द्र", "गोलो जन्तर", "राक्षस", "tik", "जेठोपन र रक्षा गर्ने स्वभाव", "जिम्मेवारी, सङ्कट सम्हाल्ने", "एक्लै सबै बोक्ने"],
    ["मूल", "निरृति", "जराको मुठो", "राक्षस", "tik", "कुराको जरासम्म पुग्ने", "अनुसन्धान, जडीबुटी, नयाँ जग", "अचानक सबै छाड्ने"],
    ["पूर्वाषाढा", "जल", "सुप वा हातीको दाँत", "मनुष्य", "ugr", "हार नमान्ने, बोलीले मन जित्ने", "भाषण, पानी र यात्राको काम", "आफ्नै कुरा मात्र ठिक ठान्ने"],
    ["उत्तराषाढा", "विश्वेदेव", "हातीको दाँत", "मनुष्य", "dhr", "ढिलो तर पक्का जित्ने, इमानदार", "लामो योजना, सरकारी काम", "काममा मात्र डुब्ने"],
    ["श्रवण", "विष्णु", "कान वा तीन पाइला", "देव", "cha", "ध्यान दिएर सुन्ने, सिकिरहने", "पढाइ, सञ्चार, सल्लाह", "सुनेको कुराले छिट्टै दुख्ने"],
    ["धनिष्ठा", "आठ वसु", "मादल", "राक्षस", "cha", "लय र समूह मन पराउने, कमाउन जान्ने", "सङ्गीत, व्यवसाय, टोली", "कुरा नसुनी अघि बढ्ने"],
    ["शतभिषा", "वरुण", "खाली घेरा", "राक्षस", "cha", "एकान्त मन पराउने, निको पार्ने", "उपचार, विज्ञान, आकाश", "मनको कुरा लुकाउने"],
    ["पूर्वभाद्रपद", "अजैकपाद", "तरबार", "मनुष्य", "ugr", "आदर्शमा अडिने, गहिरो विश्वास भएको", "लेखाइ, साधना, सुधार", "एकातिर मात्र तन्किने"],
    ["उत्तरभाद्रपद", "अहिर्बुध्न्य", "खाटका पछिल्ला खुट्टा", "मनुष्य", "dhr", "शान्त, धैर्यवान् र ज्ञानी", "सल्लाह, दान, लामो काम", "आलस र ढिलाइ"],
    ["रेवती", "पूषा", "माछा", "देव", "mri", "दयालु, बाटो देखाउने, कल्पनाशील", "यात्रा, पालनपोषण, कला", "अरूको दुःख आफैँमा लिने"]];
  const KIND = { dhr: ["स्थिर", "घर, रोपाइँ, जागिर र लामो सम्झौता जस्ता टिक्ने काम"], cha: ["चल", "यात्रा, सवारी, घर सर्ने र बदलावको काम"], ugr: ["उग्र", "गाह्रो काम टुङ्ग्याउने र प्रतिस्पर्धा; शुभ काम भने अर्को दिन"], mis: ["मिश्र", "रोजको काम, आगो र भान्साको काम"], ksh: ["छिटो", "किनमेल, औषधि, पढाइ र छोटा काम"], mri: ["कोमल", "साथीभाइ, कला, सङ्गीत र नयाँ लुगा"], tik: ["तीखो", "जाँचबुझ, मर्मत र बानी छाड्ने काम"] };
  const TARA = [["जन्म", 0, "आफ्नै नक्षत्रको दिन: शरीरलाई आराम, मनलाई शान्ति।", "नयाँ जोखिम नलिनुहोस्।"], ["सम्पत्", 1, "रुपैयाँ र सामान जोड्ने काममा साथ मिल्छ।", "किनमेल, हिसाब वा नयाँ आम्दानीको कुरा आज गर्नुहोस्।"], ["विपत्", -1, "सानो अवरोध आउन सक्ने मानिन्छ।", "महत्त्वपूर्ण कागज दोहोर्‍याएर जाँच्नुहोस्।"], ["क्षेम", 1, "सुरक्षा र स्वास्थ्यका लागि राम्रो।", "घर, परिवार र शरीरको काम गर्नुहोस्।"], ["प्रत्यरि", -1, "कुरा काटिने वा अड्किने दिन मानिन्छ।", "बहस पर सार्नुहोस्, सुनेर मात्र बोल्नुहोस्।"], ["साधक", 1, "गरेको मेहनतको फल आउने तारा।", "रोकिएको काम आजै टुङ्ग्याउनुहोस्।"], ["वध", -1, "सबैभन्दा सावधानी चाहिने तारा।", "यात्रा र ठुलो निर्णय भोलि सार्नुहोस्।"], ["मित्र", 1, "साथ दिने मान्छे भेटिने दिन।", "भेटघाट र सहयोग माग्ने काम गर्नुहोस्।"], ["अतिमित्र", 1, "सबैभन्दा सहयोगी तारा।", "मन लागेको नयाँ काम सुरु गर्नुहोस्।"]];
  const DASHA = { "केतु": "भित्री खोज, छाड्नुपर्ने कुरा छाड्ने र साधनाको समय", "शुक्र": "सम्बन्ध, कला, घर र सुखका कुरा बढ्ने समय", "सूर्य": "मान, जिम्मेवारी र आफ्नो पहिचान बनाउने समय", "चन्द्र": "मन, आमा, घर र यात्राले महत्त्व पाउने समय", "मङ्गल": "आँट, जग्गाजमिन, प्रतिस्पर्धा र छिटो कामको समय", "राहु": "नौलो बाटो, परदेश र ठुलो चाहनाको समय", "बृहस्पति": "पढाइ, सन्तान, धर्म र बिस्तारै बढ्ने समय", "शनि": "मेहनत, अनुशासन र ढिलो तर टिकाउ फलको समय", "बुध": "सिकाइ, व्यापार, लेखाइ र कुराकानीको समय" };
  const AREA = [["काम", [5, 8], ["dhr", "ksh"], ["शनि", "सूर्य"]], ["रुपैयाँ", [1, 8], ["ksh", "dhr"], ["बृहस्पति", "बुध"]], ["सम्बन्ध", [7, 8], ["mri"], ["शुक्र", "चन्द्र"]], ["स्वास्थ्य", [3], ["ksh", "dhr"], ["सूर्य", "मङ्गल"]], ["पढाइ", [5, 7], ["ksh", "mri"], ["बुध", "बृहस्पति"]], ["यात्रा", [3, 7, 8], ["cha", "mri"], ["चन्द्र", "बुध"]]];

  const moon = t => P.planetaryPositions(t).find(x => x.name === "चन्द्र").longitude, nakAt = t => Math.floor(moon(t) / PART) % 27, rashiOf = (i, p) => Math.floor((i * 4 + p - 1) / 9);
  const tara = (mine, now) => (now - mine + 27) % 27 % 9;
  // quarters of a rashi: [star, first, last]
  const within = r => { const o = []; for (let q = r * 9; q < r * 9 + 9; q++) { const i = Math.floor(q / 4), p = q % 4 + 1, l = o[o.length - 1]; l && l[0] === i ? l[2] = p : o.push([i, p, p]); } return o; };
  function until(ms) { const a = nakAt(ms); let lo = ms, hi = ms; do { lo = hi; hi += DAY / 6; } while (nakAt(hi) === a); while (hi - lo > 3e4) { const m = (lo + hi) / 2; nakAt(m) === a ? lo = m : hi = m; } return hi; }
  const midnight = ms => Math.floor((ms + 207e5) / DAY) * DAY - 207e5;
  // the day in pieces, each with one star
  function pieces(ms) { const a = midnight(ms), z = a + DAY, o = []; let t = a; while (t < z) { const e = Math.min(z, until(t + 6e4)); o.push({ from: t, to: e, i: nakAt(t + 6e4) }); t = e; } return o; }
  const YEAR = 365.25 * DAY;
  function dasha(birth, now) {
    const m = moon(birth) / PART, first = Math.floor(m) % 9, gone = m % 1; let t = birth - gone * LORDS[first][1] * YEAR; const all = [];
    for (let k = 0; k < 12; k++) { const [n, y] = LORDS[(first + k) % 9], e = t + y * YEAR; all.push({ n, from: t, to: e, at: (first + k) % 9 }); t = e; }
    const big = all.find(x => x.from <= now && now < x.to); if (!big) return null; let s = big.from, sub = null; for (let k = 0; k < 9; k++) { const [n, y] = LORDS[(big.at + k) % 9], e = s + (big.to - big.from) * y / 120; if (now < e) { sub = { n, from: s, to: e, next: LORDS[(big.at + k + 1) % 9][0] }; break; } s = e; }
    return { big, sub, next: all[all.indexOf(big) + 1], all };
  }
  function analyse(ms, star, rashi) {
    const list = pieces(ms).map(x => { const k = tara(star, x.i), h = RF.house(Math.floor(moon((x.from + x.to) / 2) / 30) % 12, rashi); return { ...x, tara: k, t: TARA[k], h, moonGood: RF.GOOD["चन्द्र"].includes(h), kind: N[x.i][4] }; }), now = list.find(x => x.from <= ms && ms < x.to) || list[0];
    const day = RF.reckon(rashi, "day", 0, ms), signs = RF.signs(ms), score = x => Math.max(0, Math.min(1, .5 + x.t[1] * .22 + (x.moonGood ? .14 : -.14) + (day.score - .43) * .6));
    const areas = AREA.map(([n, tl, kl, pl]) => { const v = score(now) * .55 + (tl.includes(now.tara) ? .22 : now.t[1] < 0 ? 0 : .1) + (kl.includes(now.kind) ? .12 : .03) + pl.filter(q => RF.GOOD[q].includes(RF.house(signs[q], rashi))).length * .13 - .06; return { n, v: Math.max(.05, Math.min(1, v)) }; });
    const days = []; for (let d = 0; d < 14; d++) { const t = midnight(ms) + d * DAY + DAY / 2, k = tara(star, nakAt(t)), h = RF.house(Math.floor(moon(t) / 30) % 12, rashi); days.push({ t, tara: k, good: TARA[k][1], moon: RF.GOOD["चन्द्र"].includes(h) }); }
    return { list, now, score: score(now), areas, days, best: days.filter(x => x.good > 0 && x.moon).slice(0, 4) };
  }
  const api = { N, TARA, LORDS, KIND, tara, within, rashiOf, pieces, dasha, analyse, nakAt, until };
  if (typeof module !== "undefined") module.exports = api; root.MeroNakshatra = api; if (typeof document === "undefined") return;

  /* ── the card on the आकाश page ── */
  const app = () => window.MeroApp, S = () => app().state.settings, esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"); let choosing = false, off = 0; document.addEventListener("mero:enter", e => { if (e.detail === "sky") { choosing = false; off = 0; } });
  const date = (t, y) => { const b = P.bsEstimate(t, 12); return np(b.day) + " " + b.monthName + (y ? " " + np(b.year) : ""); }, WD = ["आइत", "सोम", "मङ्गल", "बुध", "बिही", "शुक्र", "शनि"], wd = t => WD[new Date(t + 207e5).getUTCDay()];
  const clock = t => { const p = P.nptDateParts(t), h = p.hh; return (h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "साँझ" : "राति") + " " + np(h % 12 || 12) + ":" + np(String(p.mm).padStart(2, "0")); };
  // the user's own star: chosen by hand, or known from the birth moment; only when it belongs to the chosen rashi
  function mine() {
    const r = GR.myRashi(); if (r == null) return null; const k = S().nak; if (k && k.i >= 0 && k.i < 27 && within(r).some(w => w[0] === k.i)) return { i: k.i, pada: k.pada || 0 };
    const b = GR.birth(); if (!b?.dob || !b.tob) return null; const m = moon(GR.momentOf(b.dob, b.tob)), i = Math.floor(m / PART) % 27, pada = Math.floor(m % PART / (PART / 4)) + 1; return rashiOf(i, pada) === r ? { i, pada, born: true } : null;
  }
  function pick(box, r) {
    const now = mine(); box.innerHTML = `<h3>राशि र नक्षत्र</h3><p class="gr-text">${RASHI[r]} राशिभित्र यी नक्षत्र पर्छन्। आफ्नो छान्नुहोस्, अनि राशिफल अझै गहिरो हुन्छ।</p>
      <div class="nk-pick">${within(r).map(([i, a, z]) => `<button type="button" data-nak="${i}" aria-pressed="${now?.i === i}"><b>${N[i][0]}</b><small>नामको अक्षर: ${GR.SOUND.slice(i * 4 + a - 1, i * 4 + z).join(" ")}</small></button>`).join("")}</div><button type="button" class="rf-link" data-birth>थाहा छैन, जन्म मिति र समयबाट निकाल्नुहोस्</button>${now ? '<button type="button" class="rf-link" data-back>फर्कनुहोस्</button>' : ""}`;
  }
  function draw() {
    let box = document.getElementById("nakCard"); const at = document.getElementById("rashiCard"); if (!at || !app()) return; if (!box) { box = document.createElement("div"); box.id = "nakCard"; box.className = "sky-card"; box.setAttribute("data-no-i18n", ""); at.after(box); box.onclick = click; }
    const r = GR.myRashi(); box.hidden = r == null; if (r == null) return; const me = mine(); if (!me || choosing) return pick(box, r);
    const ms = off ? midnight(Date.now()) + off * DAY + DAY / 2 : Date.now(), a = analyse(ms, me.i, r), n = N[me.i], x = a.now, today = N[x.i], b = GR.birth(), d = b?.dob && b.tob ? dasha(GR.momentOf(b.dob, b.tob), Date.now()) : null, sign = RF.signs(Date.now()), lv = a.score >= .62 ? 2 : a.score >= .42 ? 1 : 0;
    const dh = d && RF.house(sign[d.sub.n], r), dg = d && RF.GOOD[d.sub.n].includes(dh), dots = v => { const k = 1 + Math.round(v * 4); return `<i aria-label="५ मा ${np(k)}">${"●".repeat(k)}<em>${"●".repeat(5 - k)}</em></i>`; };
    box.innerHTML = `<div class="rf-top"><div><h3>${n[0]} नक्षत्र</h3><p>${RASHI[r]} राशि${me.pada ? " · " + np(me.pada) + " पाद" : ""} · ${n[3]} गण · स्वामी ${LORDS[me.i % 9][0]}</p></div><button type="button" class="rf-link" data-change>नक्षत्र फेर्नुहोस्</button></div>
      <div class="rf-nav"><button type="button" data-off="-1" aria-label="अघिल्लो दिन">‹</button><b>${["आज", "भोलि"][off] ? ["आज", "भोलि"][off] + " · " : off === -1 ? "हिजो · " : ""}${wd(ms)}बार, ${date(ms)}</b><button type="button" data-off="1" aria-label="अर्को दिन">›</button></div>
      <div class="rf-sum l${lv}"><b>${x.t[0]} तारा</b><span>${["संयम राख्ने", "मिश्रित", "राम्रो"][lv]}</span></div>
      <p class="gr-text">चन्द्रमा ${today[0]} नक्षत्रमा छ, तपाईंको ${n[0]}बाट गन्दा <b>${x.t[0]}</b> तारा पर्छ। ${x.t[2]} ${x.moonGood ? `चन्द्रबल पनि छ (${GR.ORD[x.h]} घर), त्यसैले मनले साथ दिन्छ।` : `चन्द्रबल भने कम छ (${GR.ORD[x.h]} घर), मन थाक्न सक्छ।`}</p>
      <p class="gr-now"><b>के गर्ने:</b> ${x.t[3]} आजको नक्षत्र ${KIND[x.kind][0]} स्वभावको छ, राम्रो हुने: ${KIND[x.kind][1]}।</p>
      <div class="rf-areas">${a.areas.map(q => `<div><span>${q.n}</span>${dots(q.v)}</div>`).join("")}</div>
      <h4>दिनको कुन समय कस्तो</h4><ul class="nk-day">${a.list.map(q => `<li class="${q.t[1] > 0 ? "g" : q.t[1] < 0 ? "m" : ""}"><b>${q.from === midnight(ms) ? "बिहानैदेखि" : clock(q.from) + " देखि"}${q.to - midnight(ms) >= DAY ? "" : " " + clock(q.to) + " सम्म"}</b><span>${N[q.i][0]} · ${q.t[0]} तारा</span></li>`).join("")}</ul>
      <h4>आउने १४ दिन</h4><div class="nk-days">${a.days.map(q => `<span class="${q.good > 0 && q.moon ? "g" : q.good < 0 && !q.moon ? "m" : ""}"><small>${wd(q.t)}</small><b>${np(P.bsEstimate(q.t, 12).day)}</b><small>${TARA[q.tara][0]}</small></span>`).join("")}</div>${a.best.length ? `<p class="gr-text">सबैभन्दा राम्रा दिन: <b>${a.best.map(q => date(q.t)).join(", ")}</b></p>` : ""}
      ${d ? `<h4>अहिलेको दशा</h4><p class="gr-text"><b>${d.big.n} महादशा</b> (${date(d.big.to, 1)} सम्म): ${DASHA[d.big.n]}।</p><p class="gr-text"><b>${d.sub.n} अन्तर्दशा</b> (${date(d.sub.to, 1)} सम्म): ${DASHA[d.sub.n]}। ${d.sub.n} अहिले तपाईंको ${GR.ORD[dh]} घरमा छ, ${dg ? "त्यसैले यो समयले साथ दिने मानिन्छ।" : "त्यसैले फल आउन धैर्य चाहिने मानिन्छ।"}</p><p class="sky-note">त्यसपछि ${d.sub.next} अन्तर्दशा। अर्को महादशा: ${d.next.n}, ${date(d.next.from, 1)} देखि।</p>` : `<button type="button" class="rf-link" data-birth>जन्म मिति र समय राखे महादशा पनि देखिन्छ</button>`}
      <details><summary>${n[0]} नक्षत्रको स्वभाव</summary><p class="gr-text">${n[0]} नक्षत्रका मान्छे ${n[5]} मानिन्छन्।</p><dl class="gr-dl">${[["देवता", n[1]], ["प्रतीक", n[2]], ["बलियो पक्ष", n[6]], ["होस राख्ने", n[7]], ["नामका अक्षर", GR.SOUND.slice(me.i * 4, me.i * 4 + 4).join(" ")]].map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl></details>
      <button type="button" class="btn secondary" data-write>✎ डायरीमा राख्नुहोस्</button><p class="sky-note">नक्षत्र र समय साँचो हिसाबबाट आउँछन्। फल परम्परागत ताराबल, चन्द्रबल र विंशोत्तरी नियमको विश्वास हो, पक्का भविष्यवाणी होइन।</p>`;
  }
  function click(e) {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.nak) { S().nak = { i: +d.nak }; const f = GR.birth(); if (f?.dob && f.tob) { const m = moon(GR.momentOf(f.dob, f.tob)); if (Math.floor(m / PART) % 27 === +d.nak) delete S().nak; } choosing = false; app().persist(); } else if ("change" in d) choosing = true; else if ("back" in d) choosing = false; else if (d.off) off += +d.off;
    else if ("birth" in d) { choosing = false; draw(); return window.MeroRashi.choose("birth"); }
    else if ("write" in d) { const a = analyse(Date.now(), mine().i, GR.myRashi()), c = (app().openEditor(), document.getElementById("entryContent")); c.value = (c.value.trim() ? c.value.trimEnd() + "\n\n" : "") + `नक्षत्र: आज चन्द्रमा ${N[a.now.i][0]}मा, मेरो ${N[mine().i][0]}बाट ${a.now.t[0]} तारा। ${a.now.t[2]}\n\n`; c.dispatchEvent(new Event("input", { bubbles: true })); return c.focus(); } else return; draw();
  }
  Object.assign(api, { draw, mine });
  const wait = () => { const p = document.getElementById("page-sky"); if (!app() || !p) return setTimeout(wait, 200); new MutationObserver(() => { if (p.classList.contains("active")) setTimeout(draw, 60); }).observe(p, { attributes: true, attributeFilter: ["class"] }); }; wait();
})(typeof window !== "undefined" ? window : globalThis);
