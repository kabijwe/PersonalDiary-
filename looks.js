/* Mero Diary · एपको अक्षर: the letters of the whole app and their exact size, chosen in settings with a sample to look at.
   settings.appFont = family or "" (as made) · settings.fontScale = "own" with settings.fontPct (85–140). The diary page keeps its own letters. */
(() => {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, S = () => app().state.settings, en = () => document.documentElement.lang === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const FONTS = [["", ["सुरुकै", "As made"]], ["Laila", ["नरम", "Soft"]], ["Gotu", ["सफा", "Clean"]], ["Matangi", ["आधुनिक", "Modern"]], ["Baloo 2", ["गोलो", "Round"]], ["Mero Serif", ["किताबी", "Bookish"]], ["Annapurna SIL", ["पुरानो छापा", "Old print"]], ["Martel", ["अखबारी", "Newspaper"]], ["Kalam", ["हातले लेखेको", "By hand"]], ["Playpen Sans Deva", ["कापीको", "Notebook"]]];
  function apply() {
    const f = FONTS.some(x => x[0] && x[0] === S().appFont) ? S().appFont : ""; let st = $("#appFont"); document.documentElement.style.setProperty("--own-scale", (Math.min(140, Math.max(85, +S().fontPct || 100)) / 100).toFixed(2));
    if (!f) return void st?.remove(); if (!st) { st = document.createElement("style"); st.id = "appFont"; document.head.append(st); }
    st.textContent = `html body:not(#a#b),html body:not(#a#b) *:not(.lpg,.lpg *,.lpg-panel *,#page-letterpad *,.lk-f *,.own-letters,.own-letters *,svg text){font-family:"${f}",Mukta,"Noto Sans Devanagari",sans-serif!important}`;
  }
  const pct = () => S().fontScale === "own" ? +S().fontPct || 100 : { small: 94, normal: 100, large: 110, xlarge: 120 }[S().fontScale] || 100;
  function size(v) { v = Math.min(140, Math.max(85, Math.round(v / 5) * 5)); S().fontPct = v; S().fontScale = "own"; document.documentElement.dataset.fontScale = "own"; const e = $("#settingFontScale"); if (e) e.value = "own"; document.querySelectorAll('[data-seg-for="settingFontScale"] button').forEach(b => { b.classList.remove("on"); b.setAttribute("aria-pressed", "false"); }); app().persist(); apply(); paint(); }
  let box;
  function paint() {
    if (!box) return; box.querySelectorAll("[data-font]").forEach(b => b.setAttribute("aria-pressed", b.dataset.font === (S().appFont || ""))); box.querySelector("input").value = pct(); box.querySelector("[data-pct]").textContent = np(pct()) + "%";
    // the theme in use: found by its colour and its ground, in the light as in the dark
    const s = S(), M = window.MeroThemes || {}, lo = x => String(x || "").toLowerCase(), dk = s.theme === "dark", now = s.paletteOn ? Object.keys(M).find(k => lo(M[k].accent) === lo(s.accent) && lo(dk ? M[k].darkBg : M[k].lightBg) === lo(dk ? s.darkBg : s.lightBg)) : "", t = M[now];
    document.querySelectorAll("[data-theme-preset]").forEach(b => b.setAttribute("aria-pressed", b.dataset.themePreset === now)); const n = $("#ftNow"), w = n?.closest(".ft-now"); if (!w) return;
    n.textContent = now || T("आफ्नै रङ", "My own colours"); const root = getComputedStyle(document.body), v = { a: s.accent || root.getPropertyValue("--theme-accent"), b: dk ? s.darkBg : s.lightBg, c: dk ? s.darkCard : s.lightCard, d: s.two || t?.two || "#15803d", e: s.three || t?.three || "#8a8a8a", k: dk ? "#fff" : "#161616" }; for (const k in v) if (v[k]) w.style.setProperty("--" + k, v[k]);
    if (t) window.MeroThemeSide?.(t.theme);
  }
  function build() {
    const at = $('[data-seg-for="settingFontScale"]')?.closest(".st-group"); if (!at || $("#lkFont")) return; box = document.createElement("div"); box.id = "lkFont"; box.setAttribute("data-no-i18n", "");
    box.innerHTML = `<div class="lk-s"><button type="button" data-step="-5" aria-label="${T("सानो", "Smaller")}">−</button><input type="range" min="85" max="140" step="5" aria-label="${T("अक्षरको आकार", "Size of letters")}"><button type="button" data-step="5" aria-label="${T("ठुलो", "Larger")}">+</button></div><p class="lk-p"><b data-pct></b>${T("आज बिहान चिसो थियो, चिया मिठो लाग्यो।", "It was cold this morning, and the tea was good.")}</p><div class="lk-f" role="group" aria-label="${T("एपको अक्षर", "Letters of the app")}">${FONTS.map(([f, n]) => `<button type="button" data-font="${f}"><b style="font-family:'${f || "Mukta"}',Mukta,sans-serif">${T("मेरो डायरी", "Mero डायरी")}</b><small>${T(...n)}</small></button>`).join("")}</div>`;
    at.append(box); [["settingTwo", "two"], ["settingThree", "three"]].forEach(([id, k]) => { const i = $("#" + id); if (!i) return; if (S()[k]) i.value = S()[k]; i.addEventListener("change", () => { S().two ||= $("#settingTwo").value; S().three ||= $("#settingThree").value; S()[k] = i.value; $("#applyTheme").click(); }); }); box.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.step) return size(pct() + +b.dataset.step); S().appFont = b.dataset.font; app().persist(); apply(); paint(); }; const r = box.querySelector("input"); r.oninput = () => { box.querySelector("[data-pct]").textContent = np(r.value) + "%"; }; r.onchange = () => size(+r.value); paint();
  }
  function boot() { if (!app()?.state?.settings) return setTimeout(boot, 60); apply(); build(); document.addEventListener("click", e => { if (e.target.closest('[data-theme-preset],#applyTheme,[data-seg-for="settingFontScale"]')) setTimeout(paint, 120); }); document.addEventListener("mero:enter", e => { if (e.detail === "settings") { build(); paint(); } }); }
  window.MeroLooks = { apply, size, FONTS }; boot();
})();
