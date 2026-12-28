/* Mero Diary · दिनको कथा: one day of the user's own data (money, work, habits, mood, places, trip, patro) told as a few joined
   sentences, without internet. Any of the last seven days, three styles, another wording on request. Every fact is underlined:
   a tap changes it or takes it out. Nothing is said that is not in the data or answered here by the user; what was not done
   (an exercise that was missed) is only offered as a small button, never written by itself.
   facts(d) → [{ k, p: [text | { v }] }] is also used by the weekly story. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), app = () => window.MeroApp, st = () => app().state, DAY = 864e5, ZONE = 207e5;
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), tr = s => en() ? window.MeroLang?.t(s) || s : s;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), ymd = t => { const x = new Date((typeof (t ?? Date.now()) === "number" ? (t ?? Date.now()) : +new Date((t ?? Date.now()))) + ZONE); return Number.isNaN(+x) ? "" : x.toISOString().slice(0, 10); }, add = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
  const num = v => np(Math.round(+v || 0).toLocaleString("en-IN")), cut = (s, n = 48) => { s = String(s || "").replace(/\s+/g, " ").trim(); return [...s].length > n ? [...s].slice(0, n - 1).join("") + "…" : s; };
  const when = v => { const x = typeof v === "number" ? v : Date.parse(v); return Number.isFinite(x) ? ymd(x) : ""; }, WD = [["आइत", "Sun"], ["सोम", "Mon"], ["मङ्गल", "Tue"], ["बुध", "Wed"], ["बिही", "Thu"], ["शुक्र", "Fri"], ["शनि", "Sat"]], wd = d => T(...WD[new Date(d).getUTCDay()]);
  const MOVE = /व्यायाम|ब्यायाम|कसरत|योग|जिम|दौड|हिँड|हिंड|साइकल|पुस ?अप|byayam|exerci[sc]e|yoga|gym|walk|run|workout|cycl|push.?up/i;

  /* ── what the diary knows about a day ── */
  const money = (d, type) => (window.MeroExpenses?.elsewhere() === false ? [] : st().expenses || []).filter(x => x.date === d && x.type === type && !x.fromDiary).sort((a, b) => b.amount - a.amount), about = x => cut(window.MeroMoneyAI?.told(x) || window.MeroExpenses?.catName(x.type, x.cat) || T("अन्य", "other"), 26);
  function work(d) { const t = st().tasks, it = Array.isArray(t) ? t : t?.items || []; return [...it.filter(x => x.done && when(x.doneAt) === d).map(x => x.title || x.text), ...(st().reminders || []).filter(r => (r.done && when(r.doneAt) === d) || when(r.lastDoneAt) === d).map(r => r.title)].filter(Boolean).map(x => cut(x, 40)); }
  const habits = d => { const H = window.MeroDin?.habits?.() || { list: [], log: {} }, l = H.log[d] || []; return { done: H.list.filter(h => l.includes(h.id)), not: H.list.filter(h => !l.includes(h.id)) }; };
  const gps = d => (st().locationHistory || []).filter(p => p.source === "gps" && Number.isFinite(p.latitude) && p.timestamp && ymd(+p.timestamp) === d).sort((a, b) => a.timestamp - b.timestamp);
  const placesOf = l => { const o = []; for (const p of l) { const n = String(window.MeroRecords?.nameOf?.(p) || p.label || p.place || "").split(",")[0].trim(); if (n && !/^GPS/.test(n) && !o.includes(n)) o.push(n); } return o.map(x => cut(x, 34)); };
  function fests(d) { const n = []; try { (window.MeroPatro.dayInfo(Date.parse(d + "T00:00:00Z")).items || []).forEach(i => n.push(i.name)); } catch {} (st().events || []).filter(e => e.date === d).forEach(e => n.push(e.title)); return [...new Set(n.filter(Boolean))].slice(0, 2).map(tr); }
  const trips = d => (st().trips || []).filter(t => ymd(t.start) <= d && (!t.end || ymd(t.end) >= d));

  // the weather's own small sign before the words
  const ICON = [[/चट्याङ|मेघ/, "⛈️"], [/हिउँ|हिमपात/, "❄️"], [/कुहिरो|हुस्सु/, "🌫️"], [/झरी|सिमसिम|हल्का वर्षा/, "🌦️"], [/वर्षा|पानी/, "🌧️"], [/आंशिक/, "⛅"], [/मुख्यतः? सफा|प्रायः सफा/, "🌤️"], [/बादल|बदली/, "☁️"], [/सफा|घाम/, "☀️"]], icon = c => ICON.find(x => x[0].test(c || ""))?.[1] || "";
  const good = v => v && !/--|लोड|सेवा|स्थान|उपलब्ध|विवरण/.test(v);
  function sky1(d) { const page = (st().entries || []).find(e => e.date === d && good(e.context?.weatherCondition)), now = d === ymd() ? app().editorContext : null, x = page?.context || gps(d).map(p => p.context).filter(c => good(c?.weatherCondition)).pop() || (good(now?.weatherCondition) ? now : null); return x && { icon: icon(x.weatherCondition), text: [good(x.weatherTemp) && x.weatherTemp, tr(x.weatherCondition)].filter(Boolean).join(" ") }; }
  // facts of one sentence: "A, B र C" with every one of them a separate { v }
  const F = v => ({ v: String(v) }), list = (l, max = 4) => { const a = l.slice(0, max), o = []; a.forEach((x, i) => { if (i) o.push(i === a.length - 1 && l.length <= max ? T(" र ", " and ") : ", "); o.push(...(Array.isArray(x) ? x : [F(x)])); }); if (l.length > max) o.push(T(` र अरू ${np(l.length - max)}`, ` and ${l.length - max} more`)); return o; };
  const quote = l => l.map(x => ["“", F(x), "”"]), LV = ["", "धेरै कम", "कम", "ठिकै", "राम्रो", "भरपूर"], ORD = ["", "पहिलो", "दोस्रो", "तेस्रो", "चौथो", "पाँचौँ", "छैटौँ", "सातौँ", "आठौँ", "नवौँ", "दसौँ"];
  // each kind gives several wordings; n picks one of them
  function facts(d, n = 0, full) {   // full: also the sky and how the spending compares, for the diary page itself
    const o = [], add1 = (k, ...ways) => { const w = ways.filter(Boolean); o.push({ k, p: w[(n + o.length) % w.length].flat(3).filter(x => x !== "") }); }, m = st().mind?.days?.[d], E = en();
    const f = fests(d); if (f.length) add1("fest", [T("आज ", "Today was "), list(f), T(" हो।", ".")], [T("पात्रोमा आज ", "The calendar says "), list(f), T(" परेको छ।", " today.")]);
    const wx = sky1(d); if (wx) { const w = (wx.icon + " " + wx.text).trim(); add1("wx", [T("बाहिर ", "Outside it was "), F(w), T(" थियो।", ".")], [T("मौसम ", "The weather was "), F(w), T(" थियो।", ".")], [T("दिनभर आकाश ", "All day the sky said "), F(w), T(" रह्यो।", ".")]); }
    if (m?.sleep != null && m.sleep !== "") add1("sleep", [T("राति ", "I slept "), F(np(m.sleep) + T(" घण्टा", " hours")), T(" सुतेँ।", ".")], [T("निद्रा ", "I got "), F(np(m.sleep) + T(" घण्टा", " hours")), T(" पुग्यो।", " of sleep.")], [F(np(m.sleep) + T(" घण्टा", " hours")), T("को निद्रापछि दिन सुरु भयो।", " of sleep, and the day began.")]);
    const mood = m?.mood; if (mood) { const why = (m?.why || []).map(tr); add1("mood", [T("मन ", "I felt "), F(E ? tr(mood).toLowerCase() : mood), T(" रह्यो", ""), why.length ? [T(", यसमा ", ", because of "), list(why), T("को हात थियो", "")] : "", T("।", ".")], [T("आज भित्रबाट ", "Inside, I felt "), F(E ? tr(mood).toLowerCase() : mood), T(" महसुस भयो", ""), why.length ? [T("। कारण: ", ". Because of "), list(why)] : "", T("।", ".")], [T("दिनभर मनको भाव ", "My mood was "), F(tr(mood)), T(" थियो", ""), why.length ? [T(", कारण ", ", because of "), list(why)] : "", T("।", ".")]); }
    if (m?.energy) add1("energy", [T("शरीरमा ऊर्जा ", "My energy was "), F(E ? ["", "very low", "low", "fair", "good", "high"][m.energy] : LV[m.energy]), T(" थियो।", ".")]);
    for (const t of trips(d).slice(0, 2)) { const k = Math.round((Date.parse(d) - Date.parse(ymd(t.start))) / DAY) + 1, u = (t.updates || []).filter(x => x.day === d && x.text).map(x => cut(x.text, 80)); add1("trip", [T("“", "It was day " + k + " of “"), F(cut(t.name, 40)), T(`” यात्राको ${ORD[k] || np(k) + " औँ"} दिन थियो`, "”"), T("।", ".")]); if (u.length) o.push({ k: "trip", p: [T("बाटोमा टिपेको कुरा: ", "Noted on the way: "), ...list(u, 3), T("।", ".")] }); }
    const g = gps(d), pl = placesOf(g), mt = g.length > 1 && window.MeroTrips?.metrics?.(g), km = mt && mt.dist >= .5 ? np(mt.dist.toFixed(1)) + T(" कि.मि.", " km") : "";
    if (pl.length > 1) add1("place", [T("", "I went to "), list(pl), T(" पुगेँ", ""), km ? [T(", करिब ", ", about "), F(km), T(" हिँडडुल भयो", " in all")] : "", T("।", ".")], [T("आजको बाटो ", "My way today was "), list(pl), T(" हुँदै गयो", ""), km ? [T(", जम्मा करिब ", ", about "), F(km)] : "", T("।", ".")]); else if (pl.length) add1("place", [T("दिन ", "The day was spent at "), F(pl[0]), T("मा बित्यो", ""), km ? [T(", करिब ", ", moving about "), F(km), T(" हिँडडुल पनि भयो", "")] : "", T("।", ".")]); else if (km) add1("place", [T("करिब ", "I moved about "), F(km), T(" हिँडडुल भयो।", ".")]);
    const w = work(d); if (w.length) add1("work", [T("काममा ", "I finished "), list(quote(w), 5), T(" सकेँ।", ".")], [list(quote(w), 5), T(" को काम टुङ्गियो।", " got done.")], [T("हातमा लिएको ", "What I took up, "), list(quote(w), 5), T(" पूरा भयो।", ", is complete.")]);
    const h = habits(d); if (h.done.length) add1("habit", [T("बानीमा ", "I kept "), list(h.done.map(x => cut(x.name, 30)), 5), T(" पूरा गरेँ।", ".")], [T("आफूलाई दिएको वचन पनि राखेँ: ", "I kept my word to myself: "), list(h.done.map(x => cut(x.name, 30)), 5), T("।", ".")], [T("आफ्ना बानी ", "My habits "), list(h.done.map(x => cut(x.name, 30)), 5), T(" पनि छुटाइनँ।", " were not missed.")]);
    const x = money(d, "expense"), i = money(d, "income"), sum = a => a.reduce((s, q) => s + (+q.amount || 0), 0), by = a => { const b = {}; a.forEach(q => { const k = about(q); b[k] = (b[k] || 0) + +q.amount; }); return Object.entries(b).sort((p, q) => q[1] - p[1]).map(([k, v]) => [F(k), E ? " (Rs " : /[ऀ-ॿ]$/.test(k) ? "मा रु " : " मा रु ", F(num(v)), E ? ")" : ""]); };
    if (i.length) add1("earned", [T("जम्मा रु ", "A total of Rs "), F(num(sum(i))), T(" आम्दानी भयो।", " came in.")], [T("आज ", "Today "), list(by(i)), T(" आम्दानी भयो।", " came in.")]);
    if (x.length) { const b = by(x); add1("spent", b.length > 1 ? [T("खर्च जम्मा रु ", "I spent a total of Rs "), F(num(sum(x))), T(" भयो: ", ": "), list(b), T("।", ".")] : [T("आजको जम्मा खर्च: ", "Total spent: "), b[0], T("।", ".")], b.length > 1 && [T("खर्चतिर ", "Money: "), list(b), T(" गरी जम्मा रु ", ", a total of Rs "), F(num(sum(x))), T(" लाग्यो।", ".")]); }
    if (full && x.length) { const c = window.MeroDayLines?.usual?.(d, sum(x)); if (c) o[o.length - 1].p.push(c > 0 ? T(" अरू दिनभन्दा बढी।", " More than usual.") : T(" अरू दिनभन्दा कम।", " Less than usual.")); }
    if (full && mt?.up >= 30) { const q = o.find(r => r.k === "place"); if (q) q.p.push(T(" ", " "), F(np(Math.round(mt.up)) + T(" मिटर", " m")), T(" उकालो चढियो।", " uphill.")); }
    const gr = (m?.grat || []).map(q => cut(q, 60)).filter(Boolean); if (gr.length) add1("thanks", [T("आज कृतज्ञ छु: ", "I am grateful for "), list(gr), T("।", ".")], [T("मनमा राख्न लायक कुरा: ", "Worth keeping in mind: "), list(gr), T("।", ".")]);
    if (full) {   // what the days before say about this one; each rides with its own subject, so leaving that out leaves this out too
      const tell = (k, ...p) => { const q = o.findLast(r => r.k === k); if (q) q.p.push(" ", ...p); }, y = add(d, -1), was = st().mind?.days?.[y]?.mood, all = window.MeroDin?.habits?.() || { log: {} };
      if (mood && was && was !== mood) tell("mood", T("हिजो मन ", "Yesterday it was "), F(E ? tr(was).toLowerCase() : was), T(" थियो।", "."));
      const run = h.done.map(a => { let n = 1; while (n < 400 && (all.log[add(d, -n)] || []).includes(a.id)) n++; return [n, a.name]; }).sort((p, q) => q[0] - p[0])[0]; if (run?.[0] >= 3) tell("habit", F(cut(run[1], 30)), T(" लगातार ", ": "), F(np(run[0]) + T(" दिन", " days")), T(" पुग्यो।", " in a row."));
      if (i.length && x.length && sum(i) > sum(x)) tell("earned", T("खर्च कटाएर रु ", "After spending, Rs "), F(num(sum(i) - sum(x))), T(" हातमा रह्यो।", " is left."));
      if (o.length) { const b = window.KabijwePanchang?.bsEstimate(Date.parse(d + "T06:15:00Z"), 12), mon = E ? "" : b?.monthName || "", w = WD[new Date(d).getUTCDay()][0] + "बार"; const ways = E ? [["It is ", F(new Date(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })), "."]] : [[F(w), "को दिन।"], mon ? [F(mon + " " + np(b.day) + " गते"), ", ", F(w), "।"] : ["आज ", F(w), "।"], ["आज ", F(w), "को पाना।"]]; o.unshift({ k: "open", p: ways[n % ways.length] }); }
    }
    if (full) { const s = window.MeroDayLines?.skyOf?.(d); if (s) o.push({ k: "sky", p: ["आकाशमा चन्द्रमा ", F(s.moon), " राशि, ", F(s.nak), " नक्षत्रमा छ। ", F(s.mine), " राशिलाई: ", F(s.say.replace(/।\s*$/, "")), "।"] }); }
    return o;
  }
  // the chosen subjects of a day as one paragraph for the page being written
  const SUBJ = { mood: "mind", energy: "mind", sleep: "mind", place: "walk" };
  function parts(d, want, style, n) {
    let l = facts(d, n, true).filter(r => r.k === "open" || want.has(SUBJ[r.k] || r.k)); if (!l.some(r => r.k !== "open")) return []; if (style === "short") l = SHORT.map(k => l.find(r => r.k === k)).filter(Boolean);
    return l.map((r, i) => { const k = style === "tale" && i > 1 && LINK[r.k] && LINK[r.k][n % LINK[r.k].length]; return { k: r.k, t: ((k ? T(...k) : "") + text(r.p)).replace(/\s+/g, " ").trim() }; });
  }
  function compose(d, want, style = "tale", n = 0) { const l = parts(d, want, style, n); return style === "points" ? l.filter(r => r.k !== "open").map(r => "• " + r.t).join("\n") : l.map(r => r.t).join(" "); }   // n: another wording
  // the user's own sentences stay in their order, what the day knows goes in between: weather after the first, the sky at the end
  function weave(own, d, want, style = "tale", n = 0) {
    const l = parts(d, want, style, n).filter(r => r.k !== "open"), top = l.filter(r => r.k === "fest" || r.k === "wx"), sky = l.filter(r => r.k === "sky"), rest = l.filter(r => !top.includes(r) && !sky.includes(r)).map(r => r.t), mid = own.slice(1), last = mid.length > 1 ? [mid.pop()] : [];
    const o = [own[0], ...top.map(r => r.t)]; while (mid.length || rest.length) { if (mid.length) o.push(mid.shift()); if (rest.length) o.push(rest.shift()); } return [...o, ...last, ...sky.map(r => r.t)].filter(Boolean).join(" ");
  }

  /* ── the sheet ── */
  let box, S = null;   // { d, n, style, edits: { "k|i|was": now or null }, extra: [], ask, asked }
  const STYLE = [["tale", ["कथा जस्तै", "Story"]], ["short", ["छोटो", "Short"]], ["points", ["बुँदामा", "Points"]]], SHORT = ["fest", "trip", "place", "spent", "earned", "wx", "mood", "work", "thanks", "habit"];
  const LINK = { work: [["त्यसैबीच ", "Meanwhile, "], ["", ""], ["दिनको मुख्य भाग: ", "The main part of the day: "]], spent: [["अनि ", ""], ["", ""]], habit: [["सँगै ", "Also, "], ["", ""]], thanks: [["दिनको अन्त्यमा ", "At the end of the day, "], ["", ""]] };
  const text = p => p.map(x => typeof x === "string" ? x : x.v).join("");
  function rows() {
    let l = facts(S.d, S.n, true).map(r => { const p = []; let gone = false; r.p.forEach(x => { if (typeof x === "string") return p.push(x); const e = S.edits[r.k + "|" + x.v]; if (e === null) { gone = true; return p.push(null); } p.push({ ...x, k: r.k, was: x.v, v: e ?? x.v }); }); return { k: r.k, p: gone ? mend(p) : p }; }).filter(r => r.p.some(x => x && x.v));
    if (S.style === "short") l = SHORT.map(k => l.find(r => r.k === k)).filter(Boolean).slice(0, 5);
    return [...l, ...S.extra.filter(x => S.style !== "short" || x.keep).map((x, i) => ({ k: "x" + x.id, p: x.p.map(y => typeof y === "string" ? y : { ...y, k: "x" + x.id, was: y.v }) }))];
  }
  // a removed fact takes its comma, quotes and amount words with it
  function mend(p) {
    const o = []; for (let i = 0; i < p.length; i++) { if (p[i] !== null) { o.push(p[i]); continue; }
      if (o[o.length - 1] === "“" && p[i + 1] === "”") { o.pop(); i++; } else if (/^ ?मा रु $|^ \(Rs $/.test(p[i + 1] || "") && p[i + 2]?.v) { i += 2; if (p[i + 1] === ")") i++; }
      const nx = p[i + 1], sep = s => s === ", " || s === " र " || s === " and "; if (sep(nx)) { i++; if (nx !== ", " && sep(o[o.length - 1])) o[o.length - 1] = nx; } else if (sep(o[o.length - 1])) { o.pop(); for (let j = o.length - 1; j > 0; j--) if (o[j] === ", ") { o[j] = T(" र ", " and "); break; } } }
    return o;
  }
  function told(html) {
    const f = html ? x => typeof x === "string" ? esc(x) : `<button type="button" class="sy-f" data-k="${esc(x.k)}" data-was="${esc(x.was)}">${esc(x.v)}</button>` : x => typeof x === "string" ? x : x.v, l = rows();
    if (S.style === "points") return l.filter(r => r.k !== "open").map(r => html ? `<li>${r.p.map(f).join("")}</li>` : "• " + r.p.map(f).join("")).join(html ? "" : "\n");
    const s = l.map((r, i) => { const k = S.style === "tale" && i > 1 && LINK[r.k] && LINK[r.k][S.n % LINK[r.k].length]; const lead = k ? T(...k) : ""; return (html ? esc(lead) : lead) + r.p.map(f).join(""); });
    if (S.style === "short") return s.join(" "); const cutAt = s.length > 5 ? Math.ceil(s.length / 2) : s.length, a = s.slice(0, cutAt).join(" "), b = s.slice(cutAt).join(" "); return html ? `<p>${a}</p>${b ? `<p>${b}</p>` : ""}` : a + (b ? "\n" + b : "");
  }
  const missed = d => habits(d).not.find(h => MOVE.test(h.name));
  function questions() {
    const q = [], ex = missed(S.d), today = S.d === ymd(), m = st().mind?.days?.[S.d];
    if (ex && !S.asked.includes("move")) q.push({ id: "move", q: today ? T(`“${ex.name}” आज?`, `“${ex.name}” today?`) : T(`त्यो दिन “${ex.name}” मा चिनो छैन।`, `“${ex.name}” is not ticked that day.`), a: [["did", T("गरेँ", "Did it")], ["miss", T("छुट्यो", "Missed it")]], h: ex });
    if (!m?.mood && !S.asked.includes("mood")) q.push({ id: "mood", q: T("मन कस्तो रह्यो?", "How did you feel?"), a: ["खुसी", "शान्त", "थकित", "चिन्तित", "उदास"].map(x => [x, tr(x)]) });
    if (!S.asked.includes("met")) q.push({ id: "met", q: T("कोसँग भेट भयो?", "Who did you meet?"), write: T("नाम लेख्नुहोस्", "Write a name") });
    if (!S.asked.includes("best")) q.push({ id: "best", q: T("सबैभन्दा सम्झिने कुरा?", "The thing to remember?"), write: T("एउटा कुरा लेख्नुहोस्", "Write one thing") });
    return q;
  }
  function ask() {
    if (S.ask === "why") return `<div class="sy-q"><b>${T("कारण लेख्ने?", "Add a reason?")}</b><div>${[["थकान", "tired"], ["समय भएन", "no time"], ["बिरामी", "unwell"], ["मौसम", "weather"]].map(x => `<button type="button" data-why="${x[0]}">${T(...x)}</button>`).join("")}<button type="button" data-why="">${T("कारण नलेख्ने", "No reason")}</button></div></div>`;
    const q = questions()[0]; if (!q) return ""; return `<div class="sy-q"><b>${esc(q.q)}</b><div>${q.write ? `<form data-id="${q.id}"><input maxlength="80" aria-label="${esc(q.q)}" placeholder="${esc(q.write)}"><button>${T("थप्नुहोस्", "Add")}</button></form>` : q.a.map(a => `<button type="button" data-a="${esc(a[0])}" data-id="${q.id}">${esc(a[1])}</button>`).join("")}<button type="button" class="sy-skip" data-skip="${q.id}">${T("अर्को", "Skip")}</button></div></div>`;
  }
  function draw() {
    const t = ymd(), days = [...Array(7)].map((_, i) => add(t, i - 6)), has = facts(S.d, S.n).length || S.extra.length, body = told(true);
    const y = box.querySelector(".sy-main")?.scrollTop || 0; box.innerHTML = `<div class="sy-head"><b>${T("दिनको कथा", "Story of the day")}</b><button type="button" data-x aria-label="${T("बन्द गर्नुहोस्", "Close")}">×</button></div>
      <div class="sy-days">${days.map(d => `<button type="button" data-d="${d}" aria-pressed="${d === S.d}"><small>${d === t ? T("आज", "Today") : wd(d)}</small><b>${np(en() ? +d.slice(8) : window.KabijwePanchang?.bsEstimate(Date.parse(d + "T06:15:00Z"), 12).day ?? +d.slice(8))}</b><i class="${facts(d).length ? "on" : ""}"></i></button>`).join("")}</div>
      <div class="sy-style" role="group">${STYLE.map(([k, n]) => `<button type="button" data-style="${k}" aria-pressed="${k === S.style}">${T(...n)}</button>`).join("")}</div>
      <div class="sy-main"><div class="sy-text${S.style === "points" ? " pts" : ""}" aria-live="polite">${body ? (S.style === "points" ? `<ul>${body}</ul>` : S.style === "short" ? `<p>${body}</p>` : body) : `<p class="sy-none">${T("यो दिनको खर्च, काम, बानी, मन वा ठाउँ केही राखिएको छैन। तलबाट एउटा कुरा थप्नुहोस्।", "Nothing is noted for this day yet. Add one thing below.")}</p>`}</div>
      ${has ? `<p class="sy-hint">${T("रेखा तानिएको कुरा थिचे फेर्न वा हटाउन मिल्छ।", "Tap an underlined fact to change or remove it.")}</p>` : ""}${ask()}</div><div data-edit></div>
      <div class="sy-act"><button type="button" data-again${has ? "" : " disabled"}>↻ ${T("अर्को तरिकाले", "Another way")}</button><button type="button" class="p" data-put${body ? "" : " disabled"}>${T("पानामा राख्नुहोस्", "Put in the page")}</button></div>`; if (y && S.keep === S.d + S.style) box.querySelector(".sy-main").scrollTop = y; S.keep = S.d + S.style;
  }
  const extra = (id, p, keep) => { S.extra = S.extra.filter(x => x.id !== id); if (p) S.extra.push({ id, p, keep }); };
  function answer(id, v) {
    S.asked.push(id); v = cut(v, 80); if (!v) return;
    if (id === "mood") extra(id, [T("मन ", "I felt "), F(tr(v)), T(" रह्यो।", ".")], 1); if (id === "met") extra(id, [T("आज ", "I met "), F(v), T("सँग भेट भयो।", ".")], 1); if (id === "best") extra(id, [T("सम्झिने कुरा: ", "To remember: "), F(v.replace(/[।.]+$/, "")), T("।", ".")], 1);
  }
  function click(e) {
    if (e.target === box) return box.close(); const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if ("x" in d) return box.close(); if (d.d) { S = fresh(d.d, S.style); return draw(); } if (d.style) { S.style = d.style; (st().settings.dayLines ||= {}).style = d.style; app().persist(); return draw(); }   // (the page then writes itself in the same way)
    if ("again" in d) { S.n++; return draw(); }
    if ("was" in d) return edit(b); if (d.skip) { S.asked.push(d.skip); return draw(); }
    if (d.id === "move") {
      const h = missed(S.d); S.asked.push("move"); if (d.a === "did") { const H = st().habits; (H.log[S.d] ||= []).push(h.id); app().persist(); window.MeroDin.draw(); } else { S.ask = "why"; S.miss = h.name; } return draw();
    }
    if ("why" in d) { S.ask = ""; extra("move", d.why ? [T("आज ", "I missed "), F(cut(S.miss, 30)), T(" छुट्यो, कारण ", " today: "), F(T(d.why, { "थकान": "tired", "समय भएन": "no time", "बिरामी": "unwell", "मौसम": "weather" }[d.why])), T("।", ".")] : [T("आज ", "I missed "), F(cut(S.miss, 30)), T(" छुट्यो।", " today.")]); return draw(); }
    if (d.id) { answer(d.id, d.a); return draw(); } if ("put" in d) put();
  }
  function edit(b) {
    const { k, was } = b.dataset, at = $("[data-edit]", box); box.querySelectorAll(".sy-f.on").forEach(x => x.classList.remove("on")); b.classList.add("on");
    at.innerHTML = `<form class="sy-edit"><input maxlength="90" value="${esc(b.textContent)}" aria-label="${T("फेर्नुहोस्", "Change")}"><button>${T("फेर्नुहोस्", "Change")}</button><button type="button" class="del" data-del>${T("हटाउनुहोस्", "Remove")}</button></form>`; const f = $("form", at), x = k[0] === "x" && S.extra.find(e => "x" + e.id === k);
    f.onsubmit = e => { e.preventDefault(); e.stopPropagation(); const v = $("input", f).value.trim(); if (!v) return gone(); if (x) x.p = x.p.map(q => q.v === was ? F(v) : q); else S.edits[k + "|" + was] = v; draw(); };
    const gone = () => { if (x) S.extra = S.extra.filter(e => e !== x); else S.edits[k + "|" + was] = null; draw(); }; $("[data-del]", at).onclick = e => { e.stopPropagation(); gone(); }; $("input", f).focus();
  }
  // into the page being written, or a new one of that day
  function put() {
    const t = told(false), d = S.d, dlg = $("#editorDialog"), live = dlg.open; box.close(); if (!live) { app().openEditor(); } const c = $("#entryContent"), day = $("#entryDate");
    if (!$("#entryId").value && day.value !== d && (!live || !c.value.trim())) { day.value = d; day.dispatchEvent(new Event("change", { bubbles: true })); }
    const had = c.value.trimEnd(); c.value = (had ? had + "\n\n" : "") + t; window.MeroDayLines?.told?.(t); c.dispatchEvent(new Event("input", { bubbles: true })); c.focus(); c.setSelectionRange(c.value.length, c.value.length); app().toast(T("कथा पानामा राखियो। सुरक्षित गर्न नबिर्सनुहोस्।", "The story is in the page. Remember to save."));
  }
  const fresh = (d, style) => ({ d, n: 0, style: style || st().settings.dayLines?.style || "tale", edits: {}, extra: [], ask: "", asked: [] });
  function open(d) {
    if (!box) { box = document.createElement("dialog"); box.id = "storyDlg"; box.className = "sy sy-fix"; box.setAttribute("data-no-i18n", ""); document.body.append(box); box.addEventListener("click", click); box.addEventListener("submit", e => { const f = e.target.closest("form[data-id]"); if (!f) return; e.preventDefault(); answer(f.dataset.id, $("input", f).value); draw(); }); }
    const t = ymd(), day = d || ($("#editorDialog").open && $("#entryDate").value) || t; S = fresh(day > t || day < add(t, -6) ? t : day); draw(); if (!box.open) box.showModal(); box.scrollTop = 0;
  }
  window.MeroStory = { sky1, icon, open, compose, weave, about, facts, text, missed, work, placesOf, gps, money, habits, ymd, add, MOVE };
})();
