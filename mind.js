/* Mero Diary · मेरो मन — दिनको मूड, जोस, तनाव, निद्रा र कृतज्ञता (लेख्ने पानाबाट छुट्टै)
   राख्ने: turn the ring or tap a word, add a reason or a line if wanted, press राख्नुहोस्. As many times a day as wanted:
   state.mind.days["YYYY-MM-DD"].log = [{ id, t, mood, why, note }]; mood / pos / energy / why of the day follow the latest record,
   so everything that reads the day (diary, story, feed, money) stays as it was. ट्र्याक: curve of a week or a month, reasons, a month where each day says its mood.
   Old diary-page moods (entry.mood / energy / stress / sleep / gratitude) still appear. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = () => window.MeroApp, S = () => app().state;
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ymd = (t = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(t));
  const dms = d => Date.parse(d + "T00:00:00Z"), addD = (d, n) => ymd(dms(d) + n * 864e5 + 6 * 36e5);
  const toast = m => app()?.toast?.(m);

  // रङको मनोविज्ञान: उज्यालो → शान्त → भारी
  const MOODS = [
    ["खुसी", "#FFC93C", 5, "घाम र उज्यालोजस्तो"], ["उत्साहित", "#FF8A3D", 5, "जोस र ऊर्जा"], ["कृतज्ञ", "#3DBE8B", 4, "आभार र सन्तुलन"],
    ["शान्त", "#F3EFE6", 4, "सेतो: शान्ति र स्थिरता"], ["सोचमग्न", "#9B7FE6", 3, "गहिराइ र चिन्तन"], ["थकित", "#8C939D", 2, "विश्राम चाहिने"],
    ["चिन्तित", "#B07D48", 2, "बेचैनी"], ["उदास", "#3F6FB5", 1, "भारी मन"], ["रिसाएको", "#E5383B", 1, "तातो र तीव्र"]
  ];
  const MC = Object.fromEntries(MOODS.map(m => [m[0], m[1]])), SCORE = Object.fromEntries(MOODS.map(m => [m[0], m[2]]));
  // place of each mood on the sky: x = भारी → हल्का, y = जोस कम → धेरै
  const POS = { "खुसी": [.72, .38], "उत्साहित": [.5, .85], "कृतज्ञ": [.72, -.2], "शान्त": [.45, -.78], "सोचमग्न": [0, -.3], "थकित": [-.35, -.85], "चिन्तित": [-.5, .28], "उदास": [-.78, -.45], "रिसाएको": [-.72, .85] };
  const WHY = ["काम", "घर", "साथी", "स्वास्थ्य", "निद्रा", "रुपैयाँ", "मौसम"];
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, num = s => en() ? String(s) : np(s), tr = w => en() ? window.MERO_EN?.[w] || w : w, R = () => window.MeroRing;
  const PROMPTS = ["आज कसले तपाईँलाई हँसायो?", "आज कुन सानो कुराले मन छोयो?", "आज कसलाई धन्यवाद भन्न मन लाग्यो?", "आज के कुरा सजिलो भयो?", "आजको सबैभन्दा मिठो क्षण?",
    "आज के सिक्नुभयो?", "आज शरीरले के राम्रो गर्‍यो?", "आज कुन ठाउँ मनपर्‍यो?", "कसको सम्झना आयो र किन?", "आज आफैँलाई के मा स्याबासी दिनुहुन्छ?"];
  const LVL = { energy: ["धेरै कम", "कम", "ठिकै", "राम्रो", "भरपूर"], stress: ["छैन", "थोरै", "मध्यम", "धेरै", "अत्यधिक"] };

  const M = () => (S().mind ||= { days: {}, remind: "20:30", remindOn: true });
  const today = () => ymd();
  // पुराना डायरी पानाका मूड पनि (नयाँ “मेरो मन” रेकर्ड नभएको दिनमा)
  function allDays() {
    const out = {};
    (S().entries || []).forEach(e => { if (!e.mood || e.tripNote) return; const d = e.date || ymd(e.created); if (!out[d]) out[d] = { mood: e.mood, energy: e.energy || null, stress: e.stress || null, sleep: e.sleep ?? null, grat: e.gratitude || [], legacy: true }; });
    Object.entries(M().days).forEach(([d, r]) => { out[d] = r; });
    return out;
  }
  function save(patch) {
    const d = today(), r = (M().days[d] ||= { at: Date.now() });
    Object.assign(r, patch, { updated: Date.now() }); app().persist();
  }

  /* ---------- पेज ---------- */
  let tab = "today", histAnchor = null, histDay = null, more = false, ring = null, pick = null, late = null, span = 7, spot = null, face = "mood", only = null;   // pick: chosen, not kept yet
  function render() {
    const page = $("#page-mind"); if (!page || !app()) return; ring?.stop(); ring = null; const main = tab === "today" || tab === "track", t = (k, w) => `<button type="button" role="tab" data-mt="${k}" aria-selected="${tab === k}">${w}</button>`;
    page.innerHTML = `<div class="mind">${main ? `<div class="mr-tabs" role="tablist" data-no-i18n>${t("today", T("राख्ने", "Record"))}${t("track", T("ट्र्याक", "Track"))}</div>${tab === "today" ? recordHTML() : trackHTML()}` : `<div class="mn-back"><button type="button" data-mt="track" aria-label="पछाडि">‹</button><b>विश्लेषण</b></div><div class="mi-body">${anaHTML()}</div>`}</div>`;
    if (tab === "today") bindRecord(page); else if (tab === "track") bindTrack(page); bind(page);
  }
  const place = r => Array.isArray(r?.pos) ? r.pos : POS[r?.mood];
  const light = r => (place(r)?.[0] ?? 0) > .2;
  // one plain sentence from the user's own days; nothing is said until there is enough to say
  function insight() {
    const D = allDays(), H = window.MeroDin?.habits?.() || { list: [], log: {} }, t = today(), from = addD(t, -59); let best = null;
    const test = (name, has, since) => { const y = [], n = []; Object.entries(D).forEach(([d, r]) => { if (d < since || d > t || !place(r)) return; const h = has(d, r); if (h != null) (h ? y : n).push(light(r)); }); if (y.length < 5 || n.length < 5) return; const a = y.filter(Boolean).length, b = n.filter(Boolean).length, gap = Math.abs(a / y.length - b / n.length); if (gap >= .2 && (!best || gap > best.gap)) best = { name, gap, a, b, y: y.length, n: n.length }; };
    H.list.forEach(h => { const first = Object.keys(H.log).filter(d => H.log[d]?.includes(h.id)).sort()[0]; if (first) test(h.name, d => !!H.log[d]?.includes(h.id), first > from ? first : from); });
    test(null, (d, r) => r.sleep == null ? null : r.sleep >= 7, from);
    if (!best) { const n = Object.keys(D).filter(d => d > addD(t, -30)).length; return n < 10 ? "केही दिन मन छानेपछि यहाँ तपाईँको ढाँचा एक वाक्यमा देखिन्छ।" : ""; }
    const s = `${np(best.y)} दिनमध्ये ${np(best.a)} दिन मन हल्का थियो।`, o = `${np(best.n)} दिनमध्ये ${np(best.b)} दिन।`;
    return best.name ? `<b data-no-i18n>${esc(best.name)}</b> <span>गरेका ${s}</span> <span>नगरेका ${o}</span>` : `<span>७ घण्टा वा बढी सुतेका ${s}</span> <span>कम सुतेका ${o}</span>`;
  }
  function tip(m) {
    if (m === "चिन्तित" || m === "रिसाएको") return ["१ मिनेट सास फेरौँ?", "सुरु", "breath"];
    if (m === "थकित") return window.MeroDin?.left?.() ? ["आजको बाँकी काम भोलि सारौँ?", "सारौँ", "rest"] : ["१ मिनेट सास फेरौँ?", "सुरु", "breath"];
    if (m === "उदास") return ["मन पर्ने मान्छेलाई फोन गर्ने कि?", "सम्झाऊ", "call"];
    return ["यो क्षण डायरीमा राखौँ?", "लेखौँ", "write"];
  }
  /* ---------- records: as many a day as wanted ---------- */
  const clock = t => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(t)).replace(/\s?[ap]m/i, ""), hour = t => +new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", hour12: false }).format(new Date(t)) % 24;
  const when = t => { const h = hour(t), p = h < 4 ? ["राति", "at night"] : h < 12 ? ["बिहान", "morning"] : h < 17 ? ["दिउँसो", "afternoon"] : h < 20 ? ["बेलुका", "evening"] : ["राति", "night"]; return en() ? clock(t) + " " + p[1] : p[0] + " " + np(clock(t)); };
  // a day kept before records existed is one record
  function records(d) { const r = M().days[d]; if (r) return r.log || (r.mood ? [{ id: "old", t: r.at || null, mood: r.mood, why: r.why || [] }] : []); const o = allDays()[d]; return o?.mood ? [{ id: "page", t: null, mood: o.mood, why: [], page: true }] : []; }
  function settle(d) {   // the day shows its latest record
    const r = M().days[d], l = (r.log || []).slice().sort((a, b) => (a.t || 0) - (b.t || 0)); if (!l.length) { ["log", "mood", "pos", "energy", "why"].forEach(k => delete r[k]); if (r.sleep == null && r.stress == null && !(r.grat || []).length) delete M().days[d]; return; }
    r.log = l; const z = l.at(-1), w = [...new Set(l.flatMap(x => x.why || []))]; r.mood = z.mood; r.pos = POS[z.mood]; r.energy = Math.max(1, Math.min(5, Math.round((r.pos[1] + 1) * 2) + 1)); if (w.length) r.why = w; else delete r.why;
  }
  function record(mood, { d = today(), why = [], note = "" } = {}) {
    if (!POS[mood]) return null; const old = records(d).filter(x => !x.page), r = (M().days[d] ||= { at: Date.now() }), x = { id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t: d === today() ? Date.now() : null, mood, why: [...why] };
    if (note.trim()) x.note = note.trim().slice(0, 200); r.log = [...old, x]; if (d === today()) r.log.forEach(q => { q.t ||= r.at; }); r.updated = Date.now(); settle(d); app().persist(); return x;
  }
  function drop(d, id) { const was = JSON.stringify(M().days[d]), r = M().days[d]; if (!r) return; r.log = records(d).filter(x => x.id !== id); settle(d); app().persist(); render(); const back = () => { M().days[d] = JSON.parse(was); app().persist(); render(); }; window.MeroDin ? window.MeroDin.toast(T("हटाइयो", "Removed"), back) : toast("हटाइयो"); }
  const listHTML = (l, d) => `<ul class="mr-list" data-no-i18n>${l.map(x => `<li><time>${x.t ? when(x.t) : ""}</time><div><b>${esc(tr(x.mood))}</b>${x.why?.length || x.note ? `<span>${esc([...(x.why || []).map(tr), x.note].filter(Boolean).join(" · "))}</span>` : ""}</div>${x.page ? "" : `<button type="button" data-rx="${esc(x.id)}" data-rd="${d}" aria-label="${T("यो हटाउनुहोस्", "Remove this")}">×</button>`}</li>`).join("")}</ul>`;

  /* ---------- राख्ने ---------- */
  const MAIN = ["खुसी", "शान्त", "थकित", "चिन्तित", "उदास"], ASK = { "खुसी": ["केले खुसी बनायो?", "What made you happy?"], "उत्साहित": ["केले उत्साह दियो?", "What excited you?"], "कृतज्ञ": ["केका लागि कृतज्ञ?", "Grateful for what?"], "शान्त": ["केले शान्त बनायो?", "What calmed you?"], "सोचमग्न": ["के सोचमा हुनुहुन्छ?", "What is on your mind?"], "थकित": ["केले थकायो?", "What tired you?"], "चिन्तित": ["केको चिन्ता छ?", "What worries you?"], "उदास": ["केले मन भारी भयो?", "What weighs on you?"], "रिसाएको": ["केले रिस उठायो?", "What made you angry?"] };
  let all = false, again = false;
  function recordHTML() {
    const d = late || today(), l = records(d), r = M().days[d] || {}, chip = (a, on, w) => `<button type="button" ${a} aria-pressed="${on}">${w}</button>`;
    let h; if (pick) h = `<p class="mr-ask" data-no-i18n>${T(...ASK[pick.mood])}</p><div class="mr-ch" data-no-i18n>${WHY.map(w => chip(`data-why="${w}"`, pick.why.has(w), esc(tr(w)))).join("")}</div><input id="mrNote" maxlength="200" data-no-i18n autocomplete="off" enterkeyhint="done" aria-label="${T("एक लाइन", "One line")}" placeholder="${T("एक लाइन, मन लागे", "One line, if you like")}" value="${esc(pick.note)}"><button type="button" class="mr-keep" id="mrKeep" data-no-i18n>${T("राख्नुहोस्", "Save")}</button><button type="button" class="mr-less" data-back data-no-i18n>${T("‹ अर्को मन छान्ने", "‹ Another mood")}</button>`;
    else if (l.length && !again && !late) {
      const p = PROMPTS[Math.floor(dms(d) / 864e5) % PROMPTS.length], gr = (r.grat || []).length ? r.grat : [""], hs = window.MeroDin?.habits?.().list || [], left = hs.filter(x => R().count(x, d) < R().goal(x)).length, opts = (k, label, vals, name) => `<div class="mi-row"><p>${label} <b data-lv="${k}">${r[k] != null ? name(r[k]) : ""}</b></p><div class="mi-opts">${vals.map(v => `<button type="button" data-mv="${k}:${v}" class="${r[k] === v ? "on" : ""}">${np(v)}${k === "sleep" && v === 10 ? "+" : ""}</button>`).join("")}</div></div>`;
      h = `<p class="mr-ask" data-no-i18n>${T("राखियो ✓", "Saved ✓")}</p>${listHTML(l, d)}<div class="mr-two" data-no-i18n><button type="button" class="mr-add" data-again>${T("+ फेरि राख्ने", "+ Record again")}</button><button type="button" class="mr-add" ${left ? 'data-hab' : 'data-mt="track"'}>${left ? T(`अब बानी ›`, "Now habits ›") : T("ट्र्याक हेर्ने ›", "See the track ›")}</button></div><div class="mn-tip" id="mnTip"></div>
        <details class="mn-more" ${more ? "open" : ""}><summary>निद्रा, तनाव र कृतज्ञता</summary>${opts("sleep", "हिजो रातको निद्रा", [4, 5, 6, 7, 8, 9, 10], v => np(v) + " घण्टा")}${opts("stress", "तनाव", [1, 2, 3, 4, 5], v => LVL.stress[v - 1])}<div class="mi-row"><p>${esc(p)}</p><div class="mi-grat">${gr.concat("").slice(0, 3).map((g, i) => `<input data-mg="${i}" aria-label="कृतज्ञता ${np(i + 1)}" placeholder="आज कृतज्ञ छु…" value="${esc(g)}">`).join("")}</div></div></details>`;
    } else h = `<p class="mr-ask" data-no-i18n>${late ? T(`${np(-Math.round((dms(today()) - dms(late)) / -864e5))} दिनअघि मन कस्तो थियो?`, `How did you feel ${Math.round((dms(today()) - dms(late)) / 864e5)} days ago?`) : l.length ? T("अहिले मन कस्तो छ?", "How do you feel now?") : T("आज मन कस्तो छ?", "How do you feel today?")}</p><div class="mr-ch" data-no-i18n>${(all ? R().ORDER : MAIN).map(m => chip(`data-mm="${m}"`, false, esc(tr(m)))).join("")}${all ? "" : `<button type="button" data-all>${T("अरू ›", "More ›")}</button>`}</div>${again || late ? `<button type="button" class="mr-less" data-back>${T("‹ फर्कनुहोस्", "‹ Back")}</button>` : ""}`;
    return `<div class="mr-ring${pick ? " sm" : ""}" id="mrRing" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="8" aria-valuenow="0" aria-label="${T("मनको घेरा। घुमाउनुहोस् वा तीर बटन थिच्नुहोस्।", "Mood ring. Turn it or use the arrow keys.")}" data-no-i18n><div class="mr-mid" aria-live="polite"><b id="mrWord"></b><span id="mrSub"></span></div></div><div class="mr-foot${pick ? " pk" : ""}">${h}</div>`;
  }
  function word(m, live) { const w = $("#mrWord"), s = $("#mrSub"), l = records(today()), show = m || (!again && !late && l.at(-1)?.mood); if (!w) return; const v = show ? tr(show) : T("मन", "Mood"); if (w.textContent !== v) { w.textContent = v; w.classList.remove("in"); void w.offsetWidth; w.classList.add("in"); } s.textContent = m ? "" : show ? (l.at(-1).t ? when(l.at(-1).t) : "") : T("घुमाउनुहोस्", "turn the ring"); const q = $("#mrRing"); q.setAttribute("aria-valuetext", v); if (show) q.setAttribute("aria-valuenow", R().ORDER.indexOf(show)); }
  function bindRecord(page) {
    const d = late || today(), box = $("#mrRing", page); let turn = null; const now = () => turn || pick?.mood || (!again && !late ? records(d).at(-1)?.mood : null) || null;
    const choose = m => { pick = { mood: m, why: pick?.why || new Set(), note: pick?.note || "" }; const keepRing = R().centre(R().ORDER.indexOf(m)); buzz(14); render(); ring.pluck(keepRing, 620); };
    ring = R().make(box, { mood: now, turn: a => { const m = R().moodAt(a); if (m !== turn) { if (turn) buzz(6); turn = m; word(m); } }, tap: a => choose(R().moodAt(a)), up: a => choose(R().moodAt(a)), cancel: () => { turn = null; word(pick?.mood); } }); word(pick?.mood);
    box.onkeydown = e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], O = R().ORDER; if (k) { e.preventDefault(); const i = O.indexOf(now()); turn = O[(i < 0 ? (k > 0 ? 0 : 8) : i + k + 9) % 9]; word(turn); ring.pluck(R().centre(O.indexOf(turn)), 300); } else if ((e.key === "Enter" || e.key === " ") && now()) { e.preventDefault(); choose(now()); $("#mrKeep", page).focus({ preventScroll: true }); } };
    page.querySelectorAll("[data-mm]").forEach(b => { b.onclick = () => choose(b.dataset.mm); });
    page.querySelectorAll("[data-why]").forEach(b => { b.onclick = () => { const k = b.dataset.why, on = !pick.why.has(k); on ? pick.why.add(k) : pick.why.delete(k); b.setAttribute("aria-pressed", on); buzz(8); ring.pluck((WHY.indexOf(k) + .5) / WHY.length, on ? 380 : -200); }; });
    const note = $("#mrNote", page); if (note) { note.oninput = () => { pick.note = note.value; }; note.onkeydown = e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); $("#mrKeep", page).click(); } }; }
    if ($("#mrKeep", page)) $("#mrKeep", page).onclick = () => { record(pick.mood, { d, why: pick.why, note: pick.note }); const back = late; pick = late = null; again = all = false; buzz([14, 50, 24]); if (back) { tab = "track"; span = 30; histDay = back; histAnchor = back; render(); toast(T("राखियो", "Saved")); return; } render(); window.scrollTo({ top: 0, behavior: "instant" }); ring.beat(420); };
    page.querySelectorAll("[data-back]").forEach(b => { b.onclick = () => { if (pick) pick = null; else if (late) { histDay = histAnchor = late; late = null; tab = "track"; span = 30; } else again = false; render(); }; });
    const A = $("[data-all]", page); if (A) A.onclick = () => { all = true; render(); }; const G = $("[data-again]", page); if (G) G.onclick = () => { again = true; render(); }; const Hb = $("[data-hab]", page); if (Hb) Hb.onclick = () => app().showPage("habits");
    page.querySelectorAll("[data-mv]").forEach(b => { b.onclick = () => { const [k, v] = b.dataset.mv.split(":"), z = M().days[today()]?.[k] === +v ? null : +v; save({ [k]: z }); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b && z != null)); $(`[data-lv="${k}"]`, page).textContent = z == null ? "" : k === "sleep" ? np(z) + " घण्टा" : LVL.stress[z - 1]; }; });
    page.querySelectorAll("[data-mg]").forEach(i => { i.onchange = () => save({ grat: [...page.querySelectorAll("[data-mg]")].map(x => x.value.trim()).filter(Boolean) }); });
    if ($(".mn-more", page)) $(".mn-more", page).ontoggle = e => { more = e.target.open; };
    const P = $("#mnTip", page); if (!P) return; const showTip = () => { const t = tip(M().days[today()]?.mood || now()); P.innerHTML = `<span>${t[0]}</span><button type="button" data-tip="${t[2]}">${t[1]}</button>`; }; showTip();
    P.onclick = e => {
      const a = e.target.closest("[data-tip]")?.dataset.tip, D = window.MeroDin; if (!a) return;
      if (a === "breath") breathe(); else if (a === "write") $("#homeDiaryFab").click();
      else if (a === "rest" && D) { const x = D.moveRest(); D.toast("बाँकी काम भोलि सारियो", () => { x.undo(); if (P.isConnected) showTip(); }); showTip(); }
      else if (a === "call" && D) { const lt = D.hourNow() >= 17.5; D.addItem({ t: "मन पर्ने मान्छेलाई फोन गर्ने", d: lt ? D.addD(D.ymd(), 1) : D.ymd(), h: 18 }); toast(lt ? "भोलि बेलुका ६ बजे सम्झाउनेछु" : "बेलुका ६ बजे सम्झाउनेछु"); e.target.closest("button").disabled = true; }
    };
  }
  const buzz = n => { try { navigator.vibrate?.(n); } catch {} };

  /* ---------- ट्र्याक ---------- */
  const level = m => POS[m] ? POS[m][0] : 0;
  function points() {   // the week: one point a record
    const D = allDays(), t = today(), o = []; for (let i = 0; i < 7; i++) { const d = addD(t, i - 6); if (D[d]?.mood) records(d).forEach((r, k, l) => o.push({ x: (i + (r.t ? (hour(r.t) + .5) / 24 : (k + 1) / (l.length + 1))) / 7, y: level(r.mood), d, r })); } return o.sort((a, b) => a.x - b.x);
  }
  const dayName = d => { const n = Math.round((dms(today()) - dms(d)) / 864e5); return n === 0 ? T("आज", "Today") : n === 1 ? T("हिजो", "Yesterday") : T(np(n) + " दिनअघि", n + " days ago"); };
  function trackHTML() {
    const mon = span === 30, P = mon ? [] : points(), D = allDays(), mo = mon && month(), from = mon ? mo.start : addD(today(), -6), to = mon ? mo.end : today(), L = Object.keys(D).filter(d => d >= from && d <= to && d <= today() && D[d].mood).flatMap(records), cnt = {}, why = { up: {}, dn: {} }; L.forEach(r => { cnt[r.mood] = (cnt[r.mood] || 0) + 1; (r.why || []).forEach(w => { const k = level(r.mood) > .2 ? "up" : "dn"; w = w === "पैसा" ? "रुपैयाँ" : w; why[k][w] = (why[k][w] || 0) + 1; }); });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]), mx = top[0]?.[1] || 1, say = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => `${esc(tr(w))} ${num(n)}`).join(" · "), seg = (n, w) => `<button type="button" data-span="${n}" aria-pressed="${span === n}">${w}</button>`;
    const W = 340, Hh = 170, X = x => 8 + x * (W - 16), Y = y => 84 - y * 66, q = P.map(p => [X(p.x), Y(p.y)]); let path = ""; q.forEach((b, i) => { if (!i) { path = `M${b[0].toFixed(1)} ${b[1].toFixed(1)}`; return; } const a = q[i - 1], m = (b[0] - a[0]) / 2; path += `C${(a[0] + m).toFixed(1)} ${a[1].toFixed(1)} ${(b[0] - m).toFixed(1)} ${b[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`; });
    const wd = ["आ", "सो", "मं", "बु", "बि", "शु", "श"], we = ["S", "M", "T", "W", "T", "F", "S"], lab = [...Array(7)].map((_, i) => { const d = addD(today(), i - 6); return [(i + .5) / 7, i === 6 ? T("आज", "Today") : (en() ? we : wd)[new Date(dms(d)).getUTCDay()]]; });
    const ins = insight();
    return `<div data-no-i18n><div class="mr-seg">${seg(7, T("हप्ता", "Week"))}${seg(30, T("महिना", "Month"))}</div>${mon ? histHTML(mo) : ""}${P.length ? `<p class="mr-spot" id="mrSpot" aria-live="polite"></p><svg class="mr-line" id="mrLine" viewBox="0 0 ${W} ${Hh + 24}" role="img" aria-label="${T("७ दिनको मनको रेखा", "Mood line of 7 days")}"><text x="8" y="11">${T("हल्का", "Light")}</text><text x="8" y="${Hh - 6}">${T("भारी", "Heavy")}</text><path class="z" d="M8 84H${W - 8}"/><path class="l" d="${path}"/>${q.map((b, i) => `<circle cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="4" data-i="${i}"/>`).join("")}<circle class="s" id="mrDot" r="8"/>${lab.map(l => `<text class="a" x="${X(l[0])}" y="${Hh + 19}" style="text-anchor:middle">${l[1]}</text>`).join("")}</svg>` : ""}${L.length && !(mon && face === "habit") ? `<h3>${T(`${np(L.length)} पटक राखियो`, `${L.length} records`)}</h3><div class="mr-bars">${top.slice(0, 5).map(([m, n]) => `<p><span>${esc(tr(m))}</span><i style="width:${Math.round(n / mx * 100)}%"></i><b>${num(n)}</b></p>`).join("")}</div>${say(why.up) || say(why.dn) ? `<h3>${T("केले गर्दा", "Because of")}</h3>${say(why.up) ? `<p class="mr-why"><span>${T("मन हल्का", "Light")}</span>${say(why.up)}</p>` : ""}${say(why.dn) ? `<p class="mr-why"><span>${T("मन भारी", "Heavy")}</span>${say(why.dn)}</p>` : ""}` : ""}` : mon ? "" : `<div class="mr-none"><b>${T("अझै केही राखिएको छैन", "Nothing recorded yet")}</b><p>${T("एक पटक मन राख्नुहोस्, रेखा यहीँबाट सुरु हुन्छ।", "Record a mood once and the line starts here.")}</p><button type="button" class="mr-keep" data-mt="today">${T("मन राख्नुहोस्", "Record a mood")}</button></div>`}</div>
      ${ins ? `<p class="mn-in" id="mnIn">${ins}</p>` : ""}<div class="mn-go"><button type="button" data-mt="ana">विश्लेषण</button></div>
      <div class="mi-rem"><label><input type="checkbox" id="miPop" ${M().pop !== false ? "checked" : ""}> एप खुल्दा मन सोध्नुहोस्</label></div><div class="mi-rem"><label><input type="checkbox" id="miRemOn" ${M().remindOn ? "checked" : ""}> बेलुका सम्झाउनुहोस्</label><input type="time" id="miRemAt" aria-label="सम्झाउने समय" value="${esc(M().remind || "20:30")}"></div>`;
  }
  function bindTrack(page) {
    page.querySelectorAll("[data-span]").forEach(b => { b.onclick = () => { span = +b.dataset.span; spot = null; render(); }; });
    const sv = $("#mrLine", page), P = points(); if (!sv) return; const show = i => { if (i === spot) return; if (spot != null) buzz(5); spot = i; const c = sv.querySelector(`[data-i="${i}"]`), p = P[i], r = p.r; $("#mrDot").setAttribute("cx", c.getAttribute("cx")); $("#mrDot").setAttribute("cy", c.getAttribute("cy")); $("#mrSpot").innerHTML = `<b>${esc(tr(r.mood))}</b><span>${dayName(p.d)}${r.t ? ", " + when(r.t) : ""}${r.why?.length ? " · " + r.why.map(w => esc(tr(w))).join(", ") : ""}${r.note ? " · " + esc(r.note) : ""}</span>`; };
    spot = null; show(P.length - 1); const near = e => { const b = sv.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width * 340 - 8) / 324; let k = 0; P.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(P[k].x - x)) k = i; }); show(k); }; sv.onpointerdown = e => { near(e); try { sv.setPointerCapture(e.pointerId); } catch {} }; sv.onpointermove = e => { if (e.buttons) near(e); };
  }
  function breathe() {
    const b = document.createElement("div"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, T = []; b.className = "mn-br"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "सास फेर्ने अभ्यास"); b.innerHTML = `<i></i><b>सास लिनुहोस्</b><button type="button">पुग्यो</button>`; document.body.appendChild(b);
    const stop = () => { T.forEach(clearTimeout); b.remove(); document.removeEventListener("keydown", key); }, key = e => { if (e.key === "Escape") stop(); }; document.addEventListener("keydown", key); $("button", b).onclick = stop; $("button", b).focus();
    let at = 60; for (let r = 0; r < 4; r++) for (const [s, n, z] of [["सास लिनुहोस्", 4, 1.6], ["रोक्नुहोस्", 4, 1.6], ["बिस्तारै छोड्नुहोस्", 6, .7]]) { T.push(setTimeout(() => { const i = $("i", b); $("b", b).textContent = s; i.style.transition = calm ? "none" : `transform ${n}s ease-in-out`; i.style.transform = `scale(${z})`; try { navigator.vibrate?.(10); } catch {} }, at)); at += n * 1000; }
    T.push(setTimeout(() => { stop(); toast("राम्रो भयो। मन फेरिए फेरि सार्नुहोस्।"); }, at));
  }

  // a month: every day is a circle with its date and says its mood in a word; or how many habits were done
  function month() { const MM = window.MeroMoney, base = histAnchor || today(); return MM?.monthOf ? MM.monthOf(base) : { start: base.slice(0, 8) + "01", end: base, name: base.slice(0, 7), year: "" }; }
  const KIND = { mood: [["up", "हल्का", "Light"], ["mid", "ठीकै", "So-so"], ["low", "भारी", "Heavy"]], habit: [["up", "सबै भयो", "All done"], ["part", "केही भयो", "Some"]] };
  function histHTML(m) {
    const D = allDays(), t = today(), hs = window.MeroDin?.habits?.().list || [], hab = face === "habit" && hs.length, done = d => hs.filter(h => R().count(h, d) >= R().goal(h)), n0 = { up: 0, mid: 0, low: 0, part: 0 }, pad = new Date(dms(m.start)).getUTCDay(), cells = Array(pad).fill("<span></span>");
    const stop = addD(t, 6 - new Date(dms(t)).getUTCDay());   // weeks still to come are left out
    for (let d = m.start, n = 1; d <= m.end && d <= stop; d = addD(d, 1), n++) {
      let k = "", w = "", p = 0; if (d <= t) { if (hab) { const c = done(d).length; p = c / hs.length; k = !c ? "" : p === 1 ? "up" : "part"; w = c ? num(c) + "/" + num(hs.length) : ""; } else if (D[d]?.mood) { const y = level(D[d].mood); k = y > .2 ? "up" : y > -.4 ? "mid" : "low"; w = en() && D[d].mood === "सोचमग्न" ? "Musing" : tr(D[d].mood); } } if (k) n0[k]++;
      cells.push(`<button type="button" data-hd="${d}" class="${k}${d === histDay ? " sel" : ""}${d === t ? " now" : ""}${only && k !== only ? " dim" : ""}" ${d > t ? "disabled" : ""} aria-label="${num(n)}${w ? ": " + esc(w) : ""}"><i style="--p:${Math.round(p * 100)}%"><u>${num(n)}</u></i><small>${esc(w)}</small></button>`);
    }
    const x = histDay && histDay >= m.start && histDay <= m.end && D[histDay], pages = histDay ? (S().entries || []).filter(e => !e.tripNote && (e.date || ymd(e.created)) === histDay) : [], l = histDay ? records(histDay) : [], f = (v, w) => `<button type="button" data-face="${v}" aria-pressed="${(hab ? "habit" : "mood") === v}">${w}</button>`;
    return `<div class="mi-mon"><button type="button" data-hm="-1" aria-label="${T("अघिल्लो महिना", "Previous month")}">‹</button><b>${esc(tr(m.name))} ${num(m.year)}</b><button type="button" data-hm="1" aria-label="${T("अर्को महिना", "Next month")}" ${m.end >= t ? "disabled" : ""}>›</button></div>${hs.length ? `<div class="mr-seg">${f("mood", T("मन", "Mood"))}${f("habit", T("बानी", "Habits"))}</div>` : ""}
      <div class="mr-key">${KIND[hab ? "habit" : "mood"].map(([k, a, b]) => `<button type="button" class="${k}" data-only="${k}" aria-pressed="${only === k}"><i></i>${T(a, b)} <b>${T(num(n0[k]) + " दिन", n0[k] + "")}</b></button>`).join("")}</div>
      <div class="mr-cal">${(en() ? ["S", "M", "T", "W", "T", "F", "S"] : ["आ", "सो", "मं", "बु", "बि", "शु", "श"]).map(w => `<span>${w}</span>`).join("")}${cells.join("")}</div>
      ${histDay && histDay >= m.start && histDay <= m.end ? `<section class="mr-day"><h3>${dayName(histDay)}</h3>${hab ? `<p>${hs.map(h => `<span class="${done(histDay).includes(h) ? "y" : ""}">${done(histDay).includes(h) ? "✓" : "·"} ${esc(h.name)}</span>`).join("")}</p>` : `${l.length ? listHTML(l, histDay) : `<button type="button" class="mr-add" data-late="${histDay}">${T("यो दिनको मन राख्नुहोस्", "Record this day")}</button>`}${x && (x.sleep != null || x.stress) ? `<p class="mi-sub">${[x.sleep != null ? T("निद्रा " + np(x.sleep) + " घण्टा", "Slept " + x.sleep + " hours") : "", x.stress ? T("तनाव " + LVL.stress[x.stress - 1], "Stress " + tr(LVL.stress[x.stress - 1])) : ""].filter(Boolean).join(" · ")}</p>` : ""}${(x?.grat || []).filter(Boolean).length ? `<ul class="mi-glist">${x.grat.filter(Boolean).map(g => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}`}
        ${pages.map(e => `<button type="button" class="mi-link" data-hp="${esc(e.id)}">${T("डायरी", "Diary")}: ${esc(e.title || T("शीर्षकविहीन", "Untitled"))} ›</button>`).join("")}</section>` : ""}`;
  }

  function anaHTML() {
    const D = allDays(), from = addD(today(), -29), days = Object.entries(D).filter(([d]) => d >= from && d <= today());
    if (days.length < 3) return `<section class="mi-card"><p class="mi-q">अझै थोरै दिन</p><p class="mi-sub">३ दिनभन्दा बढी मन राखेपछि यहाँ ढाँचा देखिन्छ। अहिले ${np(days.length)} दिन।</p></section>`;
    const cnt = {}; days.forEach(([, r]) => cnt[r.mood] = (cnt[r.mood] || 0) + 1);
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    const avg = k => { const v = days.map(([, r]) => r[k]).filter(x => x != null && x !== ""); return v.length ? v.reduce((a, b) => a + +b, 0) / v.length : null; };
    const sl = avg("sleep"), en = avg("energy"), grats = days.reduce((a, [, r]) => a + (r.grat || []).filter(Boolean).length, 0);
    const ins = [];
    const low = days.filter(([, r]) => r.sleep != null && r.sleep < 7 && r.stress), ok = days.filter(([, r]) => r.sleep != null && r.sleep >= 7 && r.stress);
    if (low.length >= 2 && ok.length >= 2) { const a = low.reduce((s, [, r]) => s + r.stress, 0) / low.length, b = ok.reduce((s, [, r]) => s + r.stress, 0) / ok.length; if (b && a > b * 1.15) ins.push(`७ घण्टाभन्दा <b>कम निद्रा</b> भएका दिन तनाव <b>${np(Math.round((a - b) / b * 100))}% बढी</b> रह्यो।`); else if (b && a < b) ins.push(`निद्रा कम भए पनि तनाव बढेको देखिएन।`); }
    const wd = Array(7).fill(0).map(() => []); days.forEach(([d, r]) => wd[new Date(dms(d)).getUTCDay()].push(SCORE[r.mood] || 3));
    const wavg = wd.map(a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null), names = ["आइतबार", "सोमबार", "मङ्गलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"];
    const vals = wavg.map((v, i) => [v, i]).filter(x => x[0] != null); if (vals.length >= 3) { vals.sort((a, b) => b[0] - a[0]); ins.push(`<b>${names[vals[0][1]]}</b> मन सबैभन्दा हलुका, <b>${names[vals[vals.length - 1][1]]}</b> सबैभन्दा भारी।`); }
    const ex = S().expenses || []; if (ex.length) { const spent = d => ex.filter(x => x.type === "expense" && x.date === d).reduce((a, x) => a + (+x.amount || 0), 0);
      const sad = days.filter(([, r]) => (SCORE[r.mood] || 3) <= 2).map(([d]) => spent(d)), hap = days.filter(([, r]) => (SCORE[r.mood] || 3) >= 4).map(([d]) => spent(d));
      if (sad.length >= 2 && hap.length >= 2) { const a = sad.reduce((x, y) => x + y, 0) / sad.length, b = hap.reduce((x, y) => x + y, 0) / hap.length; if (b > 0 && a > b * 1.2) ins.push(`मन भारी भएका दिन खर्च <b>${np(Math.round((a - b) / b * 100))}% बढी</b> भयो।`); } }
    const words = {}; days.forEach(([, r]) => (r.grat || []).forEach(g => String(g).split(/[\s,।.]+/).filter(w => w.length > 2 && !/^(आज|मेरो|मलाई|भयो|गर्‍यो|र|को|ले|लाई|मा)$/.test(w)).forEach(w => words[w] = (words[w] || 0) + 1)));
    const tw = Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(x => x[1] >= 2); if (tw.length) ins.push(`कृतज्ञतामा धेरै आएका: <b>${tw.map(x => esc(x[0])).join(", ")}</b>`);
    // हप्ताअनुसार ऊर्जा/तनाव (८ हप्ता)
    const wk = []; for (let i = 7; i >= 0; i--) { const s = addD(today(), -i * 7 - 6), e = addD(today(), -i * 7), xs = Object.entries(D).filter(([d]) => d >= s && d <= e).map(([, r]) => r);
      const a = k => { const v = xs.map(r => r[k]).filter(Boolean); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0; }; wk.push([a("energy"), a("stress")]); }
    const dist = MOODS.filter(m => cnt[m[0]]).map(m => `<i style="flex:${cnt[m[0]]}" title="${m[0]} ${cnt[m[0]]}"></i>`).join("");
    return `<div class="mi-kpi"><div><small>धेरै आएको मन</small><b>${esc(top[0])}</b><em>${np(top[1])} दिन</em></div><div><small>औसत निद्रा</small><b>${sl != null ? np(sl.toFixed(1)) : "—"}</b><em>घण्टा</em></div><div><small>औसत ऊर्जा</small><b>${en != null ? np(en.toFixed(1)) : "—"}</b><em>/ ५</em></div><div><small>कृतज्ञता</small><b>${np(grats)}</b><em>कुरा</em></div></div>
      <p class="mi-sub">पछिल्ला ३० दिन (${np(days.length)} दिन राखिएको)</p>
      <div class="mi-dist">${dist}</div>
      <div class="mi-legend">${MOODS.filter(m => cnt[m[0]]).map(m => `<span>${m[0]} ${np(cnt[m[0]])}</span>`).join("")}</div>
      ${ins.map(t => `<p class="mi-ins">${t}</p>`).join("")}
      <p class="mi-sub" style="margin-top:14px">हप्ताअनुसार ऊर्जा र तनाव</p>
      <div class="mi-bars">${wk.map(([e, s]) => `<div><i style="height:${(e / 5 * 100).toFixed(0)}%" class="e"></i><i style="height:${(s / 5 * 100).toFixed(0)}%" class="s"></i></div>`).join("")}</div>
      <p class="mi-legend"><span><i class="e"></i>ऊर्जा</span><span><i class="s"></i>तनाव</span></p>`;
  }

  function bind(page) {
    page.querySelectorAll("[data-rx]").forEach(b => { b.onclick = () => drop(b.dataset.rd, b.dataset.rx); }); page.querySelectorAll("[data-late]").forEach(b => { b.onclick = () => { late = b.dataset.late; pick = null; tab = "today"; render(); }; });
    page.querySelectorAll("[data-mt]").forEach(b => b.onclick = () => { tab = b.dataset.mt; render(); window.scrollTo({ top: 0, behavior: "instant" }); });
    const ro = $("#miRemOn", page); if (ro) ro.onchange = () => { M().remindOn = ro.checked; app().persist(); if (ro.checked && "Notification" in window && Notification.permission === "default") Notification.requestPermission(); };
    const po = $("#miPop", page); if (po) po.onchange = () => { M().pop = po.checked; app().persist(); };
    const ra = $("#miRemAt", page); if (ra) ra.onchange = () => { M().remind = ra.value || "20:30"; app().persist(); toast("सम्झना " + np(M().remind) + " मा"); };
    page.querySelectorAll("[data-hd]").forEach(b => b.onclick = () => { histDay = b.dataset.hd === histDay ? null : b.dataset.hd; render(); $("#page-mind .mr-day")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
    page.querySelectorAll("[data-face]").forEach(b => { b.onclick = () => { face = b.dataset.face; only = null; render(); }; }); page.querySelectorAll("[data-only]").forEach(b => { b.onclick = () => { only = only === b.dataset.only ? null : b.dataset.only; render(); }; });
    page.querySelectorAll("[data-hm]").forEach(b => b.onclick = () => { const MM = window.MeroMoney; if (!MM) return; const m = MM.monthOf(histAnchor || today()); histAnchor = +b.dataset.hm < 0 ? addD(m.start, -1) : addD(m.end, 1); if (histAnchor > today()) histAnchor = null; histDay = null; render(); });
    page.querySelectorAll("[data-hp]").forEach(b => b.onclick = () => { const e = (S().entries || []).find(x => x.id === b.dataset.hp); if (e) app().openPostView(e); });
  }

  // बेलुकाको नरम सम्झना (एप खुला/पृष्ठभूमिमा हुँदा, दिनमा एक पटक)
  function remindTick() {
    if (!app()) return; const m = M(); if (!m.remindOn || m.days[today()]?.mood || m.notified === today()) return;
    const now = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
    if (now < (m.remind || "20:30")) return;
    m.notified = today(); app().persist();
    const msg = "आज मन कस्तो रह्यो? एक थिचाइमै राख्नुहोस्।";
    toast(msg);
    try { if ("Notification" in window && Notification.permission === "granted") navigator.serviceWorker?.ready.then(r => r.showNotification("Mero Diary · मेरो मन", { body: msg, tag: "mero-mind", icon: "./icons/icon.svg" })); } catch {}
  }

  /* ---------- the same ring, once when the diary opens ----------
     asked after unlocking and when it is opened again after half an hour, only while the day has no record; "later" keeps it quiet for three hours */
  let pop = null, gone = 0; const ASKED = "mero.mind.asked", quietUntil = () => +(localStorage.getItem(ASKED) || 0);
  function askNow() {
    if (pop || !app()?.state || M().pop === false || document.hidden || $(".auth-wrap") || document.querySelector("dialog[open]") || records(today()).length || Date.now() < quietUntil() || !$("#page-home")?.classList.contains("active")) return false; popup(); return true;
  }
  function popup() {
    const d = pop = document.createElement("dialog"), why = new Set(); let mood = null, turn = null, all5 = true, rg = null, kept = false; d.className = "mr-pop"; d.setAttribute("data-no-i18n", ""); d.setAttribute("aria-label", T("आज मन कस्तो छ?", "How do you feel today?"));
    d.innerHTML = `<div class="mind"><button type="button" class="mr-x" aria-label="${T("पछि", "Later")}">×</button><div class="mr-ring" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="8" aria-valuenow="0" aria-label="${T("मनको घेरा। घुमाउनुहोस् वा तीर बटन थिच्नुहोस्।", "Mood ring. Turn it or use the arrow keys.")}"><div class="mr-mid" aria-live="polite"><b></b><span></span></div></div><div class="mr-foot" tabindex="-1" autofocus></div></div>`; document.body.append(d); d.showModal();
    const box = $(".mr-ring", d), w = $(".mr-mid b", d), sub = $(".mr-mid span", d), foot = $(".mr-foot", d), show = m => { w.textContent = m ? tr(m) : T("मन", "Mood"); sub.textContent = m ? "" : T("घुमाउनुहोस्", "turn the ring"); box.setAttribute("aria-valuetext", w.textContent); if (m) box.setAttribute("aria-valuenow", R().ORDER.indexOf(m)); }, chip = (a, on, t) => `<button type="button" ${a} aria-pressed="${on}">${t}</button>`;
    const draw = () => { foot.innerHTML = mood ? `<p class="mr-ask">${T(...ASK[mood])}</p><div class="mr-ch">${WHY.map(x => chip(`data-w="${x}"`, why.has(x), esc(tr(x)))).join("")}</div><button type="button" class="mr-keep">${T("राख्नुहोस्", "Keep")}</button>` : `<p class="mr-ask">${T("आज मन कस्तो छ?", "How do you feel today?")}</p><div class="mr-ch">${(all5 ? MAIN : R().ORDER).map(m => chip(`data-m="${m}"`, false, esc(tr(m)))).join("")}${all5 ? chip("data-more", false, T("अरू", "More")) : ""}</div><button type="button" class="mr-less" data-later>${T("पछि", "Later")}</button>`; };
    const choose = m => { mood = m; turn = null; buzz(14); show(m); draw(); rg.pluck(R().centre(R().ORDER.indexOf(m)), 620); };
    rg = R().make(box, { mood: () => turn || mood, turn: a => { const m = R().moodAt(a); if (m !== turn) { if (turn) buzz(6); turn = m; show(m); } }, tap: a => choose(R().moodAt(a)), up: a => choose(R().moodAt(a)), cancel: () => { turn = null; show(mood); } }); show(null); draw();
    box.onkeydown = e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key], O = R().ORDER; if (k) { e.preventDefault(); const i = O.indexOf(turn || mood); turn = O[(i < 0 ? (k > 0 ? 0 : 8) : i + k + 9) % 9]; show(turn); rg.pluck(R().centre(O.indexOf(turn)), 300); } else if ((e.key === "Enter" || e.key === " ") && (turn || mood)) { e.preventDefault(); choose(turn || mood); } };
    d.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return void (e.target === d && d.close()); const q = b.dataset; if (q.m) choose(q.m); else if ("more" in q) { all5 = false; draw(); } else if (q.w) { why.has(q.w) ? why.delete(q.w) : why.add(q.w); b.setAttribute("aria-pressed", why.has(q.w)); buzz(8); rg.pluck((WHY.indexOf(q.w) + .5) / WHY.length, 380); } else if (b.classList.contains("mr-keep")) { record(mood, { why }); kept = true; buzz([14, 50, 24]); foot.innerHTML = `<p class="mr-ask">${T("राखियो ✓", "Saved ✓")}</p>`; rg.beat(420); setTimeout(() => d.isConnected && d.close(), 850); } else d.close(); });
    d.addEventListener("close", () => { rg.stop(); d.remove(); pop = null; if (!kept) localStorage.setItem(ASKED, Date.now() + 3 * 36e5); else if ($("#page-mind").classList.contains("active")) render(); window.dispatchEvent(new Event("mero:mood")); }); return d;
  }
  const askSoon = ms => setTimeout(askNow, ms);
  window.addEventListener("mero:unlocked", () => askSoon(900)); document.addEventListener("visibilitychange", () => { if (document.hidden) gone = Date.now(); else if (gone && Date.now() - gone > 30 * 6e4) askSoon(900); });

  let next = null;
  function boot() {
    if (!app() || !$("#page-mind") || !window.MeroRing) return setTimeout(boot, 300);
    const p = $("#page-mind");
    let was = false; new MutationObserver(() => { const on = p.classList.contains("active"); if (on && !was) { tab = next || "today"; next = null; pick = late = spot = null; render(); } else if (!on && was) { ring?.stop(); ring = null; } was = on; }).observe(p, { attributes: true, attributeFilter: ["class"] });
    askSoon(1500); setInterval(() => { remindTick(); }, 60 * 1000); setTimeout(remindTick, 5000);
  }
  window.MeroMind = { tr, records, record, ask: popup, askNow, open: (t, f) => { if (t === "month") { t = "track"; span = 30; face = f || "mood"; histAnchor = histDay = only = null; } next = t; tab = t; if ($("#page-mind").classList.contains("active")) { next = null; render(); } else app().showPage("mind"); }, MOODS, COLORS: MC, SCORE, days: allDays, render,
    moodEntries: () => Object.entries(allDays()).map(([date, r]) => ({ date, mood: r.mood })) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
