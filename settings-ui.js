/* Mero Diary · सेटिङ व्यवस्थित: माथि प्रोफाइल कार्ड (सम्पादन र मेनु सहित), तल थोरै खुल्ने-बन्द हुने
   समूह। पुराना सबै बटन/फारम (र तिनका id) जस्ताको तस्तै सारिन्छन्, त्यसैले सबै सुविधा पहिलेजस्तै चल्छन्। */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const SECTIONS = [
    { key: "look", icon: "◐", title: "रूप र अनुकूलन", sub: "थिम, रङ, डायरी पाना, अक्षर, गृहपृष्ठ, मेनु", titles: ["तयार थिम", "रूप रङ", "डायरी पाना", "अक्षरको आकार", "पढ्न र प्रयोग गर्न सजिलो", "गृहपृष्ठमा के देखाउने", "मेनु मिलाउनुहोस्", "पहिचान"] },
    { key: "safe", icon: "⚿", title: "खाता र सुरक्षा", sub: "पासवर्ड, लक, औँठाछाप, गोपनीयता", titles: ["खाता र सुरक्षा", "थप सुरक्षा", "गोपनीयता"] },
    { key: "notify", icon: "⏰", title: "सूचना र एप", sub: "रिमाइन्डर, सूचना, आफैँ GPS, इन्स्टल, अरूसँग साझा", titles: ["दैनिक रिमाइन्डर", "एप र सूचना"] },
    { key: "data", icon: "⛁", title: "ब्याकअप र डाटा", sub: "फोनबाहिरको प्रति, सर्भर ब्याकअप, निर्यात/आयात, किताब, क्यालेन्डर, रद्दी टोकरी, सफाइ", titles: ["फोनबाहिरको प्रति", "सर्भर ब्याकअप (गोप्य)", "डाटा", "किताब र फोन बदल्दा", "क्यालेन्डर निर्यात", "काम र आयात", "रद्दी टोकरी", "भण्डारण र सफाइ", "सर्भर (मालिक मात्र)"] }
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
    const open = JSON.parse(localStorage.getItem("mero.settings.open") || "[]");
    SECTIONS.forEach(sec => {
      const d = document.createElement("details"); d.className = "st-sec"; d.dataset.sec = sec.key; if (open.includes(sec.key)) d.open = true;
      d.innerHTML = `<summary><span class="st-sec-ic" aria-hidden="true">${sec.icon}</span><span class="st-sec-t"><b>${sec.title}</b><small>${sec.sub}</small></span><span class="st-sec-ch" aria-hidden="true">›</span></summary><div class="st-sec-body"></div>`;
      const body = d.querySelector(".st-sec-body");
      sec.titles.forEach(t => { const h = heads.find(x => x.textContent.trim() === t); if (h) blockFor(h).forEach(n => body.appendChild(n)); });
      if (sec.key === "look") body.insertAdjacentHTML("beforeend", `<h4 class="st-title">डायरी पानाको डिजाइन</h4><div class="st-group"><button class="st-row" type="button" data-page-go="letterpad"><span>लेटरप्याड Studio: कागज, अक्षर, डिजाइन</span><i>›</i></button></div>`);
      d.addEventListener("toggle", () => { const o = new Set(JSON.parse(localStorage.getItem("mero.settings.open") || "[]")); d.open ? o.add(sec.key) : o.delete(sec.key); localStorage.setItem("mero.settings.open", JSON.stringify([...o])); });
      host.appendChild(d);
    });
    // anything not matched (future additions) goes to a last "अरू" group so nothing disappears
    const left = $$("#page-settings .st-wrap > h4.st-title, #ftSettings > h4.st-title, #f2Settings > h4.st-title, #f3Settings > h4.st-title").filter(h => !h.closest(".st-sections"));
    if (left.length) {
      const d = document.createElement("details"); d.className = "st-sec"; d.innerHTML = `<summary><span class="st-sec-ic">⋯</span><span class="st-sec-t"><b>अरू</b><small>थप सेटिङ</small></span><span class="st-sec-ch">›</span></summary><div class="st-sec-body"></div>`;
      left.forEach(h => blockFor(h).forEach(n => d.querySelector(".st-sec-body").appendChild(n))); host.appendChild(d);
    }
    ["#ftSettings", "#f2Settings", "#f3Settings"].forEach(s => { const el = $(s); if (el && !el.querySelector(".st-group, h4")) el.remove(); });
    host.querySelectorAll("[data-page-go]").forEach(b => b.onclick = () => window.MeroApp?.showPage(b.dataset.pageGo));
    const about = wrap.querySelector(".st-about"); if (about) wrap.appendChild(about);
    profileCard();
    searchBox(host);
  }

  /* ───── सेटिङ खोज: "पासवर्ड", "theme", "thim" जस्तो लेख्दा त्यो सेटिङ भएको ठाउँ खोलेर देखाउने ───── */
  const SYN = { password: "पासवर्ड", pass: "पासवर्ड", theme: "थिम", color: "रङ", colour: "रङ", font: "अक्षर", text: "अक्षर", size: "आकार", backup: "backup", restore: "backup",
    lock: "लक", pin: "लक", finger: "औँठाछाप", bio: "औँठाछाप", notification: "सूचना", notify: "सूचना", reminder: "रिमाइन्डर", alarm: "रिमाइन्डर", menu: "मेनु", nav: "मेनु",
    export: "export", import: "import", profile: "प्रोफाइल", photo: "फोटो", logout: "लगआउट", trash: "रद्दी", delete: "मेटा", storage: "भण्डारण", clean: "सफाइ", home: "गृहपृष्ठ",
    page: "पाना", paper: "पाना", gps: "GPS", location: "GPS", privacy: "गोपनीयता", calendar: "क्यालेन्डर", book: "किताब", server: "सर्भर", install: "install", dark: "थिम" };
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
    top.insertAdjacentHTML("beforeend", `<div class="st-pbtns"><button type="button" class="st-pedit" id="stPEdit">सम्पादन</button><button type="button" class="st-pmenu-btn" id="stPMenuBtn" aria-label="प्रोफाइल मेनु" aria-haspopup="true" aria-expanded="false">⋯</button>
      <div class="st-pmenu" id="stPMenu" role="menu" hidden>
        <button type="button" role="menuitem" data-pm="edit">✎ प्रोफाइल सम्पादन</button>
        <button type="button" role="menuitem" data-pm="pass">⚿ पासवर्ड बदल्नुहोस्</button>
        <button type="button" role="menuitem" data-pm="theme">◐ रूप र अनुकूलन</button>
        <button type="button" role="menuitem" data-pm="friends">♧ साथीहरू र अनलाइन खाता</button>
        <button type="button" role="menuitem" data-pm="backup">⛁ ब्याकअप गर्नुहोस्</button>
        <button type="button" role="menuitem" data-pm="lock">🔒 अहिले लक</button>
        <button type="button" role="menuitem" data-pm="out" class="danger">⎋ लगआउट</button>
      </div></div>`);
    form.insertAdjacentHTML("beforeend", `<button type="button" class="btn secondary st-cancel" id="stPCancel">रद्द</button>`);
    const menu = $("#stPMenu"), mbtn = $("#stPMenuBtn");
    const setEdit = on => { form.hidden = !on; $("#stPEdit").textContent = on ? "बन्द" : "सम्पादन"; card.classList.toggle("editing", on); if (on) setTimeout(() => $("#profNameInput")?.focus(), 50); };
    $("#stPEdit").onclick = () => setEdit(form.hidden);
    $("#stPCancel").onclick = () => setEdit(false);
    form.addEventListener("submit", () => setTimeout(() => setEdit(false), 50));
    const closeMenu = () => { menu.hidden = true; mbtn.setAttribute("aria-expanded", "false"); };
    mbtn.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; mbtn.setAttribute("aria-expanded", String(!menu.hidden)); };
    document.addEventListener("click", e => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
    const openSec = key => { const d = $(`.st-sec[data-sec="${key}"]`); if (d) { d.open = true; setTimeout(() => d.scrollIntoView({ behavior: "smooth", block: "start" }), 60); } return d; };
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
    renderStats();
  }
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
    if (page) new MutationObserver(() => { if (page.classList.contains("active")) renderStats(); }).observe(page, { attributes: true, attributeFilter: ["class"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
