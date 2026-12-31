/* Mero Diary · एपको आइकन (Android app मा मात्र): a ready face for the app, or one's own letter or photo as an icon on the home screen.
   The same drawings stand in android/app/src/main/res; the names are the aliases in AndroidManifest.xml. */
(() => {
  "use strict";
  const N = window.MeroNative; if (!N?.call) return;
  const $ = s => document.querySelector(s), en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, toast = m => window.MeroApp?.toast(m);
  const FACES = [["auto","नामको अक्षर","From the name","#080b10","#ffffff"],
    ["MainActivity","मेरो","Mero","#080b10","#ffffff"],
    ["IconLal","रातो","Red","#c40014","#ffffff"],
    ["IconSeto","सेतो","White","#ffffff","#c40014"],
    ["IconKitab","डायरी","Diary","#1f5a46",[["M54 41C47 36 38 35 29 36V70C38 69 47 70 54 75Z","#ffffff"],["M54 41C61 36 70 35 79 36V70C70 69 61 70 54 75Z","#dcebe3"],["M34 45c5 0 10 1 14 3M34 53c5 0 10 1 14 3M34 61c5 0 10 1 14 3",null,"#8fb3a3",2],["M64 36.500V54l4-3.500 4 3V35.600Z","#c40014"]]],
    ["IconKalam","कलम","Pen","#1d2c4d",[["M54 28 67 51 61 70H47L41 51Z","#e7b84b"],["M54 31V52",null,"#1d2c4d",2.2],["M50.4 55a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0Z","#1d2c4d"],["M46 73H62V80H46Z","#ffffff"]]],
    ["IconHimal","हिमाल","Mountain","#4d86c6",[["M70 37a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z","#ffd97a"],["M0 84 28 54 41 66 60 36 84 66 94 58 108 72V108H0Z","#173a63"],["M60 36 73.600 53 67 57 61 51 55 58 48.300 54.500Z","#ffffff"],["M28 54 36 61.400 31 64 27 60 21 61.500Z","#ffffff"]]],
    ["IconJun","जून","Moon","#2b2350",[["M60 31A24 24 0 1 0 78 65A20 20 0 1 1 60 31Z","#f6e7b0"],["M69 36L70.7 40.3 75 42 70.7 43.7 69 48 67.3 43.7 63 42 67.3 40.3Z","#ffffff"],["M77 50.5L78.0 53.0 80.5 54 78.0 55.0 77 57.5 76.0 55.0 73.5 54 76.0 53.0Z","#cfc6f3"]]],
    ["IconGurans","गुराँस","Rhododendron","#fbe9ec",[["M54.0 51.0C37.0 42.0 42.0 23.0 54.0 27.0C66.0 23.0 71.0 42.0 54.0 51.0Z","#e23b55"],["M56.9 53.1C60.2 34.1 79.8 33.0 79.7 45.7C87.2 55.8 70.7 66.5 56.9 53.1Z","#d0213f"],["M55.8 56.4C74.8 53.7 81.9 72.0 69.9 75.8C62.5 86.1 47.3 73.7 55.8 56.4Z","#e23b55"],["M52.2 56.4C60.7 73.7 45.5 86.1 38.1 75.8C26.1 72.0 33.2 53.7 52.2 56.4Z","#d0213f"],["M51.1 53.1C37.3 66.5 20.8 55.8 28.3 45.7C28.2 33.0 47.8 34.1 51.1 53.1Z","#e23b55"],["M49 54a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z","#ffd97a"]]]];
  const BG = ["#080b10", "#c40014", "#ffffff", "#1f5a46", "#1d2c4d", "#7a3e8c", "#c77700", "#fbe9ec"], FONT = '"Noto Sans Devanagari", Mukta, sans-serif', KEY = "mero.own.icon";
  const word = (t, c) => `<text x="54" y="${t.length > 3 ? 62 : 66}" font-size="${t.length > 3 ? 24 : 36}" font-weight="700" text-anchor="middle" fill="${c}" font-family='${FONT}'>${t.replace(/[&<]/g, "")}</text>`;
  const art = f => `<svg viewBox="18 18 72 72" aria-hidden="true"><path d="M0 0H108V108H0Z" fill="${f[3]}"/>${typeof f[4] === "string" ? word(f[0] === "auto" ? logo() : "मेरो", f[4]) : f[4].map(p => `<path d="${p[0]}" ${p[1] ? `fill="${p[1]}"` : `fill="none" stroke="${p[2]}" stroke-width="${p[3]}" stroke-linecap="round"`}/>`).join("")}</svg>`;
  const ink = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 150 ? "#c40014" : "#ffffff"; };
  let own; try { own = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { own = {}; } own = { bg: BG.includes(own.bg) ? own.bg : BG[0], letter: String(own.letter || ""), photo: "" };
  const logo = () => $("#brandMark")?.textContent.trim() || "म", letter = () => own.letter || logo();
  let st = {}, body = null;
  // the icon follows the name until a picture is chosen by hand; "मेरो" while there is no name
  const MODE = "mero.face", auto = () => localStorage.getItem(MODE) !== "own", mode = v => { try { localStorage.setItem(MODE, v); } catch {} };
  const code = t => "L_" + [...t].map(c => (c.codePointAt(0) - 0x900).toString(16).padStart(2, "0")).join("");
  const tries = t => { if (!t || t === "मेरो") return ["MainActivity"]; const bare = t.replace(/[\u093e-\u094c]$/, ""), sign = t.slice(bare.length), one = [...t][0]; return [...new Set([t, bare, one + sign, one])].filter(x => /^[\u0900-\u097f]+$/.test(x)).map(code).concat("MainActivity"); };   // प्ली → प्ल → पी → प
  async function follow() { if (!auto()) return true; for (const n of tries(logo())) if (n === st.now || await N.call("icon.set", { name: n })) { st.now = n; return true; } return false; }

  // the phone cuts the outer part away in its own shape: letters stay inside the middle two thirds, a photo fills everything
  async function draw() {
    const S = 432, c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = S; g.fillStyle = own.bg; g.fillRect(0, 0, S, S);
    if (own.photo) { const i = new Image(); i.src = own.photo; await i.decode(); g.drawImage(i, 60, 60, S - 120, S - 120); const e = 60; g.drawImage(i, 0, 0, i.width, 2, 0, 0, S, e); g.drawImage(i, 0, i.height - 2, i.width, 2, 0, S - e, S, e); g.drawImage(i, 0, 0, 2, i.height, 0, e, e, S - 2 * e); g.drawImage(i, i.width - 2, 0, 2, i.height, S - e, e, e, S - 2 * e); return c; }
    const t = letter(); let z = 190; g.textAlign = "center"; g.fillStyle = ink(own.bg); const set = () => { g.font = `700 ${z}px ${FONT}`; return g.measureText(t); };
    let m = set(); const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; z = Math.floor(z * Math.min(1.15, 214 / w, 190 / h)); m = set();
    g.fillText(t, S / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, S / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); return c;
  }
  async function show() { const c = await draw(), v = body.querySelector("#aiSee"); const g = v.getContext("2d"); g.drawImage(c, 72, 72, 288, 288, 0, 0, v.width, v.height); }

  function paint() {
    body.innerHTML = `<p class="st-note">${T("फोनको होम स्क्रिनमा देखिने आइकन छान्नुहोस्। “नामको अक्षर” मा तपाईंको नाम फेरिँदा आइकन पनि आफैँ फेरिन्छ। एपबाट बाहिर निस्केपछि केही सेकेन्डमा नयाँ देखिन्छ; कुनै फोनमा आइकन होम स्क्रिनबाट हटेर एपको सूचीमा मात्र देखिन्छ, त्यहाँबाट फेरि तान्नुहोस्।", "Choose the icon on your home screen. “From the name” follows your name by itself. The new icon shows a few seconds after you leave the app; on some phones the icon leaves the home screen and has to be dragged back from the list of apps.")}</p>
      <div class="ai-grid" role="radiogroup" aria-label="${T("तयार आइकन", "Ready icons")}">${FACES.map(f => `<button type="button" role="radio" data-face="${f[0]}" aria-checked="${f[0] === (auto() ? "auto" : st.now)}">${art(f)}<span>${T(f[1], f[2])}</span></button>`).join("")}</div>
      ${st.pin || st.pinned ? `<h5>${T("आफ्नै अक्षर वा फोटो", "Your own letter or photo")}</h5><div class="ai-own"><canvas id="aiSee" width="192" height="192" role="img" aria-label="${T("आइकनको नमुना", "Preview")}"></canvas><div>
        <label>${T("अक्षर", "Letter")}<input id="aiLetter" maxlength="8" autocomplete="off" value="${letter().replace(/[&"<]/g, "")}"></label>
        <button type="button" class="btn sm" id="aiPhoto">${own.photo ? T("अर्को फोटो", "Another photo") : T("फोटो राख्नुहोस्", "Use a photo")}</button><input type="file" accept="image/*" id="aiFile" hidden></div></div>
        <div class="ai-bg" role="radiogroup" aria-label="${T("पृष्ठभूमिको रङ", "Background")}">${BG.map((c, i) => `<button type="button" role="radio" data-bg="${c}" aria-label="${T("रङ", "Colour")} ${i + 1}" aria-checked="${c === own.bg && !own.photo}" style="background:${c}"></button>`).join("")}</div>
        <button type="button" class="btn primary" id="aiPin">${st.pinned ? T("होम स्क्रिनको आइकन फेर्नुहोस्", "Change the icon on the home screen") : T("होम स्क्रिनमा राख्नुहोस्", "Put it on the home screen")}</button>
        <p class="st-note">${T("यो थप आइकन हो, थिच्दा यही डायरी खुल्छ। एपको सूचीमा माथि छानेकै आइकन रहन्छ। कुनै फोनले कुनामा सानो मूल चिह्न थप्छ।", "This is an extra icon that opens this same diary. The list of apps keeps the icon chosen above. Some phones add a small badge in the corner.")}</p>` : ""}`;
    if (body.querySelector("#aiSee")) show();
  }
  async function fresh() { try { const s = await N.call("icon.state"); st = s && s.now ? s : {}; } catch { st = {}; } paint(); }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ bg: own.bg, letter: own.letter })); } catch {} };

  function build() {
    const wrap = $("#page-settings .st-wrap"); if (!wrap) return;
    const css = document.createElement("style"); css.textContent = `.ai-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px 8px;margin:12px 0}.ai-grid button{all:unset;box-sizing:border-box;cursor:pointer;display:grid;justify-items:center;gap:6px;padding:8px 2px;border-radius:16px;border:2px solid transparent;font-size:.8rem;color:inherit}.ai-grid svg{width:54px;height:54px;border-radius:16px;box-shadow:0 0 0 1px rgba(128,128,128,.35)}.ai-grid [aria-checked=true]{border-color:var(--accent,#c40014);font-weight:700}.ai-face h5{margin:20px 0 8px;font-size:1rem}.ai-own{display:flex;gap:16px;align-items:center}.ai-own canvas{width:96px;height:96px;border-radius:28px;box-shadow:0 0 0 1px rgba(128,128,128,.35);flex:none}.ai-own>div{display:grid;gap:8px;flex:1;min-width:0}.ai-own label{display:flex;align-items:center;gap:10px}.ai-own label input{width:100%;min-width:0;min-height:44px}.ai-bg{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0}.ai-bg button{all:unset;cursor:pointer;width:32px;height:32px;margin:4px;border-radius:50%;box-shadow:0 0 0 1px rgba(128,128,128,.5)}.ai-bg [aria-checked=true]{box-shadow:0 0 0 2px var(--accent,#c40014),0 0 0 4px rgba(128,128,128,.4)}.ai-grid button:focus-visible,.ai-bg button:focus-visible{outline:3px solid var(--accent,#c40014);outline-offset:2px}#aiPin{width:100%}`; document.head.append(css);
    const h = document.createElement("h4"); h.className = "st-title"; h.textContent = "एपको आइकन"; body = document.createElement("div"); body.className = "st-group ai-face"; body.setAttribute("data-no-i18n", ""); body.style.padding = "14px"; wrap.append(h, body); paint();
    let busy = false;
    body.addEventListener("click", async e => {
      const f = e.target.closest("[data-face]"), b = e.target.closest("[data-bg]"); if (busy) return;
      if (f && f.getAttribute("aria-checked") !== "true") { busy = true; const n = f.dataset.face, was = auto(); let done = false; mode(n === "auto" ? "auto" : "own"); try { done = n === "auto" ? await follow() : !!await N.call("icon.set", { name: n }); } catch {} if (!done) mode(was ? "auto" : "own");
        toast(done ? T("छानियो। एपबाट बाहिर निस्केपछि आइकन फेरिन्छ।", "Chosen. The icon changes when you leave the app.") : T("आइकन फेरिएन।", "The icon was not changed.")); busy = false; return fresh(); }
      if (b) { own.bg = b.dataset.bg; own.photo = ""; keep(); return paint(); }
      if (e.target.closest("#aiPhoto")) return $("#aiFile").click();
      if (e.target.closest("#aiPin")) { busy = true; let r = "no"; try { r = await N.call("icon.pin", { png: (await draw()).toDataURL("image/png").split(",")[1], label: window.MeroApp?.state?.settings?.brand || "" }); } catch {} busy = false;
        toast(r === "changed" ? T("होम स्क्रिनको आइकन फेरियो।", "The icon on the home screen was changed.") : r === "asked" ? T("फोनले सोधेपछि “Add” थिच्नुहोस्।", "Tap “Add” when the phone asks.") : T("यो फोनले होम स्क्रिनमा राख्न दिएन।", "This phone did not allow it.")); }
    });
    body.addEventListener("input", e => { if (e.target.id !== "aiLetter") return; const v = e.target.value.trim(); own.letter = v === logo() ? "" : v; own.photo = ""; keep(); show(); });
    body.addEventListener("change", async e => { if (e.target.id !== "aiFile") return; const f = e.target.files[0]; if (!f) return; try { const d = await window.MeroCrop.open(f, { w: 312, h: 312, limit: 600000, title: T("आइकनको फोटो", "Icon photo") }); if (d) { own.photo = d; paint(); } } catch (x) { toast(x.message); } });
    document.addEventListener("toggle", e => { if (e.target.dataset?.sec === "look" && e.target.open) fresh(); }, true); document.addEventListener("visibilitychange", () => { if (!document.hidden && body.closest("details[open]")) fresh(); });
  }
  build();
  (async () => {
    try { const s = await N.call("icon.state"); st = s && s.now ? s : {}; } catch { return; } if (!st.now) return;
    if (localStorage.getItem(MODE) === null) mode(/^Icon/.test(st.now) ? "own" : "auto");   // a picture chosen in the version before this one stays
    let t = 0; const soon = () => { clearTimeout(t); t = setTimeout(() => follow().then(paint, () => {}), 800); }, m = $("#brandMark"); if (m) new MutationObserver(soon).observe(m, { childList: true, characterData: true, subtree: true }); soon(); paint();
  })();
})();
