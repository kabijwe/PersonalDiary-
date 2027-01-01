/* Mero Diary · सेटिङ व्यवस्थित: माथि प्रोफाइल कार्ड (सम्पादन र मेनु सहित), तल थोरै खुल्ने-बन्द हुने
   समूह। पुराना सबै बटन/फारम (र तिनका id) जस्ताको तस्तै सारिन्छन्, त्यसैले सबै सुविधा पहिलेजस्तै चल्छन्। */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const I = {
    look: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500a8.500 8.500 0 0 1 0 17Z" fill="currentColor"/>', text: '<path d="M4 19 9.500 5h1L16 19M6 14.500h8M17 11.500c4-1.500 4 0 4 2V19M21 15c-5 0-5 4-2.500 4 1.500 0 2.500-1.500 2.500-2.500"/>',
    home: '<path d="M4 11 12 4l8 7v9h-5.500v-5h-5v5H4Z"/>', page: '<path d="M6 3.500h9l4 4v13H6ZM15 3.500v4h4M9 12h7M9 16h5"/>', rec: '<path d="M4 6h10M4 12h16M4 18h7M17 4v4M13 16v4"/>', safe: '<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2"/>',
    notify: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15ZM10 21h4"/>', data: '<path d="M12 15.500V4M8 7.500 12 3.500l4 4M5 14v6h14v-6"/>', move: '<path d="M4 8h14l-3.500-3.500M20 16H6l3.500 3.500"/>', clean: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5"/>', more: '<circle cx="6" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="18" cy="12" r="1.200"/>'
  }, ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  const S = () => window.MeroApp?.state?.settings || {}, T = (ne, en) => window.MeroLang?.current?.() === "en" || document.documentElement.lang === "en" ? en : ne;
  // [key, name, what it holds, headings moved into it, what is chosen now], in groups as they stand on the page
  const SECTIONS = [
    ["देखावट", [
      { key: "look", title: "थिम र रङ", titles: ["तयार थिम", "रूप रङ", "एपको आइकन"], now: () => ({ light: T("उज्यालो", "Light"), system: T("फोन जस्तै", "Like the phone") })[S().theme] || T("गाढा", "Dark") },
      { key: "text", title: "अक्षर", titles: ["अक्षरको आकार", "पढ्न र प्रयोग गर्न सजिलो"], now: () => ({ small: T("सानो", "Small"), large: T("ठुलो", "Large") })[S().fontScale] || T("सामान्य", "Normal") },
      { key: "home", title: "गृहपृष्ठ र मेनु", titles: ["गृहपृष्ठमा के देखाउने", "मेनु मिलाउनुहोस्", "पहिचान"] },
      { key: "page", title: "डायरीको कागज र डिजाइन", go: "letterpad" }]],
    ["सुरक्षा र सूचना", [
      { key: "safe", title: "खाता र सुरक्षा", titles: ["खाता र सुरक्षा", "थप सुरक्षा", "गोपनीयता"], now: () => window.MeroAuth?.bio?.enabled() ? T("औँठाछाप चालू", "Fingerprint on") : "" },
      { key: "notify", title: "सूचना र एप", titles: ["दैनिक रिमाइन्डर", "एप र सूचना", "अरूसँग एप साझा"], now: () => document.querySelector("#remOn")?.checked ? T("रिमाइन्डर चालू", "Reminder on") : "" },
      { key: "rec", title: "खर्च र मनको टिपोट" }]],
    ["डाटा", [
      { key: "data", title: "ब्याकअप", titles: ["फोनबाहिरको प्रति", "सर्भर ब्याकअप (गोप्य)", "केन्द्रीय डाटाबेस सिंक"] },
      { key: "move", title: "निर्यात, आयात, किताब", titles: ["डाटा", "किताब र फोन बदल्दा", "क्यालेन्डर निर्यात", "काम र आयात"] },
      { key: "clean", title: "रद्दी टोकरी र सफाइ", titles: ["रद्दी टोकरी", "भण्डारण र सफाइ", "सर्भर (मालिक मात्र)"] }]]
  ];

  function blockFor(h4) {
    // a heading and the group that follows it (or its wrapper, e.g. #ftServerWrap)
    if (h4.parentElement?.id === "ftServerWrap") return [h4.parentElement];
    const nodes = [h4]; let n = h4.nextElementSibling;
    while (n && !n.matches("h4.st-title")) { nodes.push(n); if (n.matches(".st-group")) break; n = n.nextElementSibling; }
    return nodes;
  }

  function organize() {
    const page = $("#page-settings"), wrap = page?.querySelector(".st-wrap"); if (!wrap || wrap.dataset.organized) return;
    wrap.dataset.organized = "1"; page.classList.add("st-organized");
    const heads = $$("#page-settings h4.st-title");
    const host = document.createElement("div"); host.className = "st-sections";
    const profile = $("#profileCard"); profile.after(host);
    const row = sec => `<span class="st-sec-ic">${ic(sec.key)}</span><span class="st-sec-t"><b>${sec.title}</b></span><span class="st-sec-now" data-now="${sec.key}" data-no-i18n></span><span class="st-sec-ch" aria-hidden="true">›</span>`;
    SECTIONS.forEach(([name, list], n) => {
      const g = document.createElement("div"); g.className = "st-gr"; g.innerHTML = `<h3>${name}</h3>`; host.appendChild(g);
      if (!n) { g.insertAdjacentHTML("beforeend", `<div class="st-seg st-quick" data-seg-for="settingTheme"><button type="button" data-v="light">उज्यालो</button><button type="button" data-v="dark">गाढा</button><button type="button" data-v="system">फोन जस्तै</button></div>`);
        g.lastChild.onclick = e => { const v = e.target.closest("button")?.dataset.v; if (v) { $(`.st-sec-body [data-seg-for="settingTheme"] [data-v="${v}"]`)?.click(); setTimeout(now, 80); } }; }
      const box = document.createElement("div"); box.className = "st-list"; g.appendChild(box);
      list.forEach(sec => {
        if (sec.go) { const b = document.createElement("button"); b.type = "button"; b.className = "st-go"; b.dataset.pageGo = sec.go; b.innerHTML = row(sec); return box.appendChild(b); }
        const d = document.createElement("details"); d.className = "st-sec"; d.dataset.sec = sec.key; d.innerHTML = `<summary>${row(sec)}</summary><div class="st-sec-body"></div>`;
        const body = d.querySelector(".st-sec-body"); (sec.titles || []).forEach(t => { const h = heads.find(x => x.textContent.trim() === t); if (h) blockFor(h).forEach(n => body.appendChild(n)); });
        if (sec.key === "rec") record(body); watch(d); box.appendChild(d);
      });
    });
    // anything not matched (future additions) goes to a last "अरू" group so nothing disappears
    const left = $$("#page-settings .st-wrap > h4.st-title, #ftSettings > h4.st-title, #f2Settings > h4.st-title, #f3Settings > h4.st-title").filter(h => !h.closest(".st-sections"));
    if (left.length) {
      const d = document.createElement("details"); d.className = "st-sec"; d.dataset.sec = "more"; d.innerHTML = `<summary>${row({ key: "more", title: "अरू" })}</summary><div class="st-sec-body"></div>`; watch(d);
      left.forEach(h => blockFor(h).forEach(n => d.querySelector(".st-sec-body").appendChild(n))); host.lastChild.querySelector(".st-list").appendChild(d);
    }
    ["#ftSettings", "#f2Settings", "#f3Settings"].forEach(s => { const el = $(s); if (el && !el.querySelector(".st-group, h4")) el.remove(); });
    host.querySelectorAll("[data-page-go]").forEach(b => b.onclick = () => window.MeroApp?.showPage(b.dataset.pageGo));
    const about = wrap.querySelector(".st-about"); if (about) wrap.appendChild(about);
    profileCard();
    searchBox(host);
  }

  // one group at a time, as its own page: the rest steps aside, and the arrow (or the phone's back) returns to the list
  function watch(d) {
    d.addEventListener("toggle", () => { if (d.open) { $$(".st-sec[open]").forEach(x => { if (x !== d) x.open = false; }); window.scrollTo(0, 0); } $("#page-settings").classList.toggle("st-in", !!$(".st-sec[open]")); now(); });
  }
  const list = () => { const o = $$(".st-sec[open]"); o.forEach(x => { x.open = false; }); $("#page-settings").classList.remove("st-in"); now(); return o.length > 0; };
  function now() { SECTIONS.forEach(g => g[1].forEach(x => { const e = $(`[data-now="${x.key}"]`); if (e) e.textContent = x.now?.() || ""; })); }
  function record(body) {
    const Q = [["moneyElse", "खर्च डायरी र पाइलामा पनि देखाउने", "बन्द गरे खर्च “मेरो खर्च” र यात्राको हिसाबमा मात्र देखिन्छ।"], ["moodAsk", "एप खोल्दा दिनको टिपोट सोध्ने", "मन, निद्रा, तनाव, बानी र काम एकै ठाउँमा।"]];
    body.innerHTML = `<div class="st-group">${Q.map(q => `<label class="st-row st-toggle"><span>${q[1]}<small>${q[2]}</small></span><input type="checkbox" data-sw="${q[0]}"${S()[q[0]] === false ? "" : " checked"}><b class="st-switch" aria-hidden="true"></b></label>`).join("")}</div>`;
    body.onchange = e => { const k = e.target.dataset.sw; if (!k) return; S()[k] = e.target.checked; window.MeroApp.persist(); window.MeroApp.renderAll?.(); };
  }

  /* ───── सेटिङ खोज: "पासवर्ड", "theme", "thim" जस्तो लेख्दा त्यो सेटिङ भएको ठाउँ खोलेर देखाउने ───── */
  const SYN = { password: "पासवर्ड", pass: "पासवर्ड", theme: "थिम", color: "रङ", colour: "रङ", font: "अक्षर", text: "अक्षर", size: "आकार", backup: "backup", restore: "backup",
    lock: "लक", pin: "लक", finger: "औँठाछाप", bio: "औँठाछाप", notification: "सूचना", notify: "सूचना", reminder: "रिमाइन्डर", alarm: "रिमाइन्डर", menu: "मेनु", nav: "मेनु",
    export: "export", import: "import", profile: "प्रोफाइल", photo: "फोटो", logout: "लगआउट", trash: "रद्दी", delete: "मेटा", storage: "भण्डारण", clean: "सफाइ", home: "गृहपृष्ठ",
    page: "पाना", paper: "पाना", gps: "GPS", location: "GPS", privacy: "गोपनीयता", calendar: "क्यालेन्डर", book: "किताब", server: "सर्भर", install: "install", icon: "आइकन", dark: "थिम" };
  function searchBox(host) {
    if ($("#stSearch")) return;
    const box = document.createElement("div"); box.className = "st-search";
    box.innerHTML = `<div class="st-search-in"><span aria-hidden="true">⌕</span><input type="search" id="stSearch" placeholder="खोज्नुहोस्: खर्च, पासवर्ड, थिम…" autocomplete="off"></div>
      <div class="st-results" id="stResults" hidden></div>`;
    host.before(box);
    const input = box.querySelector("input"), out = box.querySelector("#stResults");
    const items = () => $$("#page-settings .st-sec-body").flatMap(body => {
      const sec = body.closest(".st-sec"), secName = sec.querySelector(".st-sec-t b")?.textContent || "";
      return [...body.querySelectorAll("h4.st-title, .st-row, .st-field, .st-group > label, .st-group > button, .st-note")].map(el => ({ el, sec, secName, text: el.textContent.replace(/\s+/g, " ").trim() }));
    }).filter(x => x.text);
    function search() {
      const raw = input.value.trim(); if (!raw) { out.hidden = true; out.innerHTML = ""; return; }
      const q = raw.toLowerCase(), terms = [q, SYN[q], window.MeroTranslit?.word?.(raw)].filter(Boolean).map(t => t.toLowerCase());
      Object.entries(SYN).forEach(([k, v]) => { if (k.startsWith(q) && q.length >= 3) terms.push(v.toLowerCase()); });
      const features = (window.MeroNav?.features || []).filter(f => terms.some(t => (f[2] + " " + f[3] + " " + f[0]).toLowerCase().includes(t))).map(f => ({ page: f[0], secName: "सुविधा", text: f[3] }));
      const hits = features.concat(items().filter(x => terms.some(t => x.text.toLowerCase().includes(t))));
      const seen = new Set(), list = hits.filter(x => { const k = x.text.slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 10);
      out.hidden = false;
      out.innerHTML = list.length ? list.map((x, i) => `<button type="button" data-sti="${i}"><b>${x.text.slice(0, 70).replace(/[<>&]/g, "")}</b><small>${x.secName}</small></button>`).join("") : `<p>“${raw.replace(/[<>&]/g, "")}” भेटिएन। अर्को शब्द प्रयोग गर्नुहोस्।</p>`;
      out.querySelectorAll("[data-sti]").forEach(b => b.onclick = () => go(list[+b.dataset.sti]));
    }
    function go(x) {
      if (x.page) { input.value = ""; search(); return window.MeroApp?.showPage(x.page); }
      x.sec.open = true; out.hidden = true;
      setTimeout(() => { x.el.scrollIntoView({ behavior: "smooth", block: "center" }); x.el.classList.add("st-flash"); setTimeout(() => x.el.classList.remove("st-flash"), 1800); }, 60);
    }
    input.addEventListener("input", search);
    input.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); out.querySelector("[data-sti]")?.click(); } });
  }

  /* ───── प्रोफाइल कार्ड: सम्पादन बटन र ⋯ मेनु ───── */
  function profileCard() {
    const card = $("#profileCard"), top = card?.querySelector(".st-profile-top"), form = $("#profForm"); if (!card || !top || card.dataset.menu) return;
    card.dataset.menu = "1"; form.hidden = true;
    const stats = document.createElement("div"); stats.className = "st-pstats"; stats.id = "stPStats"; top.after(stats);
    top.insertAdjacentHTML("beforeend", `<button type="button" class="st-pcam" id="stPCam" aria-label="प्रोफाइल फोटो बदल्नुहोस्"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.500"/></svg></button><div class="st-pbtns"><button type="button" class="st-pedit" id="stPEdit">प्रोफाइल सम्पादन गर्नुहोस्</button><button type="button" class="st-pmenu-btn" id="stPMenuBtn" aria-label="प्रोफाइल मेनु" aria-haspopup="true" aria-expanded="false">⋯</button>
      <div class="st-pmenu" id="stPMenu" role="menu" hidden>
        <button type="button" role="menuitem" data-pm="edit">✎ प्रोफाइल सम्पादन</button>
        <button type="button" role="menuitem" data-pm="pass">⚿ पासवर्ड बदल्नुहोस्</button>
        <button type="button" role="menuitem" data-pm="theme">◐ रूप र अनुकूलन</button>
        <button type="button" role="menuitem" data-pm="friends">♧ साथीहरू र अनलाइन खाता</button>
        <button type="button" role="menuitem" data-pm="backup">⛁ ब्याकअप गर्नुहोस्</button>
        <button type="button" role="menuitem" data-pm="lock">🔒 अहिले लक</button>
        <button type="button" role="menuitem" data-pm="out" class="danger">⎋ लगआउट</button>
      </div></div>`);
    /* The form opens as a page of its own: its head with “keep” stays above the keyboard, nothing behind it moves, and no field is opened unasked */
    const sheet = document.createElement("dialog"); sheet.className = "sheet1"; sheet.setAttribute("aria-label", "प्रोफाइल सम्पादन"); sheet.innerHTML = `<header><button type="button" id="stPCancel" aria-label="रद्द">×</button><h2>प्रोफाइल सम्पादन</h2><button type="submit" form="profForm" class="sheet1-go">राख्नुहोस्</button></header><div class="sheet1-in"></div>`; document.body.append(sheet); const inn = sheet.querySelector(".sheet1-in"); inn.append(form); form.hidden = true;
    const calm_ = () => matchMedia("(prefers-reduced-motion:reduce)").matches, mid = () => { const f = document.activeElement; if (!sheet.open || !f || !inn.contains(f) || !/INPUT|SELECT|TEXTAREA/.test(f.tagName)) return; const r = f.closest("label")?.getBoundingClientRect() || f.getBoundingClientRect(), b = inn.getBoundingClientRect(), want = b.top + Math.max(12, (b.height - r.height) * .3); if (Math.abs(r.top - want) > 24) inn.scrollBy({ top: r.top - want, behavior: calm_() ? "auto" : "smooth" }); };
    const room_ = () => { const v = window.visualViewport, z = parseFloat(getComputedStyle(document.body).zoom) || 1; if (v) { sheet.style.height = v.height / z + "px"; sheet.style.top = v.offsetTop / z + "px"; } clearTimeout(room_.t); room_.t = setTimeout(mid, 90); }; window.visualViewport?.addEventListener("resize", room_); form.addEventListener("focusin", () => setTimeout(mid, 120));
    form.addEventListener("keydown", e => { if (e.key !== "Enter" || e.target.tagName !== "INPUT") return; e.preventDefault(); const l = [...form.querySelectorAll("input:not([type=file]):not([hidden]),select,textarea")].filter(x => x.offsetParent), n = l[l.indexOf(e.target) + 1]; n ? n.focus() : e.target.blur(); });
    let first_ = ""; const now_ = () => [...form.querySelectorAll("input:not([type=file]),select,textarea")].map(x => x.value).join("\n"); sheet.addEventListener("cancel", e => { e.preventDefault(); leave_(); }); const leave_ = async () => { if (now_() !== first_ && !await window.MeroAsk.yes("लेखेको कुरा नराखी बन्द गर्ने?")) return; window.MeroProfile?.render(); setEdit(false); };
    const menu = $("#stPMenu"), mbtn = $("#stPMenuBtn");
    const setEdit = on => { form.hidden = !on; if (!on) { document.activeElement?.blur?.(); if (sheet.open) sheet.close(); return; } if (!sheet.open) { sheet.showModal(); document.activeElement?.blur?.(); } inn.scrollTop = 0; room_(); first_ = now_(); };
    $("#stPEdit").onclick = () => setEdit(true); $("#stPCam").onclick = () => $("#profAvatarFile").click();
    sheet.querySelector("#stPCancel").onclick = leave_;
    form.addEventListener("submit", () => setTimeout(() => { if (!$("#profErr").textContent) setEdit(false); else $("#profErr").scrollIntoView({ block: "center" }); }, 50));
    const closeMenu = () => { menu.hidden = true; mbtn.setAttribute("aria-expanded", "false"); };
    mbtn.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; mbtn.setAttribute("aria-expanded", String(!menu.hidden)); };
    document.addEventListener("click", e => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
    const openSec = key => { const d = $(`.st-sec[data-sec="${key}"]`); if (d) d.open = true; return d; };
    menu.addEventListener("click", e => {
      const b = e.target.closest("[data-pm]"); if (!b) return; closeMenu();
      ({
        edit: () => setEdit(true),
        pass: () => { openSec("safe"); setTimeout(() => $("#accPass")?.click(), 120); },
        theme: () => openSec("look"),
        friends: () => window.MeroApp?.showPage("friends"),
        backup: () => { openSec("data"); },
        lock: () => $("#accLock")?.click(),
        out: () => $("#accOut")?.click()
      })[b.dataset.pm]?.();
    });
    renderStats(); shut = () => { setEdit(false); closeMenu(); const q = $("#stSearch"); if (q?.value) { q.value = ""; q.dispatchEvent(new Event("input")); } list(); };
  }
  let shut = () => {};
  function renderStats() {
    const el = $("#stPStats"), s = window.MeroApp?.state; if (!el || !s) return;
    const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
    const entries = s.entries || [], days = new Set(entries.map(e => e.date)).size;
    const places = (s.locationHistory || []).filter(h => h.source === "gps").length;
    const photos = entries.reduce((a, e) => a + (e.media || []).filter(m => (m.type || "").startsWith("image/")).length, 0);
    el.innerHTML = [["पाना", entries.length], ["लेखेका दिन", days], ["तस्बिर", photos], ["पाइला", places]].map(([k, v]) => `<span><b>${np(v)}</b><small>${k}</small></span>`).join("");
  }

  function boot() {
    if (!$("#f3Settings") || !$("#profileCard")) return setTimeout(boot, 300);
    organize();
    const page = $("#page-settings"), num = document.querySelector('meta[name="mero-version"]')?.content; if (page && num) page.insertAdjacentHTML("beforeend", `<p class="st-ver" style="text-align:center;opacity:.7;font-size:.82rem;margin:18px 0 6px">संस्करण ${num.replace(/\d/g, d => "०१२३४५६७८९"[d])}</p>`);
    let on = page?.classList.contains("active"); now(); window.MeroSettings = { list, shut: () => shut() };   // back() of the phone: first from a group to the list
    if (page) new MutationObserver(() => { const a = page.classList.contains("active"); if (a) { renderStats(); window.MeroTheme?.apply(); now(); } else if (on) shut(); on = a; }).observe(page, { attributes: true, attributeFilter: ["class"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
