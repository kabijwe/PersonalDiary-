/* Mero Diary · मेरो मन — दिनको मूड, जोस, तनाव, निद्रा र कृतज्ञता (लेख्ने पानाबाट छुट्टै)
   Drag a finger over a sky of colour (up/down = energy, left/right = heavy/light); lifting it saves the day.
   Then one small helpful offer, 30 days as a strip of sky, history calendar and 30-day analysis. Data: state.mind.days["YYYY-MM-DD"]. Old diary-page moods
   (entry.mood / energy / stress / sleep / gratitude) still appear in history and analysis. */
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
  let tab = "today", histAnchor = null, histDay = null, cur = null, more = false, skySel = null;
  function render() {
    const page = $("#page-mind"); if (!page || !app()) return;
    page.innerHTML = tab === "today" ? `<div class="mind">${todayHTML()}</div>` : `<div class="mind"><div class="mn-back"><button type="button" data-mt="today" aria-label="पछाडि">‹</button><b>${tab === "hist" ? "मनको पात्रो" : "विश्लेषण"}</b></div><div class="mi-body">${tab === "hist" ? histHTML() : anaHTML()}</div></div>`;
    if (tab === "today") bindToday(page); bind(page);
  }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function blend(x, y) {
    let W = 0, c = [0, 0, 0], best = MOODS[0][0], bd = 9;
    for (const m of MOODS) { const p = POS[m[0]], d = Math.hypot(x - p[0], y - p[1]); if (d < bd) { bd = d; best = m[0]; } const w = 1 / (d * d * d + .012); W += w; rgb(m[1]).forEach((v, i) => { c[i] += v * w; }); }
    return { c: c.map(v => Math.round(v / W)), mood: best };
  }
  const place = r => Array.isArray(r?.pos) ? r.pos : POS[r?.mood], colour = r => { const p = place(r); return p ? `rgb(${blend(p[0], p[1]).c.join()})` : ""; };
  const light = r => (place(r)?.[0] ?? 0) > .2;
  function days30() { const D = allDays(), t = today(); return [...Array(30)].map((_, i) => { const d = addD(t, i - 29); return { d, r: D[d] }; }); }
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
  function todayHTML() {
    const r = M().days[today()] || {}, gr = (r.grat || []).length ? r.grat : [""], p = PROMPTS[Math.floor(dms(today()) / 864e5) % PROMPTS.length];
    const opts = (k, label, vals, name) => `<div class="mi-row"><p>${label} <b data-lv="${k}">${r[k] != null ? name(r[k]) : ""}</b></p><div class="mi-opts">${vals.map(v => `<button type="button" data-mv="${k}:${v}" class="${r[k] === v ? "on" : ""}">${np(v)}${k === "sleep" && v === 10 ? "+" : ""}</button>`).join("")}</div></div>`;
    return `<div class="mn-pad" id="mnPad" tabindex="0" role="application" aria-label="मन छान्ने ठाउँ। औँला वा तीर बटनले सार्नुहोस्।"><span class="ax">जोस धेरै</span><span class="ax">जोस कम</span><span class="ax">भारी</span><span class="ax">हल्का</span><div class="mn-d" hidden></div><div class="mn-w" aria-live="polite"><span>आज मन कस्तो छ?</span><small>औँला राखेर सार्नुहोस्</small></div></div>
      <div class="mn-ws">${MOODS.map(m => `<button type="button" data-mm="${m[0]}" aria-pressed="false">${m[0]}</button>`).join("")}</div>
      <div id="mnAfter" ${r.mood ? "" : "hidden"}><h3>केले गर्दा? (मन लागे मात्र)</h3><div class="dn-ch">${WHY.map(w => `<button type="button" data-why="${w}" aria-pressed="${!!(r.why?.includes(w) || w === "रुपैयाँ" && r.why?.includes("पैसा"))}">${w}</button>`).join("")}</div><div class="mn-tip" id="mnTip"></div>
        <details class="mn-more" ${more ? "open" : ""}><summary>निद्रा, तनाव र कृतज्ञता</summary>${opts("sleep", "हिजो रातको निद्रा", [4, 5, 6, 7, 8, 9, 10], v => np(v) + " घण्टा")}${opts("stress", "तनाव", [1, 2, 3, 4, 5], v => LVL.stress[v - 1])}<div class="mi-row"><p>${esc(p)}</p><div class="mi-grat">${gr.concat("").slice(0, 3).map((g, i) => `<input data-mg="${i}" value="${esc(g)}" maxlength="120" placeholder="एक लाइन…" autocomplete="off" aria-label="कृतज्ञता">`).join("")}</div></div></details></div>
      <h3>पछिल्ला ३० दिनको आकाश</h3><div class="mn-sky" id="mnSky"></div><p class="dn-m mn-sd" id="mnSd">कुनै दिन थिचेर हेर्नुहोस्</p><p class="mn-in" id="mnIn"></p>
      <div class="mn-go"><button type="button" data-mt="hist">मनको पात्रो</button><button type="button" data-mt="ana">विश्लेषण</button></div>
      <div class="mi-rem"><label><input type="checkbox" id="miRemOn" ${M().remindOn ? "checked" : ""}> बेलुका सम्झाउनुहोस्</label><input type="time" id="miRemAt" aria-label="सम्झाउने समय" value="${esc(M().remind || "20:30")}"></div>`;
  }
  function paint(page, x, y, state, name) {
    x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y)); const b = blend(x, y), was = cur?.mood; if (name) b.mood = name; cur = { x, y, ...b };
    const pad = $("#mnPad", page), k = (f, c = b.c) => `rgb(${c.map(v => Math.round(v * f)).join()})`, dark = b.c[0] * .3 + b.c[1] * .59 + b.c[2] * .11 > 118, L = (x + 1) * 50 + "%", Tp = (1 - y) * 50 + "%";
    pad.style.color = dark ? "#111" : "#fff"; pad.style.background = `radial-gradient(circle at ${L} ${Tp},${k(1)},${k(dark ? .87 : .72)})`;
    const d = $(".mn-d", pad); d.hidden = false; d.style.left = L; d.style.top = Tp; d.classList.toggle("live", state === "drag");
    $(".mn-w", pad).innerHTML = `<span>${b.mood}</span><small>${state === "saved" ? "राखियो ✓" : esc(MOODS.find(m => m[0] === b.mood)[3])}</small>`;
    if (state === "drag" && was && was !== b.mood) try { navigator.vibrate?.(6); } catch {}
    const w = $(".mn-ws", page); w.querySelectorAll("button").forEach(q => { const on = q.dataset.mm === b.mood; q.setAttribute("aria-pressed", on); if (on) w.scrollLeft = q.offsetLeft - (w.clientWidth - q.offsetWidth) / 2; });
  }
  function keep(page, name) {
    const r = M().days[today()] || {}, pos = [+cur.x.toFixed(2), +cur.y.toFixed(2)];
    save({ mood: cur.mood, pos, energy: Math.max(1, Math.min(5, Math.round((cur.y + 1) * 2) + 1)) });      // the up/down of the sky is the day's energy
    try { navigator.vibrate?.(16); } catch {} paint(page, cur.x, cur.y, "saved", name || cur.mood); $("#mnAfter", page).hidden = false; showTip(page); sky(page, 29);
  }
  function showTip(page) { const t = tip(M().days[today()]?.mood); $("#mnTip", page).innerHTML = `<span>${t[0]}</span><button type="button" data-tip="${t[2]}">${t[1]}</button>`; }
  function sky(page, sel) {
    const L = days30(); skySel = sel; $("#mnSky", page).innerHTML = L.map((x, i) => `<button type="button" data-sky="${i}" aria-pressed="${i === sel}" aria-label="${i === 29 ? "आज" : np(29 - i) + " दिनअघि"}: ${x.r?.mood ? esc(x.r.mood) : "खाली"}" ${x.r ? `style="--c:${colour(x.r) || "#888"}"` : ""}></button>`).join("");
    if (sel != null) $("#mnSd", page).innerHTML = `<span>${sel === 29 ? "आज" : np(29 - sel) + " दिनअघि"}</span> · <span>${L[sel].r?.mood ? esc(L[sel].r.mood) : "छानेको छैन"}</span>${L[sel].r?.why?.length ? ` · <span>${L[sel].r.why.map(esc).join(", ")}</span>` : ""}`;
    const t = insight(), e = $("#mnIn", page); e.innerHTML = t; e.hidden = !t;
  }
  function bindToday(page) {
    const r = M().days[today()], pad = $("#mnPad", page), S0 = $("#mnSky", page); cur = null; sky(page, null); let down = false;
    if (r?.mood) { const p = place(r) || [0, 0]; paint(page, p[0], p[1], "saved", r.mood); showTip(page); }
    const at = e => { const b = pad.getBoundingClientRect(); paint(page, (e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2, "drag"); };
    pad.onpointerdown = e => { if (!e.isPrimary) return; down = true; try { pad.setPointerCapture(e.pointerId); } catch {} at(e); }; pad.onpointermove = e => { if (down) at(e); };
    pad.onpointerup = () => { if (down) { down = false; keep(page); } }; pad.onpointercancel = () => { if (down) { down = false; render(); } };
    pad.onkeydown = e => { const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (k) { e.preventDefault(); paint(page, (cur?.x || 0) + k[0], (cur?.y || 0) + k[1], "drag"); } else if ((e.key === "Enter" || e.key === " ") && cur) { e.preventDefault(); keep(page); } };
    $(".mn-ws", page).onclick = e => { const m = e.target.closest("[data-mm]")?.dataset.mm; if (m) { paint(page, POS[m][0], POS[m][1], "drag", m); keep(page, m); } };
    page.querySelectorAll("[data-why]").forEach(b => { b.onclick = () => { const w = new Set(M().days[today()]?.why || []), k = b.dataset.why; w.has(k) ? w.delete(k) : w.add(k); save({ why: [...w] }); b.setAttribute("aria-pressed", w.has(k)); }; });
    page.querySelectorAll("[data-mv]").forEach(b => { b.onclick = () => { const [k, v] = b.dataset.mv.split(":"), now = M().days[today()]?.[k] === +v ? null : +v; save({ [k]: now }); b.parentElement.querySelectorAll("button").forEach(q => q.classList.toggle("on", q === b && now != null)); $(`[data-lv="${k}"]`, page).textContent = now == null ? "" : k === "sleep" ? np(now) + " घण्टा" : LVL.stress[now - 1]; }; });
    page.querySelectorAll("[data-mg]").forEach(i => { i.onchange = () => save({ grat: [...page.querySelectorAll("[data-mg]")].map(x => x.value.trim()).filter(Boolean) }); });
    $(".mn-more", page).ontoggle = e => { more = e.target.open; };
    const pick = e => { const b = S0.getBoundingClientRect(), i = Math.floor((e.clientX - b.left) / b.width * 30); if (i >= 0 && i < 30 && i !== skySel) sky(page, i); };
    S0.onclick = e => { const b = e.target.closest("[data-sky]"); if (b) sky(page, +b.dataset.sky); }; S0.onpointermove = e => { if (e.buttons) pick(e); };
    $("#mnTip", page).onclick = e => {
      const a = e.target.closest("[data-tip]")?.dataset.tip, D = window.MeroDin; if (!a) return;
      if (a === "breath") breathe(); else if (a === "write") $("#homeDiaryFab").click();
      else if (a === "rest" && D) { const x = D.moveRest(); D.toast("बाँकी काम भोलि सारियो", () => { x.undo(); showTip(page); }); showTip(page); }
      else if (a === "call" && D) { const late = D.hourNow() >= 17.5; D.addItem({ t: "मन पर्ने मान्छेलाई फोन गर्ने", d: late ? D.addD(D.ymd(), 1) : D.ymd(), h: 18 }); toast(late ? "भोलि बेलुका ६ बजे सम्झाउनेछु" : "बेलुका ६ बजे सम्झाउनेछु"); e.target.closest("button").disabled = true; }
    };
  }
  function breathe() {
    const b = document.createElement("div"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, T = []; b.className = "mn-br"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "सास फेर्ने अभ्यास"); b.innerHTML = `<i></i><b>सास लिनुहोस्</b><button type="button">पुग्यो</button>`; document.body.appendChild(b);
    const stop = () => { T.forEach(clearTimeout); b.remove(); document.removeEventListener("keydown", key); }, key = e => { if (e.key === "Escape") stop(); }; document.addEventListener("keydown", key); $("button", b).onclick = stop; $("button", b).focus();
    let at = 60; for (let r = 0; r < 4; r++) for (const [s, n, z] of [["सास लिनुहोस्", 4, 1.6], ["रोक्नुहोस्", 4, 1.6], ["बिस्तारै छोड्नुहोस्", 6, .7]]) { T.push(setTimeout(() => { const i = $("i", b); $("b", b).textContent = s; i.style.transition = calm ? "none" : `transform ${n}s ease-in-out`; i.style.transform = `scale(${z})`; try { navigator.vibrate?.(10); } catch {} }, at)); at += n * 1000; }
    T.push(setTimeout(() => { stop(); toast("राम्रो भयो। मन फेरिए फेरि सार्नुहोस्।"); }, at));
  }

  function histHTML() {
    const MM = window.MeroMoney, D = allDays(), base = histAnchor || today();
    const m = MM?.monthOf ? MM.monthOf(base) : { start: base.slice(0, 8) + "01", end: base, name: base.slice(0, 7), year: "" };
    const cells = []; const pad = new Date(dms(m.start)).getUTCDay(); for (let i = 0; i < pad; i++) cells.push(`<span></span>`);
    for (let d = m.start, n = 1; d <= m.end; d = addD(d, 1), n++) { const x = D[d]; cells.push(`<button type="button" data-hd="${d}" class="${d === histDay ? "sel" : ""}${d === today() ? " now" : ""}${d > today() ? " fut" : ""}" style="${x ? "--c:" + (colour(x) || MC[x.mood] || "#555") : ""}"><i></i><small>${np(n)}</small></button>`); }
    const x = histDay && D[histDay];
    const pages = histDay ? (S().entries || []).filter(e => !e.tripNote && (e.date || ymd(e.created)) === histDay) : [];
    return `<div class="mi-mon"><button type="button" data-hm="-1">‹</button><b>${esc(m.name)} ${np(m.year)}</b><button type="button" data-hm="1" ${m.end >= today() ? "disabled" : ""}>›</button></div>
      <div class="mi-cal">${["आ", "सो", "म", "बु", "बि", "शु", "श"].map(w => `<span class="w">${w}</span>`).join("")}${cells.join("")}</div>
      <div class="mi-legend">${MOODS.map(m2 => `<span><i style="background:${m2[1]}"></i>${m2[0]}</span>`).join("")}</div>
      ${histDay ? `<section class="mi-card mi-day"><p class="mi-sub">${esc(histDay)}</p>${x ? `<p class="mi-today"><i style="background:${MC[x.mood]}"></i><b>${esc(x.mood)}</b></p>
        <p class="mi-sub">${[x.energy ? "ऊर्जा " + LVL.energy[x.energy - 1] : "", x.stress ? "तनाव " + LVL.stress[x.stress - 1] : "", x.sleep != null ? "निद्रा " + np(x.sleep) + " घण्टा" : ""].filter(Boolean).join(" · ") || ""}</p>
        ${(x.grat || []).filter(Boolean).length ? `<ul class="mi-glist">${x.grat.filter(Boolean).map(g => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}` : `<p class="mi-sub">यो दिन मन राखिएको छैन।</p>`}
        ${pages.map(e => `<button type="button" class="mi-link" data-hp="${esc(e.id)}">डायरी: ${esc(e.title || "शीर्षकविहीन")} ›</button>`).join("")}</section>` : ""}`;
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
    const dist = MOODS.filter(m => cnt[m[0]]).map(m => `<i style="flex:${cnt[m[0]]};background:${m[1]}" title="${m[0]} ${cnt[m[0]]}"></i>`).join("");
    return `<div class="mi-kpi"><div><small>धेरै आएको मन</small><b style="color:${MC[top[0]]}">${esc(top[0])}</b><em>${np(top[1])} दिन</em></div><div><small>औसत निद्रा</small><b>${sl != null ? np(sl.toFixed(1)) : "—"}</b><em>घण्टा</em></div><div><small>औसत ऊर्जा</small><b>${en != null ? np(en.toFixed(1)) : "—"}</b><em>/ ५</em></div><div><small>कृतज्ञता</small><b>${np(grats)}</b><em>कुरा</em></div></div>
      <p class="mi-sub">पछिल्ला ३० दिन (${np(days.length)} दिन राखिएको)</p>
      <div class="mi-dist">${dist}</div>
      <div class="mi-legend">${MOODS.filter(m => cnt[m[0]]).map(m => `<span><i style="background:${m[1]}"></i>${m[0]} ${np(cnt[m[0]])}</span>`).join("")}</div>
      ${ins.map(t => `<p class="mi-ins">${t}</p>`).join("")}
      <p class="mi-sub" style="margin-top:14px">हप्ताअनुसार ऊर्जा र तनाव</p>
      <div class="mi-bars">${wk.map(([e, s]) => `<div><i style="height:${(e / 5 * 100).toFixed(0)}%" class="e"></i><i style="height:${(s / 5 * 100).toFixed(0)}%" class="s"></i></div>`).join("")}</div>
      <p class="mi-legend"><span><i style="background:#3DBE8B"></i>ऊर्जा</span><span><i style="background:#B07D48"></i>तनाव</span></p>`;
  }

  function bind(page) {
    page.querySelectorAll("[data-mt]").forEach(b => b.onclick = () => { tab = b.dataset.mt; render(); window.scrollTo({ top: 0, behavior: "instant" }); });
    const ro = $("#miRemOn", page); if (ro) ro.onchange = () => { M().remindOn = ro.checked; app().persist(); if (ro.checked && "Notification" in window && Notification.permission === "default") Notification.requestPermission(); };
    const ra = $("#miRemAt", page); if (ra) ra.onchange = () => { M().remind = ra.value || "20:30"; app().persist(); toast("सम्झना " + np(M().remind) + " मा"); };
    page.querySelectorAll("[data-hd]").forEach(b => b.onclick = () => { histDay = b.dataset.hd; render(); });
    page.querySelectorAll("[data-hm]").forEach(b => b.onclick = () => { const MM = window.MeroMoney; if (!MM) return; const m = MM.monthOf(histAnchor || today()); histAnchor = +b.dataset.hm < 0 ? addD(m.start, -1) : addD(m.end, 1); if (histAnchor > today()) histAnchor = null; histDay = null; render(); });
    page.querySelectorAll("[data-hp]").forEach(b => b.onclick = () => { const e = (S().entries || []).find(x => x.id === b.dataset.hp); if (e) app().openPostView(e); });
  }

  // बेलुकाको नरम सम्झना (एप खुला/पृष्ठभूमिमा हुँदा, दिनमा एक पटक)
  function remindTick() {
    if (!app()) return; const m = M(); if (!m.remindOn || m.days[today()] || m.notified === today()) return;
    const now = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
    if (now < (m.remind || "20:30")) return;
    m.notified = today(); app().persist();
    const msg = "आज मन कस्तो रह्यो? एक थिचाइमै राख्नुहोस्।";
    toast(msg);
    try { if ("Notification" in window && Notification.permission === "granted") navigator.serviceWorker?.ready.then(r => r.showNotification("Mero Diary · मेरो मन", { body: msg, tag: "mero-mind", icon: "./icons/icon.svg" })); } catch {}
  }

  function boot() {
    if (!app() || !$("#page-mind")) return setTimeout(boot, 300);
    const p = $("#page-mind");
    let was = false; new MutationObserver(() => { const on = p.classList.contains("active"); if (on && !was) { tab = "today"; render(); } was = on; }).observe(p, { attributes: true, attributeFilter: ["class"] });
    setInterval(() => { remindTick(); }, 60 * 1000); setTimeout(remindTick, 5000);
  }
  window.MeroMind = { MOODS, COLORS: MC, SCORE, days: allDays, render,
    moodEntries: () => Object.entries(allDays()).map(([date, r]) => ({ date, mood: r.mood })) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
