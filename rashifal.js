/* Mero Diary · राशिफल: what tradition says about the planets of the day, week, month and year for one's own moon sign.
   Nothing is fetched and nothing is random: every line comes from where the planets really stand (panchang.js, sidereal Lahiri)
   and the old gochar rule, the house counted from the birth moon sign. Good houses from the moon sign: Sun 3 6 10 11, Moon 1 3 6 7 10 11,
   Mars Saturn Ketu 3 6 11, Rahu 3 6 10 11, Mercury 2 4 6 8 10 11, Jupiter 2 5 7 9 11, Venus 1 2 3 4 5 8 9 11 12. */
(function (root) {
  "use strict";
  const DAY = 864e5, P = root.KabijwePanchang || (typeof require === "function" ? require("./panchang.js") : null);
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const RASHI = ["मेष", "वृष", "मिथुन", "कर्कट", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुम्भ", "मीन"], SIGN = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];
  const LETTERS = ["चु चे चो ला लि लु ले लो अ", "इ उ ए ओ वा वि वु वे वो", "का कि कु घ ङ छ के को हा", "हि हु हे हो डा डि डु डे डो", "मा मि मु मे मो टा टि टु टे", "टो पा पि पु ष ण ठ पे पो", "रा रि रु रे रो ता ति तु ते", "तो ना नि नु ने नो या यि यु", "ये यो भा भि भु धा फा ढा भे", "भो जा जि खि खु खे खो गा गि", "गु गे गो सा सि सु से सो दा", "दि दु थ झ ञ दे दो चा चि"];
  const LORD = ["मङ्गल", "शुक्र", "बुध", "चन्द्र", "सूर्य", "बुध", "शुक्र", "मङ्गल", "बृहस्पति", "शनि", "शनि", "बृहस्पति"];
  const GOOD = { सूर्य: [3, 6, 10, 11], चन्द्र: [1, 3, 6, 7, 10, 11], मङ्गल: [3, 6, 11], बुध: [2, 4, 6, 8, 10, 11], बृहस्पति: [2, 5, 7, 9, 11], शुक्र: [1, 2, 3, 4, 5, 8, 9, 11, 12], शनि: [3, 6, 11], राहु: [3, 6, 10, 11], केतु: [3, 6, 11] };
  const NAMES = Object.keys(GOOD), ORD = ["", "पहिलो", "दोस्रो", "तेस्रो", "चौथो", "पाँचौँ", "छैटौँ", "सातौँ", "आठौँ", "नवौँ", "दसौँ", "एघारौँ", "बाह्रौँ"];
  // how much each planet counts: the quick moon for a day, the slow ones for a year
  const WEIGHT = { day: [1.5, 5, 1.5, 1.5, 1.5, 1.5, 1.5, .5, .5], week: [2, 2.5, 2, 2, 1.5, 2, 1.5, .5, .5], month: [3, .5, 3, 2, 2, 2, 2, 1, 1], year: [.5, 0, 1, .5, 4, .5, 4, 2, 1] };
  const AREAS = [["मन", { चन्द्र: 3, बुध: 1, बृहस्पति: 1 }, "एकछिन एक्लै बसेर मनको कुरा डायरीमा लेख्नुहोस्।"], ["काम", { सूर्य: 2, शनि: 2, मङ्गल: 1.5, बुध: 1 }, "नयाँ काम थप्नुभन्दा हातको काम पहिले सक्नुहोस्।"], ["रुपैयाँ", { बृहस्पति: 2.5, शुक्र: 1.5, बुध: 1.5, राहु: .5 }, "ठुलो खर्च र सापटी दिनुअघि एक दिन सोच्नुहोस्।"], ["सम्बन्ध", { शुक्र: 2.5, चन्द्र: 1.5, बृहस्पति: 1, केतु: .5 }, "कुरा काट्नुअघि अरूको कुरा पूरै सुन्नुहोस्।"], ["शरीर", { सूर्य: 1.5, मङ्गल: 2, शनि: 1.5, चन्द्र: 1 }, "निद्रा, पानी र हल्का हिँडाइलाई समय दिनुहोस्।"]];
  const T = {};
  [["सूर्य", "घुमफिर र दौडधुप बढ्छ, थकाइ लाग्न सक्छ।|खर्चमा होस राख्नुहोस्, बोलीमा नरमी चाहिन्छ।|आँट बढ्छ, रोकिएको काम अघि बढ्छ।|घरको सानो कुरामा मन अशान्त हुन सक्छ।|मन अलमलिन सक्छ, हतारमा निर्णय नगर्नुहोस्।|बाधा हट्छ, प्रतिस्पर्धामा बलियो भइन्छ।|यात्रामा अलमल र साझेदारसँग मतभेद हुन सक्छ।|शरीरलाई आराम दिनुहोस्, जोखिम नलिनुहोस्।|मेहनतको फल ढिलो आउँछ, धैर्य राख्नुहोस्।|काममा नाम र जिम्मेवारी बढ्छ।|आम्दानी र मान दुवै बढ्ने समय।|खर्च बढ्न सक्छ, टाढाको काम सोचेर गर्नुहोस्।"],
   ["चन्द्र", "मन प्रसन्न रहन्छ, मिठो खाने र भेटघाटको योग।|खर्च र सानो अड्चनले मन भारी हुन सक्छ।|आँट र खुसी बढ्छ, दाजुभाइ दिदीबहिनीको साथ मिल्छ।|मन डगमगाउन सक्छ, घरमा समय दिनुहोस्।|मन अलमलिन्छ, ठुलो निर्णय भोलिलाई राख्नुहोस्।|काम बन्छ, विरोध शान्त हुन्छ।|मायालु भेटघाट र रमाइलो यात्राको योग।|मन संवेदनशील हुन्छ; विवाद र जोखिमबाट टाढै बस्नुहोस्।|थकाइ लाग्न सक्छ, पूजा वा ध्यानले मन शान्त हुन्छ।|काम सफल हुन्छ, अग्रजको साथ मिल्छ।|लाभ, साथीभाइ र शुभ समाचारको योग।|खर्च बढ्छ, राम्रोसँग आराम गर्नुहोस्।"],
   ["मङ्गल", "रिस चाँडै उठ्न सक्छ, सवारी र औजारमा होस राख्नुहोस्।|कडा बोलीले सम्बन्ध बिग्रन सक्छ, रुपैयाँ जोगाउनुहोस्।|साहस बढ्छ, आँटेको काम पूरा हुन्छ।|घर र जग्गाको कुरामा हतार नगर्नुहोस्।|छोराछोरी र पढाइमा धैर्य चाहिन्छ।|विरोधीमाथि जित, रोकिएको रुपैयाँ आउन सक्छ।|जीवनसाथी वा साझेदारसँग नरम भएर बोल्नुहोस्।|चोटपटकबाट जोगिनुहोस्, जोखिमको काम नगर्नुहोस्।|थकाइ र अलमल, यात्रा तयारी गरेर मात्र गर्नुहोस्।|मेहनत बढी, नतिजा ढिलो आउँछ।|आम्दानी र सफलता बढ्छ।|खर्च र झगडाबाट टाढै बस्नुहोस्।"],
   ["बुध", "बोल्दा र लेख्दा शब्द छानेर राख्नुहोस्।|बोलीले काम बनाउँछ, रुपैयाँ आउने योग।|साथीसँग गलतफहमी हुन सक्छ, कुरा खुलाउनुहोस्।|घरमा खुसी र नयाँ कुरा सिक्ने समय।|छोराछोरी वा पढाइमा थप ध्यान चाहिन्छ।|बुद्धिले बाधा पार हुन्छ, नाम चल्छ।|वादविवादमा नपर्नुहोस्।|अप्ठ्यारोमा पनि उपाय सुझ्छ, लाभ हुन्छ।|कागजपत्र दोहोर्‍याएर हेर्नुहोस्।|कामकाज र कुराकानी दुवै सफल।|व्यापार, लेखाइ र भेटघाटबाट लाभ।|हिसाबकिताबमा गल्ती हुन सक्छ, जाँच्नुहोस्।"],
   ["बृहस्पति", "ठाउँ वा जिम्मेवारी बदलिन सक्छ, खर्चमा सन्तुलन राख्नुहोस्।|परिवार र धनमा वृद्धि, बोलीको मान हुन्छ।|मेहनत बढी चाहिन्छ, काममा अलमल हुन सक्छ।|घरायसी चिन्ता आउन सक्छ, धैर्यले टर्छ।|पढाइ, सन्तान र नयाँ सोचका लागि निकै राम्रो।|स्वास्थ्य र ऋणमा होस राख्नुहोस्।|सम्बन्ध, विवाह र साझेदारीका लागि शुभ।|थकाइ र ढिलाइ हुन सक्छ, योजना बिस्तारै चलाउनुहोस्।|भाग्यले साथ दिन्छ, गुरु र तीर्थयात्राको योग।|काममा परिवर्तन आउन सक्छ, हतार नगर्नुहोस्।|चारैतिरबाट लाभ र इच्छा पूरा हुने समय।|खर्च बढ्छ, तर दान र धर्ममा मन जान्छ।"],
   ["शुक्र", "सुख, सौन्दर्य र मनोरञ्जनको समय।|रुपैयाँ र पारिवारिक सुख बढ्छ।|मान र साथीको सहयोग मिल्छ।|घर, सवारी वा आरामको सुख मिल्छ।|माया, कला र सन्तानको खुसी।|सम्बन्धमा सानो मनमुटाव हुन सक्छ।|माया र साझेदारीमा धैर्य चाहिन्छ।|अचानक लाभ र सुविधा मिल्न सक्छ।|शुभ काम र रमाइलो यात्राको योग।|काममा आलोचना आउन सक्छ, शान्त रहनुहोस्।|साथीभाइ, लाभ र उपहारको योग।|सुखसुविधामा खर्च हुन्छ, मन भने रमाउँछ।"],
   ["शनि", "साढेसातीको बीचको चरण: जिम्मेवारी बढ्छ, काम बिस्तारै तर पक्का हुन्छ।|साढेसातीको अन्तिम चरण: रुपैयाँ र बोलीमा संयम राख्नुहोस्।|मेहनतले ठुलो फल दिन्छ, आँट बढ्छ।|घर र मनको शान्तिमा ध्यान दिनुहोस्।|निर्णय ढिलो गर्दा राम्रो, सन्तानको कुरा सुन्नुहोस्।|विरोध र ऋण घट्छ, काम जम्छ।|सम्बन्धमा धैर्य, यात्रामा तयारी चाहिन्छ।|ढैया: स्वास्थ्य र कामको तालिका मिलाएर चल्नुहोस्।|मेहनत जारी राख्नुहोस्, फल ढिलो आउँछ।|काममा चाप बढ्छ, पद र जिम्मा बदलिन सक्छ।|लामो मेहनतको फल र स्थिर आम्दानी।|साढेसातीको पहिलो चरण: खर्च र निद्रा मिलाउनुहोस्।"],
   ["राहु", "मन चञ्चल हुन्छ, हल्लाको पछि नलाग्नुहोस्।|रुपैयाँको कुरामा लोभमा नपर्नुहोस्।|नयाँ आँट, विदेश वा प्रविधिबाट फाइदा।|घरमा अन्योल हुन सक्छ, कुरा स्पष्ट राख्नुहोस्।|सट्टा र छिटो धनी हुने योजनाबाट टाढै बस्नुहोस्।|अप्ठ्यारो काम पनि बन्छ।|सम्बन्धमा शङ्का नपाल्नुहोस्।|गोप्य कुरा र कागजपत्रमा होस राख्नुहोस्।|विश्वास डगमगाउन सक्छ, अग्रजको सल्लाह लिनुहोस्।|काममा अचानक अवसर आउन सक्छ।|नयाँ बाटोबाट लाभ हुने योग।|खर्च र निद्रामा ध्यान दिनुहोस्।"],
   ["केतु", "एक्लै बस्न मन लाग्छ, ध्यानका लागि राम्रो।|बोली छोटो र नरम राख्नुहोस्।|मनोबल बलियो हुन्छ।|घरबाट मन टाढिन सक्छ, परिवारलाई समय दिनुहोस्।|मन एकाग्र नहुन सक्छ, सानो लक्ष्य राख्नुहोस्।|पुरानो समस्या टुङ्गिन्छ।|सम्बन्धमा दुरी आउन सक्छ, कुरा गर्नुहोस्।|जोखिम नलिनुहोस्, आराम गर्नुहोस्।|आध्यात्मिक खोज बढ्छ।|काममा मन नलाग्न सक्छ, सानो पाइला चाल्नुहोस्।|अनपेक्षित लाभ हुन सक्छ।|मन भित्रतिर फर्किन्छ, खर्च जोगाउनुहोस्।"]].forEach(([k, v]) => { T[k] = v.split("|"); });

  /* ── reckoning ── */
  const signs = ms => { const o = {}; P.planetaryPositions(ms).forEach(p => { o[p.name] = Math.floor(p.longitude / 30) % 12; }); return o; };
  const retro = ms => P.planetaryPositions(ms).filter(p => p.retrograde && p.name !== "राहु" && p.name !== "केतु").map(p => p.name);
  const house = (sign, rashi) => (sign - rashi + 12) % 12 + 1, good = (n, h) => GOOD[n].includes(h);
  const midday = ms => Math.floor((ms + 20700000) / DAY) * DAY - 20700000 + DAY / 2;   // noon in Nepal of that day
  // the moment a planet leaves its sign, at most `days` ahead
  function leaves(name, ms, days) {
    const s = signs(ms)[name], step = name === "चन्द्र" ? DAY / 4 : DAY; let t = ms; const end = ms + days * DAY;
    while (t < end) { if (signs(t + step)[name] !== s) { let lo = t, hi = t + step; while (hi - lo > 6e4) { const m = (lo + hi) / 2; signs(m)[name] === s ? lo = m : hi = m; } return { at: hi, to: signs(hi)[name] }; } t += step; }
    return null;
  }
  const share = (list, rashi, weigh) => { let g = 0, all = 0; for (const s of list) for (const n of NAMES) { const w = weigh(n); if (w) { all += w; if (good(n, house(s[n], rashi))) g += w; } } return all ? g / all : 0; };
  function range(kind, off, now) {
    const today = midday(now);
    if (kind === "day") return { from: today + off * DAY, days: 1 }; if (kind === "week") return { from: today + off * 7 * DAY, days: 7 };
    const b = P.bsEstimate(today, 12), M = root.MeroPatro, ad = (y, m) => { const r = M?.bsToAdAny?.(y, m, 1); return r ? r.ms - 20700000 + DAY / 2 : null; };
    if (kind === "month") { const k = b.year * 12 + b.month - 1 + off, a = ad(Math.floor(k / 12), k % 12 + 1), z = ad(Math.floor((k + 1) / 12), (k + 1) % 12 + 1); return a && z ? { from: a, days: Math.round((z - a) / DAY), y: Math.floor(k / 12), m: k % 12 } : { from: today + off * 30 * DAY, days: 30 }; }
    const a = ad(b.year + off, 1), z = ad(b.year + off + 1, 1); return a && z ? { from: a, days: Math.round((z - a) / DAY), y: b.year + off } : { from: today + off * 365 * DAY, days: 365 };
  }
  function reckon(rashi, kind, off = 0, now = Date.now()) {
    const r = range(kind, off, now), W = WEIGHT[kind], w = n => W[NAMES.indexOf(n)], step = kind === "year" ? 5 : 1, times = []; for (let d = 0; d < r.days; d += step) times.push(r.from + d * DAY);
    const all = times.map(signs), score = share(all, rashi, w), areas = AREAS.map(a => ({ n: a[0], tip: a[2], v: share(all, rashi, n => (a[1][n] || 0) * w(n)) }));
    // what stands where, and since when it changes inside this time
    const rows = NAMES.filter(w).map(n => {
      const seen = []; all.forEach((s, i) => { const h = house(s[n], rashi); if (!seen.length || seen[seen.length - 1].h !== h) seen.push({ h, sign: s[n], at: times[i], n: 0 }); seen[seen.length - 1].n++; });
      return { n, w: w(n), seen: seen.map(x => ({ ...x, good: good(n, x.h), text: T[n][x.h - 1] })) };
    }).sort((a, b) => b.w - a.w);
    const days = kind === "week" || kind === "month" ? times.map((t, i) => ({ t, v: share([all[i]], rashi, n => WEIGHT.day[NAMES.indexOf(n)]) })) : [];
    return { kind, off, ...r, score, areas, rows, days, level: score >= .52 ? 2 : score >= .34 ? 1 : 0 };
  }
  // the moon sign of a birthday; without the hour there can be two
  function born(dob, tob) {
    const zone = dob < "1920" ? 20476e3 : dob < "1986" ? 198e5 : 207e5, on = c => Date.parse(dob + "T" + c + ":00Z") - zone, at = on(tob || "12:00"); if (!Number.isFinite(at)) return []; if (tob) return [signs(at).चन्द्र];
    return [...new Set([on("00:00"), at, on("23:59")].map(t => signs(t).चन्द्र))];
  }
  const api = { reckon, born, signs, house, leaves, RASHI, GOOD, T };
  if (typeof module !== "undefined") module.exports = api; if (typeof document === "undefined") return;

  /* ── the card on the आकाश page ── */
  const app = () => window.MeroApp, S = () => app().state.settings, KIND = [["day", "दैनिक"], ["week", "साप्ताहिक"], ["month", "मासिक"], ["year", "वार्षिक"]], LEVEL = ["संयम राख्ने समय", "मिश्रित", "राम्रो"];
  let kind = "day", off = 0, choosing = false; document.addEventListener("mero:enter", e => { if (e.detail === "sky") { kind = "day"; off = 0; choosing = false; } });
  const mine = () => Number.isInteger(S().rashi) && S().rashi >= 0 && S().rashi < 12 ? S().rashi : null;
  const date = (t, y) => { const b = P.bsEstimate(t, 12); return np(b.day) + " " + b.monthName + (y ? " " + np(b.year) : ""); };
  const clock = t => { const p = P.nptDateParts(t), h = p.hh; return (h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "साँझ" : "राति") + " " + np(h % 12 || 12) + ":" + np(String(p.mm).padStart(2, "0")); };
  const WD = ["आइत", "सोम", "मङ्गल", "बुध", "बिही", "शुक्र", "शनि"], wd = t => WD[new Date(t + 20700000).getUTCDay()];
  function title(r) {
    if (r.kind === "day") return (["आज", "भोलि"][r.off] || (r.off === -1 ? "हिजो" : "")) + (r.off >= -1 && r.off <= 1 ? " · " : "") + wd(r.from) + "बार, " + date(r.from);
    if (r.kind === "week") return date(r.from) + " – " + date(r.from + 6 * DAY); if (r.kind === "month") return r.y ? P.bsEstimate(r.from + 14 * DAY, 12).monthName + " " + np(r.y) : date(r.from, 1); return "वि.सं. " + np(r.y || "");
  }
  // three ways to the same answer: the star and its quarter on a wheel, the rashi itself, or the moment of birth
  let way = "nak", at = null;
  const PT = (r, a) => [+(150 + r * Math.sin(a)).toFixed(2), +(150 - r * Math.cos(a)).toFixed(2)], TAU = Math.PI * 2;
  const arc = (r0, r1, a, b) => { const [p, q, u, v] = [PT(r1, a), PT(r1, b), PT(r0, b), PT(r0, a)], big = b - a > Math.PI ? 1 : 0; return `M${p}A${r1} ${r1} 0 ${big} 1 ${q}L${u}A${r0} ${r0} 0 ${big} 0 ${v}Z`; };
  function wheel(box) {
    const K = window.MeroNakshatra, G = window.MeroGraha, st = S().nak, host = box.querySelector("[data-wheel]"); if (at == null) at = st && st.i >= 0 ? st.i * 4 + (st.pada || 1) - 1 : (mine() ?? 0) * 9;
    host.innerHTML = `<div class="rw"><svg viewBox="0 0 300 300" role="slider" tabindex="0" aria-label="नक्षत्र र पाद" aria-valuemin="1" aria-valuemax="108">
      ${RASHI.map((n, r) => { const [x, y] = PT(126, (r + .5) / 12 * TAU); return `<path class="z" data-z="${r}" d="${arc(110, 144, r / 12 * TAU + .008, (r + 1) / 12 * TAU - .008)}"/><text class="zs" data-z="${r}" x="${x}" y="${y + 6}">${SIGN[r]}&#xFE0E;</text>`; }).join("")}
      ${Array.from({ length: 27 }, (_, i) => `<path class="n" data-n="${i}" d="${arc(92, 106, i / 27 * TAU + .012, (i + 1) / 27 * TAU - .012)}"/>`).join("")}<path class="p"/><circle class="h" r="9"/></svg>
      <div class="rw-c" data-no-i18n><b></b><span></span></div></div>
      <div class="rw-nav"><button type="button" data-step="-4" aria-label="अघिल्लो नक्षत्र">‹</button><select aria-label="नक्षत्र" data-no-i18n>${K.N.map((n, i) => `<option value="${i}">${n[0]}</option>`).join("")}</select><button type="button" data-step="4" aria-label="अर्को नक्षत्र">›</button></div>
      <div class="rw-p" role="group" aria-label="पाद">${[1, 2, 3, 4].map(p => `<button type="button" data-pada="${p}"><b data-no-i18n>${np(p)}</b><small data-no-i18n></small></button>`).join("")}</div>
      <div class="rw-out" aria-live="polite" data-no-i18n></div><button type="button" class="btn primary rw-go" data-nk>यही मेरो राशि हो</button>`;
    const svg = host.querySelector("svg"), show = () => {
      const i = Math.floor(at / 4), p = at % 4 + 1, r = Math.floor(at / 9), n = K.N[i], a = (at + .5) / 108 * TAU, h = PT(99, a);
      svg.querySelectorAll("[data-z]").forEach(e => e.classList.toggle("on", +e.dataset.z === r)); svg.querySelectorAll("[data-n]").forEach(e => e.classList.toggle("on", +e.dataset.n === i));
      svg.querySelector(".p").setAttribute("d", arc(92, 106, at / 108 * TAU, (at + 1) / 108 * TAU)); const c = svg.querySelector(".h"); c.setAttribute("cx", h[0]); c.setAttribute("cy", h[1]);
      svg.setAttribute("aria-valuenow", at + 1); svg.setAttribute("aria-valuetext", `${n[0]} ${np(p)} पाद, ${RASHI[r]} राशि`);
      host.querySelector(".rw-c b").textContent = SIGN[r] + "\uFE0E"; host.querySelector(".rw-c span").textContent = RASHI[r]; host.querySelector("select").value = i;
      host.querySelectorAll("[data-pada]").forEach((b, k) => { b.setAttribute("aria-pressed", k + 1 === p); b.querySelector("small").textContent = G.SOUND[i * 4 + k]; });
      host.querySelector(".rw-out").innerHTML = `<p><b>${n[0]}</b> नक्षत्र, <b>${np(p)}</b> पाद = <b>${RASHI[r]} राशि</b></p><p>नामको अक्षर <b>${G.SOUND[at]}</b> · स्वामी ${LORD[r]} · ${n[3]} गण</p><p>${n[5]}।</p>`;
    };
    const turn = e => { const b = svg.getBoundingClientRect(), a = Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2)), q = Math.floor(((a + TAU) % TAU) / TAU * 108) % 108; if (q !== at) { if (Math.floor(q / 4) !== Math.floor(at / 4)) navigator.vibrate?.(5); at = q; show(); } };
    svg.onpointerdown = e => { const b = svg.getBoundingClientRect(), d = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) / b.width; if (d < .24) return; e.preventDefault(); svg.setPointerCapture(e.pointerId); turn(e); svg.onpointermove = turn; };
    svg.onpointerup = svg.onpointercancel = () => { svg.onpointermove = null; }; svg.onkeydown = e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (k) { e.preventDefault(); at = (at + k + 108) % 108; show(); } };
    host.querySelector("select").onchange = e => { at = +e.target.value * 4 + at % 4; show(); };
    host.onclick = e => { const d = e.target.closest("button")?.dataset; if (!d) return; if (d.step) at = (at + +d.step + 108) % 108; else if (d.pada) at = Math.floor(at / 4) * 4 + +d.pada - 1; else return; e.stopPropagation(); show(); };
    show();
  }
  function pick(box) {
    const now = mine(), G = window.MeroGraha, b = G?.birth(), from = b?.dob ? born(b.dob, b.tob) : []; if (!window.MeroNakshatra || !G) way = "rashi";
    box.innerHTML = `<div class="rf-top"><div><h3>मेरो राशि</h3></div>${now != null ? '<button type="button" class="rf-link" data-back>फर्कनुहोस्</button>' : ""}</div>
      <div class="sky-tabs rf-tabs rf-way">${[["nak", "नक्षत्र र पाद"], ["rashi", "राशि"], ["birth", "जन्म मिति"]].map(k => `<button type="button" data-way="${k[0]}" class="${k[0] === way ? "on" : ""}" aria-pressed="${k[0] === way}">${k[1]}</button>`).join("")}</div>
      ${way === "nak" ? '<div data-wheel></div>' : way === "birth" ? `<p class="sky-note">जन्म मिति र समय राखे राशि आफैँ सुझाव हुन्छ। अन्तिम छनोट तपाईंकै हो।</p>${G ? G.birthHTML() : ""}`
        : `<p class="sky-note">थाहा नभए नामको पहिलो अक्षर हेर्नुहोस्।</p><div class="rf-pick">${RASHI.map((n, i) => `<button type="button" data-r="${i}" aria-pressed="${i === now}"${from.includes(i) ? ' class="is"' : ""}><i aria-hidden="true">${SIGN[i]}\uFE0E</i><b>${n}</b><small data-no-i18n>${LETTERS[i]}</small></button>`).join("")}</div>`}`;
    if (way === "nak") wheel(box); if (way === "birth") G?.birthBind(box, () => pick(box));
  }
  function draw() {
    const box = document.getElementById("rashiCard"); if (!box || !app()) return; const rashi = mine();
    box.onclick = e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.way) { way = d.way; return pick(box); } if ("nk" in d) { S().nak = { i: Math.floor(at / 4), pada: at % 4 + 1 }; d.r = String(Math.floor(at / 9)); }
      if (d.r) { S().rashi = +d.r; choosing = false; window.MeroGraha?.keep(); app().persist(); window.MeroGraha?.refresh(); } else if ("back" in d) choosing = false; else if ("change" in d) choosing = true; else if (d.kind) { kind = d.kind; off = 0; } else if (d.off) off += +d.off; else if ("now" in d) off = 0;
      else if ("write" in d) { app().openEditor(); const t = document.getElementById("entryTitle"), c = document.getElementById("entryContent"); if (t && !t.value) t.value = "आजको दिन"; c?.focus(); return; } else return;
      draw();
    };
    if (rashi == null || choosing) return pick(box);
    let r; try { r = reckon(rashi, kind, off); } catch (e) { console.warn(e); box.innerHTML = '<h3>राशिफल</h3><p class="sky-note">हिसाब गर्न सकिएन।</p>'; return; }
    const last = x => x.seen[x.seen.length - 1], many = x => x.seen.length > 1 && x.n !== "चन्द्र", worst = r.areas.slice().sort((a, b) => a.v - b.v)[0], moon = kind === "day" ? leaves("चन्द्र", r.from - DAY / 2, 3) : null, back = kind === "day" ? retro(r.from) : [], sat = house(signs(r.from).शनि, rashi);
    const row = x => (kind === "week" && x.n === "चन्द्र" ? [] : x.seen).map((s, i) => `<li class="${s.good ? "g" : "m"}"><b>${x.n}</b> <small>${ORD[s.h]} घर · ${RASHI[s.sign]}${many(x) && i ? " · " + date(s.at) + " देखि" : many(x) ? " · " + date(x.seen[1].at - DAY) + " सम्म" : ""}${back.includes(x.n) ? " · वक्री" : ""}</small><span>${s.text}</span></li>`).join("");
    const bars = r.days.length ? `<div class="rf-days ${kind}" role="img" aria-label="दिनअनुसार">${r.days.map(d => `<span class="${d.v >= .52 ? "g" : d.v >= .34 ? "" : "m"}${midday(Date.now()) === d.t ? " now" : ""}"><i style="height:${Math.round(12 + d.v * 88)}%"></i><small>${kind === "week" ? wd(d.t) : np(P.bsEstimate(d.t, 12).day)}</small></span>`).join("")}</div>` : "";
    const best = r.days.length ? r.days.slice().sort((a, b) => b.v - a.v).slice(0, kind === "week" ? 2 : 4).sort((a, b) => a.t - b.t).map(d => date(d.t)).join(", ") : "";
    const next = kind === "year" || kind === "month" ? coming(rashi, r) : "";
    box.innerHTML = `<div class="rf-top"><span class="rf-sign" aria-hidden="true">${SIGN[rashi]}\uFE0E</span><div><h3>${RASHI[rashi]} राशि</h3><p data-no-i18n>स्वामी ग्रह: ${LORD[rashi]}</p></div><button type="button" class="rf-link" data-change>राशि फेर्नुहोस्</button></div>
      <div class="sky-tabs rf-tabs">${KIND.map(k => `<button type="button" data-kind="${k[0]}" class="${k[0] === kind ? "on" : ""}" aria-pressed="${k[0] === kind}">${k[1]}</button>`).join("")}</div>
      <div class="rf-nav"><button type="button" data-off="-1" aria-label="अघिल्लो">‹</button><b data-no-i18n>${title(r)}</b><button type="button" data-off="1" aria-label="अर्को">›</button></div>
      <div class="rf-sum l${r.level}"><b>${LEVEL[r.level]}</b><span data-no-i18n>${np(Math.round(r.score * 100))}% ग्रहबल अनुकूल</span></div>
      <div data-no-i18n>${bars}${best ? `<p class="rf-best">सबैभन्दा राम्रा दिन: <b>${best}</b></p>` : ""}
      <div class="rf-areas">${r.areas.map(a => { const n = 1 + Math.round(a.v * 4); return `<div><span>${a.n}</span><i aria-label="५ मा ${np(n)}">${"●".repeat(n)}<em>${"●".repeat(5 - n)}</em></i></div>`; }).join("")}</div>
      <p class="rf-tip"><b>सुझाव:</b> ${worst.tip}</p>
      ${moon ? `<p class="sky-note">चन्द्रमा ${date(moon.at)}, ${clock(moon.at)} मा ${RASHI[moon.to]} राशिमा सर्छ।</p>` : ""}${[12, 1, 2].includes(sat) && kind !== "day" ? '<p class="sky-note">अहिले शनिको साढेसाती चलिरहेको छ: ढिलो तर पक्का काम गर्ने समय।</p>' : ""}
      <ul class="rf-list">${r.rows.slice(0, 3).map(row).join("")}</ul><details><summary>अरू ग्रहको प्रभाव</summary><ul class="rf-list">${r.rows.slice(3).map(row).join("")}</ul></details>${next}</div>
      <div class="rf-end"><button type="button" class="btn secondary" data-write>✎ दिन कस्तो रह्यो, लेख्नुहोस्</button>${off ? '<button type="button" class="rf-link" data-now>अहिलेमा फर्कनुहोस्</button>' : ""}</div>
      <p class="sky-note">ग्रहको स्थिति साँचो हिसाबबाट आउँछ। फल भने परम्परागत गोचर नियमअनुसारको विश्वास हो, पक्का भविष्यवाणी होइन।</p>`;
  }
  // planets that change sign in that time
  function coming(rashi, r) {
    const out = [], end = r.from + r.days * DAY; for (const n of NAMES.filter(n => n !== "चन्द्र" && (r.kind === "month" || ["मङ्गल", "बृहस्पति", "शनि", "राहु", "केतु"].includes(n)))) { let t = r.from; for (let i = 0; i < 14 && t < end; i++) { const x = leaves(n, t, (end - t) / DAY); if (!x || x.at > end) break; const h = house(x.to, rashi); out.push({ n, at: x.at, to: x.to, h }); t = x.at + 6e5; } }
    return out.length ? `<h4>ग्रह सर्ने मिति</h4><ul class="rf-move">${out.sort((a, b) => a.at - b.at).map(x => `<li class="${good(x.n, x.h) ? "g" : "m"}"><b>${date(x.at)}</b> ${x.n} ${RASHI[x.to]}मा <small>${ORD[x.h]} घर</small></li>`).join("")}</ul>` : "";
  }
  window.MeroRashi = Object.assign(api, { draw, choose(w) { choosing = true; at = null; way = w || "nak"; window.MeroSky2?.menu("rashi"); draw(); document.getElementById("rashiCard")?.scrollIntoView({ behavior: "smooth", block: "start" }); } });
})(typeof window !== "undefined" ? window : globalThis);
