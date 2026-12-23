/* Mero Diary · थिमका रङ साँच्चै लाग्ने: तयार थिम (रातो-कालो, रात्रि निलो, हिमाल सेतो, वन हरियो) वा आफ्नै रङ छान्दा
   मुख्य रङ (--theme-accent), पृष्ठभूमि र कार्डको रङ पूरै एपमा लाग्छ। Until the user applies a theme the original
   red-black look stays exactly as it was. Also keeps diary pages in step with light/dark mode. */
(function () {
  "use strict";
  const S = () => window.MeroApp?.state?.settings || {};
  // the greys of the light look (body:not(.dark) in profile2.css), so they can take the tint of the chosen card colour
  // the Nepali paper look: long bark fibres behind every page
  const PAPER = `html body:not(.dark){background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cg fill='none' stroke='%238a6534' stroke-linecap='round'%3E%3Cpath stroke-opacity='.13' stroke-width='.8' d='M12 30q30-14 62 4M150 18q24 16 58 8M240 70q-22 18-46 10M40 110q34 6 52-14M120 96q40-8 66 14M210 140q30 4 60-16M20 190q26-20 60-8M130 170q20 22 52 16M250 200q-34 0-50 22M70 250q36-12 70 2M180 262q32 10 64-6M10 278q18-6 34 4'/%3E%3Cpath stroke-opacity='.22' stroke-width='.5' d='M90 40l26 8M30 74l18-9M176 52l30-4M262 24l14 12M64 150l24 4M150 136l-16 12M226 176l22-6M18 226l30 6M110 214l20-10M190 232l26 4M276 254l-14 12M96 284l22-4'/%3E%3C/g%3E%3C/svg%3E")!important}`;
  let greys = null;
  function tint(card) {
    if (!greys) { greys = []; for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch { continue; } for (const r of rules) if (r.selectorText === "body:not(.dark)") for (const p of r.style) if (/^--[bl][0-9a-f]{3,6}$/.test(p)) greys.push([p, r.style.getPropertyValue(p).trim()]); } }
    const rgb = h => { h = h.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }, c = rgb(card);
    return greys.filter(g => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(g[1])).map(([p, v]) => p + ":#" + rgb(v).map((x, i) => Math.round(x * c[i] / 255).toString(16).padStart(2, "0")).join("")).join(";");
  }
  function apply() {
    const s = S(); let st = document.getElementById("themeBridge");
    // the phone's own bar above the page, and the buttons in settings, follow the look too
    const bar = document.querySelector('meta[name="theme-color"]'); if (bar) requestAnimationFrame(() => { bar.content = getComputedStyle(document.querySelector(".topbar") || document.body).backgroundColor; });
    document.querySelectorAll('[data-seg-for="settingTheme"] button').forEach(b => { const on = b.dataset.v === (s.theme || "dark"); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    if (!s.paletteOn) { st?.remove(); document.documentElement.style.removeProperty("--theme-accent"); return; }
    if (!st) { st = document.createElement("style"); st.id = "themeBridge"; document.head.appendChild(st); }
    const ok = v => /^#[0-9a-f]{6}$/i.test(v || "");
    const acc = ok(s.accent) ? s.accent : "#C40014", lb = ok(s.lightBg) ? s.lightBg : "#f5f5f3", lc = ok(s.lightCard) ? s.lightCard : "#ffffff", db = ok(s.darkBg) ? s.darkBg : "#000000", dc = ok(s.darkCard) ? s.darkCard : "#111111";
    document.documentElement.style.setProperty("--theme-accent", acc);
    const darkCards = "html body.dark #page-home :is(.time-card,.sun-card,.diary-pages-card,.ins-heat-card,.ins-heat,.f2-quote,.ft-card,.f3-expcard),html body.dark .ins-stats div,html body.dark #timeLocationBtn,html body.dark .st-profile,html body.dark .st-sec,html body.dark .st-group,html body.dark .ex-card,html body.dark .ex-sum>div,html body.dark .calendar-panel,html body.dark .rc-map-card,html body.dark .sidebar";
    const lightCards = darkCards.replace(/body\.dark/g, "body:not(.dark)");
    st.textContent = `html body{--accent:${acc}!important}
html body.dark{--canvas:${db}!important;--paper:${dc}!important;background:${db}!important}
html body:not(.dark){--canvas:${lb}!important;--paper:${lc}!important;background:${lb}!important}
html body.dark .topbar,html body.dark .mobile-nav{background:${db}!important}
html body:not(.dark) .topbar,html body:not(.dark) .mobile-nav{background:${lc}!important}
${darkCards}{background:${dc}!important}
${lightCards}{background:${lc}!important}
html body:not(.dark){--theme-card:${lc};${tint(lc)}}
html body:not(.dark) :is(.sun-card,.entry-row,.fx-card,.composer,.cmp-top,.cmp-scroll,dialog.modal,.st-seg,.cmp-card,.cmp-more,.post-view-shell),html body:not(.dark) :is(#page-records,#page-poetry,#page-settings,#editorDialog,#page-tasks,#page-reminders) :is(input:not([type=range],[type=checkbox],[type=radio],[type=color]),select,textarea){background-color:${lc}!important}
html body:not(.dark) :is(.cmp-card,.cmp-more) :is(input,select,textarea){background-color:transparent!important}
${lb.toLowerCase() === "#f3ead6" ? PAPER : ""}
html body #page-home .loc-controls{background:transparent!important}`;
  }
  function boot() {
    // mark that the user chose colours (preset buttons also go through #applyTheme)
    document.addEventListener("click", e => {
      if (e.target.closest("#applyTheme, [data-theme-preset], .ft-theme, .ft-themes button")) setTimeout(() => { const s = S(); s.paletteOn = true; window.MeroApp?.persist?.(); apply(); }, 50);
    }, true);
    // diary pages follow light/dark once (the user can still pick a fixed design per page or for all pages)
    const s = S(); if (window.MeroApp && !s.bookAutoMigrated) { s.bookStyle = s.bookStyle || {}; s.bookStyle.darkDesign = s.bookStyle.design && s.bookStyle.design !== "auto" ? s.bookStyle.design : "classic"; s.bookStyle.design = "auto"; s.bookAutoMigrated = true; window.MeroApp.persist?.(); }
    let dark = document.body.classList.contains("dark");
    new MutationObserver(() => {
      const d = document.body.classList.contains("dark"); if (d === dark) return; dark = d; setTimeout(apply, 0);
      if (document.getElementById("postViewDialog")?.open && document.getElementById("activeBookPage")) { try { window.MeroApp.renderBookPage(); } catch {} }
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    apply();
    window.MeroTheme = { apply, reset: () => { const s = S(); delete s.paletteOn; window.MeroApp?.persist?.(); apply(); } };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
