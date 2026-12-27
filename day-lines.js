/* Mero Diary · आजको दिनबाट: what happened in the rest of the app today (money, work, habits, mood, trip, patro, sky) as short
   lines under the page being written. They are seen before saving, each can be left out, and while the day lasts the
   first page of the day keeps them up to date. A line changed or removed by hand is never touched again.
   entry.auto = [{ k, t }] lines standing in the page · entry.autoOff = [k] left out · settings.dayLines = { off, skip } */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, st = () => app().state, DAY = 864e5, ZONE = 207e5;
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), num = v => np(Math.round(+v || 0).toLocaleString("en-IN")), ymd = t => new Date((t ?? Date.now()) + ZONE).toISOString().slice(0, 10);
  const cut = (s, n = 48) => { s = String(s || "").replace(/\s+/g, " ").trim(); return [...s].length > n ? [...s].slice(0, n - 1).join("") + "…" : s; }, some = (l, n = 4) => l.slice(0, n).join(", ") + (l.length > n ? T(" र अरू " + np(l.length - n), " and " + (l.length - n) + " more") : "");
  const pref = () => (st().settings.dayLines ||= {}), PRIVATE = ["spent", "earned", "mind", "thanks"];
  const LABEL = { spent: ["खर्च", "Spent"], earned: ["आम्दानी", "Earned"], work: ["काम", "Work"], habit: ["बानी", "Habits"], mind: ["मन", "Mood"], thanks: ["कृतज्ञता", "Gratitude"], trip: ["यात्रा", "Trip"], walk: ["हिँडाइ", "Distance"], fest: ["पात्रो", "Calendar"], sky: ["आकाश", "Sky"] };

  /* ── the day, one line a subject ── */
  function money(type) {
    const d = ymd(), all = (st().expenses || []).filter(x => x.type === type && !x.fromDiary), l = all.filter(x => x.date === d); if (!l.length) return ""; const sum = a => a.reduce((s, x) => s + (+x.amount || 0), 0), total = sum(l), by = {};
    l.forEach(x => { const n = cut(window.MeroMoneyAI?.textOf(x) || window.MeroExpenses?.catName(type, x.cat) || T("अन्य", "Other"), 26); by[n] = (by[n] || 0) + +x.amount; }); const parts = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, v]) => n + " " + num(v));
    // "जम्मा / total" and entry.auto both keep the expense reader from counting this line again
    if (type === "income") return T(`आज जम्मा रु ${num(total)} आम्दानी भयो: ${some(parts)}।`, `Total earned today Rs ${num(total)}: ${some(parts)}.`);
    const from = ymd(Date.now() - 30 * DAY), old = all.filter(x => x.date >= from && x.date < d && !["rent", "insurance", "tax"].includes(x.cat)), days = new Set(old.map(x => x.date)).size, usual = days >= 7 ? sum(old) / days : 0;
    return T(`आज जम्मा रु ${num(total)} खर्च भयो: ${some(parts)}।`, `Total spent today Rs ${num(total)}: ${some(parts)}.`) + (usual && total > usual * 1.5 ? T(" अरू दिनभन्दा बढी।", " More than usual.") : usual && total < usual * .5 ? T(" अरू दिनभन्दा कम।", " Less than usual.") : "");
  }
  function work() {
    const d = ymd(), t = st().tasks, items = Array.isArray(t) ? t : t?.items || [], rem = st().reminders || [], on = v => { const x = typeof v === "number" ? v : Date.parse(v); return Number.isFinite(x) && ymd(x) === d; };
    const done = [...items.filter(x => x.done && on(x.doneAt)).map(x => x.title || x.text), ...rem.filter(r => r.done && on(r.doneAt) || on(r.lastDoneAt)).map(r => r.title)].filter(Boolean).map(x => cut(x)), left = items.filter(x => !x.done && x.due && x.due <= d).length;
    return done.length ? T(`आज सकेका काम: ${some(done, 6)}।${left ? ` ${np(left)} वटा बाँकी रह्यो।` : ""}`, `Done today: ${some(done, 6)}.${left ? ` ${left} left.` : ""}`) : "";
  }
  function habit() { const H = window.MeroDin?.habits?.(), l = H?.log?.[ymd()] || [], ok = (H?.list || []).filter(h => l.includes(h.id)); return ok.length ? T(`पूरा भएका बानी: ${some(ok.map(h => h.name), 6)} (${np(ok.length)}/${np(H.list.length)})।`, `Habits kept: ${some(ok.map(h => h.name), 6)} (${ok.length}/${H.list.length}).`) : ""; }
  const tr = s => en() ? window.MeroLang?.t(s) || s : s, LV = ["", "धेरै कम", "कम", "ठिकै", "राम्रो", "भरपूर"];
  function mind() { const r = st().mind?.days?.[ymd()]; if (!r) return ""; const p = [r.mood && T("मन ", "Mood ") + tr(r.mood), r.energy && T("ऊर्जा ", "energy ") + tr(LV[r.energy]), r.sleep != null && r.sleep !== "" && T("निद्रा " + np(r.sleep) + " घण्टा", "slept " + r.sleep + " hours")].filter(Boolean); return p.length ? T("आज ", "Today: ") + p.join(", ") + (r.why?.length ? T(" (कारण: ", " (because of ") + r.why.map(tr).join(", ") + ")" : "") + T("।", ".") : ""; }
  function thanks() { const g = (st().mind?.days?.[ymd()]?.grat || []).map(x => cut(x)).filter(Boolean); return g.length ? T("आज कृतज्ञ छु: ", "Grateful for: ") + g.join(", ") + T("।", ".") : ""; }
  function trip() { const t = (st().trips || []).find(x => !x.end); if (!t) return ""; const d = ymd(), n = Math.floor((Date.parse(d) - Date.parse(ymd(t.start))) / DAY) + 1, u = (t.updates || []).filter(x => x.day === d && x.text).map(x => cut(x.text, 70)); return T(`“${t.name}” यात्राको ${np(n)} औँ दिन${u.length ? ": " + u.join("; ") : ""}।`, `Day ${n} of the trip “${t.name}”${u.length ? ": " + u.join("; ") : ""}.`); }
  function walk() { const d = ymd(), l = (st().locationHistory || []).filter(p => p.timestamp && ymd(+p.timestamp) === d), m = l.length > 1 && window.MeroTrips?.metrics(l); return m && m.dist >= .5 ? T(`आज करिब ${np(m.dist.toFixed(1))} कि.मि. हिँडडुल भयो${m.up >= 30 ? `, ${np(Math.round(m.up))} मिटर उकालो` : ""}।`, `Moved about ${m.dist.toFixed(1)} km today${m.up >= 30 ? `, ${Math.round(m.up)} m uphill` : ""}.`) : ""; }
  function fest() { const d = ymd(), n = []; try { (window.MeroPatro.dayInfo(Date.parse(d + "T00:00:00Z")).items || []).forEach(i => n.push(i.name)); } catch {} (st().events || []).filter(e => e.date === d).forEach(e => n.push(e.title)); const l = [...new Set(n.filter(Boolean))].map(tr); return l.length ? T("आज ", "Today: ") + some(l) + T("।", ".") : ""; }
  let skyC = { k: "", t: "" };
  function sky() { const G = window.MeroGraha, r = G?.myRashi?.(); if (r == null || en()) return ""; const noon = Date.parse(ymd() + "T06:15:00Z"), k = noon + "|" + r; if (skyC.k === k) return skyC.t; try { const a = G.analyse(noon, r), m = a.pos["चन्द्र"], b = [...a.mine.help, ...a.mine.care][0]; skyC = { k, t: `आकाश: चन्द्रमा ${window.MeroRashi.RASHI[m.sign]} राशि, ${G.nak(m.lon).name} नक्षत्रमा। ${window.MeroRashi.RASHI[r]} राशिलाई: ${b.text}` }; } catch { skyC = { k, t: "" }; } return skyC.t; }
  const MAKE = { spent: () => money("expense"), earned: () => money("income"), work, habit, mind, thanks, trip, walk, fest, sky };
  const today = () => Object.keys(MAKE).map(k => { let t = ""; try { t = MAKE[k](); } catch (e) { console.warn("day-lines", k, e); } return { k, t: t && "• " + t.replace(/\n/g, " ") }; }).filter(x => x.t);

  /* ── first words, taken from the same day ── */
  function starters() {
    const d = ymd(), o = [], x = (st().expenses || []).filter(x => x.type === "expense" && !x.fromDiary && x.date === d).sort((a, b) => b.amount - a.amount)[0], t = st().tasks, items = Array.isArray(t) ? t : t?.items || [], done = items.find(i => i.done && i.doneAt && ymd(i.doneAt) === d), next = items.find(i => !i.done && i.due && i.due > d) || items.find(i => !i.done), m = st().mind?.days?.[d]?.mood;
    if (x) o.push(T(`आज ${cut(window.MeroMoneyAI?.textOf(x) || window.MeroExpenses?.catName("expense", x.cat), 24).replace(/([\u0900-\u097F])$/, "$1\u0001").replace(/([^\u0001])$/, "$1 ").replace("\u0001", "")}मा पैसा लाग्यो, किनभने `, `I spent on ${cut(window.MeroMoneyAI?.textOf(x) || window.MeroExpenses?.catName("expense", x.cat), 24)} today because `)); if (done) o.push(T(`“${cut(done.title, 26)}” सकेपछि मलाई `, `After finishing “${cut(done.title, 26)}” I felt `)); if (m) o.push(T(`आज मन ${m} हुनुको कारण `, `My mood was ${tr(m)} because `));
    if ((st().trips || []).some(x => !x.end)) o.push(T("आज बाटोमा सबैभन्दा मन परेको कुरा ", "The best thing on the way today was "));
    const y = d.slice(4), old = (st().entries || []).filter(e => !e.locked && !(e.openOn && e.openOn > d) && e.date?.slice(4) === y && e.date < d).sort((a, b) => b.date.localeCompare(a.date))[0]; if (old) o.push(T(`${np(+d.slice(0, 4) - +old.date.slice(0, 4))} वर्षअघि आजकै दिन “${cut(old.title, 26)}” लेखेको थिएँ। अहिले `, `${+d.slice(0, 4) - +old.date.slice(0, 4)} year(s) ago today I wrote “${cut(old.title, 26)}”. Now `));
    if (next) o.push(T(`भोलि “${cut(next.title, 26)}” का लागि `, `For “${cut(next.title, 26)}” tomorrow, `)); return [...o, T("आज सम्झिन लायक कुरा ", "Worth remembering today: "), T("आज भेटेको मान्छे ", "Today I met ")].slice(0, 5);
  }

  /* ── in the editor ── */
  let tale = [];                 // stories put in by story.js: the day is already told, so no lines by themselves
  let pick = null, open = null;   // chosen lines of the page being written
  const own = e => { const s = new Set([...(e.auto || []).map(a => a.t), ...(e.told || [])]); return s.size ? String(e.content || "").split("\n").filter(l => !s.has(l)).join("\n") : String(e.content || ""); };
  const hasToday = id => (st().entries || []).some(e => e.id !== id && (e.auto?.length || e.told?.length) && e.date === ymd());
  function panel() {
    let box = $("#dayLines"); if (!box) { const card = $("#editorDialog .cmp-card"); if (!card) return; box = document.createElement("section"); box.id = "dayLines"; box.setAttribute("data-no-i18n", ""); card.after(box); box.addEventListener("click", click); box.addEventListener("change", change); }
    const id = $("#entryId").value; open = (st().entries || []).find(e => e.id === id) || null; box.hidden = $("#entryDate").value !== ymd() || $("#entryType").value !== "diary"; if (box.hidden) { pick = new Set(); return; }
    const p = pref(), skip = new Set(p.skip || []), all = today().filter(x => !open || !(open.content || "").includes(x.t) && !(open.auto || []).some(a => a.k === x.k)), shared = $("#entryVisibility").value !== "private";
    if (!pick) pick = new Set(p.off || open || hasToday(id) ? [] : all.filter(x => !skip.has(x.k)).map(x => x.k));
    const row = x => { const hide = shared && PRIVATE.includes(x.k); return `<label class="dl-row"><input type="checkbox" data-k="${x.k}"${pick.has(x.k) && !hide ? " checked" : ""}${hide ? " disabled" : ""}><span><b>${T(...LABEL[x.k])}</b>${esc(x.t.slice(2))}${hide ? `<small>${T("साथीले देख्ने पानामा यो राखिँदैन", "Left out of a page friends can see")}</small>` : ""}</span></label>`; };
    box.innerHTML = `<div class="dl-head"><b>${T("आजको दिनबाट", "From your day")}</b><label class="dl-sw"><input type="checkbox" data-auto${p.off ? "" : " checked"}><span>${T("आफैँ थप्ने", "Add by itself")}</span></label></div>
      ${all.length ? `<p class="dl-note">${T("चिनो लगाएका कुरा सुरक्षित गर्दा पानाको अन्त्यमा आफैँ लेखिन्छन्।", "Ticked lines are written at the end of the page when you save.")}</p>${all.map(row).join("")}` : `<p class="dl-note">${open?.auto?.length ? T("आजका कुरा यो पानामै छन्, दिनभर आफैँ मिल्दै जान्छन्।", "Today's lines are in this page and stay up to date through the day.") : T("आज खर्च, काम, बानी वा मन राखेपछि यहाँ आफैँ आउँछ।", "What you note today (money, work, habits, mood) will show up here.")}</p>`}
      <button type="button" class="dl-tale" data-tale>${T("यसैबाट दिनको कथा बनाउनुहोस्", "Turn it into a story of the day")}</button>
      <div class="dl-start" aria-label="${T("लेख्न सुरु गर्ने शब्द", "First words")}">${starters().map(s => `<button type="button" data-say="${esc(s)}">${esc(s.trim())}…</button>`).join("")}</div>`;
  }
  function click(e) {
    if (e.target.closest("[data-tale]")) return window.MeroStory?.open(); const b = e.target.closest("[data-say]"); if (!b) return; const c = $("#entryContent"), v = c.value.trimEnd(); c.value = (v ? v + "\n\n" : "") + b.dataset.say; c.dispatchEvent(new Event("input", { bubbles: true })); c.focus(); c.setSelectionRange(c.value.length, c.value.length); b.remove();
  }
  function change(e) {
    const d = e.target.dataset; if ("auto" in d) { pref().off = !e.target.checked; pick = null; if (open || hasToday($("#entryId").value)) pick = new Set(); app().persist(); panel(); return; }
    if (!d.k) return; e.target.checked ? pick.add(d.k) : pick.delete(d.k); if (open) return;   // remembered: what is left out once stays out until it is ticked again
    const s = new Set(pref().skip || []); e.target.checked ? s.delete(d.k) : s.add(d.k); pref().skip = [...s]; app().persist();
  }
  function told(t) { tale.push(...t.split("\n").filter(Boolean)); pick = new Set(); panel(); }
  // called by app.js when a page is saved → the content with the chosen lines, and the record of them
  function take(content, old) {
    const r = lines(content, old), rows = content.split("\n"), t = [...new Set([...(old?.told || []), ...tale])].filter(x => rows.includes(x)); return { ...r, told: t.length ? t : undefined };
  }
  function lines(content, old) {
    if (!pick || $("#entryType").value !== "diary") return { content }; const shared = $("#entryVisibility").value !== "private", now = today().filter(x => pick.has(x.k) && !(shared && PRIVATE.includes(x.k))), rows = content.split("\n");
    const kept = (old?.auto || []).filter(a => rows.includes(a.t)), gone = (old?.auto || []).filter(a => !rows.includes(a.t)).map(a => a.k), add = now.filter(x => !kept.some(a => a.k === x.k)); if (!old && !add.length) return { content };
    const auto = [...kept, ...add], off = [...new Set([...(old?.autoOff || []), ...gone, ...(old ? [] : today().filter(x => !add.includes(x)).map(x => x.k))])].filter(k => !auto.some(a => a.k === k));
    return { content: add.length ? (content ? content + (kept.length && content.endsWith(kept[kept.length - 1].t) ? "\n" : "\n\n") : "") + add.map(x => x.t).join("\n") : content, auto: auto.length ? auto : undefined, autoOff: off.length ? off : undefined };
  }

  /* ── while the day lasts ── */
  function refresh() {
    if (!app() || pref().off || $("#editorDialog")?.open) return false; const d = ymd(), page = (st().entries || []).find(e => e.auto?.length && e.date === d && !e.locked && !e.openOn && (e.visibility || "private") === "private" && (e.type || "diary") === "diary"); if (!page) return false;
    const now = today(), rows = String(page.content || "").split("\n"), off = new Set(page.autoOff || []), auto = []; let changed = false, last = -1;
    for (const a of page.auto) { const i = rows.indexOf(a.t); if (i < 0) { off.add(a.k); changed = true; continue; } const n = now.find(x => x.k === a.k); if (!n) { rows.splice(i, 1); changed = true; continue; } if (n.t !== a.t) { rows[i] = n.t; changed = true; } auto.push(n); last = i; }
    for (const n of now) if (!off.has(n.k) && !auto.some(a => a.k === n.k) && !(pref().skip || []).includes(n.k)) { last = auto.length ? rows.indexOf(auto[auto.length - 1].t) + 1 : rows.length; rows.splice(last, 0, n.t); auto.push(n); changed = true; }
    if (!changed) return false; Object.assign(page, { content: rows.join("\n").trimEnd(), auto, autoOff: [...off], updated: Date.now() }); keepNow(); try { app().renderAll(); } catch (e) { console.warn(e); } return true;
  }
  let keepNow = () => app().persist(), timer = 0; const later = () => { clearTimeout(timer); timer = setTimeout(refresh, 1500); };
  function boot() {
    if (!window.MeroApp) return setTimeout(boot, 100); const A = window.MeroApp, save = A.persist; keepNow = save; A.persist = () => { const r = save(); later(); return r; };
    const dlg = $("#editorDialog"), show = dlg.showModal.bind(dlg); dlg.showModal = () => { pick = null; tale = []; show(); try { panel(); } catch (e) { console.warn(e); } }; dlg.addEventListener("close", () => { pick = null; later(); });
    for (const id of ["entryDate", "entryType", "entryVisibility"]) $("#" + id)?.addEventListener("change", () => { if (dlg.open) { if (id !== "entryVisibility") pick = null; panel(); } });
    setInterval(() => document.hidden || refresh(), 6e4); document.addEventListener("visibilitychange", () => document.hidden || later()); setTimeout(refresh, 4000);
  }
  window.MeroDayLines = { today, starters, take, refresh, own, told }; boot();
})();
