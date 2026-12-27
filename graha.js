/* Mero Diary · ग्रहको ज्योतिष: each planet's nature, where it stands, what it means where, the day's reading, and which
   rashi a birth date, time and place give. Positions are reckoned (panchang.js, sky.js); the meanings are the traditional
   gochar rules of rashifal.js plus the classical dignities (Parashara). All on the phone: a rule book, not a language model. */
(function (root) {
  "use strict";
  const DAY = 864e5, P = root.KabijwePanchang || require("./panchang.js"), RF = root.MeroRashi || require("./rashifal.js");
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), norm = x => ((x % 360) + 360) % 360, gap = (a, b) => Math.abs((a - b + 540) % 360 - 180);
  const RASHI = RF.RASHI, NAK = ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी", "हस्त", "चित्रा", "स्वाती", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढा", "उत्तराषाढा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वभाद्रपद", "उत्तरभाद्रपद", "रेवती"];
  const LORD = ["मङ्गल", "शुक्र", "बुध", "चन्द्र", "सूर्य", "बुध", "शुक्र", "मङ्गल", "बृहस्पति", "शनि", "शनि", "बृहस्पति"], NINE = ["सूर्य", "चन्द्र", "मङ्गल", "बुध", "बृहस्पति", "शुक्र", "शनि", "राहु", "केतु"];
  const ORD = ["", "पहिलो", "दोस्रो", "तेस्रो", "चौथो", "पाँचौँ", "छैटौँ", "सातौँ", "आठौँ", "नवौँ", "दसौँ", "एघारौँ", "बाह्रौँ"];
  const HOUSE = ["", "आफू, शरीर र स्वभाव", "धन, परिवार र बोली", "आँट, दाजुभाइ र छोटो यात्रा", "घर, आमा र मनको सुख", "पढाइ, सन्तान र सिर्जना", "रोग, ऋण र प्रतिस्पर्धा", "जीवनसाथी र साझेदारी", "आयु, गोप्य कुरा र फेरबदल", "भाग्य, धर्म र लामो यात्रा", "काम, पद र नाम", "आम्दानी र साथीभाइ", "खर्च, विदेश र एकान्त"];
  /* own signs, exalted at (sign, degree), root sign (sign, from, to), friends, enemies, aspects, combust within °, dasha years */
  const G = {
    "सूर्य": { own: [4], ex: [0, 10], mt: [4, 0, 20], fr: "चन्द्र मङ्गल बृहस्पति", en: "शुक्र शनि", asp: [7], dasha: 6, day: "आइतबार", colour: "रातो / सुन्तला", gem: "माणिक", grain: "गहुँ", stay: "करिब १ महिना", rules: "आत्मा, बुबा, मान-सम्मान, सरकारी काम, नेतृत्व, आँखा र मुटु", nature: "ग्रहहरूको राजा। जहाँ बस्छ त्यहाँ उज्यालो र अधिकार दिन्छ, तर अहम् पनि बढाउँछ।" },
    "चन्द्र": { own: [3], ex: [1, 3], mt: [1, 4, 30], fr: "सूर्य बुध", en: "", asp: [7], comb: 12, dasha: 10, day: "सोमबार", colour: "सेतो", gem: "मोती", grain: "चामल", stay: "करिब सवा २ दिन", rules: "मन, आमा, भावना, पानी, निद्रा र यात्रा", nature: "मनको कारक। सबैभन्दा छिटो चल्ने भएकाले दिनदिनको मुडमा यसैको असर धेरै मानिन्छ।" },
    "मङ्गल": { own: [0, 7], ex: [9, 28], mt: [0, 0, 12], fr: "सूर्य चन्द्र बृहस्पति", en: "बुध", asp: [4, 7, 8], comb: 17, dasha: 7, day: "मङ्गलबार", colour: "रातो", gem: "मुगा", grain: "मसुरो", stay: "करिब डेढ महिना", rules: "साहस, ऊर्जा, दाजुभाइ, जग्गा, रगत, प्राविधिक काम", nature: "सेनापति। काममा आँट दिन्छ, तर रिस र हतार पनि ल्याउँछ।" },
    "बुध": { own: [2, 5], ex: [5, 15], mt: [5, 16, 20], fr: "सूर्य शुक्र", en: "चन्द्र", asp: [7], comb: 14, dasha: 17, day: "बुधबार", colour: "हरियो", gem: "पन्ना", grain: "मुगी", stay: "करिब ३–४ हप्ता", rules: "बुद्धि, बोली, लेखाइ, व्यापार, हिसाब र सञ्चार", nature: "राजकुमार। लेख्ने, बोल्ने र हिसाब गर्ने कामको ग्रह, डायरी लेख्नेको साथी।" },
    "बृहस्पति": { own: [8, 11], ex: [3, 5], mt: [8, 0, 10], fr: "सूर्य चन्द्र मङ्गल", en: "बुध शुक्र", asp: [5, 7, 9], comb: 11, dasha: 16, day: "बिहीबार", colour: "पहेँलो", gem: "पुष्पराज", grain: "चना", stay: "करिब १ वर्ष", rules: "ज्ञान, गुरु, सन्तान, धन, धर्म र भाग्य", nature: "देवताका गुरु। सबैभन्दा शुभ ग्रह मानिन्छ; जहाँ हेर्छ त्यहाँ वृद्धि दिन्छ।" },
    "शुक्र": { own: [1, 6], ex: [11, 27], mt: [6, 0, 15], fr: "बुध शनि", en: "सूर्य चन्द्र", asp: [7], comb: 10, dasha: 20, day: "शुक्रबार", colour: "सेतो / चहकिलो", gem: "हीरा", grain: "चामल", stay: "करिब ३–४ हप्ता", rules: "प्रेम, विवाह, कला, सौन्दर्य, सवारी र सुखसुविधा", nature: "सुख र कलाको ग्रह। सम्बन्धमा मिठास ल्याउँछ, खर्च पनि बढाउँछ।" },
    "शनि": { own: [9, 10], ex: [6, 20], mt: [10, 0, 20], fr: "बुध शुक्र", en: "सूर्य चन्द्र मङ्गल", asp: [3, 7, 10], comb: 15, dasha: 19, day: "शनिबार", colour: "कालो / नीलो", gem: "नीलम", grain: "कालो तिल", stay: "करिब अढाइ वर्ष", rules: "मेहनत, अनुशासन, न्याय, सेवा, ढिलाइ र दीर्घ काम", nature: "न्यायाधीश। बिस्तारै चल्छ र मेहनतअनुसार मात्र दिन्छ; हतार मन पराउँदैन।" },
    "राहु": { own: [], fr: "बुध शुक्र शनि", en: "सूर्य चन्द्र मङ्गल", asp: [], dasha: 18, colour: "धुवाँ रङ", gem: "गोमेद", grain: "मास", stay: "करिब डेढ वर्ष", rules: "विदेश, प्रविधि, अचानक घटना, चाहना र भ्रम", nature: "पिण्ड होइन, चन्द्रमाको बाटोले सूर्यको बाटो उत्तरतिर काट्ने बिन्दु। सधैँ उल्टो चल्छ।" },
    "केतु": { own: [], fr: "मङ्गल शुक्र शनि", en: "सूर्य चन्द्र", asp: [], dasha: 7, colour: "धुवाँ / खैरो", gem: "लहसुनिया", grain: "गहत", stay: "करिब डेढ वर्ष", rules: "वैराग्य, अध्यात्म, अन्तर्ज्ञान, अनुसन्धान र टुङ्ग्याउने काम", nature: "राहुको ठीक अगाडिको बिन्दु। सधैँ राहुबाट सातौँ राशिमा रहन्छ।" }
  };
  const SKY = {
    "सूर्य": "व्यास १३.९ लाख कि.मि. · पृथ्वी जस्ता १३ लाख अटाउँछन्", "चन्द्र": "पृथ्वीबाट औसत ३.८४ लाख कि.मि. · २७.३ दिनमा एक फन्को", "बुध": "८८ दिनमा सूर्यको एक फन्को · सबैभन्दा सानो ग्रह", "शुक्र": "२२५ दिनमा एक फन्को · आकाशमा सबैभन्दा चम्किलो ग्रह",
    "पृथ्वी": "३६५.२६ दिनमा सूर्यको एक फन्को · हाम्रो घर", "मङ्गल": "६८७ दिनमा एक फन्को · दुई साना चन्द्रमा", "बृहस्पति": "११.९ वर्षमा एक फन्को · सबैभन्दा ठुलो ग्रह", "शनि": "२९.५ वर्षमा एक फन्को · बरफ र ढुङ्गाका चक्र",
    "अरुण": "८४ वर्षमा एक फन्को · कोल्टे परेर घुम्छ", "वरुण": "१६५ वर्षमा एक फन्को · सूर्यबाट सबैभन्दा टाढाको ग्रह", "प्लुटो": "२४८ वर्षमा एक फन्को · २००६ देखि बौना ग्रह", "राहु": "१८.६ वर्षमा राशि चक्रको एक फन्को (उल्टो)", "केतु": "१८.६ वर्षमा राशि चक्रको एक फन्को (उल्टो)"
  };

  /* ── where things stand ── */
  const at = ms => { const o = {}; P.planetaryPositions(ms).forEach(p => { o[p.name] = { lon: p.longitude, sign: Math.floor(p.longitude / 30) % 12, deg: p.longitude % 30, retro: p.retrograde && p.name !== "राहु" && p.name !== "केतु" }; }); return o; };
  const nak = lon => { const i = Math.floor(lon / (40 / 3)) % 27; return { i, name: NAK[i], pada: Math.floor(lon % (40 / 3) / (10 / 3)) + 1 }; };
  // [label, strength −2…3] of a planet in a sign
  function dignity(n, sign, deg) {
    const g = G[n]; if (!g || !g.own.length) return null; const L = LORD[sign];
    if (g.ex[0] === sign && !(n === "बुध" && deg != null && deg > 15) && !(n === "चन्द्र" && deg != null && deg > 3)) return ["उच्च", 3];
    if ((g.ex[0] + 6) % 12 === sign) return ["नीच", -2];
    if (g.mt[0] === sign && deg != null && deg >= g.mt[1] && deg <= g.mt[2]) return ["मूलत्रिकोण", 2.5];
    if (g.own.includes(sign)) return ["आफ्नै राशि", 2]; if (g.ex[0] === sign) return ["उच्च राशि", 2];
    return g.fr.includes(L) ? ["मित्रको राशि", 1] : g.en && g.en.split(" ").includes(L) ? ["शत्रुको राशि", -1] : ["सम राशि", 0];
  }
  const burnt = (n, pos) => { const g = G[n]; return !!g?.comb && gap(pos[n].lon, pos["सूर्य"].lon) < g.comb - (pos[n].retro && (n === "बुध" || n === "शुक्र") ? 2 : 0); };
  function strength(n, pos) { const d = dignity(n, pos[n].sign, pos[n].deg); return d ? d[1] - (burnt(n, pos) ? 1.5 : 0) + (pos[n].retro ? .5 : 0) : 0; }

  // next times a planet crosses into another sign (going back counts too)
  const STEP = { "चन्द्र": .25, "सूर्य": 1, "बुध": 1, "शुक्र": 1, "मङ्गल": 2, "बृहस्पति": 3, "शनि": 3, "राहु": 6, "केतु": 6 };
  const signAt = (n, t) => { const p = P.planetaryPositions(t).find(x => x.name === n); return Math.floor(p.longitude / 30) % 12; };
  function crossings(n, from, stop) {
    const out = [], step = STEP[n] * DAY, end = from + (n === "शनि" ? 31 : n === "राहु" || n === "केतु" ? 19.5 : n === "बृहस्पति" ? 13 : n === "मङ्गल" ? 3 : 1.2) * 365.25 * DAY; let t = from, s = signAt(n, t);
    while (t < end) { const z = signAt(n, t + step); if (z !== s) { let lo = t, hi = t + step; while (hi - lo > 3e4) { const m = (lo + hi) / 2; signAt(n, m) === s ? lo = m : hi = m; } out.push({ n, at: hi, from: s, to: z }); s = z; if (stop(out, z)) break; } t += step; }
    return out;
  }
  const next = (n, from, count) => crossings(n, from, o => o.length >= count), arrival = (n, sign, from) => { const l = crossings(n, from, (o, z) => z === sign), x = l[l.length - 1]; return x && x.to === sign ? x : null; };
  // turning back or forward again, at most `days` ahead
  function station(n, from, days) {
    const r = t => { const a = P.planetaryPositions(t - DAY / 4).find(x => x.name === n).longitude, b = P.planetaryPositions(t + DAY / 4).find(x => x.name === n).longitude; return (b - a + 540) % 360 - 180 < 0; }, was = r(from);
    for (let d = 1; d <= days; d++) if (r(from + d * DAY) !== was) { let lo = from + (d - 1) * DAY, hi = from + d * DAY; while (hi - lo > 6e5) { const m = (lo + hi) / 2; r(m) === was ? lo = m : hi = m; } return { n, at: hi, back: !was }; } return null;
  }

  /* ── the sky's combinations ── */
  function yogas(pos) {
    const out = [], s = n => pos[n].sign, tog = (a, b) => s(a) === s(b), add = (name, good, text, who) => out.push({ name, good, text, who }), h = (a, b) => (s(b) - s(a) + 12) % 12 + 1;
    if ([1, 4, 7, 10].includes(h("चन्द्र", "बृहस्पति"))) add("गजकेसरी योग", true, "चन्द्रमाबाट केन्द्रमा बृहस्पति: सल्लाह, पढाइ र मान पाउने दिन।", "चन्द्र बृहस्पति");
    if (tog("सूर्य", "बुध")) add("बुधादित्य योग", true, "सूर्य र बुध सँगै: लेखाइ, हिसाब र कुराकानीमा दिमाग तेज।", "सूर्य बुध");
    if (tog("चन्द्र", "मङ्गल")) add("चन्द्र–मङ्गल योग", true, "रुपैयाँ कमाउने आँट बढ्छ, तर मन तात्न पनि सक्छ।", "चन्द्र मङ्गल");
    if (tog("बृहस्पति", "शुक्र")) add("गुरु–शुक्र युति", true, "ज्ञान र सुख सँगै: शुभ काम र सम्बन्धका लागि राम्रो।", "बृहस्पति शुक्र");
    if (tog("चन्द्र", "शनि")) add("विष योग", false, "मन गह्रुङ्गो हुन सक्छ; एक्लै नबसी कसैसँग कुरा गर्नुहोस्।", "चन्द्र शनि");
    if (tog("मङ्गल", "राहु")) add("अङ्गारक योग", false, "रिस र हतारबाट जोगिनुहोस्, सवारी बिस्तारै चलाउनुहोस्।", "मङ्गल राहु");
    if (tog("बृहस्पति", "राहु")) add("गुरु–चाण्डाल योग", false, "सुनेको सल्लाह जाँचेर मात्र मान्नुहोस्।", "बृहस्पति राहु");
    if (tog("शनि", "मङ्गल")) add("शनि–मङ्गल युति", false, "मेहनत धेरै, धैर्य थोरै: औजार र झगडामा होस राख्नुहोस्।", "शनि मङ्गल");
    for (const [a, b] of [["सूर्य", "राहु"], ["सूर्य", "केतु"], ["चन्द्र", "राहु"], ["चन्द्र", "केतु"]]) if (tog(a, b)) add(a + "–" + b + " ग्रहण योग", false, (a === "चन्द्र" ? "मन अलमलिन सक्छ" : "मान र आत्मविश्वासमा हल्का छाया पर्न सक्छ") + "; ठुलो निर्णय एक दिन पर सार्नुहोस्।", a + " " + b);
    const side = ["सूर्य", "चन्द्र", "मङ्गल", "बुध", "बृहस्पति", "शुक्र", "शनि"].map(n => norm(pos[n].lon - pos["राहु"].lon) < 180); if (side.every(x => x === side[0])) add("कालसर्प स्थिति", false, "सातै ग्रह राहु र केतुको एकातिर छन्: काममा उतारचढाव मानिन्छ, धैर्य राख्नुहोस्।", "राहु केतु");
    return out;
  }
  function analyse(ms, rashi) {
    const pos = at(ms), list = NINE.map(n => ({ n, ...pos[n], d: dignity(n, pos[n].sign, pos[n].deg), burnt: burnt(n, pos), s: strength(n, pos) })), real = list.filter(x => x.d).sort((a, b) => b.s - a.s);
    const soon = []; for (const n of NINE) if (n !== "चन्द्र") { const c = next(n, ms, 1)[0]; if (c && c.at - ms < 45 * DAY) soon.push({ kind: "sign", ...c }); if (["बुध", "शुक्र", "मङ्गल", "बृहस्पति", "शनि"].includes(n)) { const t = station(n, ms, 45); if (t) soon.push({ kind: "turn", ...t }); } } soon.sort((a, b) => a.at - b.at);
    let mine = null; if (rashi != null) { const W = { "चन्द्र": 3, "सूर्य": 1.6, "बृहस्पति": 2.2, "शनि": 2, "मङ्गल": 1.6, "शुक्र": 1.3, "बुध": 1.2, "राहु": 1, "केतु": .8 }, l = list.map(x => { const h = RF.house(x.sign, rashi), good = RF.GOOD[x.n].includes(h); return { ...x, h, good, text: RF.T[x.n][h - 1], w: W[x.n] * (good ? 1 + Math.max(0, x.s) * .15 : 1 + Math.max(0, -x.s) * .15) }; }).sort((a, b) => b.w - a.w), sum = a => a.reduce((s, x) => s + x.w, 0); mine = { help: l.filter(x => x.good), care: l.filter(x => !x.good), score: sum(l.filter(x => x.good)) / sum(l) }; }
    return { ms, pos, list, strong: real[0], weak: real[real.length - 1], back: list.filter(x => x.retro), burnt: list.filter(x => x.burnt), yogas: yogas(pos), soon, mine };
  }

  /* ── which rashi do a date, a time and a place give ── */
  // Nepal's clock: +5:41:16 till 1919, +5:30 till 1985, +5:45 since 1986
  const zone = dob => dob < "1920" ? 20476e3 : dob < "1986" ? 198e5 : 207e5, momentOf = (dob, tob) => Date.parse(dob + "T" + (tob || "12:00") + ":00Z") - zone(dob);
  const SOUND = "चु चे चो ला लि लु ले लो अ इ उ ए ओ वा वि वु वे वो का कि कु घ ङ छ के को हा हि हु हे हो डा डि डु डे डो मा मि मु मे मो टा टि टु टे टो पा पि पु ष ण ठ पे पो रा रि रु रे रो ता ति तु ते तो ना नि नु ने नो या यि यु ये यो भा भि भु धा फा ढा भे भो जा जि खि खु खे खो गा गि गु गे गो सा सि सु से सो दा दि दु थ झ ञ दे दो चा चि".split(" ");
  const PLACES = [["काठमाडौँ", 27.7172, 85.324], ["पोखरा", 28.2096, 83.9856], ["विराटनगर", 26.4525, 87.2718], ["धरान", 26.8125, 87.2835], ["जनकपुर", 26.7288, 85.9263], ["वीरगन्ज", 27.0104, 84.877], ["चितवन (भरतपुर)", 27.6833, 84.4333], ["बुटवल", 27.7006, 83.4484], ["दाङ (घोराही)", 28.0408, 82.4883], ["नेपालगन्ज", 28.05, 81.6167], ["सुर्खेत", 28.6019, 81.6339], ["जुम्ला", 29.2747, 82.1838], ["धनगढी", 28.6852, 80.6216], ["डडेल्धुरा", 29.2984, 80.5806], ["महेन्द्रनगर", 28.9634, 80.1789]];
  function suggest(dob, tob, lat, lon) {
    const ms = momentOf(dob, tob); if (!Number.isFinite(ms)) return null; const moonAt = t => P.planetaryPositions(t).find(x => x.name === "चन्द्र").longitude, sunAt = t => P.planetaryPositions(t).find(x => x.name === "सूर्य").longitude, si = l => Math.floor(l / 30) % 12, m = moonAt(ms), start = momentOf(dob, "00:00"), k = nak(m);
    const out = { ms, exact: !!tob, moon: si(m), moonDeg: m % 30, sun: si(sunAt(ms)), nak: k, sound: SOUND[k.i * 4 + k.pada - 1] };
    // did the Moon change sign on that day, and when
    const a = si(moonAt(start)), b = si(moonAt(start + DAY)); if (a !== b) { let lo = start, hi = start + DAY; while (hi - lo > 3e4) { const x = (lo + hi) / 2; si(moonAt(x)) === a ? lo = x : hi = x; } out.change = { at: hi, clock: new Date(hi + zone(dob)).toISOString().slice(11, 16), from: a, to: b }; if (!tob) out.either = [a, b]; else out.near = Math.abs(ms - hi) < 45 * 6e4; }
    if (tob && root.MeroSolar && Number.isFinite(lat)) { const l = norm(root.MeroSolar.ascendant(ms, lat, lon) - P._internals.lahiriAyanamsa(ms / DAY + 2440587.5)); out.lagna = si(l); out.lagnaDeg = l % 30; }
    return out;
  }
  const api = { G, at, dignity, burnt, strength, next, arrival, station, yogas, analyse, suggest, momentOf, zone, nak, PLACES, NINE, SOUND, HOUSE, ORD };
  if (typeof module !== "undefined") module.exports = api; root.MeroGraha = api; if (typeof document === "undefined") return;

  /* ═════════ pages ═════════ */
  const app = () => window.MeroApp, S = () => app().state.settings, $ = s => document.querySelector(s), esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const myRashi = () => { const r = app() && S().rashi; return Number.isInteger(r) && r >= 0 && r < 12 ? r : null; };
  const date = (t, y) => { const b = P.bsEstimate(t, 12), year = b.year !== P.bsEstimate(Date.now(), 12).year; return np(b.day) + " " + b.monthName + (y || year ? " " + np(b.year) : ""); };
  const clock = t => { const p = P.nptDateParts(t), h = p.hh; return (h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "साँझ" : "राति") + " " + np(h % 12 || 12) + ":" + np(String(p.mm).padStart(2, "0")); };
  const col = n => window.MeroSky3D?.B[n]?.c || "#ccc", dms = d => np(Math.floor(d)) + "° " + np(String(Math.floor(d % 1 * 60)).padStart(2, "0")) + "′", orb = (n, big) => `<i class="gr-orb${big ? " big" : ""}" style="--c:${col(n)}" aria-hidden="true"></i>`;
  const ago = (t, now) => { const d = Math.round((t - now) / DAY); return d < 1 ? "आज" : d < 60 ? np(d) + " दिनमा" : d < 700 ? np(Math.round(d / 30.4)) + " महिनामा" : np((d / 365.25).toFixed(1)) + " वर्षमा"; };
  let who = "चन्द्र", when = Date.now(), goal = null, sigCard = "", sigDay = "", shownAt = 0;

  function chips(n, x, burn) { const d = dignity(n, x.sign, x.deg), l = []; if (d) l.push([d[0], d[1] > 0 ? "g" : d[1] < 0 ? "m" : ""]); if (x.retro) l.push(["वक्री (उल्टो चाल)", "m"]); if (burn) l.push(["अस्त (सूर्यको नजिक)", "m"]); return l.map(([t, c]) => `<span class="gr-tag ${c}">${t}</span>`).join(""); }
  function reading(n, x, r, d, burn) {   // two or three plain sentences about this planet here and now
    const o = [], h = r != null ? RF.house(x.sign, r) : 0; if (d) o.push(d[1] >= 2 ? `${n} अहिले ${d[0] === "आफ्नै राशि" ? "आफ्नै घरमा" : d[0] + "मा"} भएकाले बलियो छ, यसका कुरा (${G[n].rules.split(",").slice(0, 2).join(",")}) सजिलै अघि बढ्छन्।` : d[1] === -2 ? `${n} नीच राशिमा कमजोर छ, यसका कुरामा थप धैर्य चाहिन्छ।` : d[1] < 0 ? `${n} शत्रुको राशिमा छ, फल आधा मिसिएको मानिन्छ।` : `${n} ${d[1] ? "मित्रको राशिमा सहज" : "सम राशिमा सामान्य"} छ।`);
    if (x.retro) o.push("वक्री भएकाले नयाँ काम थाल्नुभन्दा पुरानो काम दोहोर्‍याएर मिलाउने समय मानिन्छ।"); if (burn) o.push("सूर्यको नजिक भएकाले यसको आफ्नो बल अहिले घटेको मानिन्छ।"); if (h) o.push(`तपाईंको ${RASHI[r]} राशिबाट यो ${ORD[h]} घर (${HOUSE[h]}) हो: ${RF.T[n][h - 1]}`); return o.join(" ");
  }
  function card(force) {
    const box = $("#grahaCard"); if (!box || !app()) return; const r = myRashi(), sig = [who, r, goal, Math.floor(when / (who === "चन्द्र" ? 36e5 : 216e5)), localStorage.getItem("mero.lang")].join(); if (!force && sig === sigCard) return; sigCard = sig;
    const pick = `<div class="gr-row" role="tablist" aria-label="ग्रह">${NINE.map(n => `<button type="button" role="tab" aria-selected="${n === who}" data-who="${n}">${orb(n)}${n}</button>`).join("")}</div>`;
    if (!G[who]) { box.innerHTML = `<h3>ग्रहको ज्योतिष</h3>${pick}<div class="gr-head">${orb(who, 1)}<div><b>${who}</b><small>${SKY[who]}</small></div></div><p class="gr-text">${who === "पृथ्वी" ? "ज्योतिष पृथ्वीबाट हेरेर गरिन्छ, त्यसैले पृथ्वी आफैँ नवग्रहमा पर्दैन।" : "परम्परागत नेपाली ज्योतिषको नवग्रहमा यो पर्दैन, त्यसैले यसको फल लेखिएको छैन। यहाँ यसको साँचो स्थिति मात्र हेर्नुहोस्।"}</p>`; return bind(box); }
    const pos = at(when), x = pos[who], g = G[who], d = dignity(who, x.sign, x.deg), k = nak(x.lon), burn = burnt(who, pos), asp = g.asp.map(a => RASHI[(x.sign + a - 1) % 12]), c = next(who, when, 1)[0], sel = goal ?? (c ? c.to : (x.sign + 1) % 12);
    const rel = Math.abs(when - Date.now()) < 36e5 ? "अहिले" : date(when, 1), arr = sel === x.sign ? null : arrival(who, sel, when), gd = dignity(who, sel), gh = r != null ? RF.house(sel, r) : 0;
    box.innerHTML = `<h3>ग्रहको ज्योतिष</h3>${pick}
      <div class="gr-head">${orb(who, 1)}<div><b>${who}</b><small>${rel} ${RASHI[x.sign]} ${dms(x.deg)} · ${k.name} (${np(k.pada)})</small><div class="gr-tags">${chips(who, x, burn)}</div></div></div>
      <p class="gr-text">${g.nature}</p><p class="gr-now">${reading(who, x, r, d, burn)}</p>${r == null ? '<button type="button" class="rf-link" data-rashi>आफ्नो राशि छानेपछि तपाईंका लागि के हुन्छ त्यो पनि देखिन्छ</button>' : ""}
      <h4>कहाँ पुग्दा के हुन्छ</h4><p class="sky-note">राशि थिच्नुहोस्: ${who} त्यहाँ कहिले पुग्छ र के मानिन्छ।</p>
      <div class="gr-signs">${RASHI.map((n, i) => { const q = dignity(who, i), good = r != null ? RF.GOOD[who].includes(RF.house(i, r)) : q ? q[1] > 0 : null; return `<button type="button" data-sign="${i}" aria-pressed="${i === sel}" class="${good == null ? "" : good ? "g" : "m"}${i === x.sign ? " here" : ""}"><b>${n}</b><small>${i === x.sign ? "यहीँ छ" : q && (q[1] >= 2 || q[1] === -2) ? q[0].replace("आफ्नै राशि", "आफ्नै").replace(" राशि", "") : r != null ? ORD[RF.house(i, r)] : ""}</small></button>`; }).join("")}</div>
      <div class="gr-goal"><b>${who} ${RASHI[sel]}मा</b>${sel === x.sign ? `<small>${c ? date(c.at) + " (" + ago(c.at, when) + ") सम्म यहीँ, त्यसपछि " + RASHI[c.to] : "अहिले यहीँ छ"}</small>` : arr ? `<small>${date(arr.at)}, ${clock(arr.at)} · ${ago(arr.at, when)}</small>` : ""}
        <p>${gd && gd[1] ? (gd[1] >= 2 ? "यहाँ " + gd[0].replace("आफ्नै राशि", "आफ्नै घर") + " हुने भएकाले बलियो। " : gd[1] === -2 ? "यहाँ नीच हुने भएकाले कमजोर। " : gd[1] > 0 ? "मित्र " + LORD[sel] + "को राशि। " : "शत्रु " + LORD[sel] + "को राशि। ") : ""}${gh ? `तपाईंको ${ORD[gh]} घर (${HOUSE[gh]}): ${RF.T[who][gh - 1]}` : `${LORD[sel]} यस राशिको स्वामी हो।`}</p>
        ${arr ? `<button type="button" class="btn secondary" data-fly="${arr.at + 6e4}">3D मा त्यो दिन हेर्नुहोस्</button>` : ""}</div>
      <details><summary>${who}को पूरा विवरण</summary><dl class="gr-dl">${[["कारक", g.rules], ["स्वामी राशि", g.own.map(i => RASHI[i]).join(", ") || "छैन (छाया ग्रह)"], g.ex && ["उच्च / नीच", `${RASHI[g.ex[0]]} ${np(g.ex[1])}° / ${RASHI[(g.ex[0] + 6) % 12]} ${np(g.ex[1])}°`], ["मित्र", g.fr.split(" ").join(", ")], ["शत्रु", g.en ? g.en.split(" ").join(", ") : "कोही छैन"], asp.length && ["अहिले हेरेको राशि", asp.join(", ") + ` (${g.asp.map(a => ORD[a]).join(", ")} दृष्टि)`], ["एक राशिमा बस्ने", g.stay], ["विंशोत्तरी दशा", np(g.dasha) + " वर्ष"], g.day && ["वार", g.day], ["रङ", g.colour], ["रत्न (परम्परा)", g.gem], ["दान गरिने अन्न", g.grain], ["खगोल", SKY[who]]].filter(Boolean).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>${who === "राहु" || who === "केतु" ? '<p class="sky-note">राहु र केतुको उच्च, नीच र मित्र राशिमा ग्रन्थहरूको मत फरक छ, त्यसैले उच्च/नीच यहाँ देखाइएको छैन।</p>' : ""}<p class="sky-note">रत्न लगाउनुअघि आफ्नो ज्योतिषीसँग सोध्नुहोस्; यो परम्परागत जानकारी मात्र हो।</p></details>`; bind(box);
    const row = box.querySelector(".gr-row"), on = row.querySelector('[aria-selected="true"]'); if (on) row.scrollLeft = on.offsetLeft - row.clientWidth / 2 + on.offsetWidth / 2;
  }
  // the reading in words; also used by the diary (day-lines.js)
  function words(a, r) {
    const o = [], m = a.pos["चन्द्र"]; o.push(`चन्द्रमा ${RASHI[m.sign]} राशि, ${nak(m.lon).name} नक्षत्रमा छ।`); if (a.strong.s >= 2) o.push(`सबैभन्दा बलियो ग्रह ${a.strong.n} (${RASHI[a.strong.sign]}, ${a.strong.d[0]})।`); if (a.weak.s < 0) o.push(`${a.weak.n} अलि कमजोर (${RASHI[a.weak.sign]}, ${a.weak.d[0]}${a.weak.burnt ? ", अस्त" : ""})।`); if (a.back.length) o.push(`${a.back.map(x => x.n).join(", ")} वक्री ${a.back.length > 1 ? "छन्" : "छ"}।`); return o.join(" ");
  }
  function day(force) {
    const box = $("#grahaDay"); if (!box || !app()) return; const r = myRashi(), sig = [r, Math.floor(when / 72e5), localStorage.getItem("mero.lang")].join(); if (!force && sig === sigDay) return; sigDay = sig; const a = analyse(when, r), live = Math.abs(when - Date.now()) < 36e5;
    const li = (x, c) => `<li class="${c}"><b>${x.n}</b> <small>${ORD[x.h]} घर · ${RASHI[x.sign]}</small><span>${x.text}</span></li>`, m = a.mine, tone = m ? (m.score >= .5 ? ["आज धेरै ग्रह साथमा छन्", 2, "आँटेको काम आजै सुरु गर्नुहोस्।"] : m.score >= .3 ? ["दिन मिश्रित छ", 1, "जरुरी काम बिहानै सक्नुहोस्, बाँकी बिस्तारै।"] : ["आज संयमको दिन", 0, "नयाँ जोखिमभन्दा हातको काम सक्नुहोस्।"]) : null;
    box.innerHTML = `<h3>${live ? "आजको" : date(when, 1) + "को"} ग्रह विश्लेषण</h3><p class="gr-text">${words(a, r)}</p>
      ${tone ? `<div class="rf-sum l${tone[1]}"><b>${live ? tone[0] : tone[0].replace(/^आज /, "")}</b><span>${RASHI[r]} राशि</span></div><p class="gr-text">${tone[2]}</p>${m.help.length ? `<h4>साथ दिने</h4><ul class="rf-list">${m.help.slice(0, 2).map(x => li(x, "g")).join("")}</ul>` : ""}${m.care.length ? `<h4>होस राख्ने</h4><ul class="rf-list">${m.care.slice(0, 2).map(x => li(x, "m")).join("")}</ul>` : ""}` : '<button type="button" class="btn secondary" data-rashi>आफ्नो राशि छान्नुहोस्</button>'}
      ${a.yogas.length ? `<h4>आकाशका योग</h4><ul class="rf-list">${a.yogas.map(y => `<li class="${y.good ? "g" : "m"}"><b>${y.name}</b><span>${y.text}</span></li>`).join("")}</ul>` : ""}
      ${a.soon.length ? `<h4>अब के बदलिन्छ (४५ दिन)</h4><ul class="gr-soon">${a.soon.slice(0, 7).map(x => `<li><button type="button" data-fly="${x.at + 6e4}" data-n="${x.n}">${orb(x.n)}<span><b>${date(x.at)}</b> ${x.n} ${x.kind === "sign" ? RASHI[x.to] + "मा सर्छ" : x.back ? "वक्री हुन्छ (उल्टो चाल)" : "सीधा चालमा फर्कन्छ"}${x.kind === "sign" && r != null ? `<small>${ORD[RF.house(x.to, r)]} घर · ${RF.GOOD[x.n].includes(RF.house(x.to, r)) ? "राम्रो मानिन्छ" : "होस राख्ने"}</small>` : ""}</span></button></li>`).join("")}</ul>` : ""}
      <button type="button" class="btn secondary" data-write>✎ डायरीमा राख्नुहोस्</button><p class="sky-note">ग्रहको स्थिति हिसाबबाट आउँछ। फल परम्परागत नियमबाट फोनमै आफैँ बनेको हो (इन्टरनेट चाहिँदैन); विश्वास हो, पक्का भविष्यवाणी होइन।</p>`; bind(box);
  }
  function bind(box) {
    box.onclick = e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.who) { who = d.who; goal = null; window.MeroSky2?.pick(who); card(1); } else if (d.sign) { goal = +d.sign; card(1); }
      else if (d.fly) { if (d.n) { who = d.n; goal = null; } window.MeroSky2?.fly(+d.fly, who); } else if ("rashi" in d) { window.MeroRashi.choose(); }
      else if ("write" in d) { const r = myRashi(), a = analyse(when, r), t = "आकाश: " + words(a, r) + (a.mine?.help[0] ? " " + a.mine.help[0].text : ""); app().openEditor(); const c = $("#entryContent"); c.value = (c.value.trim() ? c.value.trimEnd() + "\n\n" : "") + t + "\n\n"; c.dispatchEvent(new Event("input", { bubbles: true })); c.focus(); }
    };
  }
  // follows the clock of the drawing; while it runs, a few times a second is enough
  function tick(ms, mode) { when = ms; const now = performance.now(); if ((mode === "play" || mode === "tween") && now - shownAt < 700) return; shownAt = now; card(); day(); }
  function show(n) { if (n === who) return; who = n; goal = null; card(1); }

  /* ── birth: date, time, place → suggestion; the choice stays with the user ── */
  function birth() { const b = app() && S().birth, a = window.MeroAuth?.account?.() || {}; if (b?.dob) return b; return a.dob ? { dob: a.dob, tob: a.tob || "", place: "", fromProfile: true } : null; }
  function where(b) { const p = PLACES.find(x => x[0] === b?.place); if (p) return { lat: p[1], lon: p[2], name: p[0] }; try { const f = JSON.parse(localStorage.getItem("kabijwe.location.fix") || "null"); if (Number.isFinite(f?.lat)) return { lat: f.lat, lon: f.lon, name: "अहिलेको ठाउँ" }; } catch {} return { lat: PLACES[0][1], lon: PLACES[0][2], name: PLACES[0][0] }; }
  const MON = ["वैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मङ्सिर", "पुस", "माघ", "फागुन", "चैत"];
  let form = null;   // { cal, y, m, d, ad, tob, place }
  function formOf() { const b = birth(), M = window.MeroPatro, bs = b?.dob ? M.adToBsAny(Date.parse(b.dob + "T00:00:00Z")) : null; return { cal: "bs", y: bs?.year || "", m: bs?.month || "", d: bs?.day || "", ad: b?.dob || "", tob: b?.tob || "", place: b?.place || "" }; }
  const dobOf = f => { if (f.cal === "ad") return f.ad; if (!f.y || !f.m || !f.d) return ""; const r = window.MeroPatro.bsToAdAny(+f.y, +f.m, +f.d); return r ? new Date(r.ms).toISOString().slice(0, 10) : ""; };
  const inWords = c => { const [h, m] = c.split(":").map(Number); return (h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "साँझ" : "राति") + " " + np(h % 12 || 12) + ":" + np(String(m).padStart(2, "0")); };
  function result(f) {
    const dob = dobOf(f), today = new Date(Date.now() + 207e5).toISOString().slice(0, 10); if (!dob) return `<p class="sky-note">${f.cal === "bs" && f.y && f.m && f.d ? "त्यो महिनामा यति गते हुँदैन।" : "जन्म मिति राख्नुहोस्।"}</p>`; if (dob > today) return '<p class="sky-note">जन्म मिति भविष्यको हुन सक्दैन।</p>';
    const w = where(f), s = suggest(dob, f.tob, w.lat, w.lon); if (!s) return ""; const now = myRashi(), b = (i, t, why, top) => `<button type="button" data-r="${i}" class="gr-sug${top ? " top" : ""}" aria-pressed="${i === now}"><small>${t}</small><b>${RASHI[i]}</b><span>${why}</span></button>`;
    const moon = s.either ? s.either.map((i, k) => b(i, "चन्द्र राशि", `${inWords(s.change.clock)} ${k ? "पछि" : "अघि"} जन्मेको भए`, true)).join("") : b(s.moon, "चन्द्र राशि · सुझाव", `${s.nak.name} नक्षत्र, ${np(s.nak.pada)} पाद · नामको अक्षर “${s.sound}”`, true);
    return `<div class="gr-sugs">${moon}${s.lagna != null ? b(s.lagna, "लग्न राशि", dms(s.lagnaDeg) + " · " + w.name) : ""}${b(s.sun, "सूर्य राशि", "सूर्य बसेको राशि")}</div>
      <p class="sky-note">${s.either ? "त्यो दिन चन्द्रमाले राशि फेरेको थियो, त्यसैले जन्म समय राखे ठ्याक्कै एउटा आउँछ।" : s.near ? `ध्यान दिनुहोस्: ${inWords(s.change.clock)} बजे चन्द्रमाले राशि फेरेको थियो। समय केही मिनेट फरक परे अर्को राशि (${RASHI[s.moon === s.change.from ? s.change.to : s.change.from]}) हुन सक्छ।` : "नेपालमा राशिफल चन्द्र राशिबाट हेरिन्छ, त्यसैले त्यही सुझाव दिइएको हो। अर्को मन परे त्यही छान्न सक्नुहुन्छ।"}${f.tob ? "" : " लग्नका लागि जन्म समय चाहिन्छ।"}</p>`;
  }
  function birthHTML() {
    const f = form ||= formOf(), o = (v, t, on) => `<option value="${v}"${on ? " selected" : ""}>${t}</option>`, y1 = P.bsEstimate(Date.now(), 12).year;
    return `<div class="gr-birth"><h4>जन्म मिति र समयबाट सुझाव</h4><div class="sky-tabs"><button type="button" data-cal="bs" class="${f.cal === "bs" ? "on" : ""}">वि.सं.</button><button type="button" data-cal="ad" class="${f.cal === "ad" ? "on" : ""}">ई.सं.</button></div>
      ${f.cal === "bs" ? `<div class="gr-ymd"><label>साल<select data-b="y">${o("", "—")}${Array.from({ length: y1 - 1999 }, (_, i) => y1 - i).map(y => o(y, np(y), y === +f.y)).join("")}</select></label><label>महिना<select data-b="m">${o("", "—")}${MON.map((n, i) => o(i + 1, n, i + 1 === +f.m)).join("")}</select></label><label>गते<select data-b="d">${o("", "—")}${Array.from({ length: 32 }, (_, i) => o(i + 1, np(i + 1), i + 1 === +f.d)).join("")}</select></label></div>` : `<label>मिति<input type="date" data-b="ad" value="${esc(f.ad)}"></label>`}
      <div class="gr-ymd two"><label>जन्म समय<input type="time" data-b="tob" value="${esc(f.tob)}"></label><label>जन्मस्थान<select data-b="place">${o("", "अहिलेको ठाउँ")}${PLACES.map(p => o(p[0], p[0], p[0] === f.place)).join("")}</select></label></div><div data-out aria-live="polite">${result(f)}</div></div>`;
  }
  function birthBind(box, redraw) {
    const root = box.querySelector(".gr-birth"); if (!root) return;
    root.onchange = e => { const k = e.target.dataset.b; if (!k) return; form[k] = e.target.value; const dob = dobOf(form); if (dob) form.ad = dob; root.querySelector("[data-out]").innerHTML = result(form); };
    root.querySelectorAll("[data-cal]").forEach(b => b.onclick = e => { e.stopPropagation(); const dob = dobOf(form) || form.ad, r = dob && window.MeroPatro.adToBsAny(Date.parse(dob + "T00:00:00Z")); form.cal = b.dataset.cal; if (dob) form.ad = dob; if (r) Object.assign(form, { y: r.year, m: r.month, d: r.day }); redraw(); });
  }
  // called when a rashi is picked: the birth data typed there is kept with the settings
  function keep() { if (!form) return; const dob = dobOf(form); if (dob) S().birth = { dob, tob: form.tob, place: form.place }; form = null; }
  function refresh() { sigCard = sigDay = ""; card(1); day(1); window.MeroSky2?.mine(myRashi()); window.MeroNakshatra?.draw(); }
  Object.assign(api, { tick, show, birth, where, birthHTML, birthBind, keep, refresh, words, myRashi, get who() { return who; } });
})(typeof window !== "undefined" ? window : globalThis);
