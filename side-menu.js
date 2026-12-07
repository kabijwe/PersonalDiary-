/* Mero Diary · side menu: a full-height drawer from the left with its own scroll (the page behind stays put),
   a fixed header, a feature search, and every feature kept — grouped as compact tiles. लगआउट last. */
(function () {
  "use strict";
  const GROUPS = [
    ["दैनिक", ["home", "reminders", "tasks", "habits", "expenses"]],
    ["लेखन र सम्झना", ["poetry", "memories", "album", "letterpad"]],
    ["मान्छे", ["friends", "people"]],
    ["समय र ठाउँ", ["calendar", "sky", "records"]],
    ["एप", ["settings"]]
  ];
  function boot() {
    const side = document.getElementById("sidebar"); if (!side || side.dataset.grouped) return;
    side.dataset.grouped = "1"; side.classList.add("side-drawer");
    const profile = document.getElementById("sideProfile"), note = side.querySelector(".sidebar-note"), out = document.getElementById("sideLogout");
    const item = k => side.querySelector(`.nav-item[data-page="${k}"]`);
    side.querySelectorAll(":scope > .side-label").forEach(l => l.remove());
    // fixed header inside the drawer
    const head = document.createElement("div"); head.className = "side-head";
    head.innerHTML = `<div class="side-brand"><b>Mero Diary</b><small>~ बिक्रमादित्य</small></div><button type="button" class="side-close" aria-label="मेनु बन्द गर्नुहोस्">×</button>`;
    side.prepend(head);
    const filter = document.createElement("div"); filter.className = "side-filter";
    filter.innerHTML = `<input type="search" id="sideFilter" placeholder="सुविधा खोज्नुहोस्…" autocomplete="off" aria-label="सुविधा खोज्नुहोस्">`;
    head.after(profile || document.createTextNode("")); (profile || head).after(filter);
    let anchor = filter; const used = new Set();
    const addGroup = (label, els) => {
      const g = document.createElement("section"); g.className = "side-group";
      g.innerHTML = `<div class="side-label">${label}</div><div class="side-grid"></div>`;
      els.forEach(el => { g.querySelector(".side-grid").appendChild(el); used.add(el); });
      anchor.after(g); anchor = g;
    };
    GROUPS.forEach(([label, keys]) => { const els = keys.map(item).filter(Boolean); if (els.length) addGroup(label, els); });
    const rest = [...side.querySelectorAll(".nav-item[data-page]")].filter(el => !used.has(el));
    if (rest.length) addGroup("अरू", rest);
    if (note) anchor.after(note);
    if (out) { out.classList.add("side-logout-last"); side.append(out); }
    // label text → tile caption (icon span stays)
    side.querySelectorAll(".side-grid .nav-item").forEach(el => {
      if (el.querySelector(".side-cap")) return;
      const cap = document.createElement("span"); cap.className = "side-cap";
      [...el.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { cap.textContent += n.textContent.trim(); n.remove(); } });
      const badge = el.querySelector("i"); el.insertBefore(cap, badge || null);
    });

    const close = () => { side.classList.remove("open"); document.getElementById("menuToggle")?.setAttribute("aria-expanded", "false"); };
    head.querySelector(".side-close").addEventListener("click", close);
    const back = document.createElement("div"); back.className = "side-backdrop"; document.body.appendChild(back);
    back.addEventListener("click", close);
    side.addEventListener("click", e => { if (e.target.closest(".nav-item[data-page]")) setTimeout(close, 0); });
    const sync = () => {
      const open = side.classList.contains("open");
      document.body.classList.toggle("side-open", open); back.classList.toggle("on", open);
      if (open) { side.scrollTop = 0; } else if (input.value) { input.value = ""; filterNow(); }
    };
    new MutationObserver(sync).observe(side, { attributes: true, attributeFilter: ["class"] });

    const input = filter.querySelector("input");
    function filterNow() {
      const q = input.value.trim().toLowerCase();
      side.querySelectorAll(".side-group").forEach(g => {
        let any = false;
        g.querySelectorAll(".nav-item").forEach(el => { const hit = !q || el.textContent.toLowerCase().includes(q); el.hidden = !hit; if (hit && !el.classList.contains("nav-user-hidden")) any = true; });
        g.hidden = !any;
      });
    }
    input.addEventListener("input", filterNow);
    input.addEventListener("keydown", e => { if (e.key === "Enter") { const first = [...side.querySelectorAll(".side-grid .nav-item")].find(el => !el.hidden && el.offsetParent); first?.click(); } });
    window.MeroSide = { refresh: filterNow };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
