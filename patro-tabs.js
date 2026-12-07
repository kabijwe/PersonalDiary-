/* Mero Diary · पात्रो: the long blocks under the calendar become one tab row (यो महिना · आउँदा · मेरा दिन · पञ्चाङ्ग · रूपान्तरण) */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const KEY = "mero.patro.tab";
  const TABS = [["month", "यो महिना"], ["next", "आउँदा"], ["mine", "मेरा दिन"], ["panchang", "पञ्चाङ्ग"], ["convert", "रूपान्तरण"]];

  function build() {
    const page = $("#page-calendar"), panel = $("#page-calendar .patro-panel");
    if (!page || !panel || !$("#ptList") || page.dataset.tabs) return !!page?.dataset.tabs;
    page.dataset.tabs = "1";
    const wrap = document.createElement("section"); wrap.className = "pt-tabs-wrap"; wrap.setAttribute("aria-label", "पात्रोका विवरण");
    wrap.innerHTML = `<div class="pt-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-pt-tab="${k}">${l}</button>`).join("")}</div>`
      + TABS.map(([k]) => `<div class="pt-tabpanel" role="tabpanel" data-pt-panel="${k}" hidden></div>`).join("");
    panel.after(wrap);
    const P = k => wrap.querySelector(`[data-pt-panel="${k}"]`);
    P("month").append($("#ptList"));
    const up = $(".patro-upcoming", page); if (up) { up.querySelector("h3")?.remove(); P("next").append(up); }
    const head = $(".section-heading", page), list = $("#eventList");
    if (head) { head.classList.add("pt-mine-head"); P("mine").append(head); }
    if (list) P("mine").append(list);
    const live = $(".calendar-live-details", page); if (live) P("panchang").append(live);
    const strip = $(".season-strip", page);
    if (strip) {
      const d = document.createElement("details"); d.className = "pt-season";
      d.innerHTML = `<summary><span class="pt-season-now" id="ptSeasonNow">नेपालका छ ऋतु</span><small>सबै ऋतु हेर्नुहोस्</small></summary>`;
      d.append(strip); P("panchang").append(d);
    }
    const note = $(".patro-legend > span.muted", panel);
    if (note) { const p = document.createElement("p"); p.className = "pt-tab-note"; p.textContent = note.textContent; note.remove(); P("panchang").append(p); }
    const conv = $(".patro-conv", panel);
    if (conv) { conv.open = true; conv.querySelector("summary").hidden = true; P("convert").append(conv); }
    wrap.querySelector(".pt-tabs").addEventListener("click", e => { const b = e.target.closest("[data-pt-tab]"); if (b) show(b.dataset.ptTab, true); });
    let start = "month"; try { start = localStorage.getItem(KEY) || "month"; } catch {}
    show(TABS.some(t => t[0] === start) ? start : "month");
    return true;
  }
  function seasonLine() {
    const cur = $("#seasonDetails > li.current"), el = $("#ptSeasonNow"); if (!cur || !el) return;
    const name = cur.dataset.season, months = cur.querySelector(".season-detail-title small")?.textContent || "";
    el.textContent = `अहिले ${name} ऋतु ${months}`;
    cur.parentElement.querySelectorAll("li").forEach(li => li.classList.toggle("pt-season-other", li !== cur));
  }
  function show(k, user) {
    const wrap = $(".pt-tabs-wrap"); if (!wrap) return;
    wrap.querySelectorAll("[data-pt-tab]").forEach(b => { const on = b.dataset.ptTab === k; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    wrap.querySelectorAll("[data-pt-panel]").forEach(p => p.hidden = p.dataset.ptPanel !== k);
    if (k === "panchang") seasonLine();
    if (user) { try { localStorage.setItem(KEY, k); } catch {} wrap.querySelector(".pt-tabs").scrollIntoView({ behavior: "smooth", block: "nearest" }); }
  }
  window.MeroPatroTabs = { show };
  function boot() {
    const page = $("#page-calendar"); if (!page) return;
    const tryBuild = () => { if (!build()) setTimeout(tryBuild, 400); };
    new MutationObserver(() => { if (page.classList.contains("active")) tryBuild(); }).observe(page, { attributes: true, attributeFilter: ["class"] });
    tryBuild();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
