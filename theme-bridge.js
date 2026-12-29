/* Mero Diary · थिमका रङ साँच्चै लाग्ने: तयार थिम (रातो-कालो, रात्रि निलो, हिमाल सेतो, वन हरियो) वा आफ्नै रङ छान्दा
   मुख्य रङ (--theme-accent), पृष्ठभूमि र कार्डको रङ पूरै एपमा लाग्छ। Until the user applies a theme the original
   red-black look stays exactly as it was. Also keeps diary pages in step with light/dark mode. */
(function () {
  "use strict";
  const S = () => window.MeroApp?.state?.settings || {};
  // the greys of the light look (body:not(.dark) in profile2.css), so they can take the tint of the chosen card colour
  let greys = null;
  function tint(card) {
    if (!greys) { greys = []; for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch { continue; } for (const r of rules) if (r.selectorText === "body:not(.dark)") for (const p of r.style) if (/^--[bl][0-9a-f]{3,6}$/.test(p)) greys.push([p, r.style.getPropertyValue(p).trim()]); } }
    const rgb = h => { h = h.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join(""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }, c = rgb(card);
    return greys.filter(g => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(g[1])).map(([p, v]) => p + ":#" + rgb(v).map((x, i) => Math.round(x * c[i] / 255).toString(16).padStart(2, "0")).join("")).join(";");
  }
  function apply() {
    const s = S(); let st = document.getElementById("themeBridge");
    const p = !!s.paletteOn, dark = document.body.classList.contains("dark"), ok = v => /^#[0-9a-f]{6}$/i.test(v || "");
    const lb = ok(s.lightBg) ? s.lightBg : "#f5f5f3", lc = ok(s.lightCard) ? s.lightCard : "#ffffff", db = ok(s.darkBg) ? s.darkBg : "#000000", dc = ok(s.darkCard) ? s.darkCard : "#111111", card = dark ? dc : lc;
    // the chosen colour made fit for its ground: "acc" fills buttons, "text" is for words and icons (meroFit is in auth.js)
    const own = ok(s.accent) ? s.accent : "#C40014", acc = dark ? window.meroFit(own, card, 2.4, true) : own, text = window.meroFit(own, card, 4.6, dark);
    // kept for the lock screen and the cover, which stand before the diary is read; what the cover keeps there (b, m) stays
    try { const was = JSON.parse(localStorage.getItem("mero.look") || "{}") || {}; ["a", "lb", "lc", "db", "dc"].forEach(k => delete was[k]); localStorage.setItem("mero.look", JSON.stringify({ ...was, t: s.theme || "dark", ...(p ? { a: acc, lb, lc, db, dc } : {}) })); } catch {} window.MeroAuth?.look?.();
    // the phone's own bar above the page, and the buttons in settings, follow the look too
    const bar = document.querySelector('meta[name="theme-color"]'); if (bar) requestAnimationFrame(() => { bar.content = getComputedStyle(document.querySelector(".topbar") || document.body).backgroundColor; });
    document.querySelectorAll('[data-seg-for="settingTheme"] button').forEach(b => { const on = b.dataset.v === (s.theme || "dark"); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    document.body.classList.toggle("lokta-paper", !!s.paletteOn && String(s.lightBg || "").toLowerCase() === "#f3ead6");   // the Nepali paper look: real paper behind every page (letterpad.css)
    if (!s.paletteOn) { st?.remove(); ["--theme-accent", "--theme-text", "--good", "--good-lit", "--theme-3"].forEach(v => document.documentElement.style.removeProperty(v)); document.body.classList.remove("many", "themed"); return; }
    if (!st) { st = document.createElement("style"); st.id = "themeBridge"; document.head.appendChild(st); }
    document.documentElement.style.setProperty("--theme-accent", acc); document.documentElement.style.setProperty("--theme-text", text);
    const plain = ["#ffffff", "#000000", "#f3ead6"].includes((dark ? db : lb).toLowerCase()), mix = (a, b, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join(""), menu = plain ? card : mix(card, acc, dark ? .1 : .07);   // white-red, black-red and the Nepali paper stay as they are
    const root = document.documentElement.style, old = !s.two && Object.values(window.MeroThemes || {}).find(t => t.accent.toLowerCase() === String(s.accent).toLowerCase() && (t.theme === "light" ? t.lightBg : t.darkBg).toLowerCase() === String(t.theme === "light" ? s.lightBg : s.darkBg).toLowerCase()); if (old) { s.two = old.two; s.three = old.three; }   // chosen before the looks had more colours
    const two = ok(s.two) ? s.two : "", three = ok(s.three) ? s.three : "", put = (k, v) => v ? root.setProperty(k, v) : root.removeProperty(k); put("--good", two); put("--good-lit", two && `color-mix(in srgb,${two} 68%,#fff)`); put("--theme-3", three); document.body.classList.toggle("many", !!two); document.body.classList.add("themed");   // the second and third colour of the look
    const darkCards = "html body.dark #page-home :is(.time-card,.sun-card,.diary-pages-card,.ins-heat-card,.ins-heat,.f2-quote,.ft-card,.f3-expcard),html body.dark .ins-stats div,html body.dark #timeLocationBtn,html body.dark .st-profile,html body.dark .st-list,html body.dark .st-group,html body.dark .ex-card,html body.dark .ex-sum>div,html body.dark .calendar-panel,html body.dark .rc-map-card,html body.dark .sidebar";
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
html body #page-home .loc-controls{background:transparent!important}
html body .menu-drawer{background-color:${menu}!important}
html body .mt-big-map{--paper:${card}!important}
html body{--soft:color-mix(in srgb,var(--ink) 7%,${card});--line:color-mix(in srgb,var(--ink) ${dark ? 20 : 14}%,${card})}`;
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
