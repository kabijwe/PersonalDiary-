/* Mero Diary · features.js — writing helpers, search, insights, settings tools.
   Everything here works on this phone; it reads/writes the diary through window.MeroApp. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = () => window.MeroApp;
  const toast = m => { if (app()?.toast) app().toast(m); };
  const nptDate = (ms = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(ms));
  const nptHM = (ms = Date.now()) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms));
  const ls = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const entries = () => (app()?.state?.entries || []).filter(e => !e.tripNote);

  /* ───────── 6 · बोलेर लेख्ने, 7 · ड्राफ्ट, 9 · दैनिक प्रश्न, 10 · टेम्प्लेट ───────── */
  const PROMPTS = ["आज कुन क्षणले मुस्कान ल्यायो?", "आज के नयाँ सिकियो?", "कसलाई धन्यवाद भन्न मन छ?", "आज के गाह्रो लाग्यो, र कसरी पार गरियो?", "भोलि के गर्न चाहनुहुन्छ?", "आजको मौसमले मनलाई कस्तो बनायो?", "बाल्यकालको कुन सम्झना आज आयो?", "आज आफूलाई के भन्न चाहनुहुन्छ?", "आज कुन कुरामा गर्व लाग्यो?", "यो हप्ताको सबैभन्दा राम्रो पल कुन थियो?"];
  const TEMPLATES = {
    "यात्रा": "कहाँ गएँ: \nकोसँग: \nबाटोमा देखेको: \nसबैभन्दा राम्रो पल: \nफेरि जाने हो? ",
    "कृतज्ञता": "आज म यी कुरामा कृतज्ञ छु:\n१. \n२. \n३. \nकिन: ",
    "सपना": "सपनामा के देखेँ: \nकस्तो महसुस भयो: \nयसले के सम्झायो: ",
    "बैठक": "बैठक: \nउपस्थित: \nमुख्य कुरा: \nनिर्णय: \nअर्को काम (को, कहिले): ",
    "लक्ष्य": "यो हप्ताको लक्ष्य: \nआज के गरेँ: \nबाधा: \nभोलिको एउटा काम: "
  };
  const DRAFT = "mero.composer.draft";
  function bootComposer() {
    const dlg = $("#editorDialog"), body = $("#entryContent"), title = $("#entryTitle"), tools = $("#editorDialog .cmp-tools");
    if (!dlg || !body || !tools || dlg.dataset.feat) return;
    dlg.dataset.feat = "1";
    // prompt + template chips above the text box
    const bar = document.createElement("div"); bar.className = "ft-chips"; bar.setAttribute("aria-label", "लेख्न सहयोग");
    bar.innerHTML = `<button type="button" data-ft-prompt>✦ आजको प्रश्न</button>` + Object.keys(TEMPLATES).map(k => `<button type="button" data-ft-tpl="${k}">${k}</button>`).join("");
    body.parentElement.insertBefore(bar, body);
    bar.addEventListener("click", e => {
      // only this module's own chips; other chips in the same row (features2/3, writing tools) have their own handlers
      const b = e.target.closest("[data-ft-prompt],[data-ft-tpl]"); if (!b) return;
      if (b.hasAttribute("data-ft-prompt")) {
        const q = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
        if (!title.value.trim()) title.value = q; else insertText("\n\n" + q + "\n");
      } else insertText((body.value.trim() ? "\n\n" : "") + TEMPLATES[b.dataset.ftTpl]);
      body.dispatchEvent(new Event("input", { bubbles: true })); body.focus();
    });
    function insertText(t) { const s = body.selectionStart ?? body.value.length, e2 = body.selectionEnd ?? s; body.value = body.value.slice(0, s) + t + body.value.slice(e2); body.selectionStart = body.selectionEnd = s + t.length; }
    // dictation
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const mic = document.createElement("button"); mic.type = "button"; mic.className = "cmp-tool ft-dict"; mic.title = "बोलेर लेख्नुहोस्"; mic.setAttribute("aria-label", "बोलेर लेख्नुहोस्");
    mic.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h2M8 8v8M12 5v14M16 8v8M20 12h-2"/></svg>`;
    tools.insertBefore(mic, $("#cmpCount"));
    let rec = null;
    mic.onclick = () => {
      if (!SR) return toast("यो ब्राउजरमा बोलेर लेख्ने सुविधा छैन (Chrome मा चल्छ)।");
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = "ne-NP"; rec.interimResults = true; rec.continuous = true;
      let base = body.value; const start = base && !/\s$/.test(base) ? base + " " : base;
      rec.onresult = ev => { let fin = "", tmp = ""; for (let i = 0; i < ev.results.length; i++) { const r = ev.results[i]; (r.isFinal ? (fin += r[0].transcript) : (tmp += r[0].transcript)); } body.value = start + fin + tmp; body.dispatchEvent(new Event("input", { bubbles: true })); };
      rec.onerror = ev => { toast(ev.error === "not-allowed" ? "माइक्रोफोन अनुमति दिनुहोस्।" : "बोलेको बुझ्न सकिएन।"); };
      rec.onend = () => { rec = null; mic.classList.remove("on"); };
      try { rec.start(); mic.classList.add("on"); toast("बोल्नुहोस्… फेरि थिच्दा रोकिन्छ।"); } catch { rec = null; }
    };
    // draft autosave for new posts
    const save = () => { if (!dlg.open || $("#entryId").value) return; const d = { title: title.value, content: body.value, at: Date.now() }; if (d.title.trim() || d.content.trim().length > 20) ls.set(DRAFT, d); };
    let t = 0; [title, body].forEach(el => el.addEventListener("input", () => { clearTimeout(t); t = setTimeout(save, 600); }));
    window.addEventListener("mero:entry-saved", () => { clearTimeout(t); localStorage.removeItem(DRAFT); });
    new MutationObserver(() => {
      if (!dlg.open) { if (rec) rec.stop(); return; }
      const d = ls.get(DRAFT, null), old = dlg.querySelector(".ft-draft"); if (old) old.remove();
      if (!d || $("#entryId").value || Date.now() - d.at > 7 * 864e5 || d.content === body.value) return;
      const n = document.createElement("div"); n.className = "ft-draft";
      n.innerHTML = `<span>अघिल्लो नसकेको पाना छ (${esc((d.title || d.content).slice(0, 30))}…)</span><button type="button" data-r>फर्काउनुहोस्</button><button type="button" data-x>हटाउनुहोस्</button>`;
      bar.parentElement.insertBefore(n, bar);
      n.querySelector("[data-r]").onclick = () => { title.value = d.title; body.value = d.content; body.dispatchEvent(new Event("input", { bubbles: true })); n.remove(); };
      n.querySelector("[data-x]").onclick = () => { localStorage.removeItem(DRAFT); n.remove(); };
    }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
  }

  /* ───────── 8 · ट्याग, 12 · गहिरो खोज (डायरी सूची) ───────── */
  const filt = { tag: "", mood: "", media: "", from: "", to: "" };
  function bootDiaryFilters() {
    const list = $("#diaryList"), search = $("#diarySearch"); if (!list || !search || $("#ftFilters")) return;
    const box = document.createElement("div"); box.id = "ftFilters"; box.className = "ft-filters";
    box.innerHTML = `<div class="ft-tags" id="ftTags"></div>
      <div class="ft-row"><select id="ftMood" aria-label="मूड"><option value="">सबै मूड</option><option>शान्त</option><option>खुसी</option><option>उत्साहित</option><option>सोचमग्न</option><option>उदास</option><option>कृतज्ञ</option></select>
      <select id="ftMedia" aria-label="मिडिया"><option value="">सबै पाना</option><option value="image">तस्बिर भएका</option><option value="video">भिडियो भएका</option><option value="audio">आवाज भएका</option><option value="none">शब्द मात्र</option></select></div>
      <div class="ft-row"><label>देखि<input type="date" id="ftFrom"></label><label>सम्म<input type="date" id="ftTo"></label><button type="button" class="small-btn" id="ftReset">सफा</button></div>
      <p class="ft-count" id="ftCount"></p>`;
    list.parentElement.insertBefore(box, list);
    $("#ftMood").onchange = e => { filt.mood = e.target.value; apply(); };
    $("#ftMedia").onchange = e => { filt.media = e.target.value; apply(); };
    $("#ftFrom").onchange = e => { filt.from = e.target.value; apply(); };
    $("#ftTo").onchange = e => { filt.to = e.target.value; apply(); };
    $("#ftReset").onclick = () => { Object.keys(filt).forEach(k => filt[k] = ""); ["ftMood", "ftMedia", "ftFrom", "ftTo"].forEach(id => $("#" + id).value = ""); search.value = ""; search.dispatchEvent(new Event("input")); apply(); };
    new MutationObserver(() => apply()).observe(list, { childList: true });
    apply();
  }
  // ट्याग फिल्ड र पानाभित्र लेखिएका #ह्यासट्याग दुवै (एउटै पानामा एउटा ट्याग एक पटक मात्र गनिन्छ)
  function tagsOf(e) {
    const a = String(e.tags || "").split(/[,#،]/).map(t => t.trim()).filter(Boolean);
    const b = [...String(e.content || "").matchAll(/(^|\s)#([^\s#.,।!?;:()"']+)/g)].map(m => m[2]);
    return [...new Set([...a, ...b])];
  }
  function apply() {
    const list = $("#diaryList"); if (!list) return;
    const all = entries(), counts = {};
    all.forEach(e => tagsOf(e).forEach(t => counts[t] = (counts[t] || 0) + 1));
    const tags = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 20);
    const tb = $("#ftTags"); if (tb) tb.innerHTML = tags.length ? tags.map(([t, n]) => `<button type="button" class="${filt.tag === t ? "on" : ""}" data-tag="${esc(t)}">#${esc(t)} <small>${np(n)}</small></button>`).join("") : `<small class="ft-hint">पानामा “थप विकल्प → ट्याग” राख्दा यहाँ ट्याग देखिन्छ।</small>`;
    tb?.querySelectorAll("[data-tag]").forEach(b => b.onclick = () => { filt.tag = filt.tag === b.dataset.tag ? "" : b.dataset.tag; apply(); });
    let shown = 0, total = 0;
    list.querySelectorAll("[data-entry-open]").forEach(row => {
      const e = all.find(x => x.id === row.dataset.entryOpen); if (!e) return; total++;
      const types = (e.media || []).map(m => (m.type || "").split("/")[0]);
      const ok = (!filt.tag || tagsOf(e).includes(filt.tag)) && (!filt.mood || e.mood === filt.mood) &&
        (!filt.media || (filt.media === "none" ? !types.length : types.includes(filt.media))) &&
        (!filt.from || e.date >= filt.from) && (!filt.to || e.date <= filt.to) && (!window.MeroFeatures?.extraFilter || window.MeroFeatures.extraFilter(e));
      row.hidden = !ok; if (ok) shown++;
    });
    const any = Object.values(filt).some(Boolean), c = $("#ftCount"); if (c) c.textContent = any ? `${np(shown)} / ${np(total)} पाना` : "";
  }

  /* ───────── 14 · मूड/ऊर्जा ग्राफ, 15 · वर्षको सारांश, 13 · यही दिन ───────── */
  const MOOD_SCORE = { "उत्साहित": 5, "खुसी": 4, "कृतज्ञ": 4, "शान्त": 3, "सोचमग्न": 2.5, "उदास": 1 };
  function renderInsights2() {
    const host = $("#diaryInsights"); if (!host) return;
    let box = $("#ftInsights"); if (!box) { box = document.createElement("section"); box.id = "ftInsights"; box.className = "ft-insights"; host.after(box); }
    const all = entries(); if (!all.length) { box.innerHTML = ""; return; }
    const today = nptDate(), days = [];
    for (let i = 29; i >= 0; i--) days.push(nptDate(Date.now() - i * 864e5));
    const byDay = d => all.filter(e => e.date === d);
    const W = 320, H = 90, step = W / 29;
    const pt = (vals, k) => vals.map((v, i) => v == null ? null : [i * step, H - 8 - (v - 1) / 4 * (H - 20)]).map((p, i, a) => p ? `${a.slice(0, i).some(Boolean) && a[i - 1] ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}` : "").join("");
    const avg = (arr, f) => { const v = arr.map(f).filter(x => Number.isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const mood = days.map(d => avg(byDay(d), e => MOOD_SCORE[e.mood])), energy = days.map(d => avg(byDay(d), e => e.energy)), stress = days.map(d => avg(byDay(d), e => e.stress));
    const dots = (vals, color) => vals.map((v, i) => v == null ? "" : `<circle cx="${(i * step).toFixed(1)}" cy="${(H - 8 - (v - 1) / 4 * (H - 20)).toFixed(1)}" r="2.4" fill="${color}"/>`).join("");
    const moodCount = {}; all.filter(e => days.includes(e.date)).forEach(e => moodCount[e.mood] = (moodCount[e.mood] || 0) + 1);
    const topMood = Object.entries(moodCount).sort((a, b) => b[1] - a[1])[0];
    // year summary
    const yr = today.slice(0, 4), inYear = all.filter(e => (e.date || "").startsWith(yr));
    const words = inYear.reduce((a, e) => a + String(e.content || "").split(/\s+/).filter(Boolean).length, 0);
    const media = inYear.reduce((a, e) => a + (e.media || []).length, 0);
    const places = new Set(((app().state.locationHistory) || []).filter(h => h.source === "gps" && String(new Date(h.timestamp).getFullYear()) === yr).map(h => h.label || h.place).filter(Boolean)).size;
    const best = inYear.filter(e => e.energy).sort((a, b) => (b.energy - (b.stress || 0)) - (a.energy - (a.stress || 0)))[0];
    // this day earlier years (also months ago)
    const md = today.slice(5), past = all.filter(e => e.date && e.date.slice(5) === md && e.date < today).sort((a, b) => b.date.localeCompare(a.date));
    box.innerHTML = `
      <div class="ft-card"><div class="ft-card-head"><b>पछिल्लो ३० दिन</b><span>${topMood ? "धेरैजसो “" + esc(topMood[0]) + "”" : ""}</span></div>
        <svg viewBox="-4 0 ${W + 8} ${H}" class="ft-chart" role="img" aria-label="मूड, ऊर्जा र तनावको ग्राफ">
          ${[1, 3, 5].map(v => `<line x1="0" x2="${W}" y1="${H - 8 - (v - 1) / 4 * (H - 20)}" y2="${H - 8 - (v - 1) / 4 * (H - 20)}" class="ft-grid"/>`).join("")}
          <path d="${pt(mood)}" class="ft-l mood"/><path d="${pt(energy)}" class="ft-l energy"/><path d="${pt(stress)}" class="ft-l stress"/>
          ${dots(mood, "#C40014")}${dots(energy, "#2e7d32")}${dots(stress, "#f57c00")}
        </svg>
        <div class="ft-legend"><span><i style="background:#C40014"></i>मूड</span><span><i style="background:#2e7d32"></i>ऊर्जा</span><span><i style="background:#f57c00"></i>तनाव</span><span class="ft-muted">${np(days.filter(d => byDay(d).length).length)} दिन लेखियो</span></div></div>
      <div class="ft-card"><div class="ft-card-head"><b>${np(yr)} को सारांश</b></div>
        <div class="ft-year"><span><b>${np(inYear.length)}</b><small>पाना</small></span><span><b>${np(words)}</b><small>शब्द</small></span><span><b>${np(media)}</b><small>तस्बिर/भिडियो</small></span><span><b>${np(places)}</b><small>ठाउँ</small></span></div>
        ${best ? `<button type="button" class="ft-best" data-open="${esc(best.id)}">सबैभन्दा ऊर्जावान दिन: <b>${esc(best.title || best.date)}</b> · ${np(best.date)}</button>` : ""}</div>
      ${past.length ? `<div class="ft-card"><div class="ft-card-head"><b>यही दिन, पहिले</b></div>${past.slice(0, 3).map(e => `<button type="button" class="ft-past" data-open="${esc(e.id)}"><small>${np(e.date.slice(0, 4))}</small><b>${esc(e.title || "पाना")}</b><span>${esc(String(e.content || "").slice(0, 70))}</span></button>`).join("")}</div>` : ""}`;
    box.querySelectorAll("[data-open]").forEach(b => b.onclick = () => app().openPostView(all.find(e => e.id === b.dataset.open)));
  }

  /* ───────── settings: 26 औँठाछाप, 29 नयाँ फोन, 30 install, 31 बिहानको सूचना, 33 थिम, 36 सर्भर, 37 सफाइ, 1 आफैँ GPS ───────── */
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; const b = $("#ftInstall"); if (b) b.hidden = false; });
  const THEMES = {
    "रातो-कालो (मूल)": { theme: "dark", accent: "#c40014", darkBg: "#000000", darkCard: "#111111", diaryBg: "#000000", diaryText: "#ffffff", diaryBold: "#e53935", two: "#15803d", three: "#d99a1c" },
    "रात्रि निलो": { theme: "dark", accent: "#1e88e5", darkBg: "#070b14", darkCard: "#111a2b", diaryBg: "#0b1220", diaryText: "#e8eefc", diaryBold: "#64b5f6", two: "#0f8f7a", three: "#f0a03c" },
    "हिमाल सेतो": { theme: "light", accent: "#153b66", lightBg: "#f5f5f3", lightCard: "#ffffff", diaryBg: "#fbf8f1", diaryText: "#1a1a1a", diaryBold: "#b71c1c", two: "#1c7a55", three: "#c0392b" },
    "वन हरियो": { theme: "light", accent: "#2e7d32", lightBg: "#f1f6f0", lightCard: "#ffffff", diaryBg: "#f6fbf4", diaryText: "#1b2a1b", diaryBold: "#2e7d32", two: "#8a5a14", three: "#c2410c" },
    "नेपाली कागज": { theme: "light", accent: "#9c2f22", lightBg: "#f3ead6", lightCard: "#fcf6e8", diaryBg: "#f4ead3", diaryText: "#33261a", diaryBold: "#9c2f22", two: "#4c6b2f", three: "#b27a1a" },
    "गुराँस": { theme: "light", accent: "#b8294a", lightBg: "#fbf0f0", lightCard: "#ffffff", diaryBg: "#fdf5f3", diaryText: "#3b2226", diaryBold: "#b8294a", two: "#2f7a4f", three: "#c98a1b" },
    "रारा ताल": { theme: "light", accent: "#0f6780", lightBg: "#ebf4f7", lightCard: "#ffffff", diaryBg: "#f0f7f9", diaryText: "#16313c", diaryBold: "#0f6780", two: "#2e7d4f", three: "#c4702a" },
    "चिया": { theme: "light", accent: "#80421d", lightBg: "#efe4d4", lightCard: "#fbf5ec", diaryBg: "#f6eddf", diaryText: "#3a2618", diaryBold: "#80421d", two: "#4f7030", three: "#b8871f" },
    "काठमाडौँ साँझ": { theme: "dark", accent: "#c4512c", darkBg: "#171121", darkCard: "#241c31", diaryBg: "#1c1528", diaryText: "#f5e9e0", diaryBold: "#f2a65a", two: "#3f8a72", three: "#f2a65a" },
    "पन्ना": { theme: "dark", accent: "#1c8a5a", darkBg: "#07120d", darkCard: "#10211a", diaryBg: "#0b1912", diaryText: "#e5f2ea", diaryBold: "#5fcf9b", two: "#2b7fa8", three: "#e0b04a" },
    "सुन र कालो": { theme: "dark", accent: "#9a6f1d", darkBg: "#0c0b09", darkCard: "#1a1814", diaryBg: "#12110e", diaryText: "#f0e8d8", diaryBold: "#dcb663", two: "#2f7d5a", three: "#dcb663" },
    "खरानी": { theme: "dark", accent: "#5b7089", darkBg: "#121416", darkCard: "#1d2023", diaryBg: "#17191c", diaryText: "#e9ecef", diaryBold: "#a9c0d8", two: "#3f8468", three: "#d0a15a" },
    "लालीगुराँस वन": { theme: "light", accent: "#b3263e", lightBg: "#f7f3ec", lightCard: "#ffffff", diaryBg: "#fbf7f0", diaryText: "#2d2220", diaryBold: "#b3263e", two: "#2f7d4f", three: "#d08f17" },
    "मिथिला": { theme: "light", accent: "#b8420f", lightBg: "#fdf5e8", lightCard: "#fffdf8", diaryBg: "#fdf7ec", diaryText: "#33241a", diaryBold: "#b8420f", two: "#1d6f5c", three: "#c99300" },
    "ढाका टोपी": { theme: "light", accent: "#a61e2e", lightBg: "#f8f5f0", lightCard: "#ffffff", diaryBg: "#fbf9f4", diaryText: "#241f26", diaryBold: "#a61e2e", two: "#1f3f77", three: "#c9821a" },
    "फेवा बिहान": { theme: "light", accent: "#0e6a8a", lightBg: "#eef5f6", lightCard: "#ffffff", diaryBg: "#f3f9f9", diaryText: "#15303a", diaryBold: "#0e6a8a", two: "#2e7d5b", three: "#d97a24" },
    "तराईको फाँट": { theme: "light", accent: "#87590c", lightBg: "#faf6e6", lightCard: "#fffef9", diaryBg: "#fbf8ea", diaryText: "#30280f", diaryBold: "#87590c", two: "#3f7d20", three: "#c2410c" },
    "मखमली": { theme: "light", accent: "#9b1f6b", lightBg: "#fbf4f8", lightCard: "#ffffff", diaryBg: "#fdf7fb", diaryText: "#34202d", diaryBold: "#9b1f6b", two: "#4c7a2a", three: "#d39a16" },
    "इन्द्रेणी": { theme: "light", accent: "#6540b8", lightBg: "#f6f4fb", lightCard: "#ffffff", diaryBg: "#f9f7fd", diaryText: "#262036", diaryBold: "#6540b8", two: "#0d7f66", three: "#d95f2b" },
    "तिहार": { theme: "dark", accent: "#b9560f", darkBg: "#140d08", darkCard: "#231710", diaryBg: "#1b120b", diaryText: "#f7ead9", diaryBold: "#f2c14e", two: "#1c8a5a", three: "#f2c14e" },
    "जुनेली रात": { theme: "dark", accent: "#5a5ad0", darkBg: "#0a0b16", darkCard: "#151729", diaryBg: "#0f1120", diaryText: "#e9eaf8", diaryBold: "#f0a03c", two: "#1a917a", three: "#f0a03c" },
    "लालुपाते रात": { theme: "dark", accent: "#c4304a", darkBg: "#12090c", darkCard: "#211217", diaryBg: "#190d11", diaryText: "#f7e6e8", diaryBold: "#f0b64a", two: "#2b9464", three: "#f0b64a" },
    "मुस्ताङ": { theme: "dark", accent: "#b4552d", darkBg: "#15110f", darkCard: "#241d19", diaryBg: "#1b1613", diaryText: "#f2e7dc", diaryBold: "#e0b468", two: "#2f7f94", three: "#e0b468" },
    "जङ्गल सफारी": { theme: "dark", accent: "#4f8a2f", darkBg: "#0c110a", darkCard: "#182013", diaryBg: "#11170e", diaryText: "#eaf0e2", diaryBold: "#e3c04f", two: "#b5651d", three: "#e3c04f" }
  };
  // every theme knows its light and its dark look, so ◐ never mixes the grounds of two themes: the missing half is made from its own colour
  { const mix = (a, b, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
    Object.values(THEMES).forEach(t => { if (!t.lightBg) Object.assign(t, t.darkBg === "#000000" ? { lightBg: "#ffffff", lightCard: "#ffffff" } : { lightBg: mix("#ffffff", t.accent, .08), lightCard: "#ffffff" }); if (!t.darkBg) Object.assign(t, { darkBg: mix("#070707", t.accent, .07), darkCard: mix("#161616", t.accent, .1) }); }); }
  window.MeroThemes = THEMES;
  // Copies the diary from 127.0.0.1 to localhost on the same phone (move.html is the receiving side). Nothing here is deleted.
  async function moveToLocalhost() {
    if (!await MeroAsk.yes("डायरीको प्रतिलिपि localhost मा लैजाने? यहाँको डायरी जस्ताको तस्तै रहन्छ, तर त्यसपछि localhost मा मात्र लेख्नुहोस्।")) return;
    const to = location.origin.replace("127.0.0.1", "localhost"), win = window.open(to + "/move.html"); if (!win) return toast("नयाँ ट्याब खुलेन। पपअप अनुमति दिनुहोस्।");
    let ids = null;
    const store = () => new Promise((res, rej) => { const r = indexedDB.open("mero-diary-media", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => res(r.result.transaction("files").objectStore("files")); r.onerror = () => rej(r.error); });
    const ask = async fn => { const q = fn(await store()); return new Promise((res, rej) => { q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
    window.addEventListener("message", async function hear(e) {
      if (e.origin !== to || e.source !== win) return;
      if (e.data?.type === "mero-move-done") { window.removeEventListener("message", hear); return toast("डायरी localhost मा पुग्यो।"); }
      if (e.data?.type !== "mero-move-ready" && e.data?.type !== "mero-move-next") return;
      try {
        ids ||= await ask(s => s.getAllKeys());
        if (ids.length) { const id = ids.shift(); return win.postMessage({ type: "mero-move-file", id, blob: await ask(s => s.get(id)) }, to); }
        const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); data[k] = localStorage.getItem(k); } delete data["mero.store"]; delete data["mero.store.tail"]; data["kabijwe.v1"] = window.MeroStore.snapshot();
        win.postMessage({ type: "mero-move-end", ls: data }, to);
      } catch { toast("सार्न सकिएन।"); }
    });
  }
  const same = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();
  // a theme chosen before it had both looks: its missing half is filled in, once; colours picked by hand stay
  function pairOnce() {
    const s = window.MeroApp?.state?.settings; if (!s || s.lookPaired) return; s.lookPaired = 1;
    const k = s.paletteOn && Object.keys(THEMES).find(k => { const t = THEMES[k], d = t.theme === "dark"; return same(s.accent, t.accent) && same(d ? s.darkBg : s.lightBg, d ? t.darkBg : t.lightBg); });
    if (k) { const t = THEMES[k], half = t.theme === "dark" ? ["lightBg", "lightCard"] : ["darkBg", "darkCard"], usual = [...Object.values(THEMES).map(x => x[half[0]]), "#ffffff", "#f5f5f3", "#000000", "#080b10"]; if (usual.some(x => same(x, s[half[0]]))) half.forEach(p => { s[p] = t[p]; const e = $("#setting" + p[0].toUpperCase() + p.slice(1)); if (e) e.value = t[p]; }); }
    window.MeroApp.persist?.(); window.MeroTheme?.apply();
  }
  function bootSettings() {
    const anchor = $("#exportData")?.closest(".st-group"); if (!anchor || $("#ftSettings")) return;
    const wrap = document.createElement("div"); wrap.id = "ftSettings"; wrap.className = "st-wrap ft-settings";
    wrap.innerHTML = `
      <h4 class="st-title">तयार थिम</h4>
      <div class="st-group ft-pick"><div class="ft-now"><div class="ft-mini" aria-hidden="true"><p></p><div><b></b><i></i><i></i><u></u></div><span></span></div><div><small>अहिलेको थिम</small><b id="ftNow"></b><span class="ft-dots" aria-hidden="true"><i></i><i></i><i></i></span></div></div>
        <div class="ft-side" role="tablist" aria-label="थिमको किसिम">${[["light", "उज्यालो"], ["dark", "अँध्यारो"]].map(([m, n]) => `<button type="button" role="tab" data-th-side="${m}">${n}</button>`).join("")}</div>
        ${["light", "dark"].map(m => `<div class="ft-themes" data-th-of="${m}">${Object.keys(THEMES).filter(k => THEMES[k].theme === m).map(k => { const t = THEMES[k], dk = m === "dark"; return `<button type="button" data-theme-preset="${k}" style="--a:${t.accent};--b:${dk ? t.darkBg : t.lightBg};--c:${dk ? t.darkCard : t.lightCard};--d:${t.two};--e:${t.three};--k:${dk ? "#fff" : "#161616"}"><span>${k}</span><i aria-hidden="true"><u></u><u></u><u></u></i><em>लागू छ</em></button>`; }).join("")}</div>`).join("")}</div>
      <h4 class="st-title">थप सुरक्षा</h4>
      <div class="st-group">
        <label class="st-row st-toggle"><span>एप छोड्दा नलेखेको सम्झाउने</span><input type="checkbox" id="ftBye"><b class="st-switch" aria-hidden="true"></b></label>
        <label class="st-row st-toggle"><span>औँठाछाप / फेस अनलक</span><input type="checkbox" id="ftBio"><b class="st-switch" aria-hidden="true"></b></label>
        <p class="st-note" id="ftBioNote">पासवर्डको सट्टा यही फोनको औँठाछापले डायरी खोल्नुहोस्।</p>
        <button class="st-row" type="button" id="ftBioMove" hidden><span>औँठाछापका लागि localhost मा सार्नुहोस्</span><i>→</i></button>
      </div>
      <h4 class="st-title">एप र सूचना</h4>
      <div class="st-group">
        <a class="st-row" href="https://kabijwe.github.io/PersonalDiary-/download.html#naya" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><span>नयाँ के छ, र अरूलाई एप पठाउने पाना</span><i>↗</i></a>
        <button class="st-row" type="button" id="ftInstall" hidden><span>होम स्क्रिनमा राख्नुहोस् (install)</span><i>＋</i></button>
        <label class="st-row st-toggle"><span>बिहान आजको तिथि र मौसमको सूचना</span><input type="checkbox" id="ftMorning"><b class="st-switch" aria-hidden="true"></b></label>
        <label class="st-color"><span>सूचनाको समय</span><input type="time" id="ftMorningTime" value="06:30" class="st-time"></label>
        <label class="st-color"><span>आफैँ GPS रेकर्ड</span><select id="ftAutoGps"><option value="0">बन्द</option><option value="15">हरेक १५ मिनेट</option><option value="30">हरेक ३० मिनेट</option><option value="60">हरेक घण्टा</option><option value="120">हरेक २ घण्टा</option></select></label><div id="ftGpsWhen" hidden data-no-i18n></div>
      </div>
      <h4 class="st-title">किताब र फोन बदल्दा</h4>
      <div class="st-group">
        <button class="st-row" type="button" id="ftBook"><span>वर्षको किताब बनाउनुहोस्</span><i>▤</i></button>
        <details class="st-more"><summary>नयाँ फोनमा सबै कसरी फर्काउने?</summary>
          <ol class="ft-steps"><li>पुरानो फोनमा: सेटिङ → सर्भर ब्याकअप → “अहिले ब्याकअप गर्नुहोस्” (वा निर्यात फाइल राख्नुहोस्)।</li><li>नयाँ फोनमा एप खोलेर उही नाम/पासवर्डले खाता बनाउनुहोस्।</li><li>साथीहरू पेजमा उही इमेलले लगइन गर्नुहोस्।</li><li>सेटिङ → “सर्भरबाट फर्काउनुहोस्” मा ब्याकअप पासवर्ड लेख्नुहोस् (वा आयातमा निर्यात फाइल छान्नुहोस्)।</li><li>तस्बिर/भिडियोसहित सबै पाना, पाइला, रिमाइन्डर फर्किन्छन्।</li></ol></details>
      </div>
      <h4 class="st-title">भण्डारण र सफाइ</h4>
      <div class="st-group"><p class="st-note" id="ftStorage">हिसाब गर्दै…</p>
        <button class="st-row" type="button" id="ftDupes"><span>दोहोरिएका पाना खोज्नुहोस्</span><i>⌕</i></button>
        <div id="ftBig" class="ft-big"></div>
      </div>
      <div id="ftServerWrap" hidden><h4 class="st-title">सर्भर (मालिक मात्र)</h4><div class="st-group"><p class="st-note" id="ftServer">—</p></div></div>`;
    anchor.after(wrap);
    wrap.querySelectorAll("[data-theme-preset]").forEach(b => b.onclick = () => applyTheme(THEMES[b.dataset.themePreset], b.dataset.themePreset));
    // settings-ui.js moves this group elsewhere, so it is held by itself
    const pick = wrap.querySelector(".ft-pick"), side = m => { pick.querySelectorAll("[data-th-side]").forEach(b => b.setAttribute("aria-selected", b.dataset.thSide === m)); pick.querySelectorAll("[data-th-of]").forEach(g => { g.hidden = g.dataset.thOf !== m; }); };
    pick.querySelectorAll("[data-th-side]").forEach(b => { b.onclick = () => side(b.dataset.thSide); }); window.MeroThemeSide = side; side(window.MeroApp.state.settings.theme === "dark" ? "dark" : "light");
    pairOnce();
    const bio = $("#ftBio");
    (async () => {
      const sup = await window.MeroAuth?.bio?.supported?.(); bio.checked = !!window.MeroAuth?.bio?.enabled?.();
      if (!sup) { bio.disabled = true; const ip = location.hostname === "127.0.0.1"; $("#ftBioMove").hidden = !ip; $("#ftBioNote").textContent = !ip && window.MeroAuth?.bio?.onIp?.() ? "IP नम्बरको ठेगानामा ब्राउजरले औँठाछाप चल्न दिँदैन। यही फोनमा चलेको सर्भर भए localhost बाट खोल्नुहोस्।" : ip ? "127.0.0.1 ठेगानामा ब्राउजरले औँठाछाप चल्न दिँदैन; localhost मा चल्छ। तलको बटनले डायरीको प्रतिलिपि त्यहाँ लैजान्छ। यहाँको डायरी मेटिँदैन।" : "यो फोन/ब्राउजरमा औँठाछाप अनलक उपलब्ध छैन (HTTPS वा localhost र स्क्रिन लक चाहिन्छ)।"; }
    })();
    $("#ftBioMove").onclick = () => moveToLocalhost();
    bio.onchange = async () => {
      if (bio.checked) { try { await window.MeroAuth.bio.register(); toast("औँठाछाप अनलक सक्रिय भयो।"); } catch (e) { bio.checked = false; toast(e.message || "सक्रिय गर्न सकिएन।"); } }
      else { window.MeroAuth.bio.disable(); toast("औँठाछाप अनलक बन्द भयो।"); }
    };
    $("#ftInstall").hidden = !installEvt;
    $("#ftInstall").onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; $("#ftInstall").hidden = true; };
    const mo = ls.get("mero.morning", { on: false, time: "06:30", last: "" });
    $("#ftMorning").checked = mo.on; $("#ftMorningTime").value = mo.time;
    $("#ftMorning").onchange = async () => { const m = ls.get("mero.morning", mo); m.on = $("#ftMorning").checked; if (m.on && "Notification" in window && Notification.permission === "default") { try { await Notification.requestPermission(); } catch {} } ls.set("mero.morning", m); toast(m.on ? "हरेक बिहान आजको तिथि र मौसम सूचना आउनेछ।" : "बिहानको सूचना बन्द भयो।"); };
    $("#ftMorningTime").onchange = () => { const m = ls.get("mero.morning", mo); m.time = $("#ftMorningTime").value || "06:30"; m.last = ""; ls.set("mero.morning", m); };
    $("#ftAutoGps").value = String(ls.get("mero.autogps", 0));
    $("#ftAutoGps").onchange = e => { return window.MeroGps ? window.MeroGps.set(+e.target.value) : toast(+e.target.value ? "एप खुला हुँदा आफैँ GPS रेकर्ड हुनेछ (ब्याट्री बढी खान सक्छ)।" : "आफैँ GPS बन्द भयो।"); };
    const by = $("#ftBye"); by.checked = localStorage.getItem("mero.bye") !== "0" && "Notification" in window && Notification.permission === "granted";
    by.onchange = async () => { localStorage.setItem("mero.bye", by.checked ? "1" : "0"); if (!by.checked) return; const p = "Notification" in window ? await Notification.requestPermission() : "denied"; if (p !== "granted") { by.checked = false; toast("ब्राउजरको सेटिङमा सूचना (notification) खोल्नुहोस्।"); } else toast("अब एप छोड्दा सम्झाउनेछु।"); };
    $("#ftBook").onclick = () => window.MeroBook.open();
    $("#ftDupes").onclick = findDupes;
    const page = $("#page-settings");
    if (page) new MutationObserver(() => { if (page.classList.contains("active")) { renderStorage(); renderServerStats(); } }).observe(page, { attributes: true, attributeFilter: ["class"] });
  }
  function applyTheme(t, name) {
    const set = (id, v) => { const el = $("#" + id); if (el && v) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); } };
    set("settingTheme", t.theme); set("settingAccent", t.accent); set("settingLightBg", t.lightBg); set("settingLightCard", t.lightCard); set("settingDarkBg", t.darkBg); set("settingDarkCard", t.darkCard); set("settingTwo", t.two); set("settingThree", t.three); { const q = window.MeroApp.state.settings; q.two = t.two; q.three = t.three; }
    $("#applyTheme")?.click();
    set("settingDiaryBg", t.diaryBg); set("settingDiaryText", t.diaryText); set("settingDiaryBold", t.diaryBold);
    $("#applyDiaryColors")?.click();
    document.querySelectorAll('[data-seg-for="settingTheme"] button').forEach(b => b.classList.toggle("on", b.dataset.v === t.theme));
    toast(`“${name}” थिम लागू भयो।`);
  }
  async function renderStorage() {
    const el = $("#ftStorage"); if (!el) return;
    let lsBytes = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); lsBytes += (k.length + (localStorage.getItem(k) || "").length) * 2; }
    const items = [];
    await new Promise(res => { try { const r = indexedDB.open("mero-diary-media", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => { const cur = r.result.transaction("files").objectStore("files").openCursor(); cur.onsuccess = () => { const c = cur.result; if (!c) return res(); items.push({ id: c.key, size: c.value?.size || 0, type: c.value?.type || "" }); c.continue(); }; cur.onerror = () => res(); }; r.onerror = () => res(); } catch { res(); } });
    const mb = b => np((b / 1048576).toFixed(1)) + " MB", total = items.reduce((a, b) => a + b.size, 0);
    let quota = ""; try { const est = await navigator.storage?.estimate?.(); if (est?.quota) quota = ` · फोनले दिएको ठाउँ ${mb(est.quota)} मध्ये ${mb(est.usage || 0)} प्रयोग`; } catch {}
    const used = new Set(entries().flatMap(e => (e.media || []).map(m => m.id)).filter(Boolean));
    const orphans = items.filter(i => !used.has(i.id));
    el.textContent = `पाना र सेटिङ: ${mb(lsBytes)} · तस्बिर/भिडियो: ${np(items.length)} फाइल, ${mb(total)}${quota}`;
    const big = items.filter(i => used.has(i.id)).sort((a, b) => b.size - a.size).slice(0, 4);
    $("#ftBig").innerHTML = (orphans.length ? `<button class="st-row" type="button" id="ftOrphans"><span>कुनै पानामा नजोडिएका ${np(orphans.length)} फाइल (${mb(orphans.reduce((a, b) => a + b.size, 0))}) हटाउनुहोस्</span><i>✕</i></button>` : "") +
      (big.length ? `<p class="st-note">सबैभन्दा ठुला: ${big.map(b => { const e = entries().find(x => (x.media || []).some(m => m.id === b.id)); return `${esc(e?.title || "पाना")} (${mb(b.size)})`; }).join(" · ")}</p>` : "");
    const o = $("#ftOrphans"); if (o) o.onclick = async () => {
      if (!await MeroAsk.yes("यी फाइलहरू कुनै पानामा छैनन्। हटाउने?")) return;
      const r = indexedDB.open("mero-diary-media", 1); r.onsuccess = () => { const st = r.result.transaction("files", "readwrite").objectStore("files"); orphans.forEach(x => st.delete(x.id)); st.transaction.oncomplete = () => { toast("हटाइयो।"); renderStorage(); }; };
    };
  }
  async function findDupes() {
    const seen = new Map(), dup = [];
    entries().forEach(e => { const k = [e.date, (e.title || "").trim(), (e.content || "").trim()].join("|"); if (seen.has(k)) dup.push(e); else seen.set(k, e); });
    if (!dup.length) return toast("दोहोरिएका पाना भेटिएनन्।");
    if (!await MeroAsk.yes(`${np(dup.length)} वटा ठ्याक्कै दोहोरिएका पाना भेटिए। पछिल्ला प्रति हटाउने?`)) return;
    const ids = new Set(dup.map(e => e.id)); const s = app().state; s.entries = s.entries.filter(e => !ids.has(e.id)); app().persist(); app().renderAll(); toast(`${np(dup.length)} पाना हटाइयो।`);
  }
  async function renderServerStats() {
    const tok = localStorage.getItem("mero.server.token"); if (!tok) return;
    try {
      const r = await fetch("/api/admin/stats", { headers: { Authorization: "Bearer " + tok } }); if (!r.ok) return;
      const s = await r.json(), mb = b => np((b / 1048576).toFixed(1)) + " MB";
      $("#ftServerWrap").hidden = false;
      $("#ftServer").textContent = `प्रयोगकर्ता ${np(s.users)} · साथी जोडी ${np(s.friendships)} · साझा पाना ${np(s.posts)} · मिडिया ${np(s.media)} (${mb(s.uploads_bytes)}) · कमेन्ट ${np(s.comments)} · सन्देश ${np(s.messages)} · backup ${np(s.backups)} · database ${mb(s.db_bytes)}`;
    } catch {}
  }

  /* 1 · auto GPS while the app is open */
  let gpsTimer = 0;
  function setupAutoGps() {
    clearInterval(gpsTimer); const min = +ls.get("mero.autogps", 0); if (!min || window.MeroNative && localStorage.getItem("mero.autogps.asked") === "1") return;
    gpsTimer = setInterval(() => { if (document.hidden || window.MeroGps && !window.MeroGps.awake()) return; const b = $("#timeLocationBtn"); if (b && !b.disabled) b.click(); }, min * 60000);
  }
  /* 31 · morning notification */
  async function checkMorning() {
    const m = ls.get("mero.morning", null); if (!m?.on) return;
    const d = nptDate(); if (m.last === d || nptHM() < m.time) return;
    m.last = d; ls.set("mero.morning", m);
    let body = "";
    try { const P = window.KabijwePanchang, b = P.bsEstimate(Date.now(), 12), pc = P.panchang(Date.now()); body = `${np(b.day)} ${b.monthName} ${np(b.year)} · ${pc.tithi.paksha} ${pc.tithi.name}`; } catch {}
    try { const w = JSON.parse(localStorage.getItem("kabijwe.weather") || "null"); if (w && Number.isFinite(w.temp)) body += ` · ${np(Math.round(w.temp))}°C`; } catch {}
    try {
      const reg = "Notification" in window && Notification.permission === "granted" && await navigator.serviceWorker?.getRegistration();
      if (reg) return reg.showNotification("आज · Mero Diary", { body, tag: "mero-morning", icon: "icons/icon.svg" });
    } catch {}
    toast("आज: " + body);
  }

  /* 34 · accessibility: skip link and labelled icon buttons */
  function bootA11y() {
    if (!$(".ft-skip")) { const a = document.createElement("a"); a.href = "#"; a.className = "ft-skip"; a.textContent = "मुख्य सामग्रीमा जानुहोस्"; a.onclick = e => { e.preventDefault(); const m = document.querySelector(".page.active"); if (m) { m.setAttribute("tabindex", "-1"); m.focus(); } }; document.body.prepend(a); }
    $$("button.icon-btn:not([aria-label])").forEach(b => { const t = b.textContent.trim(); b.setAttribute("aria-label", t === "‹" ? "अघिल्लो" : t === "›" ? "अर्को" : t === "×" ? "बन्द" : t || "बटन"); });
  }

  function boot() {
    if (!app()) return setTimeout(boot, 300);
    bootComposer(); bootDiaryFilters(); bootSettings(); bootA11y(); setupAutoGps();
    renderInsights2();
    const home = $("#page-home"); if (home) new MutationObserver(() => { if (home.classList.contains("active")) renderInsights2(); }).observe(home, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("mero:entry-saved", () => setTimeout(renderInsights2, 100));
    setTimeout(checkMorning, 5000); setInterval(checkMorning, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) checkMorning(); });
  }
  window.MeroFeatures = { renderInsights2, refresh: () => apply(), autoGps: setupAutoGps };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
