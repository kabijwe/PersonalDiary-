/* Mero Diary · side menu: features grouped under short headings, with a quick filter box */
(function () {
  "use strict";
  const GROUPS = [
    ["दैनिक", ["home", "reminders", "tasks", "habits"]],
    ["लेखन र सम्झना", ["poetry", "memories", "album", "letterpad"]],
    ["मान्छे", ["friends", "people"]],
    ["समय र ठाउँ", ["calendar", "sky", "records"]],
    ["एप", ["settings"]]
  ];
  function boot() {
    const side = document.getElementById("sidebar"); if (!side || side.dataset.grouped) return;
    side.dataset.grouped = "1";
    const profile = document.getElementById("sideProfile"), note = side.querySelector(".sidebar-note");
    const item = k => k === "__logout" ? document.getElementById("sideLogout") : side.querySelector(`.nav-item[data-page="${k}"]`);
    const used = new Set();
    side.querySelectorAll(":scope > .side-label").forEach(l => l.remove());
    const filter = document.createElement("div"); filter.className = "side-filter";
    filter.innerHTML = `<input type="search" id="sideFilter" placeholder="सुविधा खोज्नुहोस्…" autocomplete="off" aria-label="सुविधा खोज्नुहोस्">`;
    (profile || side.firstChild).after(filter);
    let anchor = filter;
    GROUPS.forEach(([label, keys]) => {
      const lab = document.createElement("div"); lab.className = "side-label"; lab.textContent = label; anchor.after(lab); anchor = lab;
      keys.forEach(k => { const el = item(k); if (el) { anchor.after(el); anchor = el; used.add(el); } });
    });
    // anything added later that is not in a group stays visible under its own heading
    const rest = [...side.querySelectorAll(":scope > .nav-item")].filter(el => !used.has(el));
    if (rest.length) { const lab = document.createElement("div"); lab.className = "side-label"; lab.textContent = "अरू"; anchor.after(lab); anchor = lab; rest.forEach(el => { anchor.after(el); anchor = el; }); }
    if (note) side.append(note);
    // लगआउट always last in the menu
    const out = document.getElementById("sideLogout"); if (out) { out.classList.add("side-logout-last"); side.append(out); }
    const input = filter.querySelector("input");
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      let label = null, any = false;
      [...side.children].forEach(el => {
        if (el.classList.contains("side-label")) { if (label) label.hidden = !any; label = el; any = false; return; }
        if (!el.classList.contains("nav-item")) return;
        const hit = !q || el.textContent.toLowerCase().includes(q);
        el.hidden = !hit; if (hit) any = true;
      });
      if (label) label.hidden = !any;
    });
    input.addEventListener("keydown", e => { if (e.key === "Enter") { const first = [...side.querySelectorAll(".nav-item")].find(el => !el.hidden); first?.click(); } });
    new MutationObserver(() => { if (!side.classList.contains("open") && input.value) { input.value = ""; input.dispatchEvent(new Event("input")); } }).observe(side, { attributes: true, attributeFilter: ["class"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
