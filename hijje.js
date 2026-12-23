/* Mero Diary · हिज्जे: checks the spelling of what is being written, only on this phone.
   1. Sure mistakes (हरु → हरू, गर्यो → गर्‍यो, छन → छन्) are corrected when the word is finished; Backspace right after brings the old word back.
   2. Everything else is only suggested under the writing, with the rule behind it. An unknown word (a name, a dialect word) is never called wrong.
   Rules: words taken unchanged from Sanskrit (तत्सम) keep their Sanskrit spelling; in other words i/u before the last syllable are short.
   Words and endings: hijje-data.js. Switch: localStorage mero.hijje, own words: mero.hijje.own. */
(function () {
  "use strict";
  const L = "\u0900-\u0963\u0971-\u097f\u200c\u200d", WORD = new RegExp("[" + L + "]+", "g"), ONLY = new RegExp("^[" + L + "]+$"), END = /[\s,!?;।:"”')]/;
  const $ = s => document.querySelector(s), np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const WHY = {
    haru: "बहुवचनको ‘हरू’ सधैँ दीर्घ लेखिन्छ।", rya: "क्रियामा आधा र बसेपछि ‘र्‍य’ लेखिन्छ: गर्‍यो, पर्‍यो।", hal: "यस्तो क्रिया वा शब्दको अन्त्यमा खुट्टा काटिन्छ (हलन्त)।",
    chan: "नेपाली शब्दमा नाके स्वर चन्द्रबिन्दु (ँ) ले जनाइन्छ।", pan: "संस्कृत नियम: क–म वर्गका अक्षरअघि त्यही वर्गको पाँचौँ वर्ण (ङ् ञ् ण् न् म्) आउँछ।", hra: "तत्सम बाहेकका शब्दमा अन्तिम अक्षरअघिका इ–उ ह्रस्व हुन्छन्।",
    iu: "ह्रस्व–दीर्घ मिलेन; शब्दकोशमा यस्तो छ।", sa: "श, ष, स मिलेन; तत्सम शब्दमा संस्कृतकै वर्ण राखिन्छ।", ba: "ब र व मिलेन; शब्दकोशमा यस्तो छ।", dic: "शब्दकोशमा यस्तो छ।", tat: "यो तत्सम शब्द हो, संस्कृतमा जस्तै लेखिन्छ।", yog: "विभक्ति र नामयोगी अघिल्लो शब्दमै जोडिन्छ (पदयोग)।", aag: "आगन्तुक शब्दमा सरल ‘स’ र ह्रस्व लेखिन्छ।"
  };
  const list = s => Object.fromEntries(s.trim().split(/\s+/).map(x => x.split("=")));
  // frequent mistakes that no pattern catches. SURE: the wrong form is not a word at all
  const SURE = { chan: list("हुदै=हुँदै हुदैन=हुँदैन हुदा=हुँदा जादै=जाँदै जादा=जाँदा जादैन=जाँदैन आउदै=आउँदै आउदा=आउँदा आउदैन=आउँदैन खादै=खाँदै खादा=खाँदा लिदै=लिँदै लिदा=लिँदा दिदै=दिँदै दिदा=दिँदा गाउ=गाउँ ठाउ=ठाउँ ठाउमा=ठाउँमा गाउमा=गाउँमा आउछ=आउँछ आउछु=आउँछु जाउ=जाऊँ आँउछ=आउँछ गाँउ=गाउँ ठाँउ=ठाउँ नयां=नयाँ यहा=यहाँ त्यहा=त्यहाँ कहा=कहाँ यंहा=यहाँ कंहा=कहाँ संग=सँग संगै=सँगै सगै=सँगै हिउ=हिउँ पैसठ्ठी=पैँसट्ठी पाच=पाँच साझ=साँझ आखा=आँखा दात=दाँत बाकी=बाँकी साचो=साँचो साच्चै=साँच्चै सधै=सधैँ दसै=दसैँ दशै=दसैँ काठमाडौ=काठमाडौँ काठमाण्डौ=काठमाडौँ हिडेँ=हिँडेँ हिड्दै=हिँड्दै हिडे=हिँडे हिड्न=हिँड्न रुदै=रुँदै पिउदै=पिउँदै बनाउदै=बनाउँदै"),
    hal: list("छन=छन् हुन्छन=हुन्छन् छैनन=छैनन् भगवान=भगवान् श्रीमान=श्रीमान् महान=महान् विद्वान=विद्वान् बुद्धिमान=बुद्धिमान् पश्चात=पश्चात् अर्थात=अर्थात् साक्षात=साक्षात्"),
    tat: list("उज्जवल=उज्ज्वल उज्वल=उज्ज्वल महत्व=महत्त्व महत्वपूर्ण=महत्त्वपूर्ण तत्व=तत्त्व सत्व=सत्त्व आर्शीवाद=आशीर्वाद आशिर्वाद=आशीर्वाद आर्शिवाद=आशीर्वाद दुख=दुःख दुखी=दुःखी निशुल्क=निःशुल्क स्वास्थ=स्वास्थ्य क्रिपया=कृपया कृप्या=कृपया प्रकृती=प्रकृति परिस्थिती=परिस्थिति स्थिती=स्थिति संस्कृती=संस्कृति श्रृङ्गार=शृङ्गार श्रृंखला=शृङ्खला पत्नि=पत्नी श्रीमति=श्रीमती जिवन=जीवन जीबन=जीवन जिबन=जीवन शरिर=शरीर नदि=नदी स्त्रि=स्त्री व्यक्ती=व्यक्ति शक्ती=शक्ति शान्ती=शान्ति भक्ती=भक्ति बुद्धी=बुद्धि प्राप्ती=प्राप्ति समाप्ती=समाप्ति भुमि=भूमि भूमी=भूमि सुर्य=सूर्य पुजा=पूजा मुर्ति=मूर्ति मुल्य=मूल्य पुर्ण=पूर्ण सम्पुर्ण=सम्पूर्ण पुर्व=पूर्व दुर=दूर दुरी=दूरी सुची=सूची बिश्व=विश्व बिश्वास=विश्वास विस्वास=विश्वास बिस्वास=विश्वास बिचार=विचार बिषय=विषय बिशेष=विशेष बिकास=विकास बिज्ञान=विज्ञान बिद्यालय=विद्यालय बिद्यार्थी=विद्यार्थी बिद्या=विद्या बिवाह=विवाह बिदेश=विदेश बिभिन्न=विभिन्न बिबरण=विवरण बर्ष=वर्ष बर्षा=वर्षा बसन्त=वसन्त बायु=वायु ब्यक्ति=व्यक्ति ब्यक्तिगत=व्यक्तिगत ब्यस्त=व्यस्त ब्यवहार=व्यवहार ब्यवस्था=व्यवस्था ब्यापार=व्यापार ब्यायाम=व्यायाम शिक्षीका=शिक्षिका अनुभुति=अनुभूति स्विकार=स्वीकार बिशाल=विशाल बिध्यालय=विद्यालय बिध्यार्थी=विद्यार्थी भबिष्य=भविष्य परिक्षा=परीक्षा प्रशन्न=प्रसन्न आकास=आकाश देस=देश भाषामा=भाषामा प्रसंसा=प्रशंसा पुरुस्कार=पुरस्कार पुरष्कार=पुरस्कार ऋण=ऋण सिर्षक=शीर्षक शिर्षक=शीर्षक दिर्घ=दीर्घ"),
    hra: list("मलाइ=मलाई अरु=अरू अरुको=अरूको अरुले=अरूले अरुलाई=अरूलाई तिमि=तिमी हामि=हामी साथि=साथी पानि=पानी बानि=बानी नेपालि=नेपाली कसरि=कसरी यसरि=यसरी त्यसरि=त्यसरी धेरैनै=धेरै रामरी=राम्ररी राम्रि=राम्री छोरि=छोरी दिदि=दिदी बहिनि=बहिनी केहि=केही कोहि=कोही त्यहि=त्यही यहि=यही सोहि=सोही तिनि=तिनी उनि=उनी माया-=माया गरि=गरी भनि=भनी भारि=भारी गाडि=गाडी बाटोमा=बाटोमा धेरेै=धेरै हिजोआज=हिजोआज अलीकति=अलिकति अलीअली=अलिअलि भोली=भोलि पछी=पछि अघी=अघि अगाडी=अगाडि पछाडी=पछाडि माथी=माथि लागी=लागि जिन्दगि=जिन्दगी खुशी=खुसी खुशि=खुसी खुसि=खुसी जस्तै=जस्तै फेरी=फेरि सुरू=सुरु शुरु=सुरु शुरू=सुरु शायद=सायद") };
  delete SURE.hra["माया-"]; for (const k in SURE) for (const w in SURE[k]) if (SURE[k][w] === w) delete SURE[k][w];
  // these can be a different word in some sentence, so they are only suggested
  const MAYBE = { "दुर": 1, "लागी": 1, "गरि": 1, "भनि": 1, "पछी": 1, "फेरी": 1, "यहि": 1, "कहा": 1, "यहा": 1, "दात": 1, "देस": 1, "जाउ": 1, "नदि": 1, "भारि": 1, "साझ": 1, "गाउ": 1, "महान": 1, "संग": 0, "बाकी": 0 };
  const FLAT = {}; for (const k in SURE) for (const w in SURE[k]) FLAT[w] = [SURE[k][w], k];
  const CASE = "को|का|की|ले|लाई|मा|बाट|सँग|सँगै|भन्दा|सम्म|देखि|मै|कै|नै|बीच|जस्तो|जस्तै|प्रति|द्वारा|माथि|भित्र|बाहिर|मध्ये", TAIL = new RegExp("^(.+?)(" + CASE + ")$");
  // [pattern, replacement, reason, sure]
  const PAT = [
    [new RegExp("([" + L + "])हरु(?=$|" + CASE + ")"), "$1हरू", "haru", 1], [/^हरु$/, "हरू", "haru", 1],
    [/र्य(ो|ौ|ौँ|ाँ|ौं)$/, "र्\u200dय$1", "rya", 1], [/([^्])र्या(उ|ए|इ|यो)/, "$1र्\u200dया$2", "rya", 1],
    [/((?:न्|ँ|े|दै|र्|क्|ग्|च्|ख्|स्|ल्|त्|प्|ब्|द्|ट्|ड्|ढ्|घ्|झ्|भ्|म्|ह्|ुन्)छ|नेछ)न$/, "$1न्", "hal", 1], [/ैनन$/, "ैनन्", "hal", 1], [/नुहोस$/, "नुहोस्", "hal", 1], [/नुस$/, "नुस्", "hal", 0],
    [/^(.*[ाीेैोौएआईऊ])ं$/, "$1ँ", "chan", 1], [new RegExp("^(.*[ाीेैोौाई])ं(" + CASE + "|हरू)$"), "$1ँ$2", "chan", 1], [/ं([उऊएइई]|द(?:ै|ा|ो|ैन)(?:$|छ))/, "ँ$1", "chan", 1], [/^हिंड/, "हिँड", "chan", 1],
    [/^ठूल/, "ठुल", "hra", 0], [/^मीठ/, "मिठ", "hra", 0], [/^नील(ो|ा)$/, "निल$1", "hra", 0], [/^ठीक/, "ठिक", "hra", 0], [/^चिन्ह/, "चिह्न", "tat", 0], [/^दशैँ/, "दसैँ", "aag", 0], [/^शहर/, "सहर", "aag", 0], [/^शेयर/, "सेयर", "aag", 0], [/^स्कूल/, "स्कुल", "aag", 0], [/^खुश/, "खुस", "aag", 0], [/^अस्पताल$/, "अस्पताल", "aag", 0], [/^रुप(ले|मा|को|का)?$/, "रूप$1", "tat", 0]
  ];
  const HINDI = new Set(["मूड", "शो", "शेर", "कलि", "बास", "बैंक", "ठिक", "में", "हैं", "नहीं", "हूं", "मैं", "हों", "यहीं", "वहीं"]);
  const VARGA = [["कखगघ", "ङ्"], ["चछजझ", "ञ्"], ["टठडढ", "ण्"], ["तथदध", "न्"], ["पफबभ", "म्"]], fifth = c => VARGA.find(v => v[0].includes(c))?.[1];

  /* the dictionary: stems with ending groups; an ending may itself take another ending */
  let stems = null, ends = null, longest = 0, loading = null, memo = new Map();
  function build(d) {
    stems = new Map(); ends = new Map();
    for (const f in d.w) { const fl = f ? f.split(",") : []; for (const w of d.w[f].split(" ")) stems.set(w, stems.has(w) ? stems.get(w).concat(fl) : fl); }
    for (const [flag, strip, add, cont, cond] of d.s) { if (!ends.has(add)) ends.set(add, []); ends.get(add).push([flag, strip, cont ? cont.split(",") : [], cond ? new RegExp(cond + "$") : null]); longest = Math.max(longest, add.length); }
    for (const w of (d.o || "").split(" ")) if (w && !stems.has(w)) stems.set(w, ["15", "22"]);
    delete window.MERO_HIJJE;
  }
  function load() {
    return loading ||= new Promise((ok, no) => { if (window.MERO_HIJJE) return ok(); const s = document.createElement("script"); s.src = "hijje-data.js"; s.onload = () => ok(); s.onerror = () => { loading = null; no(new Error("hijje")); }; document.head.appendChild(s); }).then(() => { if (!stems) build(window.MERO_HIJJE); });
  }
  function form(w, need, deep) {
    if (need == null ? stems.has(w) : stems.get(w)?.includes(need)) return true;
    for (let n = Math.min(longest, w.length - 1); n >= 1; n--) for (const [flag, strip, cont, cond] of ends.get(w.slice(-n)) || []) {
      if (need != null && !cont.includes(need)) continue;
      const base = w.slice(0, -n) + strip; if (cond && !cond.test(base)) continue;
      if (stems.get(base)?.includes(flag) || (deep && form(base, flag, false))) return true;
    }
    return false;
  }
  const own = () => { try { return JSON.parse(localStorage.getItem("mero.hijje.own") || "[]"); } catch { return []; } };
  let names = new Set();
  function knownNames() {
    const s = window.MeroApp?.state, st = s?.settings || {}, o = [st.signature, st.brand, st.letterpad?.nick, window.MeroAuth?.account?.()?.name, ...(s?.entries || []).slice(-400).map(e => e.context?.place), ...own()];
    names = new Set((o.filter(Boolean).join(" ").match(WORD) || []));
  }
  function known(w) {
    let v = memo.get(w); if (v != null) return v;
    v = form(w, null, true); if (!v) { const m = w.match(TAIL); v = !!m && m[1].length > 1 && (form(m[1], null, true) || (/हरू$/.test(m[1]) && form(m[1].slice(0, -3), null, true))); } if (!v && /हरू$/.test(w)) v = form(w.slice(0, -3), null, true);
    if (memo.size > 9000) memo.clear(); memo.set(w, v); return v;
  }
  // letters that sound alike → possible words, fewest changes first
  const SWAP = [["ि", "ी", "iu"], ["ु", "ू", "iu"], ["इ", "ई", "iu"], ["उ", "ऊ", "iu"], ["श", "स", "sa"], ["ष", "श", "sa"], ["ष", "स", "sa"], ["ब", "व", "ba"], ["ण", "न", "dic"], ["क्ष", "छ", "dic"], ["ज्ञ", "ग्य", "dic"], ["ृ", "्रि", "dic"], ["ध्य", "द्य", "dic"]];
  function near(w) {
    const step = (x, why) => { const o = []; for (const [a, b, r] of SWAP) for (const [f, t] of [[a, b], [b, a]]) for (let i = x.indexOf(f); i >= 0; i = x.indexOf(f, i + 1)) o.push([x.slice(0, i) + t + x.slice(i + f.length), why || r]);
      for (let i = x.indexOf("ं"); i > 0; i = x.indexOf("ं", i + 1)) { if (!/[यरलवशषसह]/.test(x[i + 1])) o.push([x.slice(0, i) + "ँ" + x.slice(i + 1), "chan"]); const n = fifth(x[i + 1]); if (n) o.push([x.slice(0, i) + n + x.slice(i + 1), "pan"]); }
      const m = x.match(/न्[चछजझटठडढ]/); if (m) o.push([x.replace(/न्(?=[चछजझटठडढ])/, fifth(m[0][2])), "pan"]);
      return o; };
    const pickOk = a => { const s = new Map(); a.forEach(([x, r]) => { if (x !== w && !s.has(x) && known(x)) s.set(x, r); }); return [...s]; };
    const first = step(w), hit = pickOk(first); if (hit.length || w.length < 5) return hit;
    return pickOk(first.slice(0, 40).flatMap(([x, r]) => step(x, r)));
  }
  const modern = w => { for (const [re, to, , ] of PAT.slice(PAT.findIndex(p => p[1] === "ठुल"))) if (re.test(w)) return w.replace(re, to); return w; };
  /* one word → null, or { to: [right forms], why, sure } */
  function check(w) {
    let r = one(w), out = r; const seen = [w];
    // a word can have more than one mistake: साथिहरु → साथिहरू → साथीहरू
    while (r && r.to.length === 1 && seen.length < 4 && !seen.includes(r.to[0])) { seen.push(r.to[0]); r = one(r.to[0]); if (r && !(r.to.includes(w))) out = { to: r.to, why: out.why, sure: out.sure && r.sure }; }
    return out && out.to[0] !== w ? out : null;
  }
  function one(w) {
    if (w.length < 2 || !ONLY.test(w) || names.has(w) || HINDI.has(w)) return null;
    const f = FLAT[w]; if (f) return { to: [f[0]], why: f[1], sure: !MAYBE[w] };
    const m = w.match(TAIL); if (m && FLAT[m[1]] && !names.has(m[1]) && !(stems && known(w))) return { to: [FLAT[m[1]][0] + m[2]], why: FLAT[m[1]][1], sure: !MAYBE[m[1]] };
    for (const [re, to, why, sure] of PAT) if (re.test(w)) { const x = w.replace(re, to); if (x !== w) return { to: [x], why, sure: !!sure }; }
    if (!stems) return null;
    if (/ं[क-म]/.test(w)) { const i = w.indexOf("ं"), a = w.slice(0, i) + "ँ" + w.slice(i + 1), b = w.slice(0, i) + fifth(w[i + 1]) + w.slice(i + 1); if (known(b)) return { to: [b], why: "pan" }; if (known(a)) return { to: [a], why: "chan" }; }
    if (known(w)) return null;
    const n = near(w).map(([x, r]) => [modern(x), r]); return n.length && n.length < 4 ? { to: [...new Set(n.map(x => x[0]))], why: n[0][1] } : null;
  }
  const PRON = new Set("यो त्यो ऊ म तिमी उनी हामी त र अनि तर के को ती यी जो यही त्यही छ हो थियो भयो नयाँ मेरो मेरा तिम्रो उसको राम्रो".split(" "));
  function scan(text) {
    const out = [], seen = new Set(); knownNames();
    for (const m of String(text).matchAll(WORD)) { if (seen.has(m[0])) continue; seen.add(m[0]); const r = check(m[0]); if (r) out.push({ from: m[0], at: m.index, ...r }); }
    for (const m of String(text).matchAll(new RegExp("(?<![" + L + "])([" + L + "]{2,}) (हरू|हरु|मा|ले|लाई|बाट|सँग|सम्म|देखि)(?![" + L + "])", "g"))) if (!PRON.has(m[1]) && !names.has(m[0]) && !seen.has(m[0])) { seen.add(m[0]); out.push({ from: m[0], at: m.index, to: [(check(m[1])?.to[0] || m[1]) + m[2].replace("हरु", "हरू")], why: "yog" }); }
    return out.sort((a, b) => a.at - b.at);
  }
  const put = (text, from, to) => String(text).replace(new RegExp("(?<![" + L + "])" + from + "(?![" + L + "])", "g"), () => to);

  /* while writing */
  const on = () => localStorage.getItem("mero.hijje") !== "0";
  let last = null;
  document.addEventListener("input", e => {
    const el = e.target; if (last && el !== last.el) last = null;
    if (!e.isTrusted || e.isComposing || !on() || !el.matches?.("[data-translit]") || !/^insert(Text|LineBreak|CompositionText)?$/.test(e.inputType || "insertText")) return;
    const pos = el.selectionStart, v = el.value; if (pos == null || pos !== el.selectionEnd || !END.test(v[pos - 1] || "")) return;
    const w = v.slice(0, pos - 1).match(new RegExp("[" + L + "]+$"))?.[0]; if (!w) return;
    if (!names.size) knownNames(); const r = check(w); if (!r?.sure || own().includes(w)) return;
    const start = pos - 1 - w.length; el.value = v.slice(0, start) + r.to[0] + v.slice(pos - 1); el.selectionStart = el.selectionEnd = start + r.to[0].length + 1;
    last = { el, start, from: w, to: r.to[0], at: el.selectionStart }; el.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);
  document.addEventListener("beforeinput", e => {
    if (!last || e.target !== last.el || e.inputType !== "deleteContentBackward") return; const { el, start, from, to, at } = last; last = null;
    if (el.selectionStart !== at || el.selectionEnd !== at || el.value.slice(start, start + to.length) !== to) return;
    e.preventDefault(); keep(from); el.value = el.value.slice(0, start) + from + el.value.slice(at - 1); el.selectionStart = el.selectionEnd = start + from.length + 1; el.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);
  const keep = w => { const o = own(); if (!o.includes(w)) localStorage.setItem("mero.hijje.own", JSON.stringify(o.concat(w).slice(-800))); names.add(w); };

  /* the list under the writing */
  let box, timer = 0, undo = null;
  const fields = () => ["#entryTitle", "#entryContent", "#grat1", "#grat2", "#grat3"].map($).filter(Boolean);
  function draw() {
    if (!box) return; const all = [], seen = new Set();
    for (const f of fields()) for (const r of scan(f.value)) if (!seen.has(r.from)) { seen.add(r.from); all.push(r); }
    box.hidden = !all.length && !undo; box.dataset.n = all.length;
    box.innerHTML = `<details${box.querySelector("details")?.open ? " open" : ""}><summary>${all.length ? `हिज्जे मिलाउने <b>${np(all.length)}</b>` : "हिज्जे मिल्यो ✓"}</summary>`
      + all.slice(0, 40).map((r, i) => `<div class="hj-row"><p data-no-i18n><s>${esc(r.from)}</s> ${r.to.map(t => `<button type="button" data-i="${i}" data-to="${esc(t)}">${esc(t)}</button>`).join("")}</p><button type="button" class="hj-ok" data-keep="${i}">यही ठिक छ</button><small>${WHY[r.why]}</small></div>`).join("")
      + `<label class="hj-auto"><input type="checkbox"${on() ? " checked" : ""}> पक्का गल्ती लेख्दै मिलाउने</label></details><div class="hj-do">${all.length ? '<button type="button" data-all>सबै मिलाउनुहोस्</button>' : ""}${undo ? '<button type="button" data-undo>फर्काउनुहोस्</button>' : ""}</div>`;
    const write = pairs => { undo = fields().map(f => [f, f.value]); for (const f of fields()) { let v = f.value; pairs.forEach(([a, b]) => { v = put(v, a, b); }); if (v !== f.value) { f.value = v; f.dispatchEvent(new Event("input", { bubbles: true })); } } draw(); };
    box.onclick = e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.to) write([[all[d.i].from, d.to]]); else if (d.keep) { keep(all[d.keep].from); draw(); } else if ("all" in d) write(all.map(r => [r.from, r.to[0]]).sort((a, b) => b[0].length - a[0].length));
      else if ("undo" in d) { const u = undo; undo = null; u.forEach(([f, v]) => { if (f.value !== v) { f.value = v; f.dispatchEvent(new Event("input", { bubbles: true })); } }); draw(); } };
    box.querySelector(".hj-auto input").onchange = e => localStorage.setItem("mero.hijje", e.target.checked ? "1" : "0");
  }
  const later = ms => { clearTimeout(timer); timer = setTimeout(draw, ms); };
  function boot() {
    const dlg = $("#editorDialog"), card = dlg?.querySelector(".cmp-card"); if (!card) return;
    box = document.createElement("section"); box.className = "hj"; box.id = "hjBox"; box.hidden = true; box.setAttribute("aria-label", "हिज्जे"); card.after(box);
    new MutationObserver(() => { if (dlg.open) { undo = null; memo.clear(); knownNames(); load().then(() => later(200)).catch(() => later(200)); } else { clearTimeout(timer); box.hidden = true; } }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
    dlg.addEventListener("input", e => { if (!e.target.closest(".hj")) { if (e.isTrusted) undo = null; later(700); } });
  }
  window.MeroHijje = { check, scan, load, known: w => known(w) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
