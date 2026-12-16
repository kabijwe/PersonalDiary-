/* Mero Diary · मेरो मन — दिनको मूड, ऊर्जा, तनाव, निद्रा र कृतज्ञता (लेख्ने पानाबाट छुट्टै)
   Minimal, one question per screen, colour-psychology moods, gentle streak with a weekly rest day,
   history calendar and 30-day analysis. Data: state.mind.days["YYYY-MM-DD"]. Old diary-page moods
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
  const PROMPTS = ["आज कसले तपाईंलाई हँसायो?", "आज कुन सानो कुराले मन छोयो?", "आज कसलाई धन्यवाद भन्न मन लाग्यो?", "आज के कुरा सजिलो भयो?", "आजको सबैभन्दा मीठो क्षण?",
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
  function streak() {
    const D = allDays(); let d = D[today()] ? today() : addD(today(), -1), n = 0, rest = [];
    for (let i = 0; i < 400; i++) {
      if (D[d]) n++;
      else { if (rest.some(r => dms(r) - dms(d) < 7 * 864e5)) break; rest.push(d); }      // हप्तामा एक आराम दिन
      d = addD(d, -1);
    }
    return n;
  }

  /* ---------- गृहपृष्ठको सानो कार्ड ---------- */
  function homeCard() {
    $("#mindHome")?.remove(); return; // गृहपृष्ठमा मूड कार्ड नदेखाउने (प्रयोगकर्ताको अनुरोध)
    const home = $("#page-home"); if (!home || !app()) return;
    let card = $("#mindHome"); const anchor = $("#timeCard");
    if (!card) { card = document.createElement("section"); card.id = "mindHome"; card.className = "mind-home"; (anchor ? anchor.insertAdjacentElement("afterend", card) : home.prepend(card)); }
    const r = M().days[today()], h = +new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", hour12: false }).format(new Date());
    const name = (() => { try { return (JSON.parse(localStorage.getItem("mero.auth") || "{}").name || "").split(/\s+/)[0]; } catch { return ""; } })();
    const greet = h < 11 ? "शुभ प्रभात" : h < 17 ? "नमस्ते" : "शुभ साँझ";
    card.innerHTML = r
      ? `<button type="button" class="mh-done" data-mind-go><i style="background:${MC[r.mood] || "#555"}"></i><span>आज मन <b>${esc(r.mood)}</b>${r.energy || r.sleep != null || (r.grat || []).length ? "" : " · बाँकी थप्नुहोस्"}</span><em>${np(streak())} दिन ›</em></button>`
      : `<p class="mh-hi">${greet}${name ? ", " + esc(name) : ""}</p><p class="mh-q">आज मन कस्तो छ?</p><div class="mh-dots">${MOODS.map(m => `<button type="button" data-mh="${m[0]}" aria-label="${m[0]}" title="${m[0]}" style="--c:${m[1]}"></button>`).join("")}</div>`;
    card.querySelectorAll("[data-mh]").forEach(b => b.onclick = () => { save({ mood: b.dataset.mh }); toast("आजको मन: " + b.dataset.mh + " · सुरक्षित"); flow = { step: 1 }; app().showPage("mind"); });
    card.querySelector("[data-mind-go]")?.addEventListener("click", () => { tab = "today"; app().showPage("mind"); });
  }

  function save(patch) {
    const d = today(), r = (M().days[d] ||= { at: Date.now() });
    Object.assign(r, patch, { updated: Date.now() }); app().persist(); homeCard();
  }

  /* ---------- पेज ---------- */
  let tab = "today", flow = null, histAnchor = null, histDay = null;
  function render() {
    const page = $("#page-mind"); if (!page || !app()) return;
    page.innerHTML = `<div class="mind">
      <header class="mi-top"><p class="eyebrow">मेरो मन</p><nav class="mi-tabs">${[["today", "आज"], ["hist", "इतिहास"], ["ana", "विश्लेषण"]].map(([k, l]) => `<button type="button" data-mt="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("")}</nav></header>
      <div class="mi-body">${tab === "today" ? todayHTML() : tab === "hist" ? histHTML() : anaHTML()}</div></div>`;
    bind(page);
  }

  function dots(step, n = 3) { return `<div class="mi-steps">${[...Array(n)].map((_, i) => `<i class="${i === step ? "on" : ""}"></i>`).join("")}</div>`; }
  function todayHTML() {
    const r = M().days[today()] || {};
    if (!flow && r.mood) return doneHTML();
    flow ||= { step: 0 };
    const sel = flow.mood || r.mood, c = sel ? MC[sel] : "#3a3a3a";
    if (flow.step === 0) return `<section class="mi-card mi-s0">
        <p class="mi-q">आज मन कस्तो छ?</p>
        <div class="mi-orb" style="--c:${c}"><span>${sel ? esc(sel) : ""}</span></div>
        <p class="mi-sub">${sel ? esc(MOODS.find(m => m[0] === sel)[3]) : "एउटा रङ छान्नुहोस्"}</p>
        <div class="mi-moods">${MOODS.map(m => `<button type="button" data-mm="${m[0]}" class="${m[0] === sel ? "on" : ""}" style="--c:${m[1]}"><i></i><small>${m[0]}</small></button>`).join("")}</div>
        <div class="mi-act"><button type="button" class="mi-link" data-mi-quick ${sel ? "" : "disabled"}>यत्ति नै सुरक्षित</button><button type="button" class="mi-next" data-mi-next ${sel ? "" : "disabled"}>अर्को ›</button></div>
        ${dots(0)}</section>`;
    if (flow.step === 1) {
      const row = (k, label, vals, cur) => `<div class="mi-row"><p>${label}${cur != null ? ` <b>${esc(k === "sleep" ? np(cur) + " घण्टा" : LVL[k][cur - 1])}</b>` : ""}</p><div class="mi-opts">${vals.map(v => `<button type="button" data-mv="${k}:${v}" class="${cur === v ? "on" : ""}">${k === "sleep" ? (v >= 10 ? np(10) + "+" : np(v)) : np(v)}</button>`).join("")}</div></div>`;
      return `<section class="mi-card">
        ${row("energy", "ऊर्जा", [1, 2, 3, 4, 5], flow.energy ?? r.energy ?? null)}
        ${row("stress", "तनाव", [1, 2, 3, 4, 5], flow.stress ?? r.stress ?? null)}
        ${row("sleep", "हिजो रातको निद्रा", [4, 5, 6, 7, 8, 9, 10], flow.sleep ?? r.sleep ?? null)}
        <div class="mi-act"><button type="button" class="mi-link" data-mi-back>‹ पछाडि</button><button type="button" class="mi-link" data-mi-skip>छोड्नुहोस्</button><button type="button" class="mi-next" data-mi-next>अर्को ›</button></div>
        ${dots(1)}</section>`;
    }
    const gr = flow.grat || r.grat || [""], p = PROMPTS[Math.floor(dms(today()) / 864e5) % PROMPTS.length];
    return `<section class="mi-card">
      <p class="mi-sub">आजको प्रश्न</p><p class="mi-q">${esc(p)}</p>
      <div class="mi-grat">${gr.map((g, i) => `<input data-mg="${i}" value="${esc(g)}" maxlength="120" placeholder="एक लाइन…" autocomplete="off">`).join("")}</div>
      ${gr.length < 3 ? `<button type="button" class="mi-link" data-mi-more>+ अर्को कुरा</button>` : ""}
      <div class="mi-act"><button type="button" class="mi-link" data-mi-back>‹ पछाडि</button><button type="button" class="mi-next" data-mi-save>सुरक्षित गर्नुहोस्</button></div>
      ${dots(2)}</section>`;
  }
  function doneHTML() {
    const r = M().days[today()], D = allDays(), n = streak();
    const cells = []; for (let i = 59; i >= 0; i--) { const d = addD(today(), -i), x = D[d]; cells.push(`<i title="${d}" class="${d === today() ? "now" : ""}" style="${x ? "background:" + (MC[x.mood] || "#555") : ""}"></i>`); }
    const wk = []; for (let i = 0; i < 7; i++) { const x = D[addD(today(), -i)]; if (x) wk.push(SCORE[x.mood] || 3); }
    const good = wk.filter(s => s >= 4).length;
    return `<section class="mi-card mi-done">
      <div class="mi-ok" style="--c:${MC[r.mood]}">✓</div>
      <p class="mi-q">धन्यवाद</p>
      <p class="mi-sub">${np(n)} दिन लगातार${n >= 7 ? " · हप्तामा एक दिन छुटे पनि लहर टुट्दैन" : ""}</p>
      <p class="mi-today"><i style="background:${MC[r.mood]}"></i>${esc(r.mood)}${r.energy ? " · ऊर्जा " + esc(LVL.energy[r.energy - 1]) : ""}${r.stress ? " · तनाव " + esc(LVL.stress[r.stress - 1]) : ""}${r.sleep != null ? " · निद्रा " + np(r.sleep) + " घण्टा" : ""}</p>
      ${(r.grat || []).filter(Boolean).length ? `<ul class="mi-glist">${r.grat.filter(Boolean).map(g => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
      <div class="mi-year">${cells.join("")}</div>
      <p class="mi-sub">${wk.length ? `यो हप्ता ${np(wk.length)} मध्ये ${np(good)} दिन मन हलुका रह्यो।` : ""}</p>
      <button type="button" class="mi-link" data-mi-edit>बदल्नुहोस्</button>
      <div class="mi-rem"><label><input type="checkbox" id="miRemOn" ${M().remindOn ? "checked" : ""}> बेलुका सम्झाउनुहोस्</label><input type="time" id="miRemAt" value="${esc(M().remind || "20:30")}"></div>
    </section>`;
  }

  function histHTML() {
    const MM = window.MeroMoney, D = allDays(), base = histAnchor || today();
    const m = MM?.monthOf ? MM.monthOf(base) : { start: base.slice(0, 8) + "01", end: base, name: base.slice(0, 7), year: "" };
    const cells = []; const pad = new Date(dms(m.start)).getUTCDay(); for (let i = 0; i < pad; i++) cells.push(`<span></span>`);
    for (let d = m.start, n = 1; d <= m.end; d = addD(d, 1), n++) { const x = D[d]; cells.push(`<button type="button" data-hd="${d}" class="${d === histDay ? "sel" : ""}${d === today() ? " now" : ""}${d > today() ? " fut" : ""}" style="${x ? "--c:" + (MC[x.mood] || "#555") : ""}"><i></i><small>${np(n)}</small></button>`); }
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
    page.querySelectorAll("[data-mt]").forEach(b => b.onclick = () => { tab = b.dataset.mt; if (tab === "today" && M().days[today()]) flow = null; render(); });
    page.querySelectorAll("[data-mm]").forEach(b => b.onclick = () => { flow.mood = b.dataset.mm; render(); });
    const keepGrat = () => { const ins = [...page.querySelectorAll("[data-mg]")]; if (ins.length) flow.grat = ins.map(i => i.value); };
    page.querySelector("[data-mi-quick]")?.addEventListener("click", () => { save({ mood: flow.mood }); flow = null; toast("सुरक्षित भयो।"); render(); });
    page.querySelector("[data-mi-next]")?.addEventListener("click", () => { if (flow.step === 0) save({ mood: flow.mood }); if (flow.step === 1) save({ energy: flow.energy ?? null, stress: flow.stress ?? null, sleep: flow.sleep ?? null }); flow.step++; render(); });
    page.querySelector("[data-mi-skip]")?.addEventListener("click", () => { flow.step++; render(); });
    page.querySelectorAll("[data-mi-back]").forEach(b => b.onclick = () => { keepGrat(); flow.step = Math.max(0, flow.step - 1); render(); });
    page.querySelectorAll("[data-mv]").forEach(b => b.onclick = () => { const [k, v] = b.dataset.mv.split(":"); flow[k] = flow[k] === +v ? null : +v; render(); });
    page.querySelector("[data-mi-more]")?.addEventListener("click", () => { keepGrat(); flow.grat = (flow.grat || [""]).concat(""); render(); page.querySelectorAll("[data-mg]")[flow.grat.length - 1]?.focus(); });
    page.querySelector("[data-mi-save]")?.addEventListener("click", () => { keepGrat(); save({ grat: (flow.grat || []).map(s => s.trim()).filter(Boolean) }); flow = null; render(); });
    page.querySelector("[data-mi-edit]")?.addEventListener("click", () => { const r = M().days[today()]; flow = { step: 0, mood: r.mood, energy: r.energy, stress: r.stress, sleep: r.sleep, grat: (r.grat || []).length ? r.grat.slice() : [""] }; render(); });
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
    new MutationObserver(() => { if (p.classList.contains("active")) render(); }).observe(p, { attributes: true, attributeFilter: ["class"] });
    homeCard(); setInterval(() => { remindTick(); }, 60 * 1000); setTimeout(remindTick, 5000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") homeCard(); });
  }
  window.MeroMind = { MOODS, COLORS: MC, SCORE, days: allDays, render, homeCard,
    moodEntries: () => Object.entries(allDays()).map(([date, r]) => ({ date, mood: r.mood })) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
