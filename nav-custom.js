/* Mero Diary · मेनु मिलाउनुहोस्: the user picks the 3 middle buttons of the bottom bar (गृह and म stay fixed)
   and which features show in the side menu. Saved on this phone in mero.nav */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const KEY = "mero.nav", DEFAULT_BOTTOM = ["records", "calendar", "poetry"];
  // page, icon, short label for the bottom bar, full name
  const FEATURES = [
    ["reminders", "⏰", "रिमाइन्डर", "रिमाइन्डर"], ["tasks", "☑", "काम", "काम र लक्ष्य"], ["habits", "◎", "बानी", "बानी"],
    ["album", "▣", "एल्बम", "एल्बम"], ["people", "☺", "मान्छे", "मान्छेहरू"], ["friends", "♧", "साथी", "साथीहरू"],
    ["records", "⌖", "मेरा पाइलाहरू", "मेरा पाइलाहरू"], ["calendar", "▦", "पात्रो", "नेपाली पात्रो"], ["sky", "✦", "आकाश", "आकाश"],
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
    // a heading with nothing left under it is hidden too
    let label = null, any = false;
    [...($("#sidebar")?.children || [])].forEach(el => {
      if (el.classList.contains("side-label")) { if (label) label.classList.toggle("nav-user-hidden", !any); label = el; any = false; }
      else if (el.classList.contains("nav-item") && el.dataset.page && !el.classList.contains("nav-user-hidden")) any = true;
    });
    if (label) label.classList.toggle("nav-user-hidden", !any);
  }

  function renderSettings(c) {
    const box = $("#navCustom"); if (!box) return;
    const opts = sel => FEATURES.map(([p, , , name]) => `<option value="${p}"${p === sel ? " selected" : ""}>${esc(name)}</option>`).join("");
    box.innerHTML = `<p class="st-note">तलको पट्टीमा <b>गृह</b> र <b>म</b> सधैँ रहन्छन्। बीचका तीन ठाउँमा जुन सुविधा चाहियो, त्यही राख्नुहोस्।</p>
      <div class="nav-preview" aria-hidden="true"><span>⌂<small>गृह</small></span>${c.bottom.map(p => `<span class="on">${F(p)[1]}<small>${esc(F(p)[2])}</small></span>`).join("")}<span>⚙<small>म</small></span></div>
      ${["पहिलो", "दोस्रो", "तेस्रो"].map((n, i) => `<label class="st-field nav-slot"><span>${n} ठाउँ</span><select data-slot="${i}">${opts(c.bottom[i])}</select></label>`).join("")}
      <p class="st-note nav-sub">साइड मेनु (☰) मा देखाउने सुविधा</p>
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
      save(cur); applySide(cur);
      if (!ch.checked && cur.bottom.includes(p)) toast("यो तलको पट्टीमा छ, त्यसैले साइड मेनुमा पनि देखिन्छ।");
    }));
    $("#navReset").onclick = () => { localStorage.removeItem(KEY); apply(); toast("मेनु पहिलेजस्तै भयो।"); };
  }
  function apply() { const c = load(); applyBottom(c); applySide(c); renderSettings(c); }
  window.MeroNav = { apply, features: FEATURES };

  function boot() {
    apply();
    // the side menu is regrouped by side-menu.js; re-apply once it has run
    setTimeout(() => applySide(load()), 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
