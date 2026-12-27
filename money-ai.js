/* Mero Diary · रुपैयाँको सहायक: सिक्ने (पसल → वर्ग), सोध्ने (नेपाली, romanized, English), आफैँ भेट्टाउने।
   Everything is worked out on this phone from state.expenses; nothing is sent anywhere and no model is downloaded.
   It knows money questions only, and says so when it does not understand. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = () => window.MeroApp, S = () => app().state, M = () => window.MeroMoney, EX = () => window.MeroExpenses;
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => (en() ? e : n);
  const np = v => en() ? String(v) : String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const rs = v => T("रु ", "Rs ") + np(Math.round(v).toLocaleString("en-IN"));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dayMs = d => Date.parse(d + "T00:00:00Z"), gap = (a, b) => Math.round((dayMs(b) - dayMs(a)) / 864e5);
  const sum = a => a.reduce((s, x) => s + (+x.amount || 0), 0), within = (x, r) => x.date >= r.start && x.date <= r.end;
  const bs = d => { try { const r = window.MeroPatro.adToBs(dayMs(d)); return T(r.monthName, EN_M[r.month - 1]) + " " + np(r.day); } catch { return np(d.slice(5)); } };

  /* ── one spelling for "खाजा", "khaja" and "khaaja" ── */
  const EN_M = ["Baisakh", "Jestha", "Asar", "Saun", "Bhadau", "Asoj", "Kartik", "Mangsir", "Poush", "Magh", "Phagun", "Chaitra"];
  const DV = { क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "ch", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "b", श: "s", ष: "s", स: "s", ह: "h", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "i", "ो": "o", "ौ": "u", "ृ": "ri", "ं": "n", इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऐ: "i", ओ: "o", औ: "u" };
  const sk = w => { w = w.normalize("NFC").toLowerCase(); return (/[ऀ-ॿ]/.test(w) ? [...w].map(c => DV[c] || (/[a-z0-9]/.test(c) ? c : "")).join("") : w.replace(/chh/g, "ch").replace(/sh/g, "s").replace(/ee/g, "i").replace(/oo/g, "u").replace(/[wv]/g, "b").replace(/f/g, "ph").replace(/z/g, "j").replace(/x/g, "ks").replace(/q/g, "k").replace(/c(?!h)/g, "k").replace(/a/g, "")).replace(/(.)\1+/g, "$1"); };
  const END = /(मा|को|का|की|लाई|बाट|ले|मै|हरू|हरु|सँग|संग)$/, END_R = /(ma|ko|ka|lai|bata|le|haru|sanga|'s)$/;
  const latin = s => String(s || "").replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d));
  // a word with the ways it may be meant: as written and without मा / को / ma / ko
  function words(s) { return (latin(s).toLowerCase().match(/[\p{L}\p{M}]+|\d+/gu) || []).map(w => { const o = [sk(w)], b = w.replace(/[ऀ-ॿ]/.test(w) ? END : END_R, ""); if (b !== w && b.length >= 3) o.push(sk(b)); return { w, k: o.filter(Boolean) }; }).filter(x => x.k.length || /^\d+$/.test(x.w)); }
  const W = s => new Set(s.split(/\s+/).filter(Boolean).map(sk)), hit = (t, set) => t.k.some(k => set.has(k));

  /* ── words of the trade: [the category itself, things in it, names of shops] ── */
  const WORDS = {
    food: ["खाना खाजा khana khaja food", "चिया कफी नास्ता मम होटल रेस्टुरेन्ट chiya chia tea coffee nasta momo hotel restaurant restro cafe lunch dinner pizza burger bakery bhoj भोज समोसा samosa chowmein juice", "foodmandu bhojdeals kfc"],
    market: ["बजार किनमेल किराना bazar bajar kinmel kirana shopping grocery groceries", "तरकारी चामल दाल दूध मासु फलफूल अण्डा tarkari chamal dal dudh masu phalphul falful anda milk vegetable vegetables mart supermarket", "bhatbhateni bhatbhatini भाटभटेनी bigmart daraz दराज salesberry"],
    fuel: ["इन्धन पेट्रोल petrol fuel indhan", "डिजेल diesel petrolpump", ""],
    travel: ["यातायात yatayat transport travel", "बस ट्याक्सी टिकट माइक्रो bus taxi ticket micro tempo टेम्पो flight airlines", "pathao पठाओ indrive yango tootle"],
    vehicle: ["सवारी मर्मत marmat vehicle", "सर्भिसिङ servicing mobil मोबिल tyre टायर bike बाइक", ""],
    rent: ["भाडा घरभाडा कोठाभाडा bhada gharbhada kothabhada rent", "कोठा kotha", ""],
    home: ["घरायसी gharayasi household", "भाँडा bhanda furniture फर्निचर gas ग्यास cylinder", ""],
    util: ["बिजुली खानेपानी bijuli khanepani electricity", "पानी बत्ती batti water", "nea"],
    net: ["इन्टरनेट मोबाइल internet mobile phone फोन", "रिचार्ज डाटा recharge topup wifi वाइफाइ", "ncell एनसेल ntc namaste worldlink vianet classictech subisu dishhome"],
    insurance: ["बिमा बीमा bima insurance", "premium", ""], tax: ["कर tax", "vat राजस्व rajaswa", ""], interest: ["किस्ता ब्याज kista byaj emi interest", "", ""],
    health: ["स्वास्थ्य औषधि swasthya ausadhi aushadhi health medicine", "अस्पताल डाक्टर hospital aspatal doctor pharmacy pharma clinic medical lab", ""],
    edu: ["शिक्षा पढाइ shiksha padhai education", "स्कुल कलेज किताब कापी school college kitab book books tuition ट्युसन fee फिस", ""],
    clothes: ["लुगा जुत्ता पोसाक luga jutta clothes shoes", "कपडा kapada kapda shirt pant", ""],
    personal: ["कपाल kapal haircut", "salon सैलुन parlour पार्लर cosmetics", ""], fun: ["मनोरञ्जन manoranjan entertainment", "फिल्म film movie cinema game", "netflix spotify youtube qfx"],
    gift: ["उपहार uphar gift", "दान dan चन्दा chanda donation", ""], social: ["पाहुना pahuna", "बिहे bihe पूजा puja पार्टी party", ""]
  };
  const INCW = { salary: "तलब talab salary tankha payroll", interest: "ब्याज byaj interest", commission: "कमिसन commission", bonus: "बोनस bonus dashainkharcha", rent: "भाडा bhada rent", business: "व्यापार byapar sales बिक्री bikri" };
  const BOOK = Object.entries(WORDS).map(([c, l]) => ({ c, name: W(l[0]), thing: W(l[1]), shop: W(l[2]) })), BOOK_I = Object.entries(INCW).map(([c, l]) => ({ c, name: W(l), thing: new Set(), shop: new Set() }));
  const plain = s => String(s || "").replace(/\b(mobile|net|internet|e)[ -]?banking\b/gi, " ");

  /* ── सिक्ने ── */
  const DULL = W("for to at from by on via in the of payment paid pay ltd pvt private limited p l transfer transferred fund txn trxn ref id no remarks npr rs nrs ac account bank sent received purchase मा को बाट लागि रु रुपैयाँ ma ko bata lagi");
  const cleaned = n => String(n || "").replace(/^SMS · [^·]+(?: · |$)/, "").trim();
  const textOf = x => (x.fromSms && !x.sender ? cleaned(x.note) : x.note) || x.memo || "";
  const shop = s => words(plain(s)).filter(t => !/^\d+$/.test(t.w) && !DULL.has(t.k[0]) && t.k[0].length > 1).slice(0, 3);
  const keys = new Map(), keyOf = s => { let k = keys.get(s); if (k === undefined) { if (keys.size > 6000) keys.clear(); keys.set(s, k = shop(s).map(t => t.k[0]).join(" ")); } return k; };
  const nameOf = s => String(s || "").replace(/^(?:for|to|at|from|payment of|payment to)\s+/i, "").replace(/\s+/g, " ").trim().slice(0, 32);
  // a bank message is not a name: "SMS · LAXMI_ALERT · QR-Payment…" → "QR भुक्तानी"
  function told(x) {
    if (x.memo) return x.memo; const s = String(x.note || ""); if (!x.fromSms && !/^SMS ·/.test(s)) return s; const n = cleaned(s); if (/\bqr\b/i.test(n)) return T("QR भुक्तानी", "QR payment"); if (/\batm\b|cash\s*w/i.test(n)) return T("ATM बाट झिकेको", "ATM withdrawal"); if (/top.?up|recharge/i.test(n)) return T("रिचार्ज", "Recharge");
    if (n && n.length <= 30 && !/[_*#:]|\d{3}|alert|debit|credit|a\/c|npr|bal/i.test(n)) return nameOf(n); return x.cat && x.cat !== "other" ? "" : T("बैंक कारोबार", "Bank payment");
  }
  const book = () => (S().moneyLearn ||= {});
  let past = { sig: "", map: new Map() };
  // what the user wrote by hand teaches too: the same words twice in the same place
  function history() {
    const l = S().expenses || [], sig = l.length + "|" + (l[l.length - 1]?.updated || l[l.length - 1]?.created || 0); if (past.sig === sig) return past.map;
    const map = new Map(); l.forEach(x => { if (x.type === "transfer" || x.fromDiary || (x.fromSms && !x.mine) || !x.cat || x.cat === "other") return; const k = keyOf(x.memo || textOf(x)); if (!k) return; const m = map.get(x.type + "|" + k) || {}; m[x.cat] = (m[x.cat] || 0) + 1; map.set(x.type + "|" + k, m); });
    past = { sig, map }; return map;
  }
  function guess(t) {
    const txt = textOf(t), k = keyOf(txt), id = t.type + "|" + k, B = book();
    if (t.picked) return { cat: t.picked, why: "me" };
    if (k) {
      if (B[id]) return { cat: B[id].c, why: "learn" };
      const h = history().get(id); if (h) { const [c, n] = Object.entries(h).sort((a, b) => b[1] - a[1])[0]; if (n >= 2 && n >= .7 * Object.values(h).reduce((a, b) => a + b, 0)) return { cat: c, why: "past" }; }
      const f = k.split(" ")[0]; if (f.length >= 4) { const like = new Set(Object.entries(B).filter(([q]) => q.split("|")[0] === t.type && q.split("|")[1].split(" ")[0] === f).map(([, v]) => v.c)); if (like.size === 1) return { cat: [...like][0], why: "like" }; }
    }
    const ws = words(plain(txt)), L = t.type === "income" ? BOOK_I : BOOK;
    for (const part of ["shop", "thing", "name"]) { const b = L.find(b => ws.some(w => hit(w, b[part]))); if (b) return { cat: b.c, why: "word" }; }
    return t.cat && t.cat !== "other" ? { cat: t.cat, why: "bank" } : { cat: null, why: "" };
  }
  const same = (type, k) => (S().expenses || []).filter(x => x.type === type && !x.fromDiary && keyOf(textOf(x)) === k);
  function learn(type, text, cat) {
    const k = keyOf(text); if (!k) return 0; const B = book(), id = type + "|" + k, was = B[id];
    B[id] = { c: cat, n: was?.c === cat ? was.n + 1 : 1, name: was?.name || nameOf(text), at: Date.now() };
    let n = 0; same(type, k).forEach(x => { if (x.fromSms && !x.mine && x.cat !== cat) { x.cat = cat; x.updated = Date.now(); n++; } }); return n;
  }
  function agree(type, text) { const e = book()[type + "|" + keyOf(text)]; if (e) e.n++; }

  /* ── सोध्ने ── */
  const I = { spend: W("खर्च kharcha kharchha spend spent expense expenses तिरेँ tire tiryo tireko किनेँ kine kineko"), income: W("आम्दानी कमाइ कमाई कमाएँ aamdani amdani kamai kamaye income earn earned तलब talab salary"), saved: W("बचत बच्यो बचेको bachat bachyo bacheko saving savings saved"), cut: W("बचाउन बचाउने घटाउन घटाउने bachauna bachaune ghatauna ghataune save reduce cut"),
    big: W("ठुलो ठूलो महँगो thulo mahango biggest largest highest"), top: W("कहाँ केमा कसमा kaha kahan kema kasma where"), more: W("बढी badhi dherai धेरै most"), times: W("पटक चोटि patak choti times often"), avg: W("औसत ausat average"), enough: W("पुग्छ पुग्ला pugcha pugchha pugla enough forecast अन्त्य antya"), left: W("बाँकी मिल्छ मिल्ने सक्छु baki banki milcha milchha milne sakchu sakchhu left remaining बजेट budget"),
    bill: W("बिल bill bills aaune आउने upcoming due"), when: W("कहिले kahile when अन्तिम antim"), loan: W("ऋण उधारो सापटी rin udharo sapati loan debt"), bal: W("ब्यालेन्स balance खाता khata account"), cmp: W("तुलना tulana compare") };
  const DAY0 = W("आज aaja aja today"), DAY1 = W("हिजो hijo yesterday"), WEEK = W("हप्ता साता hapta week"), MON = W("महिना mahina month months"), YEAR = W("वर्ष बर्ष साल barsa barsha sal year"), DAYS = W("दिन din days"), PREV = W("गत अघिल्लो पछिल्लो gata aghillo agillo pachhillo pachillo last previous gayeko गएको"), ALLT = W("अहिलेसम्म ahilesamma ever");
  const MONTH = ["वैशाख बैशाख baisakh baishakh", "जेठ jeth jestha", "असार asar ashadh", "साउन saun shrawan", "भदौ bhadau bhadra", "असोज asoj ashwin", "कात्तिक कार्तिक kartik kattik", "मङ्सिर मंसिर mangsir", "पुस pus poush push", "माघ magh", "फागुन phagun falgun", "चैत चैत्र chait chaitra"].map(W);
  const SKIP = W("सबैभन्दा sabaibhanda अझै ajhai ajhei अहिले ahile गयो गए gayo gaye gako आउँछ आउँदैछ aauchha aaucha aunchha aunxa आयो aayo ayo दिएँ दियो diye diyen diyo लियो liyo liye खाएँ khaye khayo रह्यो rahyo राखेको होला hola पनि pani गर्दा garda हुन्थ्यो hunthyo जति jati ठिक thik कृपया please भन bhan छु chhu xa x hunxa garxu parxa थोरै thorai अनि ani अब aba पुगेको pugyo मा को ले लाई र त नि के कति कुन भयो गरेँ गर्यो गरेको गर्छु गर्ने गर्न हुन्छ छ थियो मैले मेरो हाम्रो पैसा रुपैयाँ यो त्यो जम्मा कुल सम्म देखि सबै सब भन्दा भन देखाउ छैन कसरी मलाई एक पर्छ हो कसले कसलाई ma ko le lai ra ta ni k ke kati katti kun bhayo vayo bhako vako gare garen garey garyo gareko garchu garchhu garne garna huncha hunchha cha chha thiyo maile mero mera hamro paisa rupaiya ru rs yo tyo jamma kul total samma dekhi sabai sab bhanda vanda bhana deu dekhau batau kasari malai parcha parchha ho ek kasle the i did do does how much many on in my is was for what have has this that of a an am are be can will so far it money me we and to with please show tell which at from get got go goes went much any") ;
  function span(ts, today) {
    const m = M().monthOf(today), has = s => ts.some(t => hit(t, s)), num = ts.findIndex(t => /^\d+$/.test(t.w)), n = num >= 0 ? Math.min(400, +ts[num].w) : 0, unit = num >= 0 && ts[num + 1], prev = has(PREV);
    const mn = MONTH.findIndex(s => ts.some(t => hit(t, s)));
    if (mn >= 0) { let r = m; for (let i = 0; i < 12 && r.month !== mn + 1; i++) r = M().prevMonth(r); return { ...r, label: T(r.name + "मा", "In " + EN_M[mn]), month: r }; }
    if (n && unit && hit(unit, MON)) { let r = m; for (let i = 1; i < Math.min(n, 24); i++) r = M().prevMonth(r); return { start: r.start, end: today, label: T("पछिल्ला " + np(n) + " महिनामा", "In the last " + n + " months") }; }
    if (n && unit && hit(unit, DAYS)) return { start: M().addDays(today, 1 - n), end: today, label: T("पछिल्ला " + np(n) + " दिनमा", "In the last " + n + " days") };
    if (n && unit && hit(unit, WEEK)) return { start: M().addDays(today, 1 - 7 * n), end: today, label: T("पछिल्ला " + np(n) + " हप्तामा", "In the last " + n + " weeks") };
    if (has(DAY0)) return { start: today, end: today, label: T("आज", "Today") };
    if (has(DAY1)) { const d = M().addDays(today, -1); return { start: d, end: d, label: T("हिजो", "Yesterday") }; }
    if (has(WEEK)) { const s = M().addDays(today, -new Date(dayMs(today)).getUTCDay()); return prev ? { start: M().addDays(s, -7), end: M().addDays(s, -1), label: T("गत हप्ता", "Last week") } : { start: s, end: today, label: T("यो हप्ता", "This week") }; }
    if (has(YEAR)) { let r = m; for (let i = 0; i < 12 && r.month !== 1; i++) r = M().prevMonth(r); if (!prev) return { start: r.start, end: today, label: T("यो वर्ष", "This year") }; const e = M().addDays(r.start, -1); let q = M().monthOf(e); for (let i = 0; i < 12 && q.month !== 1; i++) q = M().prevMonth(q); return { start: q.start, end: e, label: T("गत वर्ष", "Last year") }; }
    if (has(ALLT)) return { start: "0000-00-00", end: today, label: T("अहिलेसम्म", "So far") };
    if (prev && has(MON)) { const r = M().prevMonth(m); return { ...r, label: T(r.name + "मा", "In " + EN_M[r.month - 1]), month: r }; }
    return { ...m, label: T(m.name + "मा", "In " + (EN_M[m.month - 1] || m.name)), month: m, now: true, free: !has(MON) };
  }
  const known = [...Object.values(I), DAY0, DAY1, WEEK, MON, YEAR, DAYS, PREV, ALLT, SKIP, ...MONTH];
  const fits = (x, ts) => { const r = words([x.note, x.memo, x.smsSender].filter(Boolean).join(" ")); return ts.every(t => r.some(q => q.k.some(a => t.k.some(b => a === b || (b.length >= 4 && a.startsWith(b)))))); };

  // → { title, big, lines, bars, ids } · or { lost: true }
  function ask(q, c) {
    const { items, today } = c, ts = words(q), has = s => ts.some(t => hit(t, s)), r = span(ts, today), m = M().monthOf(today), exp = items.filter(x => x.type === "expense");
    if (!ts.length) return { lost: true };
    const catN = k => EX()?.catName?.("expense", k) || k, ids = xs => xs.slice().sort((a, b) => (b.date > a.date ? 1 : -1)).map(x => x.id);
    // what it is about: a category, a thing or a shop
    let cat = null, about = "", pick = null; const nameHit = BOOK.find(b => ts.some(t => hit(t, b.name)));
    const rest = ts.filter(t => !/^\d+$/.test(t.w) && !known.some(s => hit(t, s)) && !BOOK.some(b => hit(t, b.name)));
    if (rest.length && items.some(x => x.type !== "transfer" && fits(x, rest))) { pick = x => fits(x, rest); about = "“" + rest.map(t => t.w).join(" ") + "”"; }
    else if (nameHit) cat = nameHit.c;
    else if (rest.length) { const b = BOOK.find(b => rest.some(t => hit(t, b.thing) || hit(t, b.shop))); if (b) cat = b.c; else if (Object.values(I).some(has) || has(MON) || r.label && !r.now) return { title: "“" + rest.map(t => t.w).join(" ") + "”", big: "", lines: [T("यो नाम भएको कुनै कारोबार भेटिएन। SMS वा नोटमा जस्तो लेखिएको छ, त्यस्तै लेखेर हेर्नुहोस्।", "Nothing with this name was found. Try it as it is written in the SMS or note.")], none: true }; else return { lost: true }; }
    if (cat && !pick) { pick = x => x.cat === cat; about = catN(cat); }
    const inR = xs => xs.filter(x => within(x, r)), P = M().prevMonth(m), upto = gap(m.start, today), back = { start: P.start, end: [M().addDays(P.start, upto), P.end].sort()[0] };

    if (!pick && has(I.loan)) {
      const bal = l => Math.max(0, (+l.amount || 0) - sum(l.repaid || [])), L = (c.loans || []).filter(l => bal(l) > 0), a = L.filter(l => l.dir === "borrowed"), b = L.filter(l => l.dir === "lent");
      return { title: T("तिर्न बाँकी ऋण", "Still to pay back"), big: rs(a.reduce((s, l) => s + bal(l), 0)), lines: [...a.map(l => l.party + ": " + rs(bal(l))), T("पाउन बाँकी ", "To get back ") + rs(b.reduce((s, l) => s + bal(l), 0)), ...b.map(l => l.party + ": " + rs(bal(l)))].slice(0, 8) };
    }
    if (!pick && has(I.bal) && !has(I.spend)) {
      const A = (c.balances || []).filter(a => a.known); if (!A.length) return { title: T("खाताको बाँकी", "Account balances"), big: "", lines: [T("कुनै खाताको बाँकी थाहा छैन। “खाता” मा सुरुको बाँकी राख्नुहोस्।", "No balance is known. Add an opening balance under Accounts.")] };
      return { title: T("खाताहरूमा जम्मा", "In all accounts"), big: rs(A.reduce((s, a) => s + a.shown, 0)), lines: A.map(a => a.name + ": " + rs(a.shown)) };
    }
    if (!pick && has(I.cut)) {
      const L = leaks(items, today); return { title: T("घटाउन सजिलो ठाउँ", "Easiest to cut"), big: L.length ? T("महिनाको करिब ", "About ") + rs(L.reduce((s, l) => s + l.save, 0)) + T("", " a month") : "", lines: L.length ? L.map(l => l.t).concat(T("यो पछिल्ला ३ महिनाको तपाईंकै खर्चबाट गरिएको अनुमान हो।", "An estimate from your own last 3 months.")) : [T("अझै पर्याप्त हिसाब छैन। २–३ हप्ता लेखेपछि फेरि सोध्नुहोस्।", "Not enough records yet. Ask again after 2–3 weeks.")] };
    }
    if (!pick && (has(I.enough) || (has(I.left) && (r.free || r.now)))) {
      const f = c.fc, b = c.budget || 0, inc = sum(items.filter(x => x.type === "income" && within(x, m))), base = b || inc, left = base - f.spent, free = left - f.dueBills;
      if (!base) return { title: T("यही चालमा महिनाको अन्त्यसम्म", "By the end of the month at this pace"), big: rs(f.projected), lines: [T("अहिलेसम्म ", "So far ") + rs(f.spent), T("बजेट वा यो महिनाको आम्दानी राखेपछि पुग्छ कि पुग्दैन भन्न सकिन्छ।", "Add a budget or this month's income to see whether it is enough.")] };
      const over = f.projected - base; return { title: has(I.enough) ? (over > 0 ? T("यही चालमा पुग्दैन", "Not at this pace") : T("यही चालमा पुग्छ", "Yes, at this pace")) : b ? T("बजेटबाट बाँकी", "Left of the budget") : T("आम्दानीबाट बाँकी", "Left of the income"), big: has(I.enough) ? rs(Math.abs(over)) + (over > 0 ? T(" कम पर्छ", " short") : T(" बच्छ", " left over")) : rs(left), lines: [T("अहिलेसम्म ", "So far ") + rs(f.spent) + T(", महिनाको अन्त्यसम्म करिब ", ", about ") + rs(f.projected) + T("", " by the end of the month"), f.dueBills ? T("आउने बिल ", "Bills to come ") + rs(f.dueBills) + T(" गनिएको छ", " are counted") : "", f.daysLeft && free > 0 ? T("दिनको करिब ", "About ") + rs(free / f.daysLeft) + T(" भित्र खर्च गरे पुग्छ", " a day is within reach") : ""].filter(Boolean) };
    }
    if (!pick && has(I.bill) && !has(I.spend)) {
      const B = (c.bills || []).filter(b => b.type === "expense"); return { title: T("आउने नियमित बिल", "Regular bills to come"), big: B.length ? rs(B.reduce((s, b) => s + b.amount, 0)) : "", lines: B.length ? B.slice(0, 6).map(b => (cleaned(b.note) || catN(b.cat)) + ": " + rs(b.amount) + " · " + bs(b.next)) : [T("हरेक महिना दोहोरिने बिल अझै चिनिएको छैन। २ महिनाको हिसाब भएपछि चिनिन्छ।", "No monthly bill is known yet. It takes 2 months of records.")] };
    }
    if (has(I.income) && !cat) {
      const inc = items.filter(x => x.type === "income"), xs = inR(inc).filter(pick || (() => true)); return { title: r.label + T(" आम्दानी", " income") + (about ? " · " + about : ""), big: rs(sum(xs)), lines: [xs.length ? T(np(xs.length) + " पटक", xs.length + " times") : T("यो बेलाको आम्दानी लेखिएको छैन।", "No income is written for this time.")], ids: ids(xs), bars: bars(inc) };
    }
    if (has(I.saved) && !pick) { const inc = sum(inR(items.filter(x => x.type === "income"))), out = sum(inR(exp)); return { title: r.label + T(" बचत", " saved"), big: (inc < out ? "−" : "") + rs(Math.abs(inc - out)), lines: [T("आम्दानी ", "Income ") + rs(inc) + T(", खर्च ", ", spent ") + rs(out), inc ? T("आम्दानीको " + np(Math.round((inc - out) / inc * 100)) + "%", Math.round((inc - out) / inc * 100) + "% of the income") : T("आम्दानी नलेखेसम्म बचत ठिकसँग थाहा हुँदैन।", "Without income written the figure is not complete.")] }; }

    const mine = exp.filter(pick || (() => true)), xs = inR(mine), total = sum(xs);
    if (has(I.when)) { const l = mine.slice().sort((a, b) => (b.date > a.date ? 1 : -1)), x = l[0]; if (x && (pick || !has(PREV))) return { title: T("पछिल्लो पटक", "Last time") + (about ? " · " + about : ""), big: bs(x.date), lines: [rs(x.amount) + (textOf(x) ? " · " + textOf(x) : ""), T(np(gap(x.date, today)) + " दिनअघि", gap(x.date, today) + " days ago")], ids: ids(l.slice(0, 10)) }; }
    if (has(I.big)) { const l = xs.slice().sort((a, b) => b.amount - a.amount), x = l[0]; return x ? { title: r.label + T(" सबैभन्दा ठुलो खर्च", ", the largest expense") + (about ? " · " + about : ""), big: rs(x.amount), lines: [(textOf(x) || catN(x.cat)) + " · " + bs(x.date), ...l.slice(1, 4).map(y => rs(y.amount) + " · " + (textOf(y) || catN(y.cat)))], ids: l.slice(0, 10).map(y => y.id) } : nothing(r, about); }
    if (!pick && (has(I.top) || has(I.more))) { const by = {}; xs.forEach(x => by[x.cat] = (by[x.cat] || 0) + +x.amount); const l = Object.entries(by).sort((a, b) => b[1] - a[1]); return l.length ? { title: r.label + T(" सबैभन्दा धेरै", ", most went to"), big: catN(l[0][0]), lines: l.slice(0, 5).map(([k, v]) => catN(k) + ": " + rs(v) + " (" + np(Math.round(v / total * 100)) + "%)"), ids: ids(xs.filter(x => x.cat === l[0][0])) } : nothing(r, about); }
    const ok = pick || [I.spend, I.times, I.avg, I.cmp].some(has) || !r.free || (has(W("कति kati")) && has(W("पैसा paisa रुपैयाँ rupaiya money"))) || ts.some(t => hit(t, W("much total जम्मा jamma")));
    if (!ok) return { lost: true };
    if (!xs.length) return { ...nothing(r, about), bars: pick ? bars(mine) : null };
    const days = Math.max(1, gap(r.start < xs.reduce((a, x) => x.date < a ? x.date : a, today) && r.start[0] === "0" ? xs.reduce((a, x) => x.date < a ? x.date : a, today) : r.start, r.end < today ? r.end : today) + 1), lines = [], avg = total / days;
    if (has(I.times)) return { title: r.label + (about ? " · " + about : ""), big: T(np(xs.length) + " पटक", xs.length + " times"), lines: [T("जम्मा ", "Total ") + rs(total) + T(", एक पटकमा औसत ", ", on average ") + rs(total / xs.length) + T("", " each")], ids: ids(xs), bars: bars(mine) };
    if (has(I.avg)) return { title: r.label + T(" दिनको औसत", ", a day on average") + (about ? " · " + about : ""), big: rs(avg), lines: [T(np(days) + " दिनमा जम्मा ", "Total in " + days + " days ") + rs(total)], ids: ids(xs), bars: bars(mine) };
    lines.push(days > 1 ? T(np(days) + " दिनमा " + np(xs.length) + " पटक।", xs.length + " times in " + days + " days.") : T(np(xs.length) + " पटक।", xs.length + " times."));
    if (r.now) { const p = sum(mine.filter(x => within(x, back))), d = total - p; if (p) lines.push(T(P.name + "को सुरुका " + np(upto + 1) + " दिनमा " + rs(p) + " थियो, अहिले " + rs(Math.abs(d)) + (d >= 0 ? " बढी।" : " कम।"), "In the first " + (upto + 1) + " days of " + EN_M[P.month - 1] + " it was " + rs(p) + ", now " + rs(Math.abs(d)) + (d >= 0 ? " more." : " less."))); }
    return { title: r.label + " " + (about ? about + T("मा", "") : T("खर्च", "spent")), big: rs(total), lines, ids: ids(xs), bars: bars(mine) };

    function bars(l) { const o = []; let k = m; for (let i = 0; i < 3; i++) { const v = sum(l.filter(x => within(x, k))); o.unshift([T(k.name, EN_M[k.month - 1] || k.name), v]); k = M().prevMonth(k); } return o.filter(x => x[1]).length > 1 ? o : null; }
    function nothing(r, about) { return { title: r.label + (about ? " · " + about : ""), big: rs(0), lines: [T("यो बेलाको कुनै कारोबार लेखिएको छैन।", "Nothing is written for this time.")] }; }
  }
  // where money could stay: small spending and wishes, from the last three months
  function leaks(items, today) {
    const from = M().addDays(today, -91), xs = items.filter(x => x.type === "expense" && x.date >= from && x.date <= today); if (xs.length < 12 || gap(xs.reduce((a, x) => x.date < a ? x.date : a, today), today) < 14) return [];
    const mon = Math.max(1, gap(xs.reduce((a, x) => x.date < a ? x.date : a, today), today) / 30.4), out = [], seen = new Set();
    ["food", "fun", "clothes", "personal", "market"].forEach(c => { const l = xs.filter(x => x.cat === c), v = sum(l) / mon; if (l.length >= 4 && v >= 500) { const s = v * (c === "market" ? .1 : .2); out.push({ save: s, t: T(EX().catName("expense", c) + ": महिनामा करिब " + rs(v) + "। " + (c === "market" ? "१०" : "२०") + "% घटाए " + rs(s) + " बच्छ।", EX().catName("expense", c) + ": about " + rs(v) + " a month. " + (c === "market" ? 10 : 20) + "% less keeps " + rs(s) + ".") }); seen.add(c); } });
    return out.sort((a, b) => b.save - a.save).slice(0, 3);
  }

  /* ── आफैँ भेट्टाउने ── */
  function find(c) {
    const { items, today } = c, done = new Set(S().moneyOk || []), out = [], push = f => { if (!done.has(f.id)) out.push(f); }, exp = items.filter(x => x.type === "expense"), m = M().monthOf(today), from = M().addDays(today, -35), label = x => textOf(x) ? nameOf(textOf(x)) : EX().catName("expense", x.cat);
    // the same money twice on one day: twice from the bank, or once by hand and once by SMS
    const day = {}; exp.filter(x => x.date >= from && +x.amount >= 100).forEach(x => (day[x.date + "|" + +x.amount] ||= []).push(x));
    Object.values(day).forEach(l => { for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], two = !!a.fromSms !== !!b.fromSms, ka = keyOf(textOf(a)); if (two || (ka && ka === keyOf(textOf(b)))) { const id = "dup|" + [a.id, b.id].sort().join("|"), s = a.fromSms ? a : b; push({ id, w: 0, ids: [a.id, b.id], h: two ? T("एउटै खर्च दुई ठाउँबाट लेखियो कि?", "Was one expense written twice?") : T("एउटै रुपैयाँ दुई पटक काटियो कि?", "Was the same money taken twice?"), t: label(s) + " " + rs(a.amount) + " · " + bs(a.date) + (two ? T(" · एउटा SMS बाट, एउटा आफैँले", " · once by SMS, once by you") : T(" मा २ पटक", ", 2 times")) }); return; } } });
    // a bill that grew
    const bills = (c.bills || []).filter(b => b.type === "expense"), gr = {}; exp.forEach(x => { const k = keyOf(textOf(x)); if (k) (gr[k] ||= []).push(x); });
    bills.forEach(b => { const k = keyOf(cleaned(b.note)), l = (gr[k] || []).slice().sort((x, y) => (x.date > y.date ? 1 : -1)), z = l[l.length - 1], y = l.slice().reverse().find(q => z && q.date.slice(0, 7) < z.date.slice(0, 7)); if (z && y && z.date >= from && z.amount - y.amount >= 20 && z.amount >= y.amount * 1.05) push({ id: "up|" + k + "|" + z.date, w: 1, ids: [z.id, y.id], h: T(label(z) + " " + rs(z.amount - y.amount) + " बढ्यो", label(z) + " went up by " + rs(z.amount - y.amount)), t: T("पहिले ", "Before ") + rs(y.amount) + T(", अहिले ", ", now ") + rs(z.amount) }); });
    bills.filter(b => !b.overdue && b.next > today && gap(today, b.next) <= 10).slice(0, 3).forEach(b => push({ id: "due|" + keyOf(cleaned(b.note)) + b.cat + "|" + b.next, w: 2, bill: b, h: T(bs(b.next) + " तिर " + (cleaned(b.note) || EX().catName("expense", b.cat)) + " " + rs(b.amount) + " आउँदैछ", (cleaned(b.note) || EX().catName("expense", b.cat)) + " " + rs(b.amount) + " is due around " + bs(b.next)), t: T("पछिल्ला " + np(b.months) + " महिना यस्तै तिर्नुभयो", "Paid like this for " + b.months + " months") }));
    // much more than usual at once
    const med = {}; exp.forEach(x => (med[x.cat] ||= []).push(x)); const near = M().addDays(today, -10); exp.filter(x => x.date >= near && +x.amount >= 1000 && x.cat !== "other").forEach(x => { const l = med[x.cat].filter(y => y !== x).map(y => +y.amount).sort((a, b) => a - b), q = l[Math.floor(l.length / 2)]; if (l.length >= 6 && x.amount >= 4 * q) push({ id: "odd|" + x.id, w: 3, ids: [x.id], h: T(EX().catName("expense", x.cat) + "मा एकै पटक " + rs(x.amount), rs(x.amount) + " at once for " + EX().catName("expense", x.cat)), t: label(x) + " · " + bs(x.date) + T(" · प्रायः " + rs(q) + " जति हुन्छ", " · usually about " + rs(q)) }); });
    const n = gap(m.start, today), P = M().prevMonth(m), back = { start: P.start, end: [M().addDays(P.start, n), P.end].sort()[0] };
    if (n >= 4) {
      const a = {}, b = {}; exp.forEach(x => { if (within(x, m) && x.date <= today) a[x.cat] = (a[x.cat] || 0) + +x.amount; else if (within(x, back)) b[x.cat] = (b[x.cat] || 0) + +x.amount; });
      const top = Object.keys(a).filter(k => k !== "other" && b[k] && a[k] - b[k] >= 500 && a[k] >= b[k] * 1.3).sort((x, y) => a[y] - b[y] - a[x] + b[x])[0];
      if (top) push({ id: "cat|" + top + "|" + m.start, w: 4, ids: exp.filter(x => x.cat === top && within(x, m)).map(x => x.id), h: T(EX().catName("expense", top) + "मा गत महिनाभन्दा " + rs(a[top] - b[top]) + " बढी", rs(a[top] - b[top]) + " more for " + EX().catName("expense", top) + " than last month"), t: T("दुवै महिनाका सुरुका " + np(n + 1) + " दिन: " + rs(b[top]) + " बाट " + rs(a[top]), "First " + (n + 1) + " days of both months: from " + rs(b[top]) + " to " + rs(a[top])) });
      const base = c.budget || sum(items.filter(x => x.type === "income" && within(x, m))), f = c.fc; if (base && f?.spent) { const o = f.projected - base; push({ id: "end|" + m.start + "|" + (o > 0), w: o > 0 ? 1.5 : 5, h: o > 0 ? T("यही चालमा महिनाको अन्त्यमा " + rs(o) + " कम पर्छ", "At this pace you will be " + rs(o) + " short at the end of the month") : T("यही चालमा महिनाको अन्त्यमा " + rs(-o) + " बच्छ", "At this pace " + rs(-o) + " will be left at the end of the month"), t: T((c.budget ? "बजेट " : "आम्दानी ") + rs(base) + ", खर्च करिब " + rs(f.projected) + " पुग्छ", (c.budget ? "Budget " : "Income ") + rs(base) + ", spending about " + rs(f.projected)) }); }
    }
    return out.sort((a, b) => a.w - b.w);
  }
  const fine = id => { const l = (S().moneyOk ||= []); if (!l.includes(id)) l.push(id); if (l.length > 400) l.splice(0, l.length - 400); app().persist(); };

  /* ── पानाहरू: आफ्नै dialog, back थिच्दा बन्द हुन्छ ── */
  function sheet(id, label) { document.getElementById(id)?.remove(); const d = document.createElement("dialog"); d.id = id; d.className = "ma"; d.setAttribute("aria-label", label); d.setAttribute("data-no-i18n", ""); d.addEventListener("close", () => d.remove()); d.addEventListener("click", e => { if (e.target === d) d.close(); }); document.body.appendChild(d); d.showModal(); return d; }
  const X = () => `<button type="button" class="ma-x" data-x aria-label="${T("बन्द गर्नुहोस्", "Close")}">×</button>`;
  function rows(ids) { const l = EX().items(), by = new Map(l.map(x => [x.id, x])); return `<div class="mn-tl">${ids.map(i => by.get(i)).filter(Boolean).slice(0, 60).map(EX().txRow).join("")}</div>`; }
  function openRow(d, e) { const r = e.target.closest("[data-mn-edit]"); if (!r) return false; d.close(); setTimeout(() => EX().openSheet("expense", { edit: r.dataset.mnEdit }), 60); return true; }

  /* what was it? · t: a transaction from SMS that waits, or a record already kept */
  function teach(t, after, more = {}) {
    const d = sheet("maTeach", T("के मा?", "What was it?")), txt = t ? textOf(t) : "", key = t ? keyOf(txt) : "", who = nameOf(txt); let cat = t ? guess(t).cat : null, all = false, always = !!key;
    const paint = () => {
      const L = t ? EX().cats(t.type) : [], show = all ? L : L.slice(0, 7), learned = Object.entries(book()).sort((a, b) => b[1].at - a[1].at), old = key ? same(t.type, key).filter(x => x.fromSms && !x.mine && x.cat !== cat && x.id !== t.id).length : 0; if (cat && !show.some(c => c[0] === cat)) { const c = L.find(c => c[0] === cat); if (c) show.push(c); }
      d.innerHTML = X() + (t ? `<h2>${who ? T(esc(who) + (t.type === "income" ? " बाट के आयो?" : " मा के किन्नुभयो?"), (t.type === "income" ? "What came from " : "What was it at ") + esc(who) + "?") : t.type === "income" ? T("यो पैसा कहाँबाट आयो?", "Where did this money come from?") : T("यो पैसा के मा गयो?", "What was this money for?")}</h2><p class="ma-m">${t.type === "income" ? "+" : "−"} ${rs(t.amount)} · ${esc(t.sender || t.smsSender || "")} · ${bs(t.date || String(t.received).slice(0, 10))}</p>
        <div class="ma-chips">${show.map(c => `<button type="button" data-c="${c[0]}" aria-pressed="${c[0] === cat}">${esc(EX().catName(t.type, c[0]))}</button>`).join("")}${all ? "" : `<button type="button" data-all>${T("अरू…", "More…")}</button>`}</div>
        ${key ? `<label class="ma-row"><span>${T(esc(who) + " सधैँ यसैमा राख्ने", "Always put " + esc(who) + " here")}${old && cat ? `<small>${T("पुराना " + np(old) + " कारोबार पनि मिल्छन्", old + " earlier ones change too")}</small>` : ""}</span><input type="checkbox" data-always ${always ? "checked" : ""}></label>` : `<label class="ma-memo">${T("SMS मा पसलको नाम छैन। चाहे आफैँ लेख्नुहोस्:", "The SMS names no shop. Write it if you like:")}<input data-memo maxlength="60" value="${esc(t.memo || "")}" autocomplete="off"></label>`}<button type="button" class="btn primary ma-b" data-keep ${cat ? "" : "disabled"}>${T("राख्नुहोस्", "Keep")}</button>${more.skip ? `<p class="ma-alt"><button type="button" class="mn-link" data-flip>${t.type === "income" ? T("यो खर्च हो", "This was spent") : T("यो आम्दानी हो", "This is income")}</button><button type="button" class="mn-link" data-skip>${T("यो नराख्ने", "Leave it out")}</button></p>` : ""}` : `<h2>${T("एपले सिकेका", "What the app has learned")}</h2>`)
        + (t && !learned.length ? "" : `${t ? `<h3>${T("एपले सिकेका", "Learned so far")}</h3>` : ""}${learned.length ? learned.slice(0, t ? 5 : 200).map(([k, v]) => { const ty = k.split("|")[0]; return `<div class="ma-row"><span>${esc(v.name || k.split("|")[1])}<small>${T("तपाईंले " + np(v.n) + " पटक यही मान्नुभयो", "You agreed " + v.n + (v.n === 1 ? " time" : " times"))}</small></span><select data-l="${esc(k)}" aria-label="${T("वर्ग", "Category")}">${EX().cats(ty, true).map(c => `<option value="${c[0]}"${c[0] === v.c ? " selected" : ""}>${esc(EX().catName(ty, c[0]))}</option>`).join("")}</select><button type="button" class="ma-del" data-d="${esc(k)}" aria-label="${T("बिर्सनुहोस्", "Forget")}">×</button></div>`; }).join("") : `<p class="ma-m">${T("अहिलेसम्म केही सिकेको छैन। SMS बाट आएको कारोबारमा “के हो?” थिचेर सिकाउनुहोस्।", "Nothing yet. Tap “What?” on a transaction from SMS to teach it.")}</p>`}`);
    };
    d.onclick = e => {
      if (e.target === d || e.target.closest("[data-x]")) return d.close(); const b = e.target.closest("button"); if (!b) return; const memo = $("[data-memo]", d)?.value;
      if (b.dataset.c) { cat = b.dataset.c; paint(); if (memo) $("[data-memo]", d).value = memo; } else if ("all" in b.dataset) { all = true; paint(); if (memo) $("[data-memo]", d).value = memo; }
      else if ("skip" in b.dataset) { d.close(); more.skip(); } else if ("flip" in b.dataset) { d.close(); more.flip(); teach(t, after, more); }
      else if (b.dataset.d) { delete book()[b.dataset.d]; app().persist(); paint(); EX().render(); }
      else if ("keep" in b.dataset && cat) { t.picked = cat; const n = always && key ? learn(t.type, txt, cat) : 0; d.close(); after(cat, (memo || "").trim()); app().persist(); app().toast(always && key ? T(who + ": अब सधैँ " + EX().catName(t.type, cat) + (n ? "। " + np(n) + " पुराना पनि मिलाइए।" : ""), who + ": always " + EX().catName(t.type, cat) + (n ? ". " + n + " earlier ones changed." : "")) : T("राखियो।", "Kept.")); EX().render(); }
    };
    d.onchange = e => { if (e.target.matches("[data-always]")) always = e.target.checked; const k = e.target.dataset.l; if (k) { const v = book()[k]; if (v) { v.c = e.target.value; v.at = Date.now(); (S().expenses || []).forEach(x => { if (x.fromSms && !x.mine && x.type + "|" + keyOf(textOf(x)) === k) { x.cat = v.c; x.updated = Date.now(); } }); app().persist(); EX().render(); } } };
    paint();
  }
  const EXAMPLES = () => en() ? ["Is this month enough?", "Largest expense", "Where did most go?", "How can I save?", "Food last month"] : ["यो महिना पुग्छ?", "सबैभन्दा ठुलो खर्च", "धेरै कहाँ गयो?", "कसरी बचाउने?", "गत महिना खाजामा कति?"];
  function openAsk(q) {
    const d = sheet("maAsk", T("रुपैयाँको कुरा सोध्नुहोस्", "Ask about your money")); let a = null, all = false;
    const paint = () => {
      const mx = a?.bars ? Math.max(...a.bars.map(b => b[1]), 1) : 1;
      d.innerHTML = `${X()}<h2>${T("रुपैयाँको कुरा सोध्नुहोस्", "Ask about your money")}</h2><div class="ma-body" aria-live="polite">${!a ? `<p class="ma-m">${T("नेपाली, romanized वा English जसरी पनि लेख्नुहोस्। जवाफ तपाईंकै हिसाबबाट यही फोनमा बन्छ।", "Write in Nepali, romanized or English. The answer is worked out on this phone from your own records.")}</p>` : `<p class="ma-q">${esc(q)}</p>${a.lost ? `<p>${T("यो प्रश्न बुझिनँ। म खर्च, आम्दानी, बचत, बिल, ऋण र बाँकीको कुरा मात्र बुझ्छु। तलका जस्तै सोध्नुहोस्।", "I did not understand this. I only know spending, income, savings, bills, loans and balances. Try one like these.")}</p>` : `<p class="ma-m">${esc(a.title)}</p>${a.big ? `<b class="ma-big">${esc(a.big)}</b>` : ""}${a.lines.map(l => `<p class="ma-l">${esc(l)}</p>`).join("")}${a.bars ? `<div class="ma-col">${a.bars.map((b, i) => `<div><em>${np(Math.round(b[1]).toLocaleString("en-IN"))}</em><i class="${i === a.bars.length - 1 ? "on" : ""}" style="height:${Math.max(3, b[1] / mx * 72)}px"></i><small>${esc(b[0])}</small></div>`).join("")}</div>` : ""}${a.ids?.length ? all ? rows(a.ids) : `<button type="button" class="mn-link" data-rows>${T("यी " + np(a.ids.length) + " कारोबार हेर्नुहोस्", "See these " + a.ids.length)}</button>` : ""}`}`}</div>
        <div class="ma-chips">${EXAMPLES().map(x => `<button type="button" data-ex>${x}</button>`).join("")}</div><form class="ma-in"><input name="q" maxlength="120" autocomplete="off" enterkeyhint="send" aria-label="${T("प्रश्न", "Question")}" placeholder="${T("यहाँ लेख्नुहोस्", "Write here")}"><button type="submit" aria-label="${T("सोध्नुहोस्", "Ask")}">➤</button></form>`;
    };
    const go = s => { s = s.trim(); if (!s) return; q = s; a = ask(s, EX().facts()); all = false; paint(); };
    d.onclick = e => { if (e.target === d || e.target.closest("[data-x]")) return d.close(); if (openRow(d, e)) return; const b = e.target.closest("button"); if (!b) return; if ("ex" in b.dataset) go(b.textContent); else if ("rows" in b.dataset) { all = true; paint(); } };
    d.onsubmit = e => { e.preventDefault(); go(e.target.q.value); };
    if (q) go(q); else { paint(); $(".ma-in input", d).focus(); }
  }
  const finding = f => `<div class="ma-f" data-f="${esc(f.id)}"><b>${esc(f.h)}</b><p>${esc(f.t)}</p><div>${f.ids ? `<button type="button" class="mn-link" data-see>${f.ids.length === 2 && f.w < 1 ? T("दुवै हेर्नुहोस्", "See both") : T("हेर्नुहोस्", "See")}</button>` : ""}${f.bill ? `<button type="button" class="mn-link" data-rem>${T("सम्झाउनुहोस्", "Remind me")}</button>` : ""}<button type="button" class="mn-link ma-ok" data-ok>${T("ठिकै हो", "It is fine")}</button></div></div>`;
  function act(b, list, again, d) {
    const f = list.find(x => x.id === b.closest("[data-f]")?.dataset.f); if (!f) return;
    if ("ok" in b.dataset) { fine(f.id); again(); } else if ("rem" in b.dataset) { EX().remind(f.bill); fine(f.id); again(); } else if ("see" in b.dataset) { const h = b.closest("[data-f]"), was = $(".mn-tl", h); if (was) was.remove(); else { h.insertAdjacentHTML("beforeend", rows(f.ids)); if (!d) h.querySelectorAll("[data-mn-edit]").forEach(r => r.onclick = () => EX().openSheet("expense", { edit: r.dataset.mnEdit })); } }
  }
  function openFind() {
    const d = sheet("maFind", T("ध्यान दिने कुरा", "Worth a look")); let l;
    const paint = () => { l = find(EX().facts()); d.innerHTML = `${X()}<h2>${T("ध्यान दिने कुरा", "Worth a look")}</h2>${l.map(finding).join("") || `<p class="ma-m">${T("अहिले ध्यान दिनुपर्ने केही भेटिएन।", "Nothing needs a look now.")}</p>`}<p class="ma-m">${T("यी सबै हिसाब यही फोनमा, इन्टरनेट बिना हुन्छन्। अनुमान गलत पनि हुन सक्छ।", "All of this is worked out on this phone, without internet. An estimate can be wrong.")}</p>`; };
    d.onclick = e => { if (e.target === d || e.target.closest("[data-x]")) return d.close(); if (openRow(d, e)) return; const b = e.target.closest("button"); if (b) act(b, l, () => { paint(); EX().render(); }, d); }; paint();
  }
  window.MeroMoneyAI = { told, sk, keyOf, guess, learn, agree, ask, find, fine, teach, openAsk, openFind, finding, act, textOf, T, rs, np, bs, month: m => EN_M[m.month - 1] || m.name };
})();
