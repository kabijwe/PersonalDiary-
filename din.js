/* Mero Diary · मेरो दिन — काम, रिमाइन्डर र बानी एउटै ठाउँमा।
   रिमाइन्डर = समय भएको काम। Data stays where it was: state.tasks.items, state.tasks.goals, state.reminders,
   state.habits.list / log["YYYY-MM-DD"]. One panel (#din) moves into whichever of the three pages is open. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), app = () => window.MeroApp, st = () => app().state;
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const en = () => localStorage.getItem("mero.lang") === "en", T2 = (n, e) => en() ? e : n, num = s => en() ? String(s) : np(s);   // new words carry both languages
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const uid = () => "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const NPT = 20700000, DAY = 864e5;                       // Nepal time, like the rest of the app
  const ymd = (t = Date.now()) => { const x = new Date((typeof t === "number" ? +t : +new Date(t)) + NPT); return Number.isNaN(+x) ? "" : x.toISOString().slice(0, 10); }, addD = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
  const diff = d => Math.round((Date.parse(d) - Date.parse(ymd())) / DAY), hourNow = () => { const t = new Date(Date.now() + NPT); return t.getUTCHours() + t.getUTCMinutes() / 60; };
  const at = (d, h) => new Date(Date.parse(d) + h * 36e5 - NPT).toISOString(), hourOf = iso => { const t = new Date(Date.parse(iso) + NPT); return t.getUTCHours() + t.getUTCMinutes() / 60; };
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches, buzz = n => { try { navigator.vibrate?.(n); } catch {} };
  const WD = ["आ", "सो", "मं", "बु", "बि", "शु", "श"], CUES = ["बिहान उठेपछि", "चियापछि", "खानापछि", "सुत्नुअघि"];
  const REP = { daily: "हरेक दिन", weekly: "हरेक हप्ता", monthly: "हरेक महिना", yearly: "हरेक वर्ष" };
  const PAGES = { reminders: "now", tasks: "all", habits: "habit" };

  /* ── data ── */
  const T = () => { const s = st(); if (!s.tasks || Array.isArray(s.tasks)) s.tasks = { items: Array.isArray(s.tasks) ? s.tasks : [], goals: [] }; s.tasks.items ||= []; s.tasks.goals ||= []; return s.tasks; };
  // three habits used to be filled in just by opening the page; untouched, they are suggestions, not the user's habits
  const sample = H => !Object.values(H.log || {}).some(l => l?.length) && H.list?.every(h => ["water", "walk", "read"].includes(h.id));
  const H = () => { const h = st().habits; return h?.list && !sample(h) ? (h.log ||= {}, h) : { list: [], log: {} }; };
  const ownH = () => { const s = st(); if (!s.habits?.list || sample(s.habits)) s.habits = { list: [], log: {} }; s.habits.log ||= {}; return s.habits; };
  const save = () => app().persist();
  const snap = () => { const s = st(), was = JSON.stringify([s.tasks, s.habits, s.reminders]); return () => { const [a, b, c] = JSON.parse(was); s.tasks = a; s.habits = b; s.reminders = c || []; save(); app().renderReminders?.(); draw(); }; };
  const remOver = r => r.done || (r.dismissed && !r.repeat);
  function items() {
    const t0 = ymd();
    return T().items.map(x => ({ k: "t", id: x.id, t: x.title, d: x.due || null, h: null, on: !!x.done, at: x.doneAt, raw: x }))
      .concat((st().reminders || []).filter(r => Number.isFinite(Date.parse(r.dueAt))).map(r => {
        const rep = r.repeat && r.repeat !== "none" ? r.repeat : "", today = rep && r.lastDoneAt && ymd(Date.parse(r.lastDoneAt)) === t0;
        return { k: "r", id: r.id, t: r.title || "रिमाइन्डर", d: today ? t0 : ymd(Date.parse(r.dueAt)), h: hourOf(today && r.prevDueAt || r.dueAt), rep, on: !!(remOver(r) || today), at: Date.parse(today ? r.lastDoneAt : r.doneAt) || null, raw: r };
      }));
  }
  const find = key => items().find(x => x.k + x.id === key);
  const isToday = x => x.on ? !!x.at && ymd(x.at) === ymd() : x.d && x.d <= ymd();
  const isMain = x => x.raw.main === ymd(), subs = x => x.raw.subs || [];
  const order = (a, b) => (isMain(b) && !skip[b.k + b.id]) - (isMain(a) && !skip[a.k + a.id]) || (skip[a.k + a.id] || 0) - (skip[b.k + b.id] || 0) || String(a.d || "9").localeCompare(String(b.d || "9")) || (a.h ?? 24) - (b.h ?? 24);
  const hDone = (h, d = ymd()) => !!H().log[d]?.includes(h.id), beads = h => Object.values(H().log).filter(l => l?.includes(h.id)).length;

  function setDone(x, on) {
    if (x.k === "t") { x.raw.done = on; x.raw.doneAt = on ? Date.now() : null; }
    else if (on) { const was = x.raw.dueAt; app().reminderDone(x.id); if (x.rep) x.raw.prevDueAt = was; }
    else if (x.rep) { const r = x.raw; if (r.prevDueAt) r.dueAt = r.prevDueAt; r.lastDoneAt = null; r.fired = Date.parse(r.dueAt) <= Date.now(); }
    else Object.assign(x.raw, { done: false, dismissed: false, doneAt: null, fired: Date.parse(x.raw.dueAt) <= Date.now() });
    if (x.raw.habit) { const L = ownH().log[ymd()] ||= [], i = L.indexOf(x.raw.habit); if (on && i < 0) { L.push(x.raw.habit); clockHabit(x.raw.habit); } else if (!on && i >= 0) L.splice(i, 1); }
    if (on) delete x.raw.moved; save(); app().renderReminders?.();
  }
  // when a habit is usually done: kept by day, and once five days agree roughly it can become a reminder
  function clockHabit(id) { const t = ownH().times ||= {}; (t[ymd()] ||= {})[id] = Math.round(hourNow() * 60) / 60; const ks = Object.keys(t).sort(); while (ks.length > 60) delete t[ks.shift()]; }
  function usual(id) {
    const t = st().habits?.times || {}, l = Object.keys(t).sort().slice(-14).map(d => t[d][id]).filter(Number.isFinite).sort((a, b) => a - b); if (l.length < 5) return null;
    const m = l[l.length >> 1], near = l.filter(x => Math.abs(x - m) <= 1.25).length; return near / l.length >= .6 ? Math.round(m * 4) / 4 % 24 : null;
  }
  function moveTo(x, d) {
    if (d > ymd() && x.d && x.d <= ymd()) x.raw.moved = (x.raw.moved || 0) + 1;   // put off once more
    if (x.k === "t") x.raw.due = d; else Object.assign(x.raw, { dueAt: at(d, x.h), fired: false });
    delete skip[x.k + x.id]; save(); app().renderReminders?.();
  }
  const guess = t => /औषधि|ausadhi|aushadhi|medicine|दबाइ/i.test(t) ? "medicine" : /बिल|bill|भाडा|किस्ता/i.test(t) ? "bill" : /जन्मदिन|birthday|janmadin/i.test(t) ? "birthday" : /भेट|meeting|bhet/i.test(t) ? "meeting" : "work";
  function addItem(p) {
    if (p.h != null) (st().reminders ||= []).push({ id: uid(), title: p.t, dueAt: at(p.d, p.h), repeat: p.rep || "none", category: guess(p.t), note: p.note || "", createdAt: new Date().toISOString(), fired: false, dismissed: false, done: false });
    else T().items.push({ id: uid(), title: p.t, due: p.d || "", done: false, created: Date.now() });
    save(); app().renderReminders?.();
  }

  /* ── one line → title, day, time, repeat (Nepali, romanised Nepali, English) ── */
  const DAYS = [["आइतबार", "aitabar", "aaitabar", "sunday"], ["सोमबार", "sombar", "sombaar", "monday"], ["मङ्गलबार", "मंगलबार", "mangalbar", "tuesday"], ["बुधबार", "budhabar", "budhbar", "wednesday"], ["बिहीबार", "बिहिबार", "bihibar", "thursday"], ["शुक्रबार", "sukrabar", "shukrabar", "friday"], ["शनिबार", "sanibar", "shanibar", "saturday"]];
  function parse(s) {
    let t = " " + s.replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)) + " ", d = null, h = null, rep = "", m;
    const take = re => { const m = t.match(re); if (m) t = t.replace(m[0], " "); return m; };
    if (take(/\s(हरेक दिन|दिनहुँ|सधैँ|सधैं|harek din|dinahu|sadhai|every day|daily)(?=\s)/i)) rep = "daily";
    else if (take(/\s(हरेक हप्ता|harek hapta|every week|weekly)(?=\s)/i)) rep = "weekly";
    else if (take(/\s(हरेक महिना|harek mahina|every month|monthly)(?=\s)/i)) rep = "monthly";
    else if (take(/\s(हरेक वर्ष|हरेक बर्ष|harek barsa|harek barsha|every year|yearly)(?=\s)/i)) rep = "yearly";
    if ((m = take(/\s(\d{1,3})\s*(मिनेट|minute|min|घण्टा|ghanta|hour|hours|hr)\s*(पछि|pachhi|pachi|later)(?=\s)/i))) { const x = Date.now() + m[1] * (/^(मि|mi)/i.test(m[2]) ? 6e4 : 36e5); return done(ymd(x), Math.floor(((x + NPT) % DAY) / 6e4) / 60); }
    if (take(/\s(आज|aaja|aja|today)(?=\s)/i)) d = 0; else if (take(/\s(भोलि|bholi|bhole|tomorrow)(?=\s)/i)) d = 1; else if (take(/\s(पर्सि|parsi)(?=\s)/i)) d = 2;
    else if ((m = take(/\s(\d{1,3})\s*(?:दिनपछि|दिन पछि|din\s?pachh?i|days later)(?=\s)/i))) d = +m[1];
    else for (let i = 0; i < 7 && d == null; i++) if ((m = take(new RegExp("\\s((?:हरेक|harek|every)\\s+)?(" + DAYS[i].join("|") + ")(?=\\s)", "i")))) { d = (i - new Date(Date.now() + NPT).getUTCDay() + 7) % 7 || (m[1] ? 0 : 7); if (m[1]) rep = "weekly"; }
    if (d == null && (m = take(/\s(\d{1,2})\s*(?:गते|gate)(?=\s)/i)) && window.MeroPatro?.adToBs) try {      // Nepali date in this month, or the next one
      const P = window.MeroPatro, b = P.adToBs(Date.parse(ymd())); let y = b.year, mo = b.month; if (+m[1] < b.day && ++mo > 12) { mo = 1; y++; }
      d = diff(new Date(P.bsToAd(y, mo, +m[1])).toISOString().slice(0, 10));
    } catch {}
    const p = take(/\s(बिहान|bihana|bihan|morning|दिउँसो|diuso|diuso|afternoon|बेलुका|साँझ|beluka|sanjha|evening|राति|rati|night)(?=\s)/i), pt = p ? (/^(बि|bi|mo)/i.test(p[1]) ? "am" : /^(रा|ra|ni)/i.test(p[1]) ? "n" : /^(दि|di|af)/i.test(p[1]) ? "day" : "pm") : "";
    const half = !!take(/\s(साढे|sadhe)(?=\s)/i);
    m = take(/\s(\d{1,2})(?:[:.](\d\d))?\s*(बजे|baje|am|pm)(?=\s)/i) || take(/\s(\d{1,2}):(\d\d)(?=\s)/) || (p && take(/\s(\d{1,2})(?=\s)/));
    if (m && +m[1] < 25 && !(+m[2] > 59)) { h = +m[1] + (m[2] ? m[2] / 60 : half ? .5 : 0); if (/pm/i.test(m[3] || "") || pt === "pm" || pt === "day" || (pt === "n" && h >= 6 && h < 12)) { if (h < 12) h += 12; } else if (!pt && !m[3]?.match(/m/i) && h >= 1 && h < 6) h += 12; else if ((pt === "n" || /am/i.test(m[3] || "") || pt === "am") && h >= 12) h -= 12; h %= 24; }
    else if (p) h = { am: 8, day: 13, pm: 18, n: 20 }[pt];
    if (d == null && h != null) d = h > hourNow() ? 0 : 1;
    return done(d == null ? null : addD(ymd(), d), h);
    function done(d, h) { return { t: t.replace(/\s+/g, " ").trim() || s.trim(), d, h, rep }; }
  }

  /* ── words ── */
  const clock = h => { const M = Math.round(h * 60), a = Math.floor(M / 60) % 24, b = M % 60; return (a < 4 ? "राति" : a < 12 ? "बिहान" : a < 16 ? "दिउँसो" : a < 20 ? "बेलुका" : "राति") + " " + np((a % 12 || 12) + (b ? ":" + String(b).padStart(2, "0") : "")) + " बजे"; };
  const dayWord = d => { if (!d) return "कुनै दिन"; const n = diff(d); return n < 0 ? np(-n) + " दिन ढिलो" : ["आज", "भोलि", "पर्सि"][n] || np(n) + " दिनपछि"; };
  const late = x => !x.on && x.d && (x.d < ymd() || (x.d === ymd() && x.h != null && x.h < hourNow()));
  const meta = x => [isMain(x) ? T2("★ मुख्य", "★ Main") : "", x.rep && !(x.d < ymd()) ? (x.d === ymd() ? "" : dayWord(x.d) + " · ") + REP[x.rep] : dayWord(x.d), x.h != null ? clock(x.h) : "", subs(x).length ? T2(`चरण ${np(subs(x).filter(s => s.on).length)}/${np(subs(x).length)}`, `steps ${subs(x).filter(s => s.on).length}/${subs(x).length}`) : ""].filter(Boolean).join(" · ");

  /* ── drawing ── */
  let root, tab = "now", hid = null, skip = {}, kind = null, cue = null, ov = {}, pos = null, drop = null, week = false, undo = null, tt, sw = null, moved = false, openDone = false, going = false;
  const row = x => { const k = esc(x.k + x.id); return `<div class="dn-rw"><span class="dn-un l" aria-hidden="true">सकियो ✓</span><span class="dn-un r" aria-hidden="true">भोलि ›</span><div class="dn-it${x.on ? " on" : ""}" data-r="${k}"><button type="button" class="dn-ck" data-c="${k}" aria-pressed="${x.on}" aria-label="सकियो"><i>${x.on ? "✓" : ""}</i></button><button type="button" class="dn-tx" data-e="${k}"><b data-no-i18n>${esc(x.t)}</b><span class="${late(x) ? "lt" : ""}">${meta(x)}</span></button></div></div>`; };
  const hrow = h => `<div class="dn-rw"><div class="dn-it${hDone(h) ? " on" : ""}"><button type="button" class="dn-ck" data-h="${esc(h.id)}" aria-pressed="${hDone(h)}" aria-label="सकियो"><i>${hDone(h) ? "✓" : ""}</i></button><button type="button" class="dn-tx" data-hb="${esc(h.id)}"><b data-no-i18n>${esc(h.name)}</b><span>${h.cue ? esc(h.cue) : "हरेक दिन"}</span></button></div></div>`;
  function sun() {
    const s = app().solarInfo?.();
    return s && s.sunsetMins > s.sunriseMins ? [s.sunriseMins / 60, s.sunsetMins / 60] : [6, 18];
  }
  function arc(f, txt, sub) {
    const svg = $(".dn-arc", root), W = Math.round(svg.clientWidth) || 350, HH = 132, [sr, ss] = sun(), C = window.MeroSunCurve(W, HH, sr, ss);
    svg.setAttribute("viewBox", `0 0 ${W} ${HH}`); $("linearGradient", svg).setAttribute("x2", W);
    $(".dn-p", svg).setAttribute("d", C.path(0, 24)); const hz = $(".dn-hz", svg); hz.setAttribute("x2", W); hz.setAttribute("y1", C.hz); hz.setAttribute("y2", C.hz);
    const a = $(".dn-a", svg), b = $(".dn-b", svg), mid = C.X((sr + ss) / 2); a.textContent = txt; b.textContent = sub; [a, b].forEach(e => e.setAttribute("x", mid)); a.setAttribute("y", C.hz - 24); b.setAttribute("y", C.hz - 8);
    // the sun travels from its real sunrise point to its sunset point, along the same curve as the sun card
    const put = v => { const t = sr + (ss - sr) * v, x = C.X(t), y = C.Y(t); $(".dn-f", svg).setAttribute("d", v > .002 ? C.path(sr, t) : ""); svg.querySelectorAll(".dn-sun,.dn-glow").forEach(e => { e.setAttribute("cx", x); e.setAttribute("cy", y); }); };
    const from = pos ?? f, t0 = performance.now(), up = f > from; pos = f; put(from); svg.classList.toggle("up", up);
    const step = t => { if (pos !== f || !svg.isConnected) return; const k = calm() ? 1 : Math.min(1, Math.max(0, (t - t0) / 700)), e = 1 - (1 - k) ** 3; put(from + (f - from) * e); if (k < 1) requestAnimationFrame(step); };
    if (f !== from) requestAnimationFrame(step);
  }
  function lift() { const n = $(".mobile-nav"), h = n && getComputedStyle(n).position === "fixed" ? n.offsetHeight : 0; [root, $("#dnToast")].forEach(e => e.style.setProperty("--nav", h + "px")); }   // stay above the bottom menu
  function draw() {
    if (!root?.isConnected || !root.closest(".page")?.classList.contains("active")) return;
    root.style.setProperty("--bg", getComputedStyle(document.body).backgroundColor);
    lift();
    const all = items(), td = all.filter(isToday), hs = H().list, n = td.length + hs.length, dn = td.filter(x => x.on).length + hs.filter(h => hDone(h)).length, full = n > 0 && dn === n;
    arc(n ? dn / n : 0, full ? "पूरा भयो" : n ? np(dn) + " / " + np(n) : "नयाँ दिन", full ? "आजको दिन" : n ? "आज सकियो" : "केही थपौँ");
    root.querySelectorAll("[data-t]").forEach(b => b.setAttribute("aria-selected", b.dataset.t === tab));
    $("#dnWeek", root).innerHTML = week ? weekHTML(all) : ""; $(".dn-sunb", root).setAttribute("aria-expanded", week);
    $("#dnMain", root).innerHTML = tab === "now" ? nowHTML(all, td, hs, dn, full) : tab === "all" ? allHTML(all) : habitHTML(hs);
    root.classList.toggle("hab", tab === "habit"); mountRing(); const d = $("#dnDone", root); if (d) d.ontoggle = () => { openDone = d.open; };
  }
  function weekHTML(all) {
    const t = ymd(), L = [...Array(7)].map((_, i) => { const d = addD(t, i - 6); return { d, n: all.filter(x => x.on && x.at && ymd(x.at) === d).length + H().list.filter(h => hDone(h, d)).length }; }), mx = Math.max(1, ...L.map(x => x.n));
    return `<div class="dn-week" aria-label="पछिल्लो ७ दिन">${L.map(x => `<div><span class="s"><i style="bottom:${Math.round(x.n / mx * 100)}%;${x.n ? "" : "opacity:.3"}"></i></span><b>${np(x.n)}</b><small>${x.d === t ? "आज" : WD[new Date(x.d).getUTCDay()]}</small></div>`).join("")}</div><p class="dn-m dn-c">पछिल्लो ७ दिनमा सकिएका कुरा</p>`;
  }
  const t0 = () => ymd();
  const stepsHTML = x => subs(x).length ? `<ul class="dn-steps" data-no-i18n>${subs(x).map((s, i) => `<li><button type="button" data-sub="${esc(x.k + x.id)}" data-i="${i}" aria-pressed="${!!s.on}"><i>${s.on ? "✓" : ""}</i><span>${esc(s.t)}</span></button></li>`).join("")}</ul><div class="dn-bar" role="img" aria-label="${num(subs(x).filter(s => s.on).length)}/${num(subs(x).length)}"><i style="width:${subs(x).filter(s => s.on).length / subs(x).length * 100}%"></i></div>` : "";
  // under the task of the moment: later, or the one main thing of the day
  function moreHTML(x, n) {
    const k = esc(x.k + x.id), c = []; if (x.k === "r" && late(x) && x.d === ymd()) { c.push(["10", T2("१० मिनेटपछि", "In 10 minutes")]); if (hourNow() < 17) c.push(["eve", T2("साँझ ६ बजे", "At 6 this evening")]); else c.push(["morn", T2("भोलि बिहान", "Tomorrow morning")]); }
    const m = !items().some(y => isMain(y)) && n > 1 || isMain(x); if (!c.length && !m) return "";
    return `<div class="dn-ch dn-more" data-no-i18n>${c.map(q => `<button type="button" data-sn="${k}" data-to="${q[0]}">${q[1]}</button>`).join("")}${m ? `<button type="button" data-mn="${k}" aria-pressed="${isMain(x)}">${isMain(x) ? T2("★ आजको मुख्य काम", "★ Main task today") : T2("☆ आजको मुख्य काम बनाउनुहोस्", "☆ Make it today's main task")}</button>` : ""}</div>`;
  }
  function nowHTML(all, td, hs, dn, full) {
    const left = td.filter(x => !x.on).sort(order), f = left[0], hl = hs.filter(h => !hDone(h)), done = [...td.filter(x => x.on).map(row), ...hs.filter(h => hDone(h)).map(hrow)], some = all.filter(x => !x.on && !x.d); let h = "";
    if (f) { const k = esc(f.k + f.id), past = f.d < ymd(); h += `<div class="dn-now" id="dnNow"><span class="${late(f) ? "lt" : "dn-m"}">अब · ${meta(f)}</span><h2 data-no-i18n>${esc(f.t)}</h2>${f.raw.note ? `<p class="dn-m" data-no-i18n>${esc(f.raw.note)}</p>` : ""}${stepsHTML(f)}<div><button type="button" class="p" data-c="${k}">सकियो</button><button type="button" data-z="${k}">${past ? "भोलि" : f.k === "r" && late(f) ? "१ घण्टापछि" : T2("पछि", "Later")}</button></div>${moreHTML(f, left.length)}</div>`; }
    else if (full) h += `<div class="dn-all"><h2>आज यत्ति हो। आराम गर्नुहोस्।</h2><p class="dn-m">${np(dn)} कुरा सकियो</p><button type="button" data-di>आजको डायरीमा राख्नुहोस्</button>${st().mind?.days?.[ymd()] ? "" : `<button type="button" data-mind>आज मन कस्तो छ?</button>`}</div>`;
    else if (!hl.length) h += `<div class="dn-all"><h2>आज के गरौँ?</h2><p class="dn-m">तल एक लाइन लेख्नुहोस्।</p></div>`;
    const put = left.find(x => x.raw.moved >= 3 && x.raw.nudged !== t0()); if (put) { const k = esc(put.k + put.id); h += `<div class="dn-put" data-no-i18n><p><b>${esc(put.t)}</b> ${T2(`${np(put.raw.moved)} पटक सारियो। के गर्ने?`, `was put off ${put.raw.moved} times. What now?`)}</p><div class="dn-ch"><button type="button" data-pn="${k}">${T2("आज यही पहिले", "First thing today")}</button><button type="button" data-ps="${k}">${T2("सानो चरणमा टुक्र्याउनुहोस्", "Split into steps")}</button><button type="button" data-pd="${k}">${T2("हटाउनुहोस्", "Drop it")}</button></div></div>`; }
    if (!f && some.length) h += `<div class="dn-pick"><span>समय भए आज यो गर्ने?<b data-no-i18n>${esc(some[0].t)}</b></span><button type="button" data-today="${esc(some[0].k + some[0].id)}">आज गर्छु</button></div>`;
    h += window.MeroWeek?.card() || "";
    if (left.length > 1) h += `<h3>त्यसपछि</h3>` + left.slice(1).map(row).join("");
    if (hl.length) h += `<h3>आजको बानी</h3>` + hl.map(hrow).join("");
    h += window.MeroRinger?.line() || ""; if (left.length > 1 && hourNow() >= 19) h += `<button type="button" class="dn-link" data-rest>बाँकी सबै भोलि सार्नुहोस्</button>`;
    if (done.length) h += `<details id="dnDone" ${openDone ? "open" : ""}><summary>सकिएका ${np(done.length)}</summary>${done.join("")}</details>`;
    return h;
  }
  function allHTML(all) {
    const t = ymd(), t1 = addD(t, 1), open = all.filter(x => !x.on), by = (n, f) => { const l = open.filter(f).sort(order); return l.length ? `<h3>${n}</h3>` + l.map(row).join("") : ""; };
    const list = by("ढिलो भएको", x => x.d && x.d < t) + by("आज", x => x.d === t) + by("भोलि", x => x.d === t1) + by("त्यसपछि", x => x.d > t1) + by("कुनै दिन", x => !x.d);
    const dn = all.filter(x => x.on).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 30), G = T().goals;
    return (list || `<div class="dn-all"><h2>सबै काम सकियो</h2><p class="dn-m">तल एक लाइन लेख्नुहोस्।</p></div>`) + (list ? `<p class="dn-m dn-tip">दायाँ सारे सकियो, बायाँ सारे भोलि। थिचे बदल्न मिल्छ।</p>` : "") +
      (dn.length ? `<details id="dnDone" ${openDone ? "open" : ""}><summary>सकिएका ${np(dn.length)}</summary>${dn.map(row).join("")}</details>` : "") +
      `<details class="dn-goals" ${goalsOpen ? "open" : ""}><summary>वर्षका लक्ष्य${G.length ? " " + np(G.length) : ""}</summary>${G.map(g => `<div class="dn-goal"><b data-no-i18n>${esc(g.name)}</b><span>${np(g.progress || 0)}%</span><button type="button" data-gdel="${esc(g.id)}" aria-label="हटाउनुहोस्">×</button><input type="range" min="0" max="100" step="5" value="${+g.progress || 0}" data-g="${esc(g.id)}" aria-label="प्रगति"></div>`).join("")}<form id="dnGoal"><input maxlength="80" placeholder="जस्तै: १२ किताब पढ्ने" aria-label="नयाँ लक्ष्य" required><button type="submit">थप्नुहोस्</button></form></details>` +
      (window.MeroRinger?.line() || "") + (open.some(x => x.h != null) && !window.MeroNative ? permHTML() : "");
  }
  let goalsOpen = false;
  function permHTML() {
    const s = "Notification" in window ? Notification.permission : "none";
    return `<div class="dn-perm"><p class="dn-m">${s === "granted" ? "एप खुला वा पृष्ठभूमिमा हुँदा समयमा सूचना आउँछ। फोनले एप पूरै बन्द गरे ढिलो हुन सक्छ।" : s === "denied" ? "सूचना रोकिएको छ — फोनको ब्राउजर सेटिङबाट खोल्नुहोस्।" : s === "none" ? "यो ब्राउजरमा सूचना चल्दैन; एप खुला हुँदा सन्देश देखिन्छ।" : "समयमा सम्झाउन सूचना खोल्नुहोस्।"}</p>${s === "default" ? `<button type="button" data-perm>सूचना खोल्नुहोस्</button>` : ""}</div>`;
  }
  function habitHTML(hs) {
    if (!hs.length) return `<div class="dn-all"><h2>एउटा सानो बानी रोजौँ</h2><p class="dn-m">हरेक दिन एक दाना, १०८ मा माला पूरा।</p><div class="dn-ch c">${["१० मिनेट ध्यान", "३० मिनेट हिँडाइ", "८ गिलास पानी", "५ पाना पढ्ने"].map(x => `<button type="button" data-new="${x}">${x}</button>`).join("")}</div></div>`;
    if (!hs.some(x => x.id === hid)) return ringHTML(hs);
    const h = hs.find(x => x.id === hid), n = beads(h), full = Math.floor(Math.max(0, n - 1) / 108), k = n - full * 108, t = ymd(); let c = "";
    for (let i = 0; i < 108; i++) { const a = (i + .5) / 108 * 2 * Math.PI - Math.PI / 2; c += `<circle cx="${(170 + 148 * Math.cos(a)).toFixed(1)}" cy="${(174 + 148 * Math.sin(a)).toFixed(1)}" r="3.7" class="${i < k ? "f" : ""}${drop === h.id && i === k - 1 ? " nw" : ""}"/>`; }
    const big = drop === h.id && [7, 21, 54, 108].includes(k); drop = null;
    return `<div class="mn-back"><button type="button" data-hback aria-label="पछाडि">‹</button><b data-no-i18n>${esc(h.name)}</b></div>
      <div class="dn-mala${big ? " big" : ""}"><svg viewBox="0 0 340 340" aria-hidden="true">${c}<circle cx="170" cy="17" r="8" ${k === 108 ? 'class="f"' : ""}/></svg><button type="button" data-h="${esc(h.id)}" aria-pressed="${hDone(h)}"><b>${np(n)}</b><span>दाना जम्मा</span><em>${hDone(h) ? "आजको थपियो ✓" : "आजको दाना थप्नुहोस्"}</em></button></div>
      <p class="dn-c">${h.cue ? esc(h.cue) : "हरेक दिन"}</p><p class="dn-m dn-c">${full ? np(full) + " माला पूरा भइसक्यो" : k === 108 ? "१ माला पूरा भयो" : "दिन छुटे पनि माला चुँडिँदैन"}</p>
      <div class="dn-wk">${[...Array(7)].map((_, i) => { const d = addD(t, i - 6); return `<button type="button" data-w="${d}" aria-pressed="${hDone(h, d)}"><span>${i === 6 ? "आज" : WD[new Date(d).getUTCDay()]}</span><i></i></button>`; }).join("")}</div>
      ${usualHTML(h)}
      <button type="button" class="dn-link" data-he="${esc(h.id)}">यो बानी बदल्नुहोस्</button>`;
  }

  // all habits on one ring, one question at a time; a tap on a name keeps it too
  const goal = h => window.MeroRing.goal(h), count = (h, d = ymd()) => window.MeroRing.count(h, d);
  function ringHTML(hs) {
    const dn = hs.filter(h => hDone(h)).length, left = hs.filter(h => !hDone(h)), h = left.find(x => !later.has(x.id + ymd())), many = h && goal(h) > 1, c = h ? count(h) : 0, nm = h && `<bdi>${esc(h.name)}</bdi>`;
    const q = h ? `<p class="mr-ask">${many ? T2(`${nm}: अहिलेसम्म ${np(c)}`, `${nm}: ${c} so far`) : T2(`आज ${nm} भयो?`, `Did you do ${nm} today?`)}</p><div class="mr-ch"><button type="button" class="mr-yes" data-h="${esc(h.id)}">${many ? T2("+ १", "+ 1") : T2("भयो", "Done")}</button><button type="button" data-hlater="${esc(h.id)}">${T2("पछि", "Later")}</button></div>`
      : left.length ? `<p class="mr-ask">${T2(`${np(left.length)} वटा पछिका लागि`, `${left.length} left for later`)}</p><div class="mr-ch"><button type="button" data-hask>${T2("फेरि सोध्नुहोस्", "Ask again")}</button></div>` : `<p class="mr-ask">${T2("आजका सबै भयो", "All done today")}</p><div class="mr-ch"><button type="button" class="mr-yes" data-hmonth>${T2("महिना हेर्ने ›", "See the month ›")}</button></div>`;
    return `<div class="mr-ring" id="dnRing" data-no-i18n role="img" aria-label="${T2(`${np(hs.length)} मध्ये ${np(dn)} बानी भयो`, `${dn} of ${hs.length} habits done`)}"><div class="mr-mid"><b>${num(dn)}/${num(hs.length)}</b><span>${T2("आज", "today")}</span></div></div><div class="mr-foot" data-no-i18n>${q}</div>
      <div class="dn-hl" data-no-i18n>${hs.map(x => { const g = goal(x), k = count(x), on = hDone(x); return `<div><button type="button" class="k" data-h="${esc(x.id)}" aria-pressed="${on}"><i style="--p:${Math.round(k / g * 100)}%">${on ? "✓" : ""}</i><b>${esc(x.name)}</b>${g > 1 ? `<em>${num(k)}/${num(g)}</em>` : ""}</button><button type="button" class="o" data-hb="${esc(x.id)}" aria-label="${esc(x.name)}: ${T2("माला र पात्रो", "mala and calendar")}"><small>${T2(np(beads(x)) + " दाना", beads(x) + " beads")}</small> ›</button></div>`; }).join("")}</div>`;
  }
  let later = new Set(), hring = null, trace = null;
  function mountRing() {
    const box = $("#dnRing", root); if (!box) { hring?.stop(); hring = null; return; } hring?.stop(); const hs = () => H().list, word = $(".mr-mid b", box), sub = $(".mr-mid span", box), rest = [word.textContent, sub.textContent], ask = $(".mr-yes[data-h]", root)?.dataset.h;
    const which = a => Math.min(hs().length - 1, Math.floor(a * hs().length)), tell = (i, k) => { const h = hs()[i], g = goal(h); word.textContent = h.name; word.classList.add("nm"); sub.textContent = g > 1 ? num(k ?? count(h)) + " / " + num(g) : k ?? hDone(h) ? T2("भयो", "done") : ""; }, calmBack = () => { word.textContent = rest[0]; word.classList.remove("nm"); sub.textContent = rest[1]; };
    hring = window.MeroRing.make(box, { parts: () => hs().map(h => count(h) / goal(h)), active: () => trace ? trace.i : hs().findIndex(h => h.id === (lit || ask)),
      tap: a => { const h = hs()[which(a)]; if (h) bead(h.id); },
      turn: a => { const n = hs().length; trace ||= { i: which(a) }; const x = a * n - trace.i, w = x > n / 2 ? x - n : x < -n / 2 ? x + n : x, p = Math.max(0, Math.min(1, w)), g = goal(hs()[trace.i]), k = p > .85 ? g : Math.floor(p * g + .001); if (trace.k != null && k !== trace.k) buzz(k >= g ? 18 : 6); trace.p = p; trace.k = k; hring.hold(trace.i, p); tell(trace.i, k); },
      up: () => { const z = trace; trace = null; if (!z) return; const h = hs()[z.i], g = goal(h); calmBack(); if (g > 1 ? z.k !== count(h) : z.k && !hDone(h)) setCount(h, z.k); }, cancel: () => { trace = null; calmBack(); } });
    if (seen0) { hring.prime(seen0); } seen0 = hs().map(h => count(h) / goal(h));
    if (lit) { const i = hs().findIndex(h => h.id === lit), h = hs()[i]; if (h) { hring.pluck((i + .5) / hs().length, hDone(h) || count(h) ? 560 : -260); tell(i); clearTimeout(lt); lt = setTimeout(() => { if (box.isConnected && !trace) calmBack(); }, 1300); if (hs().every(x => hDone(x)) && hDone(h)) hring.sweep(); } lit = null; }
  }
  let lit = null, lt = 0, seen0 = null;
  function setCount(h, k) {   // counted habits: glasses, times
    const g = goal(h), d = ymd(), u = snap(), O = ownH(), L = O.log[d] ||= [], C = ((O.cnt ||= {})[d] ||= {}), was = L.includes(h.id); k = Math.max(0, Math.min(g, k)); if (g > 1) C[h.id] = k; Object.keys(O.cnt).sort().slice(0, -400).forEach(x => delete O.cnt[x]);
    if (k >= g && !was) { L.push(h.id); clockHabit(h.id); } else if (k < g && was) L.splice(L.indexOf(h.id), 1); save(); lit = h.id; buzz(k >= g ? [12, 40, 22] : 8); draw(); if (k >= g && !was) cheer(h, u);
  }

  function usualHTML(h) { const u = usual(h.id); if (u == null || (st().reminders || []).some(r => r.habit === h.id && !remOver(r))) return ""; const c = en() ? new Date(Math.round(u * 60) * 6e4).toISOString().slice(11, 16) : clock(u); return `<div class="dn-put" data-no-i18n><p>${T2(`प्रायः <b>${c}</b> तिर गर्नुहुन्छ।`, `You usually do this around <b>${c}</b>.`)}</p><div class="dn-ch"><button type="button" data-us="${esc(h.id)}" data-h0="${u}">${T2("हरेक दिन त्यति बेला सम्झाउनुहोस्", "Remind me at that time daily")}</button></div></div>`; }

  /* ── small messages with undo ── */
  function toast(t, u, title) { if (!root) build(); lift(); const e = $("#dnToast"); undo = u || null; e.innerHTML = `<span>${title ? `<b data-no-i18n>${esc(title)}</b> ` : ""}<span>${t}</span></span>${u ? `<button type="button">फिर्ता</button>` : ""}`; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; }, 4200); }
  function finish(x, u) {
    const on = !x.on; setDone(x, on); delete skip[x.k + x.id]; buzz(on ? 18 : 8);
    const n = $("#dnNow", root), lead = on && !calm() && n?.querySelector(`[data-c="${CSS.escape(x.k + x.id)}"]`);
    if (lead) { going = true; n.classList.add("go"); setTimeout(() => { going = false; draw(); }, 280); } else draw();
    if (on) toast(x.rep ? "सकियो, अर्को पटक फेरि सम्झाउनेछु" : "सकियो", u, x.t);
  }
  function bead(id, d = ymd()) {
    const h = H().list.find(x => x.id === id), g = goal(h); if (g > 1 && d === ymd()) return setCount(h, hDone(h) ? 0 : count(h) + 1);
    const L = ownH().log[d] ||= [], i = L.indexOf(id), on = i < 0, u = snap(); on ? L.push(id) : L.splice(i, 1); if (on && d === ymd()) clockHabit(id); save(); if (on) drop = id; if (d === ymd()) lit = id; buzz(on ? [12, 40, 22] : 8); draw(); if (on) cheer(h, u);
  }
  function cheer(h, u) { const k = beads(h) % 108 || 108; toast(k === 108 ? "१०८ दाना! माला पूरा भयो" : [7, 21, 54].includes(k) ? np(k) + " दाना पुग्यो, राम्रो!" : "मालामा १ दाना थपियो", u); }
  function moveRest() { const l = items().filter(x => !x.on && x.d && x.d <= ymd()), u = snap(), t = addD(ymd(), 1); l.forEach(x => moveTo(x, t)); draw(); return { n: l.length, undo: u }; }
  function toDiary() {
    const d = ymd(), L = items().filter(x => x.on && x.at && ymd(x.at) === d).map(x => x.t).concat(H().list.filter(h => hDone(h)).map(h => h.name)); if (!L.length) return toast("आज सकिएको केही छैन।");
    const text = "आज सकिएका काम:\n" + L.map(x => "☑ " + x).join("\n"), s = st(), e = s.entries.find(x => x.date === d && !x.locked && !x.tripNote);
    if (e) { const c = String(e.content || ""), i = c.indexOf("आज सकिएका काम:\n"); e.content = i < 0 ? (c ? c + "\n\n" : "") + text : c.slice(0, i) + text + c.slice(i).replace(/^आज सकिएका काम:(\n☑ [^\n]*)*/, ""); e.updated = Date.now(); }
    else s.entries.push({ id: uid(), title: "आजका काम", date: d, content: text, type: "diary", visibility: "private", tags: "काम", media: [], created: Date.now(), updated: Date.now(), context: {} });
    save(); app().renderAll(); draw(); toast("आजको डायरीमा थपियो।");
  }

  /* ── the edit sheet ── */
  function sheet(html, onSave, onDelete) {
    const b = $("#dnSheet"); b.innerHTML = `<form method="dialog">${html}<div class="dn-act"><button type="button" class="del" data-del>हटाउनुहोस्</button><button type="submit" class="p">सुरक्षित</button></div></form>`;
    $("form", b).onsubmit = e => { e.preventDefault(); const u = snap(); if (onSave(b) === false) return; save(); app().renderReminders?.(); b.close(); draw(); toast("सुरक्षित भयो।", u); };
    $("[data-del]", b).onclick = () => { const u = snap(); onDelete(); save(); app().renderReminders?.(); b.close(); draw(); toast("हटाइयो", u); };
    b.onclick = e => { if (e.target === b) b.close(); }; b.showModal();
  }
  const ringHTML_ = x => { const R = window.MeroRinger; if (!R) return ""; const o = (v, t, on) => `<option value="${v}"${on ? " selected" : ""}>${esc(t)}</option>`, r = x.raw.ring; return `<div class="two" data-no-i18n><label><span>${T2("समय भएपछि", "When due")}</span><select name="ring">${o("", T2("सधैँजस्तै", "As usual"), r == null)}${o("1", T2("अलार्म बज्ने", "Ring"), r === true)}${o("0", T2("सूचना मात्र", "Only tell me"), r === false)}</select></label><label><span>${T2("ध्वनि", "Sound")}</span><select name="tone">${o("", T2("सधैँजस्तै", "As usual"), !x.raw.tone)}${R.tones().map(t => o(t, R.named(t), x.raw.tone === t)).join("")}</select></label></div>`; };
  function edit(x) {
    const hh = x.h == null ? "" : new Date(Math.round(x.h * 60) * 6e4).toISOString().slice(11, 16), live = x.k === "r" && x.rep ? ymd(Date.parse(x.raw.dueAt)) : x.d || "";
    sheet(`<label><span>के गर्ने</span><input name="t" maxlength="120" required data-no-i18n value="${esc(x.t)}"></label><div class="two"><label><span>मिति</span><input type="date" name="d" value="${live}"></label><label><span>समय (सम्झाउन)</span><input type="time" name="h" value="${hh}"></label></div><label><span>दोहोरिने</span><select name="rep"><option value="none">एक पटक</option>${Object.entries(REP).map(([k, v]) => `<option value="${k}" ${x.rep === k ? "selected" : ""}>${v}</option>`).join("")}</select></label><label data-no-i18n><span>${T2("साना चरण, हरफपिच्छे एउटा", "Small steps, one a line")}</span><textarea name="subs" rows="3" maxlength="600" placeholder="${T2("जस्तै: सामान निकाल्ने", "e.g. take things out")}">${esc(subs(x).map(s => s.t).join("\n"))}</textarea></label><label class="dn-mainck" data-no-i18n><input type="checkbox" name="main"${isMain(x) ? " checked" : ""}><span>${T2("आजको मुख्य काम", "Main task today")}</span></label><label><span>टिप्पणी (चाहिए भने)</span><input name="n" maxlength="200" data-no-i18n value="${esc(x.raw.note || "")}"></label>${ringHTML_(x)}`, b => {
      const v = n => $(`[name=${n}]`, b).value.trim(), t = v("t"), rep = v("rep"), tm = v("h") || (rep !== "none" ? "08:00" : ""), note = v("n"); let d = v("d"); if (!t) return false;
      if (tm) {
        const h = +tm.slice(0, 2) + tm.slice(3) / 60; if (!d) d = h > hourNow() ? ymd() : addD(ymd(), 1); const due = at(d, h);
        if (x.k === "r") Object.assign(x.raw, { title: t, repeat: rep, note }, due === x.raw.dueAt ? {} : { base: undefined, dueAt: due, fired: false, done: false, dismissed: false, lastDoneAt: null });
        else { T().items = T().items.filter(i => i.id !== x.id); st().reminders.push({ id: x.id, title: t, dueAt: due, repeat: rep, category: guess(t), note, createdAt: new Date(x.raw.created || Date.now()).toISOString(), fired: false, dismissed: false, done: false }); }
        askPerm();
      } else if (x.k === "t") Object.assign(x.raw, { title: t, due: d, note });
      else { st().reminders = st().reminders.filter(r => r.id !== x.id); T().items.push({ id: x.id, title: t, due: d, note, done: !!remOver(x.raw), doneAt: x.at, created: Date.now() }); }
      const now = items().find(i => i.id === x.id)?.raw; if (now && tm) { const g = v("ring"), tn = v("tone"); if (g) now.ring = g === "1"; else delete now.ring; if (tn) now.tone = tn; else delete now.tone; } if (now) { const was = subs(x), l = v("subs").split("\n").map(s => s.replace(/^[-•☐☑]\s*/, "").trim()).filter(Boolean).slice(0, 12).map(s => ({ t: s.slice(0, 80), on: !!was.find(w => w.t === s)?.on })); if (l.length) now.subs = l; else delete now.subs; setMain(now, $("[name=main]", b).checked); }
    }, () => { if (x.k === "t") T().items = T().items.filter(i => i.id !== x.id); else st().reminders = st().reminders.filter(r => r.id !== x.id); });
  }
  // only one main task a day
  function setMain(raw, on) { [...T().items, ...(st().reminders || [])].forEach(r => { if (r.main && (on || r === raw)) delete r.main; }); if (on) raw.main = ymd(); }
  function editHabit(id) {
    const h = H().list.find(x => x.id === id); if (!h) return; const cues = h.cue && !CUES.includes(h.cue) ? [h.cue, ...CUES] : CUES;
    sheet(`<label><span>बानी</span><input name="t" maxlength="40" required data-no-i18n value="${esc(h.name)}"></label><label><span>कहिले गर्ने</span><select name="c"><option value="">हरेक दिन</option>${cues.map(c => `<option ${c === h.cue ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label><label data-no-i18n><span>${T2("दिनमा कति पटक", "Times a day")}</span><input name="of" type="number" inputmode="numeric" min="1" max="30" value="${goal(h)}"></label>`, b => { const t = $("[name=t]", b).value.trim(); if (!t) return false; const of = Math.round(+$("[name=of]", b).value) || 1, was = goal(h); h.name = t; if (of !== was || h.of) h.of = Math.max(1, Math.min(30, of)); const s = $("[name=c]", b); h.cue = s.selectedIndex ? cues[s.selectedIndex - 1] : ""; }, () => { ownH().list = ownH().list.filter(x => x.id !== id); hid = null; });
  }
  const askPerm = () => { try { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().then(draw).catch(() => {}); } catch {} };

  /* ── adding ── */
  const plan = s => { const p = parse(s), hab = (kind || (p.rep === "daily" && p.h == null ? "habit" : "task")) === "habit"; if (hab) return { ...p, hab }; if ("d" in ov) p.d = ov.d && addD(ymd(), ov.d === 2 ? 1 : 0); if ("h" in ov) { p.h = ov.h; } if (p.rep && p.h == null) p.h = 8; if (p.h != null && !p.d) p.d = p.h > hourNow() ? ymd() : addD(ymd(), 1); if (!p.d && !("d" in ov) && tab === "now") p.d = ymd(); return p; };
  function see() {
    const q = $("#dnQ", root), s = q.value.trim(), e = $("#dnSee", root), go = $("#dnGo", root); go.textContent = s || !SR ? "+" : ""; go.classList.toggle("mic", !s && !!SR); go.setAttribute("aria-label", s || !SR ? "थप्नुहोस्" : "बोलेर थप्नुहोस्");
    if (!s) {
      kind = null; ov = {}; cue = null; const open = new Set(items().filter(x => !x.on).map(x => x.t)), old = [...new Set(items().filter(x => x.on && !x.rep).sort((a, b) => (b.at || 0) - (a.at || 0)).map(x => x.t))].filter(t => !open.has(t)).slice(0, 4);
      const show = document.activeElement === q && old.length; e.hidden = !show; e.innerHTML = show ? `<p class="dn-m">फेरि थप्ने?</p><div class="dn-ch">${old.map(t => `<button type="button" data-old="${esc(t)}" data-no-i18n>${esc(t)}</button>`).join("")}</div>` : ""; return;
    }
    const p = plan(s), c = (a, on, t) => `<button type="button" data-q="${a}" aria-pressed="${on}">${t}</button>`, w = p.hab ? "हरेक दिन" + (cue ? " · " + cue : "") : [dayWord(p.d), p.rep ? REP[p.rep] : "", p.h != null ? clock(p.h) : ""].filter(Boolean).join(" · ");
    e.hidden = false; e.innerHTML = `<p><b data-no-i18n>${esc(p.t)}</b> <span class="dn-m">${w}</span></p><div class="dn-ch">${p.hab ? CUES.map((x, i) => c("c" + i, x === cue, x)).join("") + c("task", false, "बानी होइन, काम") : c("d1", p.d === ymd(), "आज") + c("d2", p.d === addD(ymd(), 1), "भोलि") + c("h8", p.h === 8, "बिहान ८") + c("h18", p.h === 18, "बेलुका ६") + c("habit", false, "हरेक दिनको बानी")}</div>`;
  }
  function submit() {
    const q = $("#dnQ", root), s = q.value.trim(); if (!s) return SR ? speak() : q.focus(); const u = snap(), p = plan(s);
    if (p.hab) { const h = { id: uid(), name: p.t.slice(0, 40), cue: cue || "" }; ownH().list.push(h); save(); hid = null; tab = "habit"; toast("नयाँ माला सुरु भयो", u); }
    else { addItem(p); if (p.d !== ymd() && tab !== "all") tab = "all"; if (p.h != null) askPerm(); toast(p.h != null ? "समयमा सम्झाउनेछु" : "थपियो", u, p.t); }
    q.value = ""; buzz(12); see(); draw();
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null;
  function speak() {
    if (rec) return rec.stop(); const q = $("#dnQ", root), go = $("#dnGo", root); rec = new SR(); rec.lang = window.MeroLang?.get() === "en" ? "en-US" : "ne-NP"; rec.interimResults = true;
    rec.onresult = e => { q.value = [...e.results].map(r => r[0].transcript).join(""); see(); };
    rec.onerror = e => { if (e.error !== "aborted") toast(e.error === "not-allowed" ? "माइक्रोफोन अनुमति दिनुहोस्।" : "बोलेको बुझ्न सकिएन।"); };
    rec.onend = () => { rec = null; go.classList.remove("on"); }; try { rec.start(); go.classList.add("on"); } catch { rec = null; }
  }

  /* ── touch ── */
  function click(e) {
    if (moved) { moved = false; return; } const b = e.target.closest("button"); if (!b || going) return; const d = b.dataset;
    if (d.c) { const x = find(d.c); if (x) finish(x, snap()); }
    else if (d.z) { const x = find(d.z), u = snap(); if (!x) return; if (x.d < ymd()) { moveTo(x, addD(ymd(), 1)); toast("भोलिमा सारियो", u, x.t); } else if (x.k === "r" && late(x)) { app().reminderSnooze(x.id, 60); toast("१ घण्टापछि सम्झाउनेछु", u); } else { skip[d.z] = Math.max(0, ...Object.values(skip)) + 1; toast("अलि पछि देखाउनेछु"); } buzz(10); draw(); }
    else if (d.e) { const x = find(d.e); if (x) edit(x); }
    else if (d.sub) { const x = find(d.sub), q = subs(x)[d.i]; if (!q) return; q.on = !q.on; save(); buzz(q.on ? 14 : 6); draw(); if (q.on && subs(x).every(s => s.on)) toast(T2("सबै चरण पुग्यो। अब “सकियो” थिच्नुहोस्।", "Every step is done. Now tap done.")); }
    else if (d.mn) { const x = find(d.mn), u = snap(); setMain(x.raw, !isMain(x)); save(); draw(); if (isMain(x)) toast(T2("आजको मुख्य काम", "Main task today"), u, x.t); }
    else if (d.pn) { const x = find(d.pn), u = snap(); if (x.d !== ymd() && x.k === "t") x.raw.due = ymd(); setMain(x.raw, true); x.raw.nudged = ymd(); save(); tab = "now"; draw(); toast(T2("आज यही पहिले", "First thing today"), u, x.t); }
    else if (d.ps) { const x = find(d.ps); x.raw.nudged = ymd(); save(); draw(); edit(x); setTimeout(() => $("#dnSheet [name=subs]")?.focus(), 60); }
    else if (d.pd) { const x = find(d.pd), u = snap(); if (x.k === "t") T().items = T().items.filter(i => i.id !== x.id); else st().reminders = st().reminders.filter(r => r.id !== x.id); save(); app().renderReminders?.(); draw(); toast("हटाइयो", u, x.t); }
    else if (d.sn) { const x = find(d.sn), u = snap(), to = d.to === "10" ? 10 : Math.max(1, Math.round((Date.parse(d.to === "eve" ? at(ymd(), 18) : at(addD(ymd(), 1), 7)) - Date.now()) / 6e4)); app().reminderSnooze(x.id, to); buzz(10); draw(); toast(T2("त्यति बेला फेरि सम्झाउनेछु", "I will remind you again then"), u, x.t); }
    else if (d.us) { const h = H().list.find(x => x.id === d.us), u = snap(), t = +d.h0; addItem({ t: h.name, h: t, d: t > hourNow() && !hDone(h) ? ymd() : addD(ymd(), 1), rep: "daily" }); st().reminders.at(-1).habit = h.id; save(); askPerm(); draw(); toast(T2("हरेक दिन सम्झाउनेछु", "I will remind you every day"), u, h.name); }
    else if (d.h) bead(d.h); else if (d.w) { const h = H().list.find(x => x.id === hid); if (h) bead(h.id, d.w); }
    else if (d.hlater) { later.add(d.hlater + ymd()); buzz(8); draw(); } else if ("hask" in d) { later.clear(); draw(); } else if ("hmonth" in d) window.MeroMind.open("month", "habit"); else if ("hback" in d) { hid = null; draw(); }
    else if (d.hb) { hid = d.hb; tab = "habit"; draw(); } else if (d.he) editHabit(d.he);
    else if (d.new) { const h = { id: uid(), name: d.new, cue: "" }; ownH().list.push(h); save(); hid = null; draw(); toast("नयाँ माला सुरु भयो", () => { ownH().list = ownH().list.filter(x => x.id !== h.id); save(); draw(); }); }
    else if (d.today) { const x = find(d.today), u = snap(); moveTo(x, ymd()); draw(); toast("आजमा राखियो", u, x.t); }
    else if ("week" in d) window.MeroWeek.open(window.MeroWeek.due());
    else if ("rest" in d) { const r = moveRest(); toast("बाँकी काम भोलि सारियो", r.undo); }
    else if ("di" in d) toDiary(); else if ("mind" in d) app().showPage("mind"); else if ("perm" in d) askPerm();
    else if (d.gdel) { const u = snap(); T().goals = T().goals.filter(g => g.id !== d.gdel); save(); goalsOpen = true; draw(); toast("हटाइयो", u); }
  }
  function swipe(main) {
    main.addEventListener("pointerdown", e => { const r = e.target.closest("[data-r]"); moved = false; if (r && e.isPrimary) sw = { r, x: e.clientX, y: e.clientY, dx: 0, w: r.offsetWidth }; });
    main.addEventListener("pointermove", e => {
      if (!sw) return; const dx = e.clientX - sw.x, dy = Math.abs(e.clientY - sw.y); if (!sw.go) { if (dy > 10 && dy > Math.abs(dx)) { sw = null; return; } if (Math.abs(dx) < 12 || dy * 1.4 > Math.abs(dx)) return; sw.go = moved = true; try { main.setPointerCapture(e.pointerId); } catch {} }
      sw.dx = dx; sw.r.style.transform = `translateX(${dx}px)`; const p = sw.r.parentElement, need = Math.min(120, sw.w * .28), ready = Math.abs(dx) > need; p.style.setProperty("--w", Math.abs(dx) + "px"); p.classList.toggle("L", dx > 0); p.classList.toggle("R", dx < 0); if (ready !== !!sw.ready) { sw.ready = ready; p.classList.toggle("ok", ready); if (ready) buzz(8); }
    });
    const end = e => { const s = sw; sw = null; if (!s?.go) return; setTimeout(() => { moved = false; }, 60); s.r.style.transition = "transform .18s"; s.r.style.transform = ""; s.r.parentElement.classList.remove("L", "R", "ok"); if (e.type !== "pointerup" || !s.ready) return; const x = find(s.r.dataset.r), u = snap(); if (!x) return; if (s.dx > 0) finish(x, u); else if (!x.on) { moveTo(x, addD(x.d > ymd() ? x.d : ymd(), 1)); buzz(12); draw(); toast(x.d > ymd() ? "१ दिन पछि सारियो" : "भोलिमा सारियो", u, x.t); } };
    main.addEventListener("pointerup", end); main.addEventListener("pointercancel", end);
  }

  function build() {
    root = document.createElement("div"); root.id = "din";
    root.innerHTML = `<button type="button" class="dn-sunb" aria-expanded="false" aria-label="पछिल्लो ७ दिन हेर्नुहोस्"><svg class="dn-arc" height="132" aria-hidden="true"><defs><linearGradient id="dnFade" x1="0" x2="350" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="currentColor" stop-opacity=".06"/><stop offset=".25" stop-color="currentColor" stop-opacity=".32"/><stop offset=".5" stop-color="currentColor" stop-opacity=".5"/><stop offset=".75" stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity=".06"/></linearGradient></defs><line class="dn-hz" x1="0"/><path class="dn-p" stroke="url(#dnFade)"/><path class="dn-f"/><circle class="dn-glow" r="17"/><circle class="dn-sun" r="8.5"/><text class="dn-a"></text><text class="dn-b"></text></svg></button><div id="dnWeek"></div>
      <div class="dn-tabs" role="tablist"><button type="button" role="tab" data-t="now">आज</button><button type="button" role="tab" data-t="all">सबै काम</button><button type="button" role="tab" data-t="habit">बानी</button></div><div id="dnMain"></div>
      <div class="dn-add"><div id="dnSee" hidden></div><form><input id="dnQ" autocomplete="off" enterkeyhint="done" maxlength="140" aria-label="नयाँ थप्नुहोस्" placeholder="के गर्नु छ? भोलि ८ बजे औषधि…"><button id="dnGo" aria-label="थप्नुहोस्">+</button></form></div>`;
    document.body.insertAdjacentHTML("beforeend", `<div id="dnToast" role="status" hidden></div><dialog id="dnSheet" aria-label="बदल्नुहोस्"></dialog>`);
    $("#dnToast").onclick = e => { if (e.target.closest("button") && undo) { undo(); undo = null; $("#dnToast").hidden = true; } };
    $(".dn-sunb", root).onclick = () => { week = !week; draw(); };
    $(".dn-tabs", root).onclick = e => { const b = e.target.closest("[data-t]"); if (b && (b.dataset.t !== tab || hid)) { tab = b.dataset.t; hid = null; draw(); } };
    const main = $("#dnMain", root), q = $("#dnQ", root); main.addEventListener("click", click); swipe(main);
    main.addEventListener("change", e => { const g = T().goals.find(x => x.id === e.target.dataset?.g); if (g) { g.progress = +e.target.value; save(); e.target.parentElement.querySelector("span").textContent = np(g.progress) + "%"; } });
    main.addEventListener("submit", e => { e.preventDefault(); const v = $("input", e.target).value.trim(); if (!v) return; T().goals.push({ id: uid(), name: v, progress: 0 }); save(); goalsOpen = true; draw(); });
    main.addEventListener("toggle", e => { if (e.target.matches(".dn-goals")) goalsOpen = e.target.open; }, true);
    q.oninput = () => { $("#dnToast").hidden = true; see(); }; q.onfocus = see; q.onblur = () => setTimeout(() => { if (!q.value && document.activeElement !== q) $("#dnSee", root).hidden = true; }, 200);
    $(".dn-add form", root).onsubmit = e => { e.preventDefault(); submit(); };
    $("#dnSee", root).onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.old) q.value = b.dataset.old; const a = b.dataset.q, on = b.getAttribute("aria-pressed") === "true"; if (a === "task" || a === "habit") { kind = a; } else if (a?.[0] === "c") cue = on ? null : CUES[a[1]]; else if (a?.[0] === "d") ov.d = on ? 0 : +a[1]; else if (a?.[0] === "h") ov.h = on ? null : +a.slice(1); q.focus(); see(); };
    see();
  }
  function enter(name) { const p = $("#page-" + name); if (!p) return; if (!root) build(); if (root.parentElement !== p) p.appendChild(root); tab = PAGES[name]; week = false; hid = null; seen0 = null; $("#dnToast").hidden = true; draw(); }
  // answers from the phone notification: "सकियो" or "१० मिनेटपछि", also when it had to open the app
  function answer(id, act) { const r = (st().reminders || []).find(x => x.id === id); if (r && act === "done") { if (!remOver(r) && Date.parse(r.dueAt) <= Date.now()) setDone(find("r" + id), true); } else if (r && act === "snooze") app().reminderSnooze(id, 10); else if (!act) app().showPage("reminders"); draw(); }
  function boot() {
    if (!app() || !window.MeroSunCurve || !window.MeroRing) return setTimeout(boot, 200);
    Object.keys(PAGES).forEach(n => { const p = $("#page-" + n); if (!p) return; let was = p.classList.contains("active"); new MutationObserver(() => { const on = p.classList.contains("active"); if (on && !was) enter(n); else if (!on && was) $("#dnToast").hidden = true; was = on; }).observe(p, { attributes: true, attributeFilter: ["class"] }); if (was) enter(n); });
    setInterval(() => { if (root && !sw && !going && !trace && !hring?.down && !$("#dnSheet").open && document.activeElement?.closest?.("#dnMain") == null) draw(); }, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && root) draw(); }); window.addEventListener("resize", () => root && draw());
    navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.type === "REMINDER_ACTION") answer(e.data.id, e.data.action); });
    const u = new URL(location.href), id = u.searchParams.get("rem"); if (id) { const a = u.searchParams.get("act"); u.searchParams.delete("rem"); u.searchParams.delete("act"); history.replaceState(history.state, "", u); answer(id, a); }
  }
  // for day-ring.js: what is due today (late ones too, and what was finished today), a tick, a habit
  const dueNow = () => items().filter(x => x.on ? ymd(x.at || 0) === ymd() && x.d : x.d && x.d <= ymd()).sort((a, b) => a.on - b.on || (a.h ?? 24) - (b.h ?? 24));
  window.MeroDin = { due: dueNow, answer, tick: k => { const x = find(k); if (x) { setDone(x, !x.on); if (root) draw(); } }, setHabit: (h, k) => { if (!root) build(); setCount(h, k); }, clock, parse, draw, toast, addItem, habits: () => H(), left: () => items().filter(x => !x.on && x.d && x.d <= ymd()).length, moveRest, at, ymd, addD, hourNow };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
