/* Mero Diary · एउटै ठाउँबाट सबै खोज्ने (MeroKhoj) र साताको कथा (MeroWeek).
   Everything stays on the phone. Pages that are locked or sealed for a later day are never searched or named. */
(function () {
  "use strict";
  const app = () => window.MeroApp, st = () => app().state, DAY = 864e5, ZONE = 207e5;
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), ymd = (t = Date.now()) => { const x = new Date((typeof t === "number" ? t : +t || Date.parse(t)) + ZONE); return Number.isNaN(+x) ? "" : x.toISOString().slice(0, 10); }, add = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10), rs = v => T("रु ", "Rs ") + np(Math.round(+v || 0).toLocaleString("en-IN"));
  const ok = d => /^\d{4}-\d\d-\d\d/.test(d || ""), bs = (d, y) => { if (!ok(d)) return ""; const t = Date.parse(d.slice(0, 10) + "T06:15:00Z"); if (en()) return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(y ? { year: "numeric" } : {}) }); const b = window.KabijwePanchang.bsEstimate(t, 12); return np(b.day) + " " + b.monthName + (y ? " " + np(b.year) : ""); };
  const name = (d, t) => { const x = document.createElement("dialog"); x.id = d; x.className = "sy"; x.setAttribute("data-no-i18n", ""); x.setAttribute("aria-label", t); document.body.append(x); x.addEventListener("click", e => { if (e.target === x || e.target.closest("[data-x]")) x.close(); }); return x; };

  /* ── search ── */
  // the same word is written in more than one way: ि/ी, ु/ू, श/ष/स, ब/व, nukta, चन्द्रबिन्दु; and digits in both scripts
  const norm = s => String(s ?? "").toLowerCase().normalize("NFC").replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).replace(/ी/g, "ि").replace(/ू/g, "ु").replace(/[शष]/g, "स").replace(/व/g, "ब").replace(/[़ँं\u200c\u200d]/g, "").replace(/(\d),(?=\d)/g, "$1");
  const KIND = [["page", "पाना", "Pages"], ["money", "रुपैयाँ", "Money"], ["task", "काम", "Tasks"], ["place", "ठाउँ", "Places"], ["trip", "यात्रा", "Trips"], ["people", "मान्छे", "People"]];
  function all() {
    const s = st(), o = [], put = (k, title, sub, d, go) => title && o.push({ k, title: String(title), sub: String(sub || ""), d: ok(d) ? d.slice(0, 10) : "", go });
    const each = (l, f) => (Array.isArray(l) ? l : []).forEach(x => { try { if (x) f(x); } catch (e) { console.warn("khoj", e); } });
    const today = ymd(); each(s.entries, e => { if (e.locked || (e.openOn && e.openOn > today)) return; put("page", e.title || T("आजको डायरी", "Diary page"), (e.content || "") + " " + [].concat(e.tags || []).join(" "), e.date, () => app().openPostView(e)); });
    each(s.memories, m => put("page", m.title || T("पुरानो सम्झना", "Old memory"), m.text, m.date, () => app().showPage("album")));
    each(s.expenses, x => put("money", rs(x.amount) + " · " + (x.note || window.MeroMoneyAI?.textOf(x) || window.MeroExpenses?.catName(x.type, x.cat) || ""), [window.MeroExpenses?.catName(x.type, x.cat), x.merchant, x.pay].filter(Boolean).join(" · "), x.date, () => { app().showPage("expenses"); if (x.id) window.MeroExpenses.openSheet(x.type, { edit: x.id }); }));
    each(Array.isArray(s.tasks) ? s.tasks : s.tasks?.items, x => put("task", x.title || x.text, [x.note, (x.subs || []).map(q => q.t).join(", "), x.done ? T("सकियो", "done") : ""].filter(Boolean).join(" · "), x.date || x.due || (x.doneAt ? ymd(+new Date(x.doneAt)) : ""), () => app().showPage("tasks")));
    each(s.reminders, r => put("task", r.title, [r.note, T("रिमाइन्डर", "reminder")].filter(Boolean).join(" · "), r.dueAt ? ymd(Date.parse(r.dueAt)) : "", () => app().showPage("reminders")));
    const pl = new Map(); each(s.locationHistory, p => { if (p.source !== "gps" || !p.timestamp) return; const n = window.MeroRecords?.nameOf(p) || p.label || p.place; if (!n || /^GPS/.test(n)) return; const k = pl.get(n) || { t: 0, days: new Set(), note: new Set() }; k.t = Math.max(k.t, +p.timestamp || Date.parse(p.timestamp) || 0); k.days.add(ymd(p.timestamp)); if (p.note) k.note.add(p.note); if (p.place) k.note.add(p.place); pl.set(n, k); });
    each([...pl], ([n, v]) => { const d = ymd(v.t), a = Date.parse(d) - ZONE; put("place", n, T(`${np(v.days.size)} दिन पुगेको`, `${v.days.size} days`) + " · " + [...v.note].filter(x => x !== n).slice(0, 4).join(" · "), d, () => { app().showPage("records"); window.MeroRecordsTab?.("steps"); window.MeroRecords.setRange(a, a + DAY - 1, bs(d)); }); });
    each(s.trips, t => put("trip", t.name, [...(t.updates || []).map(u => u.text), ...(t.plan || []).map(p => p.text)].filter(Boolean).join(" · "), ymd(t.start), () => { app().showPage("records"); window.MeroRecordsTab?.("trips"); window.MeroTrips.open(t.id); }));
    each([...new Set((s.entries || []).filter(e => e && !e.locked && !(e.openOn && e.openOn > today)).flatMap(e => (String(e.content || "").match(/@([^\s@,.।!?:;]+)/g) || []).map(x => x.slice(1))))], n => { const i = s.peopleInfo?.[n]; put("people", n, i && typeof i === "object" ? Object.values(i).filter(v => typeof v === "string").join(" · ") : "", "", () => app().showPage("people")); });
    return o;
  }
  function find(q, list = all()) {
    const w = norm(q).split(/\s+/).filter(Boolean); if (!w.length) return [];
    return list.map(x => { const a = norm(x.title), b = norm(x.sub + " " + (x.d ? x.d + " " + bs(x.d, 1) : "")); let n = 0; for (const t of w) { const i = a.indexOf(t); if (i >= 0) n += i === 0 || a[i - 1] === " " ? 6 : 4; else if (b.includes(t)) n += 1; else return null; } return { ...x, n }; }).filter(Boolean).sort((a, b) => b.n - a.n || (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  }
  // the piece of a long text around the first match
  function piece(x, q) { const w = norm(q).split(/\s+/).filter(Boolean), l = x.sub.replace(/\s+/g, " ").split(" "), i = Math.max(0, l.findIndex(y => w.some(t => norm(y).includes(t)))), a = Math.max(0, i - 4); return (a ? "… " : "") + l.slice(a, a + 14).map(y => w.some(t => norm(y).includes(t)) ? `<mark>${esc(y)}</mark>` : esc(y)).join(" ") + (l.length > a + 14 ? " …" : ""); }
  let kb, only = "", cache = null, hits = [];
  function results() {
    const q = kb.querySelector("input").value, out = kb.querySelector(".kh-out"); hits = find(q, cache ||= all()); const n = {}; hits.forEach(h => { n[h.k] = (n[h.k] || 0) + 1; }); if (only && !n[only]) only = "";
    const show = only ? hits.filter(h => h.k === only) : hits, few = show.slice(0, 40);
    out.innerHTML = !q.trim() ? `<p class="sy-hint">${T("पाना, खर्च, काम, ठाउँ, यात्रा र मान्छे सबै यहीँबाट भेटिन्छ। जस्तै: चिया, दसैँ, ५००", "Pages, money, tasks, places, trips and people, all from here. Try: tea, Dashain, 500")}</p>`
      : !hits.length ? `<p class="sy-none">${T("केही भेटिएन। छोटो शब्द लेखेर हेर्नुहोस्।", "Nothing found. Try a shorter word.")}</p>`
        : `<div class="kh-kind">${Object.keys(n).length > 1 ? KIND.filter(k => n[k[0]]).map(k => `<button type="button" data-kind="${k[0]}" aria-pressed="${only === k[0]}">${T(k[1], k[2])} ${np(n[k[0]])}</button>`).join("") : ""}</div>${few.map(h => `<button type="button" class="kh-row" data-i="${hits.indexOf(h)}"><small>${T(...KIND.find(k => k[0] === h.k).slice(1))}${h.d ? " · " + bs(h.d, 1) : ""}</small><b>${esc(h.title)}</b>${h.sub ? `<span>${piece(h, q)}</span>` : ""}</button>`).join("")}${show.length > few.length ? `<p class="sy-hint">${T(`अरू ${np(show.length - few.length)} वटा छन्, अझै एक शब्द थप्नुहोस्।`, `${show.length - few.length} more, add another word.`)}</p>` : ""}`;
  }
  function open(q = "") {
    if (!kb) {
      kb = name("khojDlg", T("सबैतिर खोज", "Search everything")); let t; kb.addEventListener("input", () => { clearTimeout(t); t = setTimeout(results, 90); }); kb.addEventListener("submit", e => { e.preventDefault(); results(); kb.querySelector("input").blur(); }); kb.addEventListener("close", () => { cache = null; });
      kb.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.kind) { only = only === b.dataset.kind ? "" : b.dataset.kind; return results(); } if (b.dataset.i) { const h = hits[+b.dataset.i]; kb.close(); h.go(); } });
    }
    only = ""; cache = null; kb.innerHTML = `<form class="kh-in"><input type="search" enterkeyhint="search" autocomplete="off" placeholder="${T("के खोज्ने?", "What to find?")}" aria-label="${T("सबैतिर खोज्नुहोस्", "Search everything")}" value="${esc(q)}"><button type="button" class="kh-x" data-x aria-label="${T("बन्द", "Close")}">×</button></form><div class="kh-out" aria-live="polite"></div>`; kb.showModal(); kb.querySelector("input").focus(); results();
  }

  /* ── the week, Sunday to Saturday ── */
  const start = d => add(d, -new Date(Date.parse(d)).getUTCDay()), sum = l => l.reduce((n, x) => n + (+x.amount || 0), 0), join = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + T(" र ", " and ") + l[l.length - 1];
  const week = a => Array.from({ length: 7 }, (_, i) => add(a, i)).filter(d => d <= ymd());
  function facts(a) {
    const M = window.MeroStory, d = week(a), o = [], s = st(), P = (h, p) => o.push({ h, p }); if (!d.length) return o; const inW = x => d.includes(x), cur = a === start(ymd());
    const go = {}; let km = 0; d.forEach(x => { const g = M.gps(x); km += g.length > 1 ? window.MeroTrips?.metrics?.(g)?.dist || 0 : 0; M.placesOf(g).forEach(n => { go[n] = (go[n] || 0) + 1; }); }); const pl = Object.entries(go).sort((x, y) => y[1] - x[1]).map(x => x[0]);
    if (pl.length) P(T("ठाउँ", "Places"), T(`${join(pl.slice(0, 4))}${pl.length > 4 ? ` र अरू ${np(pl.length - 4)} ठाउँ` : ""} पुगेँ`, `I was at ${join(pl.slice(0, 4))}${pl.length > 4 ? ` and ${pl.length - 4} more` : ""}`) + (km >= 1 ? T(`, करिब ${np(Math.round(km))} कि.मि. हिँडडुल भयो।`, `, about ${Math.round(km)} km in all.`) : T("।", ".")));
    const ds = d.map(x => s.mind?.days?.[x]).filter(Boolean), mc = {}; ds.forEach(m => m.mood && (mc[m.mood] = (mc[m.mood] || 0) + 1)); const mt = Object.entries(mc).sort((x, y) => y[1] - x[1])[0], sl = ds.map(m => +m.sleep).filter(x => x > 0), tr = v => en() ? window.MeroLang?.t(v) || v : v;
    if (mt) P(T("मन", "Mood"), T(`${np(ds.length)} दिनमध्ये ${np(mt[1])} दिन मन ${mt[0]} रह्यो।`, `On ${mt[1]} of ${ds.length} days I felt ${String(tr(mt[0])).toLowerCase()}.`) + (sl.length > 1 ? T(` औसत ${np((sl.reduce((x, y) => x + y) / sl.length).toFixed(1))} घण्टा सुतेँ।`, ` I slept ${(sl.reduce((x, y) => x + y) / sl.length).toFixed(1)} hours on average.`) : ""));
    const w = [...new Set(d.flatMap(x => M.work(x)))]; if (w.length) P(T("काम", "Work"), T(`${np(w.length)} वटा काम सकियो: ${join(w.slice(0, 4).map(x => `“${x}”`))}${w.length > 4 ? " आदि" : ""}।`, `${w.length} finished: ${join(w.slice(0, 4).map(x => `“${x}”`))}${w.length > 4 ? " and more" : ""}.`));
    const hb = {}; d.forEach(x => M.habits(x).done.forEach(h => { hb[h.name] = (hb[h.name] || 0) + 1; })); const H = Object.entries(hb).sort((x, y) => y[1] - x[1]).slice(0, 4); if (H.length) P(T("बानी", "Habits"), T(H.map(([n, c]) => `${n} ${np(c)} दिन`).join(", ") + "।", H.map(([n, c]) => `${n} on ${c} ${c === 1 ? "day" : "days"}`).join(", ") + "."));
    const X = d.flatMap(x => M.money(x, "expense")), I = d.flatMap(x => M.money(x, "income")), was = Array.from({ length: d.length }, (_, i) => add(a, i - 7)).flatMap(x => M.money(x, "expense")); if (X.length) {
      const by = {}; X.forEach(x => { const k = window.MeroExpenses?.catName(x.type, x.cat) || T("अन्य", "Other"); by[k] = (by[k] || 0) + +x.amount; }); const top = Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 2), t = sum(X), df = t - sum(was);
      P(T("रुपैयाँ", "Money"), T(`जम्मा ${rs(t)} खर्च भयो, धेरैजसो ${join(top.map(x => x[0]))}मा।`, `I spent ${rs(t)}, mostly on ${join(top.map(x => x[0]))}.`) + (was.length && Math.abs(df) > t * .05 ? T(` अघिल्लो साता${cur && d.length < 7 ? "को यति नै दिन" : ""}भन्दा ${rs(Math.abs(df))} ${df > 0 ? "बढी" : "कम"}।`, ` That is ${rs(Math.abs(df))} ${df > 0 ? "more" : "less"} than ${cur && d.length < 7 ? "the same days" : ""}${cur && d.length < 7 ? " of " : ""}the week before.`) : "") + (I.length ? T(` ${rs(sum(I))} आम्दानी भयो।`, ` ${rs(sum(I))} came in.`) : ""));
    }
    const today = ymd(), pg = (s.entries || []).filter(e => inW(String(e.date).slice(0, 10)) && !e.tripNote), nm = [...new Set(pg.filter(e => !e.locked && !(e.openOn && e.openOn > today) && e.title).map(e => `“${String(e.title).slice(0, 40)}”`))]; if (pg.length) P(T("लेखन", "Writing"), T(`${np(pg.length)} पाना लेखेँ${nm.length ? ": " + join(nm.slice(0, 3)) : ""}।`, `I wrote ${pg.length} ${pg.length === 1 ? "page" : "pages"}${nm.length ? ": " + join(nm.slice(0, 3)) : ""}.`));
    const gr = [...new Set(ds.flatMap(m => m.grat || []))].slice(0, 3); if (gr.length) P(T("कृतज्ञता", "Gratitude"), join(gr) + T("।", "."));
    return o;
  }
  let wb, at = "", drop = new Set();
  const span = a => bs(a) + " – " + bs(add(a, 6));
  function drawWeek() {
    const l = facts(at), y = wb.scrollTop, now = start(ymd());
    wb.innerHTML = `<div class="sy-head"><b>${T("साताको कथा", "Story of the week")}</b><button type="button" data-x aria-label="${T("बन्द", "Close")}">×</button></div>
      <div class="wk-nav"><button type="button" data-go="-7" aria-label="${T("अघिल्लो साता", "Week before")}">‹</button><span>${span(at)}</span><button type="button" data-go="7" aria-label="${T("पछिल्लो साता", "Next week")}"${at >= now ? " disabled" : ""}>›</button></div>
      ${l.length ? l.map(f => `<button type="button" class="wk-row" data-h="${esc(f.h)}" aria-pressed="${!drop.has(f.h)}"><small>${esc(f.h)}</small><span>${esc(f.p)}</span></button>`).join("") + `<p class="sy-hint">${T("नचाहिने कुरा थिचे कथाबाट हट्छ।", "Tap a line to leave it out.")}</p>` : `<p class="sy-none">${T("यो साताको केही राखिएको छैन।", "Nothing is noted for this week.")}</p>`}
      <div class="sy-act"><button type="button" class="p" data-put${l.some(f => !drop.has(f.h)) ? "" : " disabled"}>${T("पानामा राख्नुहोस्", "Put in a page")}</button></div>`; wb.scrollTop = y;
  }
  function weekOpen(d) {
    if (!wb) { wb = name("weekDlg", T("साताको कथा", "Story of the week")); wb.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const x = b.dataset; if (x.go) { at = add(at, +x.go); drop.clear(); drawWeek(); } else if (x.h) { drop.has(x.h) ? drop.delete(x.h) : drop.add(x.h); drawWeek(); } else if ("put" in x) {
      const t = facts(at).filter(f => !drop.has(f.h)).map(f => f.p).join("\n"), live = document.getElementById("editorDialog").open; wb.close(); if (!live) app().openEditor(); const c = document.getElementById("entryContent"), h = document.getElementById("entryTitle"), had = c.value.trimEnd(); if (!h.value.trim()) h.value = T("साताको कथा · ", "Story of the week · ") + span(at); c.value = (had ? had + "\n\n" : "") + t; window.MeroDayLines?.told?.(t); c.dispatchEvent(new Event("input", { bubbles: true })); } }); }
    at = start(d || due() || ymd()); drop.clear(); drawWeek(); wb.showModal(); wb.scrollTop = 0; const s = st().settings ||= {}; if (s.weekSeen !== at) { s.weekSeen = at; app().persist(); window.MeroDin?.draw?.(); }
  }
  // on Saturday the week that ends, on Sunday the one that has ended; once opened it does not ask again
  function due() { const t = ymd(), w = new Date(Date.parse(t)).getUTCDay(), a = w === 6 ? start(t) : w === 0 ? add(t, -7) : ""; return a && st().settings?.weekSeen !== a && facts(a).length > 1 ? a : ""; }
  const card = () => { const a = due(); return a ? `<button type="button" class="wk-card" data-week data-no-i18n><span><small>${span(a)}</small><b>${T("साताको कथा तयार छ", "Your week is ready")}</b></span><i aria-hidden="true">›</i></button>` : ""; };
  window.MeroKhoj = { open, find }; window.MeroWeek = { open: weekOpen, facts, due, card, start };
})();
