/* Mero Diary · side menu (idea from Facebook's menu grid + X's drawer):
   profile with small stats on top, 8 main features as 2-column cards (long-press a card to swap it),
   "अरू सुविधा" folds the rest, settings/backup as small rows, theme and लगआउट at the bottom.
   It opens over the whole screen height, heading included, has its own scroll and close button, and the page behind stays put.
   Every feature button is the original element, moved — nothing is removed. */
(function () {
  "use strict";
  const MAIN_KEY = "mero.side.main", OPEN_KEY = "mero.side.more";
  const DEFAULT_MAIN = ["home", "poetry", "calendar", "expenses", "reminders", "friends", "records", "memories"];
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const load = () => { try { const v = JSON.parse(localStorage.getItem(MAIN_KEY) || "null"); return Array.isArray(v) && v.length === 8 ? v : DEFAULT_MAIN.slice(); } catch { return DEFAULT_MAIN.slice(); } };
  let side, grid, moreList, more;

  function caption(el) {
    if (el.querySelector(".side-cap")) return;
    const cap = document.createElement("span"); cap.className = "side-cap";
    [...el.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { cap.textContent += n.textContent.trim(); n.remove(); } });
    el.insertBefore(cap, el.querySelector("i") || null);
  }
  const items = () => [...side.querySelectorAll(".nav-item[data-page]")].filter(el => el.dataset.page !== "settings");
  function place() {
    const main = load(), all = items(), byKey = k => all.find(el => el.dataset.page === k);
    main.forEach(k => { const el = byKey(k); if (el) grid.appendChild(el); });
    all.filter(el => !main.includes(el.dataset.page)).forEach(el => moreList.appendChild(el));
    more.querySelector(".side-more-n").textContent = "(" + np(moreList.querySelectorAll(".nav-item:not(.nav-user-hidden)").length) + ")";
  }
  function stats() {
    const s = window.MeroApp?.state; const el = document.getElementById("sideStats"); if (!s || !el) return;
    const fr = +localStorage.getItem("mero.friends.count") || 0;
    el.innerHTML = `<button type="button" data-go="poetry"><b>${np((s.entries || []).length)}</b> पाना</button> · <button type="button" data-go="records"><b>${np((s.locationHistory || []).length)}</b> पाइला</button> · <button type="button" data-go="friends"><b>${np(fr)}</b> साथी</button>`;
  }
  function swap(el) {
    const sheet = document.createElement("div"); sheet.className = "side-swap";
    const others = [...moreList.querySelectorAll(".nav-item")];
    sheet.innerHTML = `<div class="side-swap-box"><b>“${el.querySelector(".side-cap")?.textContent || ""}” को ठाउँमा के राख्ने?</b><div class="side-swap-list">${others.map(o => `<button type="button" data-k="${o.dataset.page}">${o.querySelector("span")?.textContent || ""} ${o.querySelector(".side-cap")?.textContent || ""}</button>`).join("")}</div><button type="button" class="side-swap-x">रद्द</button></div>`;
    side.appendChild(sheet);
    sheet.addEventListener("click", e => {
      const b = e.target.closest("[data-k]");
      if (b) { const m = load(), i = m.indexOf(el.dataset.page); if (i >= 0) { m[i] = b.dataset.k; localStorage.setItem(MAIN_KEY, JSON.stringify(m)); place(); window.MeroApp?.toast?.("मुख्य मेनु बदलियो।"); } }
      if (b || e.target.closest(".side-swap-x") || e.target === sheet) sheet.remove();
    });
  }
  function boot() {
    side = document.getElementById("sidebar"); if (!side || side.dataset.grouped) return;
    side.dataset.grouped = "1"; side.classList.add("side-drawer");
    const profile = document.getElementById("sideProfile"), note = side.querySelector(".sidebar-note"), out = document.getElementById("sideLogout"), settings = side.querySelector('.nav-item[data-page="settings"]');
    side.querySelectorAll(":scope > .side-label").forEach(l => l.remove());
    note?.remove();
    side.querySelectorAll(".nav-item[data-page]").forEach(caption);
    // profile + stats
    const top = document.createElement("div"); top.className = "side-top";
    top.innerHTML = `<div class="side-head"><b>मेनु</b><button type="button" class="icon-btn" id="sideClose" aria-label="मेनु बन्द गर्नुहोस्">×</button></div>`;
    if (profile) top.appendChild(profile);
    top.insertAdjacentHTML("beforeend", `<div class="side-stats" id="sideStats"></div><div class="side-filter"><input type="search" id="sideFilter" placeholder="सुविधा खोज्नुहोस्…" autocomplete="off" aria-label="सुविधा खोज्नुहोस्"></div>`);
    side.prepend(top);
    // main grid
    const label = document.createElement("div"); label.className = "side-label side-main-label"; label.textContent = "मुख्य · कार्ड थिचिराखेर बदल्न सकिन्छ";
    grid = document.createElement("div"); grid.className = "side-grid side-main";
    // more (folded)
    more = document.createElement("details"); more.className = "side-more"; more.open = localStorage.getItem(OPEN_KEY) === "1";
    more.innerHTML = `<summary><span class="side-more-ic" aria-hidden="true">▦</span>अरू सुविधा <span class="side-more-n"></span><span class="side-more-ch" aria-hidden="true">›</span></summary><div class="side-more-list"></div>`;
    moreList = more.querySelector(".side-more-list");
    more.addEventListener("toggle", () => localStorage.setItem(OPEN_KEY, more.open ? "1" : "0"));
    // bottom rows
    const rows = document.createElement("div"); rows.className = "side-rows";
    if (settings) { settings.classList.add("side-row"); rows.appendChild(settings); }
    rows.insertAdjacentHTML("beforeend", `<button type="button" class="nav-item side-row" id="sideBackup"><span>⛁</span><span class="side-cap">Backup</span></button>`);
    const foot = document.createElement("div"); foot.className = "side-foot";
    foot.innerHTML = `<button type="button" class="side-theme" id="sideTheme" aria-label="थिम बदल्नुहोस्">☾</button>`;
    if (out) { out.classList.add("side-logout-last"); foot.appendChild(out); }
    top.after(label); label.after(grid); grid.after(more); more.after(rows); rows.after(foot);
    place(); stats();

    const close = () => { side.classList.remove("open"); document.getElementById("menuToggle")?.setAttribute("aria-expanded", "false"); };
    const back = document.createElement("div"); back.className = "side-backdrop"; document.body.appendChild(back);
    back.addEventListener("click", close);
    top.querySelector("#sideClose").addEventListener("click", () => { close(); document.getElementById("menuToggle")?.focus({ preventScroll: true }); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && side.classList.contains("open")) close(); });
    side.addEventListener("click", e => {
      const go = e.target.closest("[data-go]"); if (go) { window.MeroApp?.showPage(go.dataset.go); close(); return; }
      if (e.target.closest("#sideBackup")) { window.MeroApp?.showPage("settings"); close(); setTimeout(() => { const d = document.querySelector('.st-sec[data-sec="data"]'); if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "start" }); } }, 250); return; }
      if (e.target.closest("#sideTheme")) { document.getElementById("themeToggle")?.click(); return; }
      if (e.target.closest(".nav-item[data-page]") && !longFired) setTimeout(close, 0);
    });
    // long-press a main card to swap it
    let timer = 0, longFired = false;
    grid.addEventListener("pointerdown", e => { const el = e.target.closest(".nav-item"); if (!el) return; longFired = false; timer = setTimeout(() => { longFired = true; navigator.vibrate?.(20); swap(el); }, 550); });
    ["pointerup", "pointerleave", "pointercancel", "pointermove"].forEach(ev => grid.addEventListener(ev, e => { if (ev === "pointermove" && Math.abs(e.movementX) + Math.abs(e.movementY) < 4) return; clearTimeout(timer); }));
    grid.addEventListener("click", e => { if (longFired) { e.preventDefault(); e.stopImmediatePropagation(); longFired = false; } }, true);
    grid.addEventListener("contextmenu", e => e.preventDefault());

    const input = top.querySelector("input");
    function filterNow() {
      const q = input.value.trim().toLowerCase();
      if (q) more.open = true;
      side.querySelectorAll(".side-main .nav-item, .side-more-list .nav-item").forEach(el => el.hidden = !!q && !el.textContent.toLowerCase().includes(q));
    }
    input.addEventListener("input", filterNow);
    input.addEventListener("keydown", e => { if (e.key === "Enter") { const f = [...side.querySelectorAll(".side-main .nav-item, .side-more-list .nav-item")].find(el => !el.hidden && el.offsetParent); f?.click(); } });
    new MutationObserver(() => {
      const open = side.classList.contains("open");
      document.body.classList.toggle("side-open", open); back.classList.toggle("on", open);
      if (open) { side.scrollTop = 0; stats(); place(); } else if (input.value) { input.value = ""; filterNow(); more.open = localStorage.getItem(OPEN_KEY) === "1"; }
    }).observe(side, { attributes: true, attributeFilter: ["class"] });
    // safety: never leave the page locked if the menu closed some other way
    const unlock = () => { if (!side.classList.contains("open")) { document.body.classList.remove("side-open"); back.classList.remove("on"); } };
    ["touchstart", "wheel", "pointerdown"].forEach(ev => window.addEventListener(ev, unlock, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", unlock);
    window.MeroSide = { refresh: () => { place(); stats(); } };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
