/* Mero Diary · थिमका रङ साँच्चै लाग्ने: तयार थिम (रातो-कालो, रात्रि नीलो, हिमाल सेतो, वन हरियो) वा आफ्नै रङ छान्दा
   मुख्य रङ (--theme-accent), पृष्ठभूमि र कार्डको रङ पूरै एपमा लाग्छ। Until the user applies a theme the original
   red-black look stays exactly as it was. Also keeps diary pages in step with light/dark mode. */
(function () {
  "use strict";
  const S = () => window.MeroApp?.state?.settings || {};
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
