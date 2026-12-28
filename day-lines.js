/* Mero Diary · स्वतः लेख: what happened in the rest of the app today (money, bank messages too, places by GPS, weather, work, habits,
   mood, trip, patro, sky) is written into the page by itself when it is saved, and kept up to date while the day lasts. In the editor
   it takes one line with a switch. Text changed or removed by hand is never touched again.
   Written as a story, a short note or lines (settings.dayLines.style, chosen in the day's story). A story is one paragraph:
   entry.auto = [{ k: "tale", t, ks: subjects, s: style, n }], lines are [{ k, t }] · entry.autoOff = [k] left out · settings.dayLines = { off, style } */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, st = () => app().state, DAY = 864e5, ZONE = 207e5;
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), num = v => np(Math.round(+v || 0).toLocaleString("en-IN")), ymd = t => new Date((t ?? Date.now()) + ZONE).toISOString().slice(0, 10);
  const cut = (s, n = 48) => { s = String(s || "").replace(/\s+/g, " ").trim(); return [...s].length > n ? [...s].slice(0, n - 1).join("") + "…" : s; }, some = (l, n = 4) => l.slice(0, n).join(", ") + (l.length > n ? T(" र अरू " + np(l.length - n), " and " + (l.length - n) + " more") : "");
  const pref = () => (st().settings.dayLines ||= {}), PRIVATE = ["spent", "earned", "mind", "thanks"];
  const LABEL = { spent: ["खर्च", "Spent"], earned: ["आम्दानी", "Earned"], work: ["काम", "Work"], habit: ["बानी", "Habits"], mind: ["मन", "Mood"], thanks: ["कृतज्ञता", "Gratitude"], trip: ["यात्रा", "Trip"], walk: ["ठाउँ", "Places"], wx: ["मौसम", "Weather"], fest: ["पात्रो", "Calendar"], sky: ["आकाश", "Sky"] };

  /* ── the day, one line a subject ── */
  // 1 = clearly more than the usual day of the month before, -1 = clearly less, 0 = neither (or too few days to say)
  function usual(d, total) {
    const from = new Date(Date.parse(d) - 30 * DAY).toISOString().slice(0, 10), days = new Set(); let s = 0; for (const x of st().expenses || []) if (x.type === "expense" && !x.fromDiary && x.date >= from && x.date < d && !["rent", "insurance", "tax"].includes(x.cat)) { days.add(x.date); s += +x.amount || 0; }
    const u = days.size >= 7 ? s / days.size : 0; return !u ? 0 : total > u * 1.5 ? 1 : total < u * .5 ? -1 : 0;
  }
  function money(type) {
    if (window.MeroExpenses?.elsewhere() === false) return "";
    const d = ymd(), all = (st().expenses || []).filter(x => x.type === type && !x.fromDiary), l = all.filter(x => x.date === d); if (!l.length) return ""; const sum = a => a.reduce((s, x) => s + (+x.amount || 0), 0), total = sum(l), by = {};
    l.forEach(x => { const n = cut(window.MeroMoneyAI?.told(x) || window.MeroExpenses?.catName(type, x.cat) || T("अन्य", "Other"), 26); by[n] = (by[n] || 0) + +x.amount; }); const parts = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, v]) => n + " " + num(v));
    // "जम्मा / total" and entry.auto both keep the expense reader from counting this line again
    if (type === "income") return T(`आज जम्मा रु ${num(total)} आम्दानी भयो: ${some(parts)}।`, `Total earned today Rs ${num(total)}: ${some(parts)}.`);
    const u = usual(d, total); return T(`आज जम्मा रु ${num(total)} खर्च भयो: ${some(parts)}।`, `Total spent today Rs ${num(total)}: ${some(parts)}.`) + (u > 0 ? T(" अरू दिनभन्दा बढी।", " More than usual.") : u < 0 ? T(" अरू दिनभन्दा कम।", " Less than usual.") : "");
  }
  function work() {
    const d = ymd(), t = st().tasks, items = Array.isArray(t) ? t : t?.items || [], rem = st().reminders || [], on = v => { const x = typeof v === "number" ? v : Date.parse(v); return Number.isFinite(x) && ymd(x) === d; };
    const done = [...items.filter(x => x.done && on(x.doneAt)).map(x => x.title || x.text), ...rem.filter(r => r.done && on(r.doneAt) || on(r.lastDoneAt)).map(r => r.title)].filter(Boolean).map(x => cut(x)), left = items.filter(x => !x.done && x.due && x.due <= d).length;
    return done.length ? T(`आज सकेको काम: ${some(done, 6)}।${left ? ` ${np(left)} वटा काम बाँकी छ।` : ""}`, `Done today: ${some(done, 6)}.${left ? ` ${left} left.` : ""}`) : "";
  }
  function habit() { const H = window.MeroDin?.habits?.(), l = H?.log?.[ymd()] || [], ok = (H?.list || []).filter(h => l.includes(h.id)); return ok.length ? T(`आज गरेको बानी: ${some(ok.map(h => h.name), 6)}। ${np(H.list.length)} मध्ये ${np(ok.length)} पूरा भयो।`, `Habits kept: ${some(ok.map(h => h.name), 6)} (${ok.length}/${H.list.length}).`) : ""; }
  const tr = s => en() ? window.MeroLang?.t(s) || s : s, LV = ["", "धेरै कम", "कम", "ठिकै", "राम्रो", "भरपूर"], FELT = ["", "धेरै थाकेको", "अलि थाकेको", "ठिकै", "फुर्तिलो", "एकदम फुर्तिलो"];
  function mind() {
    const r = st().mind?.days?.[ymd()]; if (!r) return ""; const slept = r.sleep != null && r.sleep !== "";
    if (en()) { const p = [r.mood && "Mood " + tr(r.mood), r.energy && "energy " + tr(LV[r.energy]), slept && "slept " + r.sleep + " hours"].filter(Boolean); return p.length ? "Today: " + p.join(", ") + (r.why?.length ? " (because of " + r.why.map(tr).join(", ") + ")" : "") + "." : ""; }
    const why = r.why || [], l = [r.mood && `आज मन ${r.mood} थियो।${why.length ? " कारण: " + why.join(", ") + "।" : ""}`, r.energy && `शरीर ${FELT[r.energy]} थियो।`, slept && `राति ${np(r.sleep)} घण्टा सुतेँ।`].filter(Boolean); return l.join(" ");
  }
  function thanks() { const g = (st().mind?.days?.[ymd()]?.grat || []).map(x => cut(x)).filter(Boolean); return g.length ? T("आजको राम्रो कुरा: ", "Grateful for: ") + g.join(", ") + T("।", ".") : ""; }
  function trip() { const t = (st().trips || []).find(x => !x.end); if (!t) return ""; const d = ymd(), n = Math.floor((Date.parse(d) - Date.parse(ymd(t.start))) / DAY) + 1, u = (t.updates || []).filter(x => x.day === d && x.text).map(x => cut(x.text, 70)); return T(`आज “${t.name}”${/यात्रा/.test(t.name) ? "" : " यात्रा"} को दिन ${np(n)}${u.length ? ": " + u.join(", ") : ""}।`, `Day ${n} of the trip “${t.name}”${u.length ? ": " + u.join("; ") : ""}.`); }
  function walk() {
    const d = ymd(), Y = window.MeroStory, l = Y?.gps(d) || [], pl = l.length ? Y.placesOf(l) : [], m = l.length > 1 && window.MeroTrips?.metrics(l), far = m && m.dist >= .5; if (!pl.length && !far) return "";
    return (pl.length ? T(`आज गएको ठाउँ: ${some(pl)}`, `Places today: ${some(pl)}`) + (far ? T(`, करिब ${np(m.dist.toFixed(1))} कि.मि.`, `, about ${m.dist.toFixed(1)} km`) : "") : T(`आज करिब ${np(m.dist.toFixed(1))} कि.मि. हिँडडुल भयो`, `Moved about ${m.dist.toFixed(1)} km today`)) + (m?.up >= 30 ? T(`, ${np(Math.round(m.up))} मिटर उकालो`, `, ${Math.round(m.up)} m uphill`) : "") + T("।", ".");
  }
  function wx() { const x = window.MeroStory?.sky1(ymd()); return x ? (en() ? "Weather: " + (x.icon + " " + x.text).trim() + "." : `आज ${(x.icon + " " + window.MeroStory.was(x.sky)).trim()}${x.temp ? `${x.sky ? "," : ""} तापक्रम ${x.temp} थियो` : ""}।`.replace(/ {2,}/g, " ")) : ""; }
  function fest() { const d = ymd(), n = []; try { (window.MeroPatro.dayInfo(Date.parse(d + "T00:00:00Z")).items || []).forEach(i => n.push(i.name)); } catch {} (st().events || []).filter(e => e.date === d).forEach(e => n.push(e.title)); const l = [...new Set(n.filter(Boolean))].map(tr); return l.length ? T("आज ", "Today: ") + some(l) + T(" परेको छ।", ".") : ""; }
  const skyC = new Map();
  function skyOf(d) { const G = window.MeroGraha, r = G?.myRashi?.(); if (r == null || en()) return null; const k = d + "|" + r; if (skyC.has(k)) return skyC.get(k); let o = null; try { const a = G.analyse(Date.parse(d + "T06:15:00Z"), r), m = a.pos["चन्द्र"], b = [...a.mine.help, ...a.mine.care][0]; o = { moon: window.MeroRashi.RASHI[m.sign], nak: G.nak(m.lon).name, mine: window.MeroRashi.RASHI[r], say: b.text }; } catch {} if (skyC.size > 40) skyC.clear(); skyC.set(k, o); return o; }
  function sky() { const s = skyOf(ymd()); return s ? `आजको राशिफल (${s.mine}): ${s.say.replace(/।\s*$/, "")}। चन्द्रमा ${s.moon} राशिमा छ।` : ""; }
  const MAKE = { spent: () => money("expense"), earned: () => money("income"), work, habit, mind, thanks, trip, walk, wx, fest, sky };
  const today = () => Object.keys(MAKE).map(k => { let t = ""; try { t = MAKE[k](); } catch (e) { console.warn("day-lines", k, e); } return { k, t: t && "• " + t.replace(/\n/g, " ") }; }).filter(x => x.t);

  const STYLES = [["tale", "कथा", "Story"], ["short", "छोटो", "Short"], ["points", "बुँदा", "Points"]], style = () => STYLES.some(s => s[0] === pref().style) ? pref().style : "tale", KEYS = Object.keys(LABEL);
  const tell = (ks, s, n, d = ymd()) => { try { return window.MeroStory?.compose(d, new Set(ks), s, n) || ""; } catch (e) { console.warn("day-lines", e); return ""; } }, isTale = e => e?.auto?.[0]?.k === "tale";

  /* ── in the editor ── */
  let tale = [];                 // stories put in by story.js: the day is already told, so no lines by themselves
  let pick = null, open = null, way = 0;   // chosen lines of the page being written
  let draft = null;              // { d, t, ks, s, n, rows?, raw?, own?, w? }: today's text as it was written into the box, before saving
  // raw: the few words it was made from · own: those words as sentences standing above t · w: raw, when they are woven into t itself
  const box_ = () => $("#entryContent"), full = a => a.own ? a.own + "\n\n" + a.t : a.t, has = () => !!draft && box_().value.includes(draft.t), shared_ = () => $("#entryVisibility").value !== "private";
  function put(v) { const c = box_(); c.value = v; c.dispatchEvent(new Event("input", { bubbles: true })); }
  // a few loose words (not sentences, not a list): they may be made into the text
  const loose = v => { v = v.trim(); return v && v.split(/\s+/).length <= 60 && !/[।!?]|\.(\s|$)|^\s*([-•☐☑#]|[\d०-९]+[.)])/m.test(v) && !open?.auto?.length && !open?.told?.length ? v : null; };
  const live = d => d === ymd() && !hasToday($("#entryId").value), knit = (raw, d, ks, s, n) => { try { return window.MeroStory.weave(window.MeroKinds.sentences(raw), d, new Set(ks), s, n); } catch (e) { console.warn("day-lines", e); return ""; } };
  // writes the day into the page at once, without internet. step 1: the same day in other words. true when there was something to write
  // cat: one of auto-kinds.js (checklist, poem …) in place of the story; null goes back to the story
  function gen(step = 0, cat = has() ? draft.cat : null) {
    const d = $("#entryDate").value, now = d === ymd(), c = box_(), s = style(); if (!d || d > ymd()) return false;
    if (draft && !has()) { if ((draft.cat || null) === (cat || null) && c.value.split("\n").some(r => like(r, draft.t.split("\n")))) { app().toast(T("तपाईंले फेरेको लेख जस्ताको तस्तै राखियो।", "Your edited text was left as it is.")); return true; } if (!draft.blank) tale.push(...telling(draft)); draft = null; }
    const day = now ? today() : [], ks = (now ? day.map(x => x.k) : KEYS).filter(k => !(shared_() && PRIVATE.includes(k))), old = has() ? draft : null; let n = old ? old.n + step : way, t = "", rows = null, blank = false;
    // money named in the words must stay in a line of its own: the money page reads it from there
    const kept = old && c.value.includes(full(old)), raw = old ? (kept ? old.raw || null : null) : loose(c.value), w = raw && !cat && s !== "points" && live(d) && !(window.MeroTripNow?.amount(raw) > 0) ? raw : null, mine = raw && !w ? (cat ? raw : window.MeroKinds.sentences(raw).join(" ")) : null, make = n => w ? knit(w, d, ks, s, n) : tell(ks, s, n, d);
    if (cat) { const K = window.MeroKinds; for (let i = 0; i < 6; i++, n++) { const r = K.make(cat, d, { n, shared: shared_(), ks }); if (!r) { if (old) drop(); app().toast(T("पैसा र मनका कुरा साथीले देख्ने पानामा राखिँदैन।", "Money and mood are not put in a page friends can see.")); return true; } t = r.t; blank = !!r.blank; if (!old || !step || t !== old.t) break; } if (blank) app().toast(T("यसको रेकर्ड छैन, खाली फारम राखियो। आफैँ भर्नुहोस्।", "Nothing recorded for this, so here is an empty form.")); }
    else if (s === "points" && now) { rows = day.filter(x => ks.includes(x.k)); t = rows.map(x => x.t).join("\n"); } else for (let i = 0; i < 6; i++, n++) { t = make(n); if (!old || !step || t !== old.t) break; }
    if (!t) { if (old) drop(); return false; }
    const had = c.value; draft = { d, t, ks, s, n, rows, cat, blank, raw, own: mine, w }; pick = new Set(); put(old ? had.replace(kept ? full(old) : old.t, () => full(draft)) : raw ? full(draft) : (had.trim() ? had.trimEnd() + "\n\n" : "") + t); panel(); show(); return true;
  }
  // lines whose amounts the money page has already: all of a story, of the other kinds only those that name an amount
  const telling = a => a.blank ? [] : a.t.split("\n").filter(l => l && (!a.cat || /रु|Rs|NPR/i.test(l)));
  const back = v => v.includes(full(draft)) ? v.replace(full(draft), () => draft.raw || "") : v.replace(draft.t, () => "");
  function drop() { if (has()) put(back(box_().value).replace(/\n{3,}/g, "\n\n").trim()); draft = null; pick = new Set(); panel(); }
  function show() { const c = box_(), i = c.value.indexOf(draft.t); if (c.scrollHeight > c.clientHeight + 4) c.scrollTop = Math.max(0, c.scrollHeight * i / Math.max(1, c.value.length) - 20); c.closest(".cmp-card")?.scrollIntoView({ block: "nearest" }); }
  // the same line, touched by hand: its amounts are already in the money page
  const words = s => new Set(String(s).split(/[\s,।:“”•]+/).filter(Boolean)), like = (r, l) => { const a = words(r); return a.size > 3 && l.some(x => { const b = words(x); let k = 0; a.forEach(w => b.has(w) && k++); return k >= Math.max(a.size, b.size) / 2; }); };
  const own = e => { const s = new Set([...(e.auto || []).map(a => a.t), ...(e.told || [])]), w = e.auto?.[0]?.w; return s.size ? (w ? w + "\n" : "") + String(e.content || "").split("\n").filter(l => !s.has(l)).join("\n") : String(e.content || ""); };
  const hasToday = id => (st().entries || []).some(e => e.id !== id && (e.auto?.length || e.told?.length || e.autoOff?.length) && e.date === ymd());
  function panel() {
    let box = $("#dayLines"); if (!box) { const card = $("#editorDialog .cmp-card"); if (!card) return; box = document.createElement("section"); box.id = "dayLines"; box.setAttribute("data-no-i18n", ""); card.after(box); box.addEventListener("click", click); box_().addEventListener("input", typed); }
    const id = $("#entryId").value; open = (st().entries || []).find(e => e.id === id) || null; const date = $("#entryDate").value, now = date === ymd(); box.hidden = !date || date > ymd() || $("#entryType").value !== "diary"; if (box.hidden) { pick = new Set(); return; }
    const p = pref(), other = hasToday(id), all = today(); if (!pick) pick = new Set(p.off || open || other || !now ? [] : all.map(x => x.k));
    const shared = shared_();
    const v = box_().value, told_ = all.filter(x => !(shared && PRIVATE.includes(x.k))).map(x => T(...LABEL[x.k])).slice(0, 4).join(", "), mode = has() ? "wrote" : edited() ? "mine" : "new", forms = `<button type="button" class="dl-forms" data-forms>${T("अरू रूप", "Other kinds")} ›</button>`; box.className = mode;
    if (mode === "new") {
      const w = loose(v); box.innerHTML = `<button type="button" class="dl-go" data-gen-open>✦ <span>${w ? T("यसैबाट पूरा लेख बनाउनुहोस्", "Make the page from this") : v.trim() ? T("आजका कुरा थपिदिनुहोस्", "Add the day to this") : now ? T("आजको दिन लेखिदिनुहोस्", "Write my day") : T("त्यो दिन लेखिदिनुहोस्", "Write that day")}</span></button><button type="button" class="tn-mic dl-mic" data-speak aria-label="${T("बोलेर लेख्नुहोस्", "Speak")}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button><div class="dl-foot"><small>${esc(v.trim() ? told_ ? T("आजको " + told_ + " मिलाएर", "With today's " + told_.toLowerCase()) : T("तपाईंका शब्दबाट", "From your words") : other && now ? T("आजका कुरा अर्को पानामा छन्", "Today is told in another page") : T("वा माथि २–४ शब्द लेखेर थिच्नुहोस्", "Or write 2–4 words above, then tap"))}</small>${forms}</div>`;
    } else {
      const b = (d, l, on) => `<button type="button" ${d}${on === undefined ? "" : ` aria-pressed="${on}"`}>${l}</button>`, s = !draft.cat && draft.s;
      box.innerHTML = (mode === "wrote" ? `<div class="dl-act" role="group" aria-label="${T("लेख फेर्ने", "Change the text")}">${b("data-again", "↻ " + T("अर्को", "Other"))}${b('data-st="short"', T("छोटो", "Short"), s === "short")}${b('data-st="tale"', T("लामो", "Long"), s === "tale")}${b("data-drop", T("हटाउने", "Remove"))}</div>` : "") + `<div class="dl-foot"><small>${esc(mode === "mine" ? T("तपाईंले फेरेको लेख यस्तै रहन्छ", "Your edited text stays as it is") : open?.auto?.length ? T("दिनभर आफैँ मिल्छ", "Stays up to date all day") : T("मन पर्‍यो भने माथि सुरक्षित", "Like it? Save above"))}</small>${forms}</div>`;
    }
  }
  const edited = () => !!draft && !has() && box_().value.split("\n").some(r => like(r, draft.t.split("\n")));
  const cur_ = () => has() ? draft.cat || draft.s : "", none = () => app().toast(T("यो दिनको केही राखिएको छैन। माथि २–४ शब्द लेखेर थिच्नुहोस्।", "Nothing is kept for this day yet. Write 2–4 words above, then tap."));
  // one of the kinds, from the forms' window: a style of the story, or a shape from auto-kinds.js
  function kind(k) { const again = cur_() === k ? 1 : 0, s = STYLES.some(x => x[0] === k); if (s) { pref().style = k; app().persist(); } if (!gen(again, s ? null : k)) none(); }
  function speak(b) { window.MeroTripNow?.listen(box_, b, () => { if (!$("#editorDialog").open) return; if (!has() && loose(box_().value)) gen(0); else panel(); }); }
  function click(e) {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if ("genOpen" in d || "again" in d) { if (!gen(1)) none(); } else if ("speak" in d) speak(b); else if ("drop" in d) drop(); else if ("forms" in d) window.MeroWriting?.forms(b); else if (d.st) kind(d.st);
  }
  // while typing only what changed is drawn again, so a listening microphone keeps its button
  let look = ""; function typed() { const x = $("#dayLines"); if (!x || x.hidden || !$("#editorDialog").open) return; const v = box_().value, k = [has(), edited(), !!v.trim(), !!loose(v)].join(); if (k === look) return; look = k; if (!$(".dl-mic.on", x)) panel(); }
  const auto = on => { if (on !== undefined) { pref().off = !on; pick = null; app().persist(); panel(); if (has()) pick = new Set(); } return !pref().off; };
  // what saving now would add, for looking at it beforehand
  const preview = () => { const s = style(), l = today().filter(x => (pick || new Set(KEYS)).has(x.k)); return s === "points" ? l.map(x => x.t).join("\n") : tell(l.map(x => x.k), s, way); };
  function told(t) { tale.push(...t.split("\n").filter(Boolean)); pick = new Set(); panel(); }
  // called by app.js when a page is saved → the content with the chosen lines, and the record of them
  function take(content, old) {
    const r = lines(content, old), rows = content.split("\n"), from = [...(old?.told || []), ...tale, ...(draft ? telling(draft) : []), ...(old?.auto || []).map(a => a.t)], mine = new Set([...(r.auto || []).map(a => a.t)]), t = [...new Set([...from.filter(x => rows.includes(x)), ...rows.filter(x => like(x, from))])].filter(x => !mine.has(x) && !mine.has("• " + x)); return { ...r, told: t.length ? t : undefined };
  }
  function lines(content, old) {
    if (draft && $("#entryType").value === "diary") {
      if (draft.cat) return { content, autoOff: old && draft.d === ymd() ? KEYS : undefined };
      const rows = content.split("\n"), t = draft.t, whole = content.includes(t), id = $("#entryId").value;
      if (!whole && draft.rows && draft.d === ymd() && !hasToday(id)) { const auto = draft.rows.filter(a => rows.includes(a.t)); return { content, auto: auto.length ? auto : undefined, autoOff: KEYS.filter(k => !auto.some(a => a.k === k)) }; }   // lines: those left alone stay up to date
      if (!whole || draft.d !== ymd() || $("#entryDate").value !== draft.d || hasToday(id)) return { content, autoOff: draft.d === ymd() && !hasToday(id) ? KEYS : undefined };
      const off = today().map(x => x.k).filter(k => !draft.ks.includes(k)); return { content, auto: draft.rows || [{ k: "tale", t, ks: draft.ks, s: draft.s, n: draft.n, ...(draft.w ? { w: draft.w } : {}) }], autoOff: off.length ? off : undefined };
    }
    if (isTale(old)) { const a = old.auto[0]; return content.split("\n").includes(a.t) ? { content, auto: old.auto, autoOff: old.autoOff } : { content, autoOff: KEYS }; }   // changed by hand: it is the user's now
    if (!pick || $("#entryType").value !== "diary") return { content }; const shared = $("#entryVisibility").value !== "private", now = today().filter(x => pick.has(x.k) && !(shared && PRIVATE.includes(x.k))), rows = content.split("\n");
    const kept = (old?.auto || []).filter(a => rows.includes(a.t)), gone = (old?.auto || []).filter(a => !rows.includes(a.t)).map(a => a.k), add = now.filter(x => !kept.some(a => a.k === x.k)); if (!old && !add.length) return { content };
    if (style() !== "points" && !kept.length && add.length) { const s = style(), ks = add.map(x => x.k), t = tell(ks, s, way); if (t) return { content: (content ? content + "\n\n" : "") + t, auto: [{ k: "tale", t, ks, s, n: way }], autoOff: old ? KEYS.filter(k => !ks.includes(k)) : today().map(x => x.k).filter(k => !ks.includes(k)) }; }
    const auto = [...kept, ...add], off = [...new Set([...(old?.autoOff || []), ...gone, ...(old ? [] : today().filter(x => !add.includes(x)).map(x => x.k))])].filter(k => !auto.some(a => a.k === k));
    return { content: add.length ? (content ? content + (kept.length && content.endsWith(kept[kept.length - 1].t) ? "\n" : "\n\n") : "") + add.map(x => x.t).join("\n") : content, auto: auto.length ? auto : undefined, autoOff: off.length ? off : undefined };
  }

  /* ── while the day lasts ── */
  function refresh() {
    if (!app() || pref().off || $("#editorDialog")?.open) return false; const d = ymd(), page = (st().entries || []).find(e => e.auto?.length && e.date === d && !e.locked && !e.openOn && (e.visibility || "private") === "private" && (e.type || "diary") === "diary"); if (!page) return false;
    if (isTale(page)) {
      const a = page.auto[0], L = String(page.content || "").split("\n"), i = L.indexOf(a.t), no = new Set(page.autoOff || []); let next = page.auto;
      if (i < 0) { page.auto = undefined; page.autoOff = KEYS; next = null; } else { const ks = today().map(x => x.k).filter(k => !no.has(k)), t = a.w ? knit(a.w, d, ks, a.s, a.n || 0) : tell(ks, a.s, a.n || 0); if (!t || t === a.t) return false; L[i] = t; next = [{ ...a, t, ks }]; }
      Object.assign(page, { content: L.join("\n"), auto: next || undefined, updated: Date.now() }); keepNow(); try { app().renderAll(); } catch (e) { console.warn(e); } return true;
    }
    const now = today(), rows = String(page.content || "").split("\n"), off = new Set(page.autoOff || []), auto = []; let changed = false, last = -1;
    for (const a of page.auto) { const i = rows.indexOf(a.t); if (i < 0) { off.add(a.k); changed = true; continue; } const n = now.find(x => x.k === a.k); if (!n) { rows.splice(i, 1); changed = true; continue; } if (n.t !== a.t) { rows[i] = n.t; changed = true; } auto.push(n); last = i; }
    for (const n of now) if (!off.has(n.k) && !auto.some(a => a.k === n.k)) { last = auto.length ? rows.indexOf(auto[auto.length - 1].t) + 1 : rows.length; rows.splice(last, 0, n.t); auto.push(n); changed = true; }
    if (!changed) return false; Object.assign(page, { content: rows.join("\n").trimEnd(), auto, autoOff: [...off], updated: Date.now() }); keepNow(); try { app().renderAll(); } catch (e) { console.warn(e); } return true;
  }
  let keepNow = () => app().persist(), timer = 0; const later = () => { clearTimeout(timer); timer = setTimeout(refresh, 1500); };
  function boot() {
    if (!window.MeroApp) return setTimeout(boot, 100); const A = window.MeroApp, save = A.persist; delete pref().skip; keepNow = save; A.persist = () => { const r = save(); later(); return r; };
    const dlg = $("#editorDialog"), show = dlg.showModal.bind(dlg); dlg.showModal = () => { pick = null; tale = []; draft = null; way = Math.floor(Date.parse(ymd()) / DAY) % 2; show(); try { panel(); if (open?.auto?.length) { const a = open.auto, t = a.map(x => x.t).join("\n"); if (box_().value.includes(t)) { draft = { d: open.date, t, ks: isTale(open) ? a[0].ks : a.map(x => x.k), s: isTale(open) ? a[0].s : "points", n: a[0].n || 0, rows: isTale(open) ? null : a, raw: a[0].w || null, w: a[0].w || null }; panel(); } } } catch (e) { console.warn(e); } }; dlg.addEventListener("close", () => { pick = null; draft = null; later(); });
    for (const id of ["entryDate", "entryType", "entryVisibility"]) $("#" + id)?.addEventListener("change", () => { if (dlg.open) { const was = has(); if (id !== "entryVisibility") pick = null; panel(); if (was) { if ($("#dayLines").hidden) drop(); else gen(0); } else if (draft && shared_()) app().toast(T("साथीले खर्चका कुरा देख्दैनन्। मनका कुरा छन् भने हेर्नुहोस्।", "Friends do not see money. Check the page for mood before sharing it.")); } });
    setInterval(() => document.hidden || refresh(), 6e4); document.addEventListener("visibilitychange", () => document.hidden || later()); setTimeout(refresh, 4000);
  }
  window.MeroDayLines = { today, preview, gen, kind, auto, mine: v => has() ? back(v).trim() : v, take, refresh, own, told, usual, skyOf }; boot();
})();
