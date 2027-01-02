/* Mero Diary · मेनु मिलाउनुहोस्: the user picks the 3 middle buttons of the bottom bar (गृह and मेनु stay fixed)
   and which features show in the menu. Saved on this phone in mero.nav */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const KEY = "mero.nav", DEFAULT_BOTTOM = ["records", "calendar", "poetry"];
  // page, icon, short label for the bottom bar, full name
  const FEATURES = [
    ["reminders", "⏰", "रिमाइन्डर", "रिमाइन्डर"], ["tasks", "☑", "काम", "काम र लक्ष्य"], ["habits", "◎", "बानी", "बानी"], ["mind", "◔", "मेरो मन", "मेरो मन"],
    ["album", "▣", "एल्बम", "एल्बम"], ["feed", "♧", "चौतारी", "चौतारी"],
    ["records", "⌖", "पाइलाहरू", "पाइलाहरू"], ["calendar", "▦", "पात्रो", "नेपाली पात्रो"], ["expenses", "रु", "खर्च", "खर्च"], ["sky", "✦", "आकाश", "आकाश"],
    ["poetry", "✎", "सिर्जना", "सिर्जना"], ["letterpad", "▧", "लेटरप्याड", "लेटरप्याड"]
  ];
  const F = p => FEATURES.find(f => f[0] === p);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function load() {
    let c = {}; try { c = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
    if (Array.isArray(c.bottom) && c.bottom.includes("memories")) c.bottom = c.bottom.map(p => p === "memories" ? ["album", "poetry", "mind", "tasks"].find(x => !c.bottom.includes(x)) : p);   // no longer in the menu
    // friends, my feed and people became one: "चौतारी"
    const one = p => p === "friends" || p === "people" ? "feed" : p, alone = (l, spare) => l.map(one).reduce((a, p) => [...a, a.includes(p) ? spare.find(x => !a.includes(x) && !l.includes(x)) : p], []);
    if (Array.isArray(c.bottom)) c.bottom = alone(c.bottom, ["records", "calendar", "poetry", "expenses"]); if (Array.isArray(c.quicks)) c.quicks = alone(c.quicks, ["expenses", "mind", "tasks"]); if (Array.isArray(c.hidden)) c.hidden = c.hidden.filter(p => p !== "friends" && p !== "people" && p !== "feed");
    const bottom = Array.isArray(c.bottom) && c.bottom.length === 3 && c.bottom.every(F) ? c.bottom : DEFAULT_BOTTOM.slice();
    return { bottom, hidden: Array.isArray(c.hidden) ? c.hidden.filter(F) : [], quicks: Array.isArray(c.quicks) && c.quicks.length === 2 && c.quicks.every(F) ? c.quicks : ["expenses", "mind"] };
  }
  const save = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} };
  const toast = m => window.MeroApp?.toast?.(m);
  const activePage = () => document.querySelector(".page.active")?.id?.replace("page-", "") || "home";

  function applyBottom(c) {
    const nav = $(".mobile-nav"); if (!nav) return;
    const btns = [...nav.querySelectorAll(":scope > button")];
    const home = btns.find(b => b.dataset.page === "home"), me = $("#navMenu");
    if (!home || !me) return;
    btns.forEach(b => { if (b !== home && b !== me) b.remove(); }); [[home, "home"], [me, "menu"]].forEach(([b, k]) => { const s = b.querySelector("span"); if (s && !s.firstElementChild) s.innerHTML = HOME_ICONS[k]; });
    c.bottom.forEach(p => {
      const [page, icon, short] = F(p);
      const b = document.createElement("button"); b.type = "button"; b.dataset.page = page; b.dataset.navCustom = "1";
      b.innerHTML = `<span>${HOME_ICONS[p] || icon}</span><small>${esc(short)}</small>`;
      b.classList.toggle("active", activePage() === page);
      b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); window.MeroApp?.showPage(page); });
      me.before(b);
    });
  }
  function applySide(c) {
    document.querySelectorAll("#sidebar .nav-item[data-page]").forEach(el => {
      const off = c.hidden.includes(el.dataset.page) && !c.bottom.includes(el.dataset.page);
      el.classList.toggle("nav-user-hidden", off);
    });
    window.MeroSide?.refresh?.();
  }

  // गृहपृष्ठको अन्त्यमा एक लहर: तलको पट्टीमा नभएका पहिलो ५ सुविधा + "सबै" (☰ मेनु)
  const HOME_ORDER = ["expenses", "reminders", "tasks", "habits", "mind", "feed", "album", "sky", "letterpad", "records", "calendar", "poetry"];
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const HOME_ICONS = {
    poetry: svg('<path d="m4.5 19.5.9-4L16.2 4.7a2.2 2.2 0 0 1 3.1 3.1L8.5 18.6zM14 7l3 3"/>'),
    calendar: svg('<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4M8.5 14.5h.1M12 14.5h.1M15.5 14.5h.1"/>'),
    friends: svg('<circle cx="9" cy="8.5" r="3.3"/><path d="M3.3 19.5c.4-3.6 2.7-5.3 5.7-5.3s5.3 1.7 5.7 5.3M15.5 5.5a3.2 3.2 0 0 1 0 6M17 14.6c2.1.6 3.4 2.3 3.7 4.9"/>'),
    records: svg('<path d="M12 21s-6.7-5.8-6.7-11.2a6.7 6.7 0 0 1 13.4 0C18.700 15.200 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>'),
    memories: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.300V12l3.200 2"/>'),
    album: svg('<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="8.600" cy="9.800" r="1.500"/><path d="m4.500 17 4.300-4 3.200 2.700 3.500-4.200 4.500 5"/>'),
    people: svg('<circle cx="12" cy="8" r="3.800"/><path d="M4.800 20c.6-4 3.500-5.800 7.200-5.800s6.600 1.800 7.200 5.800"/>'),
    sky: svg('<path d="m11 4 2 5.500 5.500 2-5.500 2-2 5.500-2-5.500-5.500-2 5.500-2zM18.500 16v4M16.500 18h4M18.500 4v2.600"/>'),
    baro: svg('<path d="M4.500 17.500a9 9 0 1 1 15 0M12 13.500l4-5M7 12h.01M9 8.300h.01M12.500 7h.01M17 12h.01"/><circle cx="12" cy="14" r="1.300"/>'),
    letterpad: svg('<path d="M6 3.500h8l4.500 4.500v12.500H6zM14 3.500V8h4.500M9 12.500h6M9 16h6"/>'),
    feed: svg('<path d="M12 20.500V13M12 14c-4.500 0-7.500-2-7.500-5S7 4 9 4.500C10 3 14 3 15 4.500c2-.5 4.500 1.500 4.500 4.500s-3 5-7.500 5zM5 20.500h14"/>'),
    chat: svg('<path d="M4 5.500h16v11H11l-4.500 4v-4H4z"/><path d="M8.500 9.500h7M8.500 12.500h4.500"/>'),
    settings: svg('<path d="M4 7.500h8.500M17.500 7.500H20M4 16.500h2.500M11.500 16.500H20"/><circle cx="15" cy="7.500" r="2.500"/><circle cx="9" cy="16.500" r="2.500"/>'),
    theme: svg('<path d="M19.800 14.300A8 8 0 0 1 9.700 4.200a8.200 8.200 0 1 0 10.100 10.100z"/>'),
    lang: svg('<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c3.300 3.200 3.300 13.800 0 17M12 3.500c-3.300 3.200-3.300 13.800 0 17"/>'),
    lock: svg('<rect x="5.500" y="10.500" width="13" height="9.500" rx="2.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>'),
    out: svg('<path d="M10.500 4.500H6.500a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H10"/>'),
    reminders: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M4 5.5 6.5 3.5M20 5.5l-2.5-2"/>'),
    tasks: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
    habits: svg('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 3.5v4h-4"/>'),
    mind: svg('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2c1.9 2.3 5.1 2.3 7 0M9 9.5v.4M15 9.5v.4"/>'),
    book: svg('<path d="M6.5 4H18v16H6.5A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4zM4 17.5A2.5 2.5 0 0 1 6.5 15H18M9 8h5"/>'),
    khoj: svg('<circle cx="10.800" cy="10.800" r="6.300"/><path d="m15.500 15.500 4.500 4.500"/>'),
    story: svg('<path d="M5 5.500h14M5 10h14M5 14.500h9"/><path d="m15.500 19.500 4-4"/>'),
    week: svg('<rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M8.500 3.500v4M15.500 3.500v4M7.500 12h9M7.500 15.500h6"/>'),
    passport: svg('<path d="M6 3h11a1.500 1.500 0 011.500 1.500v15A1.500 1.500 0 0117 21H6zM6 3v18M9.500 16.500h6M12.500 13a3 3 0 100-6 3 3 0 000 6zM9.500 10h6"/>'),
    dhyan: svg('<path d="M4 11c.500 5.500 3.500 8.500 8 8.500s7.500-3 8-8.500zM8.500 19.500h7M12 3v3M7 4.500l1 2.500M17 4.500l-1 2.500"/>'),
    riyaz: svg('<path d="M10 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM4 10.500a6 6 0 0 0 12 0M10 16.500V20M17 4.500v5.500M20 6v3"/>'),
    breath: svg('<path d="M3 9.500h9.500a2.700 2.700 0 1 0-2.600-3.500M3 13.500h14a2.900 2.900 0 1 1-2.800 3.700M3 17.500h6.500"/>'),
    himal: svg('<path d="M2.500 19 9 6.500l4 7 2.300-3.500L21.500 19zM6.900 10.600l2.100 1.700 2.200-1.900"/>'),
    home: svg('<path d="M4 11.200 12 4.500l8 6.700V19a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19zM9.500 20.500V14h5v6.500"/>'),
    menu: svg('<path d="M4.500 7h15M4.500 12h15M4.500 17h15"/>'),
    radio: svg('<rect x="3.500" y="8" width="17" height="12" rx="3"/><path d="M7 8l9-4.500M13.500 12h4M13.500 16h4"/><circle cx="8.500" cy="14" r="2.500"/>'),
    alarm: svg('<path d="M12 21a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15zM12 9.500V14l3 2M4 6.500 7 4M20 6.500 17 4M6 20l-1.500 1.500M18 20l1.500 1.500"/>'),
    torch: svg('<path d="M9 9.5 7 5.5V3.500h10v2l-2 4V20a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1zM7 6h10M12 12.500v2.500"/>'),
    compass: svg('<circle cx="12" cy="12" r="8.500"/><path d="m15.600 8.400-2.100 5.100-5.100 2.100 2.100-5.100z"/>'),
    all: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>')
  };
  function applyHome(c) {
    const page = $("#page-home"); if (!page) return;
    let row = $("#homeFeatures");
    if (!row) { row = document.createElement("nav"); row.id = "homeFeatures"; row.className = "home-features"; row.setAttribute("aria-label", "सुविधा"); }
    page.append(row); // always last, even after cards other files add
    const picks = HOME_ORDER.filter(p => !c.bottom.includes(p) && !c.hidden.includes(p)).slice(0, 5);
    row.innerHTML = picks.map(p => `<button type="button" data-home-feature="${p}"><span>${HOME_ICONS[p] || F(p)[1]}</span><small>${esc(F(p)[2])}</small></button>`).join("")
      + `<button type="button" data-home-feature="all"><span>${HOME_ICONS.all}</span><small>सबै</small></button>`;
    row.querySelectorAll("button").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation();
      const p = b.dataset.homeFeature;
      if (p === "all") window.MeroMenu ? window.MeroMenu.all() : $("#menuToggle")?.click(); else window.MeroApp?.showPage(p);
    }));
  }

  function renderSettings(c) {
    const box = $("#navCustom"); if (!box) return;
    const opts = sel => FEATURES.map(([p, , , name]) => `<option value="${p}"${p === sel ? " selected" : ""}>${esc(name)}</option>`).join("");
    box.innerHTML = `<p class="st-note">तलको पट्टीमा <b>गृह</b> र <b>मेनु</b> सधैँ रहन्छन्। बीचका तीन ठाउँमा जुन सुविधा चाहियो, त्यही राख्नुहोस्।</p>
      <div class="nav-preview" aria-hidden="true"><span>⌂<small>गृह</small></span>${c.bottom.map(p => `<span class="on">${F(p)[1]}<small>${esc(F(p)[2])}</small></span>`).join("")}<span>☰<small>मेनु</small></span></div>
      ${["पहिलो", "दोस्रो", "तेस्रो"].map((n, i) => `<label class="st-field nav-slot"><span>${n} ठाउँ</span><select data-slot="${i}">${opts(c.bottom[i])}</select></label>`).join("")}
      <p class="st-note nav-sub">माथि ◐ को छेउका दुई बटन</p>
      ${["पहिलो", "दोस्रो"].map((t, i) => `<label class="st-field nav-slot"><span>${t} बटन</span><select data-quick-pick="${i}">${opts(c.quicks[i])}</select></label>`).join("")}
      <p class="st-note nav-sub">मेनु (☰) मा देखाउने सुविधा</p>
      ${FEATURES.map(([p, icon, , name]) => `<label class="st-row st-toggle"><span>${icon} ${esc(name)}</span><input type="checkbox" data-side="${p}" ${c.hidden.includes(p) ? "" : "checked"}><b class="st-switch" aria-hidden="true"></b></label>`).join("")}
      <button type="button" class="btn secondary st-btn" id="navReset">पहिलेजस्तै बनाउनुहोस्</button>`;
    box.querySelectorAll("[data-slot]").forEach(sel => sel.addEventListener("change", () => {
      const cur = load(), i = +sel.dataset.slot, v = sel.value, j = cur.bottom.indexOf(v);
      if (j !== -1 && j !== i) cur.bottom[j] = cur.bottom[i]; // picking one already in another slot swaps the two
      cur.bottom[i] = v; save(cur); apply(); toast("तलको मेनु बदलियो।");
    }));
    box.querySelectorAll("[data-side]").forEach(ch => ch.addEventListener("change", () => {
      const cur = load(), p = ch.dataset.side;
      cur.hidden = ch.checked ? cur.hidden.filter(x => x !== p) : [...new Set([...cur.hidden, p])];
      save(cur); applySide(cur); applyHome(cur);
      if (!ch.checked && cur.bottom.includes(p)) toast("यो तलको पट्टीमा छ, त्यसैले मेनुमा पनि देखिन्छ।");
    }));
    box.querySelectorAll("[data-quick-pick]").forEach(s => s.addEventListener("change", () => window.MeroNav.setQuick(+s.dataset.quickPick, s.value)));
    $("#navReset").onclick = () => { localStorage.removeItem(KEY); apply(); toast("मेनु पहिलेजस्तै भयो।"); };
  }
  function apply() { const c = load(); applyBottom(c); applySide(c); applyHome(c); renderSettings(c); window.dispatchEvent(new Event("mero:nav")); }
  window.MeroNav = { apply, features: FEATURES, config: load, feature: F, icon: p => HOME_ICONS[p] || `<span class="ico-text">${F(p)[1]}</span>`, setQuick: (i, p) => { const c = load(); if (c.quicks[1 - i] === p) c.quicks[1 - i] = c.quicks[i]; c.quicks[i] = p; save(c); apply(); } };

  function boot() {
    apply();
    // the desktop side column is regrouped by side-menu.js; re-apply once it has run
    setTimeout(() => applySide(load()), 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
