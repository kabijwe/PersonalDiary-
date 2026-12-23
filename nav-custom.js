/* Mero Diary · मेनु मिलाउनुहोस्: the user picks the 3 middle buttons of the bottom bar (गृह and मेनु stay fixed)
   and which features show in the menu. Saved on this phone in mero.nav */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const KEY = "mero.nav", DEFAULT_BOTTOM = ["records", "calendar", "poetry"];
  // page, icon, short label for the bottom bar, full name
  const FEATURES = [
    ["reminders", "⏰", "रिमाइन्डर", "रिमाइन्डर"], ["tasks", "☑", "काम", "काम र लक्ष्य"], ["habits", "◎", "बानी", "बानी"], ["mind", "◔", "मेरो मन", "मेरो मन"],
    ["album", "▣", "एल्बम", "एल्बम"], ["people", "☺", "मान्छे", "मान्छेहरू"], ["friends", "♧", "साथी", "साथीहरू"],
    ["records", "⌖", "मेरा पाइलाहरू", "मेरा पाइलाहरू"], ["calendar", "▦", "पात्रो", "नेपाली पात्रो"], ["expenses", "रु", "खर्च", "खर्च"], ["sky", "✦", "आकाश", "आकाश"],
    ["poetry", "✎", "सिर्जना", "सिर्जना"], ["letterpad", "▧", "Letterpad", "Letterpad Studio"], ["memories", "◷", "सम्झना", "सम्झनाहरू"]
  ];
  const F = p => FEATURES.find(f => f[0] === p);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function load() {
    let c = {}; try { c = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
    const bottom = Array.isArray(c.bottom) && c.bottom.length === 3 && c.bottom.every(F) ? c.bottom : DEFAULT_BOTTOM.slice();
    return { bottom, hidden: Array.isArray(c.hidden) ? c.hidden.filter(F) : [] };
  }
  const save = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} };
  const toast = m => window.MeroApp?.toast?.(m);
  const activePage = () => document.querySelector(".page.active")?.id?.replace("page-", "") || "home";

  function applyBottom(c) {
    const nav = $(".mobile-nav"); if (!nav) return;
    const btns = [...nav.querySelectorAll(":scope > button")];
    const home = btns.find(b => b.dataset.page === "home"), me = btns.find(b => b.dataset.page === "settings");
    if (!home || !me) return;
    btns.forEach(b => { if (b !== home && b !== me) b.remove(); });
    c.bottom.forEach(p => {
      const [page, icon, short] = F(p);
      const b = document.createElement("button"); b.type = "button"; b.dataset.page = page; b.dataset.navCustom = "1";
      b.innerHTML = `<span>${icon}</span><small>${esc(short)}</small>`;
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
  const HOME_ORDER = ["expenses", "reminders", "tasks", "habits", "mind", "friends", "album", "people", "sky", "memories", "letterpad", "records", "calendar", "poetry"];
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const HOME_ICONS = {
    reminders: svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M4 5.5 6.5 3.5M20 5.5l-2.5-2"/>'),
    tasks: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
    habits: svg('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 3.5v4h-4"/>'),
    mind: svg('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2c1.9 2.3 5.1 2.3 7 0M9 9.5v.4M15 9.5v.4"/>'),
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
      if (p === "all") $("#menuToggle")?.click(); else window.MeroApp?.showPage(p);
    }));
  }

  // The menu page: profile, then every feature, then settings (settings-ui.js arranges those)
  const MENU_ORDER = ["poetry", "calendar", "expenses", "reminders", "friends", "records", "memories", "tasks", "habits", "mind", "album", "people", "sky", "letterpad"];
  function applyMenu(c) {
    const card = $("#profileCard"); if (!card) return;
    let el = $("#menuFeatures");
    if (!el) { el = document.createElement("section"); el.id = "menuFeatures"; el.className = "menu-features"; el.addEventListener("click", e => { const b = e.target.closest("[data-menu-page]"); if (b) window.MeroApp?.showPage(b.dataset.menuPage); }); }
    if (card.nextElementSibling !== el) card.after(el);
    const count = Object.fromEntries(["friends", "reminders"].map(p => { const b = document.querySelector(`#sidebar [data-page="${p}"] .fr-badge`); return [p, b && !b.hidden ? b.textContent : ""]; }));
    const badge = { friends: "data-fr-badge", reminders: "data-rem-badge" };
    el.innerHTML = `<h2>सुविधा</h2><div class="menu-grid">${MENU_ORDER.filter(p => !c.hidden.includes(p) || c.bottom.includes(p)).map(p => `<button type="button" data-menu-page="${p}"><span aria-hidden="true">${HOME_ICONS[p] || F(p)[1]}</span><small>${esc(p === "records" ? "पाइलाहरू" : F(p)[p === "letterpad" || p === "calendar" ? 2 : 3])}</small>${badge[p] ? `<i class="fr-badge" ${badge[p]}${count[p] ? "" : " hidden"}>${esc(count[p])}</i>` : ""}</button>`).join("")}</div><h2>सेटिङ</h2>`;
  }

  function renderSettings(c) {
    const box = $("#navCustom"); if (!box) return;
    const opts = sel => FEATURES.map(([p, , , name]) => `<option value="${p}"${p === sel ? " selected" : ""}>${esc(name)}</option>`).join("");
    box.innerHTML = `<p class="st-note">तलको पट्टीमा <b>गृह</b> र <b>मेनु</b> सधैँ रहन्छन्। बीचका तीन ठाउँमा जुन सुविधा चाहियो, त्यही राख्नुहोस्।</p>
      <div class="nav-preview" aria-hidden="true"><span>⌂<small>गृह</small></span>${c.bottom.map(p => `<span class="on">${F(p)[1]}<small>${esc(F(p)[2])}</small></span>`).join("")}<span>☰<small>मेनु</small></span></div>
      ${["पहिलो", "दोस्रो", "तेस्रो"].map((n, i) => `<label class="st-field nav-slot"><span>${n} ठाउँ</span><select data-slot="${i}">${opts(c.bottom[i])}</select></label>`).join("")}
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
      save(cur); applySide(cur); applyHome(cur); applyMenu(cur);
      if (!ch.checked && cur.bottom.includes(p)) toast("यो तलको पट्टीमा छ, त्यसैले मेनुमा पनि देखिन्छ।");
    }));
    $("#navReset").onclick = () => { localStorage.removeItem(KEY); apply(); toast("मेनु पहिलेजस्तै भयो।"); };
  }
  function apply() { const c = load(); applyBottom(c); applySide(c); applyHome(c); applyMenu(c); renderSettings(c); }
  window.MeroNav = { apply, features: FEATURES };

  function boot() {
    apply();
    // the desktop side column is regrouped by side-menu.js; re-apply once it has run
    setTimeout(() => applySide(load()), 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
