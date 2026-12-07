/* Mero Diary · लेख्ने औजार
   - "✦ स्वतः लेख" panel: the day's summary, पञ्चाङ्ग, मौसम, स्थान, आम्दानी/खर्च, महिनाको हिसाब, आजका काम, बैठक, यात्रा,
     FTTH साइट, हप्ताको समीक्षा, भविष्यको पत्र … — nothing is written into a page until one is tapped
   - "✎ कविता": the page becomes a clean poem (title + lines), with its own book layout
   - शीर्षकबाट सुझाव: a title like "आजको खर्च" offers the matching template
   - वर्ग (category) for every page, guessed if not chosen, and a filter row on the diary list
   - share a page as clean text (all day details stay saved behind the red dot) */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = () => window.MeroApp;
  const toast = m => app()?.toast?.(m);
  const np = v => String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const num = v => +String(v).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).replace(/,/g, "");
  const ok = v => v != null && v !== "" && !/--|लोड|उपलब्ध छैन|गणना|अनुमति|पर्खँदै|^—$/.test(String(v));
  const hm = v => { const m = String(v || "").match(/(?:T|^)(\d{1,2}):(\d{2})/); if (!m) return ""; const h = +m[1]; return (h < 12 ? "बिहान " : h < 17 ? "दिउँसो " : "साँझ ") + np((h % 12 || 12) + ":" + m[2]); };

  const CATS = [["diary", "दैनिकी"], ["poem", "कविता"], ["money", "हिसाब"], ["work", "काम"], ["travel", "यात्रा"], ["note", "विचार / नोट"], ["letter", "पत्र"]];
  const catName = k => (CATS.find(c => c[0] === k) || CATS[0])[1];
  function guess(title, content, type) {
    if (type === "poem") return "poem";
    const t = (title || "") + "\n" + (content || "");
    if (/आम्दानी|खर्च|हिसाब|रु\.?\s*[\d०-९]/.test(t)) return "money";
    if (/FTTH|साइट|बैठक|कार्यालय|अफिस|ग्राहक|meeting/i.test(t)) return "work";
    if (/यात्रा|घुम्न|ट्रेक|बाटो|गन्तव्य/.test(t)) return "travel";
    if (/प्रिय |भविष्यको म/.test(t)) return "letter";
    return "diary";
  }
  const catOf = e => e.category || guess(e.title, e.content, e.type);
  let activeCat = "all";

  /* ---- generators ---- */
  const ctx = () => app()?.editorContext || {};
  function panchang() {
    const c = ctx(), parts = [];
    if (ok(c.bsDate)) parts.push("वि.सं. " + c.bsDate + (ok(c.weekday) ? ", " + c.weekday : ""));
    if (ok(c.tithi)) parts.push((ok(c.paksha) ? String(c.paksha).replace(/\s*पक्ष$/, "") + " पक्षको " : "") + c.tithi + " तिथि");
    if (ok(c.nakshatra)) parts.push(c.nakshatra + " नक्षत्र" + (ok(c.nakshatraPada) ? " (" + c.nakshatraPada + ")" : ""));
    if (ok(c.yoga)) parts.push(c.yoga + " योग"); if (ok(c.karana)) parts.push(c.karana + " करण");
    if (ok(c.moonRashi)) parts.push("चन्द्रमा " + c.moonRashi + " राशिमा"); if (ok(c.sunRashi)) parts.push("सूर्य " + c.sunRashi + " राशिमा");
    const sun = [ok(c.sunrise) && "सूर्योदय " + hm(c.sunrise), ok(c.sunset) && "सूर्यास्त " + hm(c.sunset)].filter(Boolean);
    if (sun.length) parts.push(sun.join(", "));
    const season = String(c.season || "").replace(/^ऋतु\s*[·:：]?\s*/, "").trim(); if (season) parts.push(season + " ऋतु");
    return parts.length ? "# आजको पञ्चाङ्ग\n" + parts.join("। ") + "।" : "";
  }
  function weather() {
    const c = ctx(), p = [];
    if (ok(c.weatherTemp)) p.push("तापक्रम " + c.weatherTemp + (c.apparentTemperature != null ? " (महसुस " + np(Math.round(c.apparentTemperature)) + "°C)" : ""));
    if (ok(c.weatherCondition)) p.push(c.weatherCondition);
    if (c.tempMin != null && c.tempMax != null) p.push("न्यूनतम " + np(Math.round(c.tempMin)) + "° / अधिकतम " + np(Math.round(c.tempMax)) + "°");
    if (c.humidity != null) p.push("आर्द्रता " + np(Math.round(c.humidity)) + "%");
    if (c.windKmh != null) p.push("हावा " + np(Math.round(c.windKmh)) + " km/h");
    if (c.usAqi != null) p.push("AQI " + np(Math.round(c.usAqi)));
    return p.length ? "# आजको मौसम\n" + p.join(" · ") : "";
  }
  function place() {
    const c = ctx(), p = [];
    if (ok(c.place)) p.push(c.place);
    if (Number.isFinite(c.altitudeM)) p.push(np(Math.round(c.altitudeM)) + " मिटर उचाइ");
    if (Number.isFinite(c.latitude)) p.push(np(Number(c.latitude).toFixed(4)) + ", " + np(Number(c.longitude).toFixed(4)));
    return p.length ? "# आज म यहाँ छु\n" + p.join(" · ") : "";
  }
  function moneyMonth() {
    const month = new Date().toISOString().slice(0, 7), list = (app()?.state.entries || []).filter(e => (e.date || "").startsWith(month));
    let inc = 0, exp = 0; const items = [];
    list.forEach(e => String(e.content || "").split("\n").forEach(l => {
      const m = l.match(/रु\.?\s*([\d०-९,]+(?:\.\d+)?)/); if (!m) return; const v = num(m[1]); if (!v) return;
      if (/आम्दानी|कमाइ|तलब/.test(l)) inc += v; else if (!/बचत|जम्मा|बाँकी/.test(l)) { exp += v; items.push([l.replace(/^[-•\s]+/, "").replace(/:?\s*रु.*/, "").trim() || "अन्य", v]); }
    }));
    if (!inc && !exp) return "# यो महिनाको हिसाब\nयो महिनाका पानामा “रु ५००” जस्तो लेखिएको रकम भेटिएन।";
    const by = {}; items.forEach(([k, v]) => by[k] = (by[k] || 0) + v);
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => "- " + k + ": रु " + np(v.toLocaleString("en-IN")));
    const f = v => "रु " + np(v.toLocaleString("en-IN"));
    return "# यो महिनाको हिसाब\nजम्मा आम्दानी: " + f(inc) + "\nजम्मा खर्च: " + f(exp) + "\nबाँकी: " + f(inc - exp) + (top.length ? "\nसबैभन्दा धेरै खर्च:\n" + top.join("\n") : "");
  }
  function todayTasks() {
    const t = (app()?.state.tasks || []).filter(x => x && !x.done).slice(0, 8);
    return "# आजका काम\n" + (t.length ? t.map(x => "☐ " + (x.title || x.text || x.name || "")).join("\n") : "☐ \n☐ \n☐ ");
  }
  const GEN = [
    ["दिनको विवरण", [
      ["day", "दिनको सारांश", "ऋतु, समय, पञ्चाङ्ग, ठाउँ, मौसम एकै अनुच्छेदमा", () => (app()?.introText?.() || "").trim()],
      ["panchang", "पञ्चाङ्ग सारांश", "तिथि, नक्षत्र, योग, राशि, सूर्योदय", panchang],
      ["weather", "मौसम", "तापक्रम, आर्द्रता, हावा, AQI", weather],
      ["place", "स्थान", "ठाउँ, उचाइ, निर्देशाङ्क", place]]],
    ["हिसाब", [
      ["money", "आम्दानी / खर्च", "आजको आम्दानी र खर्च लेख्ने ढाँचा", () => "# आम्दानी / खर्च\nआम्दानी: रु \nखर्च:\n- खाना: रु \n- यातायात: रु \n- अन्य: रु ", "money"],
      ["month", "यो महिनाको हिसाब", "पानामा लेखेका रकमबाट आफैँ जोडेर", moneyMonth, "money"]]],
    ["काम", [
      ["tasks", "आजका काम", "बाँकी कामको चेकलिस्ट", todayTasks, "work"],
      ["meet", "बैठक नोट", "विषय, सहभागी, निर्णय, अर्को काम", () => "# बैठक\nविषय: \nसहभागी: \nमुख्य कुरा:\n- \nनिर्णय:\n- \nअर्को काम:\n☐ ", "work"],
      ["site", "FTTH साइट भ्रमण", "ग्राहक, काम, सामग्री, स्थिति", () => { $('[data-f3="site"]')?.click(); return null; }, "work"]]],
    ["यात्रा र मन", [
      ["trip", "यात्रा", "कहाँबाट कहाँ, साधन, खर्च, राम्रो क्षण", () => "# यात्रा\nकहाँबाट – कहाँसम्म: " + (ok(ctx().place) ? ctx().place : "") + "\nसाधन: \nखर्च: रु \nबाटोमा देखेको: \nसबैभन्दा राम्रो क्षण: ", "travel"],
      ["dream", "सपना", "के देखेँ, कस्तो लाग्यो", () => "# सपना\nसपनामा के देखेँ: \nकस्तो महसुस भयो: \nयसले के सम्झायो: "],
      ["week", "हप्ताको समीक्षा", "राम्रो, सिकाइ, अर्को हप्ताको काम", () => { $('[data-f2c="week"]')?.click(); return null; }],
      ["letter", "भविष्यको पत्र", "तोकेको दिनमा मात्र खुल्ने", () => { $('[data-f2c="letter"]')?.click(); return null; }, "letter"],
      ["q", "आजको प्रश्न", "लेख्न सुरु गर्ने एउटा प्रश्न", () => { $("[data-ft-prompt]")?.click(); return null; }]]]
  ];
  // title words → template (शीर्षकबाट)
  const TITLE_HINTS = [
    [/खर्च|आम्दानी|हिसाब|बजेट/, "money"], [/महिनाको हिसाब/, "month"], [/बैठक|meeting/i, "meet"], [/यात्रा|घुम्न|ट्रेक/, "trip"],
    [/साइट|FTTH/i, "site"], [/पञ्चाङ्ग|तिथि/, "panchang"], [/मौसम/, "weather"], [/सपना/, "dream"], [/काम|todo/i, "tasks"], [/कविता|गजल|गीत|मुक्तक/, "poem"]
  ];
  const genById = id => { for (const [, items] of GEN) { const g = items.find(x => x[0] === id); if (g) return g; } return null; };

  function insertBlock(text) {
    const body = $("#entryContent"); if (!body || !text) return;
    const s = body.selectionStart ?? body.value.length, before = body.value.slice(0, s), after = body.value.slice(body.selectionEnd ?? s);
    const pre = before.trim() ? (before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n") : "";
    body.value = before + pre + text + (after.trim() ? "\n\n" : "") + after;
    const pos = (before + pre + text).length; body.selectionStart = body.selectionEnd = pos;
    body.dispatchEvent(new Event("input", { bubbles: true })); body.focus();
  }
  function setCat(k) { const c = $("#entryCategory"); if (c && k && !c.value) c.value = k; }
  function runGen(id) {
    if (id === "poem") return setPoem(true);
    const g = genById(id); if (!g) return;
    const text = g[3](); if (text === null) { setCat(g[4]); closePanel(); return; }
    if (!text) { toast("यसका लागि दिनको विवरण अझै आएको छैन।"); return; }
    insertBlock(text); setCat(g[4]);
    const ti = $("#entryTitle"); if (ti && !ti.value.trim() && /^# /.test(text)) ti.value = text.split("\n")[0].slice(2);
    closePanel(); toast(g[1] + " राखियो।");
  }

  /* ---- panel ---- */
  let panel = null;
  function closePanel() { panel?.remove(); panel = null; $('[data-wt="gen"]')?.classList.remove("on"); }
  function openPanel() {
    if (panel) return closePanel();
    const host = $("#editorDialog .ft-chips"); if (!host) return;
    panel = document.createElement("div"); panel.className = "wt-panel";
    panel.innerHTML = `<div class="wt-panel-head"><b>स्वतः लेख्नुहोस्</b><small>थिचेको मात्र पानामा थपिन्छ</small><button type="button" class="wt-x" aria-label="बन्द">×</button></div>` +
      GEN.map(([g, items]) => `<div class="wt-group"><p>${g}</p><div class="wt-grid">${items.map(([id, name, sub]) => `<button type="button" data-gen="${id}"><b>${name}</b><small>${sub}</small></button>`).join("")}</div></div>`).join("");
    host.after(panel); $('[data-wt="gen"]')?.classList.add("on");
    panel.addEventListener("click", e => { if (e.target.closest(".wt-x")) return closePanel(); const b = e.target.closest("[data-gen]"); if (b) runGen(b.dataset.gen); });
  }

  /* ---- poem mode ---- */
  function setPoem(on, quiet) {
    const dlg = $("#editorDialog"), type = $("#entryType"), body = $("#entryContent"), title = $("#entryTitle"), cat = $("#entryCategory");
    if (!dlg || !type) return;
    type.value = on ? "poem" : "diary";
    dlg.classList.toggle("poem-mode", on);
    $('[data-wt="poem"]')?.classList.toggle("on", on);
    if (cat) { if (on) cat.value = "poem"; else if (cat.value === "poem") cat.value = ""; }
    if (title) title.placeholder = on ? "कविताको शीर्षक" : (title.dataset.ph || title.placeholder);
    if (body) body.placeholder = on ? "कविताका हरफ… (खाली लाइनले नयाँ श्लोक)" : (body.dataset.ph || body.placeholder);
    closePanel();
    if (!quiet) toast(on ? "कविता मोड: शीर्षक र हरफ मात्र। दिनको विवरण भने पछाडि सुरक्षित रहन्छ।" : "सामान्य डायरी मोड।");
  }

  /* ---- title suggestion ---- */
  function titleHint() {
    const ti = $("#entryTitle"), chip = $('[data-wt="hint"]'); if (!ti || !chip) return;
    const v = ti.value.trim(), dlg = $("#editorDialog");
    const hit = v && !dlg.classList.contains("poem-mode") && TITLE_HINTS.find(([re]) => re.test(v));
    if (!hit || chip.dataset.used === v) { chip.hidden = true; return; }
    const id = hit[1], name = id === "poem" ? "कविता मोड" : genById(id)?.[1];
    chip.hidden = false; chip.dataset.gen = id; chip.textContent = "✦ शीर्षकअनुसार: " + name;
  }

  /* ---- share ---- */
  async function share(e) {
    const c = e.context || {}, poem = e.type === "poem";
    const lines = [e.title || "आजको डायरी", "", String(e.content || "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#{1,3}\s+/gm, "").trim()];
    if (!poem && e.gratitude?.length) lines.push("", "कृतज्ञता:", ...e.gratitude.map((g, i) => np(i + 1) + ". " + g));
    const stamp = [c.bsDate, !poem && c.place].filter(v => v && ok(v)).join(" · ");
    lines.push("", "— " + (stamp ? stamp + " · " : "") + "Mero Diary");
    const text = lines.join("\n");
    try { if (navigator.share) { await navigator.share({ title: e.title || "Mero Diary", text }); return; } } catch (x) { if (x?.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(text); toast("पाना copy भयो, जहाँ चाहियो paste गर्नुहोस्।"); } catch { toast("साझा गर्न सकिएन।"); }
  }

  /* ---- diary list category filter ---- */
  function bootFilter() {
    const list = $("#diaryList"); if (!list || $("#wtCats")) return;
    const row = document.createElement("div"); row.id = "wtCats"; row.className = "wt-cats";
    row.innerHTML = [["all", "सबै"], ...CATS].map(([k, l]) => `<button type="button" data-cat="${k}" class="${k === activeCat ? "on" : ""}">${l}</button>`).join("");
    list.before(row);
    row.addEventListener("click", e => {
      const b = e.target.closest("[data-cat]"); if (!b) return; activeCat = b.dataset.cat;
      row.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
      $("#diarySearch")?.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function bootComposer() {
    const bar = $("#editorDialog .ft-chips"), dlg = $("#editorDialog"); if (!bar || bar.dataset.wt) return false;
    bar.dataset.wt = "1";
    bar.insertAdjacentHTML("afterbegin", `<button type="button" data-wt="hint" class="wt-hint" hidden></button><button type="button" data-wt="gen" class="wt-keep">✦ स्वतः लेख</button><button type="button" data-wt="poem" class="wt-keep">✎ कविता</button>`);
    // the templates now live inside the स्वतः लेख panel, so the chip row stays short
    bar.querySelectorAll('[data-ft-tpl],[data-ft-prompt],[data-f2c="week"],[data-f2c="letter"],[data-f3="site"]').forEach(b => b.classList.add("wt-moved"));
    bar.addEventListener("click", e => {
      const b = e.target.closest("[data-wt]"); if (!b) return;
      if (b.dataset.wt === "gen") openPanel();
      if (b.dataset.wt === "poem") setPoem(!dlg.classList.contains("poem-mode"));
      if (b.dataset.wt === "hint") { b.dataset.used = $("#entryTitle").value.trim(); b.hidden = true; runGen(b.dataset.gen); }
    });
    const ti = $("#entryTitle"), body = $("#entryContent");
    if (ti) { ti.dataset.ph = ti.placeholder; ti.addEventListener("input", titleHint); }
    if (body) body.dataset.ph = body.placeholder;
    $("#entryType")?.addEventListener("change", e => setPoem(e.target.value === "poem", true));
    new MutationObserver(() => {
      if (dlg.open) { setPoem($("#entryType").value === "poem", true); const h = $('[data-wt="hint"]'); if (h) { h.hidden = true; h.dataset.used = ""; } }
      else closePanel();
    }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
    return true;
  }

  window.MeroWriting = { guess, catOf, catLabel: e => catName(catOf(e)), get activeCat() { return activeCat; }, share, setPoem, run: runGen };
  function boot() {
    const tryC = () => { if (!bootComposer()) setTimeout(tryC, 400); };
    tryC(); bootFilter();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
