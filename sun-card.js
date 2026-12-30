/* Mero Diary · सूर्यचक्र (नयाँ): one smooth faded curve across the full card width, the dashed horizon lower down,
   sunrise/sunset written on one line at their exact horizon points (outward), a red dot for now,
   and the day's घडी · पला inside the arch, just above the horizon. Follows the dark / light theme. The old graph stays in the
   page (hidden) so all existing calculations keep working; this reads their results. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  let W = 360, H = 124;   // the drawing always has the exact size of its place, so it fills the card at any height
  const clock12 = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = Math.floor(m % 60); return np((h % 12 || 12) + ":" + String(mm).padStart(2, "0")); };
  const nowMins = () => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); const g = t => +p.find(x => x.type === t).value; return g("hour") * 60 + g("minute") + g("second") / 60; };
  let box, svg;
  // height of the wave on the home card (1 fills the whole place). On a phone it follows the width alone, so the wave is the same in a high and in a low card
  const amp = (W, H) => { const room = Math.min(190, H - 19); return W < 600 ? Math.min(1, .285 * W / room) : .62; };
  // the curve itself; मेरो दिन (din.js) draws with the same one
  function curve(W, H, sr, ss, amp = .82) {
    const noon = (sr + ss) / 2, f = t => Math.cos(2 * Math.PI * (t - noon) / 24) - Math.cos(2 * Math.PI * (sr - noon) / 24);
    const g = v => (Math.exp(1.1 * v) - 1) / 1.1;               // smooth everywhere: taller day arc, shallow night
    const top = g(f(noon)), bot = g(f(noon + 12)), k = amp * Math.min(190, H - 19) / (top - bot), hz = (H - (top - bot) * k) / 2 + top * k;
    const X = t => t / 24 * W, Y = t => hz - g(f(t)) * k;
    const path = (a, b) => { const n = Math.max(2, Math.ceil((b - a) * 20)); let d = ""; for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; d += (i ? "L" : "M") + X(t).toFixed(2) + " " + Y(t).toFixed(2); } return d; };
    return { f, g, k, hz, X, Y, path };
  }
  window.MeroSunCurve = curve;

  function build() {
    const card = document.querySelector(".sun-card"), vis = card?.querySelector(".sun-visual"); if (!vis || card.dataset.v2) return !!card?.dataset.v2;
    card.dataset.v2 = "1"; card.classList.add("sun-v2");
    box = document.createElement("div"); box.className = "sun2";
    box.innerHTML = `<svg class="sun2-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="आजको सूर्यचक्र: सूर्योदय, सूर्यास्त र अहिलेको समय">
      <defs><linearGradient id="sun2Fade" x1="0" x2="${W}" y1="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="currentColor" stop-opacity=".08"/><stop offset=".22" stop-color="currentColor" stop-opacity=".45"/>
        <stop offset=".5" stop-color="currentColor" stop-opacity=".95"/><stop offset=".8" stop-color="currentColor" stop-opacity=".75"/>
        <stop offset="1" stop-color="currentColor" stop-opacity=".12"/></linearGradient></defs>
      <line class="sun2-hz" x1="0" x2="${W}"/>
      <path class="sun2-path" fill="none" stroke="url(#sun2Fade)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle class="sun2-pt sun2-rise" r="3.2"/><circle class="sun2-pt sun2-set" r="3.2"/>
      <text class="sun2-lab sun2-rise-t" text-anchor="end"><tspan class="sun2-sub">सूर्योदय </tspan><tspan class="sun2-time"></tspan></text>
      <text class="sun2-lab sun2-set-t" text-anchor="start"><tspan class="sun2-time"></tspan><tspan class="sun2-sub"> सूर्यास्त</tspan></text>
      <circle class="sun2-now" r="8.5"/>
      <text class="sun2-gp" text-anchor="middle"><tspan id="sun2Ghadi">—</tspan></text><text class="sun2-gps" text-anchor="middle">सूर्योदयदेखि बितेको समय</text>
      <g class="sun2-moon" hidden></g>
    </svg>`;
    vis.after(box); svg = box.querySelector("svg");
    const g = document.getElementById("sunGhadiDetail");
    if (g) new MutationObserver(draw).observe(g, { childList: true, characterData: true, subtree: true });
    new ResizeObserver(draw).observe(svg);
    return true;
  }
  // fallback: read the times the app already shows ("७:०३ बिहान", "५:२४ साँझ") — e.g. while an older app.js is still cached
  function parseNe(t) {
    const m = String(t || "").replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).match(/(\d{1,2}):(\d{2})\s*(\S*)/); if (!m) return null;
    let h = +m[1]; const mm = +m[2], w = m[3] || "";
    if (/दिउँसो|साँझ|बेलुका|राति|PM/i.test(w) && h < 12) h += 12; if (/बिहान|AM/i.test(w) && h === 12) h = 0;
    return h * 60 + mm;
  }
  function fromText() {
    const a = parseNe(document.getElementById("sunriseDetail")?.textContent), b = parseNe(document.getElementById("sunsetDetail")?.textContent);
    return a != null && b != null && b > a ? { sunriseMins: a, sunsetMins: b } : null;
  }
  // चन्द्र-उमेरबाट चरण (०=औँसी, ०.५=पूर्णिमा); बाहिरी रेखा बिना उज्यालो भाग मात्र
  const moonPhase = () => ((((Date.now() - 947182440000) / 864e5) % 29.530588 + 29.530588) % 29.530588) / 29.530588;
  function moonShape(p, r) {
    if (window.MeroMoonShape) return window.MeroMoonShape(p, r);
    if (p < 0.034 || p > 0.966) return `<path d="M0 ${-r}A${r} ${r} 0 0 ${p < 0.5 ? 1 : 0} 0 ${r}" fill="none" stroke-width="2" stroke-linecap="round" class="hc-moon-edge"/>`;
    if (Math.abs(p - 0.5) < 0.017) return `<circle r="${r}"/>`;
    const q = p < 0.5 ? Math.max(p, 0.06) : Math.min(p, 0.94), rx = (r * Math.abs(Math.cos(2 * Math.PI * q))).toFixed(2);
    return q < 0.5 ? `<path d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${q < 0.25 ? 0 : 1} 0 ${-r}z"/>` : `<path d="M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${rx} ${r} 0 0 ${q < 0.75 ? 0 : 1} 0 ${-r}z"/>`;
  }
  function draw() {
    if (!svg) return;
    const size = svg.getBoundingClientRect(); if (size.width < 40 || size.height < 30) return;
    W = Math.round(size.width); H = Math.round(size.height);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.querySelector("linearGradient").setAttribute("x2", W); svg.querySelector(".sun2-hz").setAttribute("x2", W);
    const info = window.MeroApp?.solarInfo?.() || fromText();
    const gh = document.getElementById("sunGhadiDetail")?.textContent?.trim();
    const ghEl = document.getElementById("sun2Ghadi"); if (ghEl) ghEl.textContent = gh && !/गणना/.test(gh) ? gh : "—";
    if (!info) { box.classList.add("sun2-wait"); return; }
    box.classList.remove("sun2-wait");
    const sr = info.sunriseMins / 60, ss = info.sunsetMins / 60, noon = (sr + ss) / 2;
    const { f, g, k, hz, X, Y, path } = curve(W, H, sr, ss, amp(W, H)), d = path(0, 24);
    svg.querySelector(".sun2-path").setAttribute("d", d);
    const hzL = svg.querySelector(".sun2-hz"); hzL.setAttribute("y1", hz.toFixed(2)); hzL.setAttribute("y2", hz.toFixed(2));
    const put = (sel, x, y) => { const el = svg.querySelector(sel); el.setAttribute("cx", x.toFixed(2)); el.setAttribute("cy", y.toFixed(2)); };
    put(".sun2-rise", X(sr), hz); put(".sun2-set", X(ss), hz);
    const rt = svg.querySelector(".sun2-rise-t"), st = svg.querySelector(".sun2-set-t");
    rt.setAttribute("x", (X(sr) - 9).toFixed(2)); rt.setAttribute("y", (hz - 7).toFixed(2)); rt.querySelector(".sun2-time").textContent = clock12(info.sunriseMins);
    st.setAttribute("x", (X(ss) + 9).toFixed(2)); st.setAttribute("y", (hz - 7).toFixed(2)); st.querySelector(".sun2-time").textContent = clock12(info.sunsetMins);
    // घडी · पला as large as the arch allows; the small line gives way first, then both
    const gp = svg.querySelector(".sun2-gp"), gs = svg.querySelector(".sun2-gps"), wide = y => { let t = noon; while (t > sr && g(f(t)) * k > y) t -= .05; return X(2 * noon - t) - X(t); };
    let fz = 0, small = true; gp.style.display = gs.style.display = "";
    gp.style.fontSize = "10px"; gs.style.fontSize = "10px"; const w1 = gp.getComputedTextLength() / 10, w2 = gs.getComputedTextLength() / 10;
    for (const two of [true, false]) { for (fz = 15; fz >= 10.5; fz -= .5) if (two ? wide(7 + fz * 1.95) > w1 * fz + 16 && wide(7 + fz * .75) > w2 * fz * .72 + 14 : wide(7 + fz * .95) > w1 * fz + 14) break; small = two; if (fz >= 10.5) break; }
    if (fz < 10.5) gp.style.display = gs.style.display = "none";
    else { gs.style.display = small ? "" : "none"; gp.style.fontSize = fz + "px"; gs.style.fontSize = fz * .72 + "px"; [gp, gs].forEach(e => e.setAttribute("x", X(noon).toFixed(2))); gs.setAttribute("y", (hz - 7).toFixed(2)); gp.setAttribute("y", (hz - 7 - (small ? fz * .95 : 0)).toFixed(2)); }
    const n = nowMins() / 60; put(".sun2-now", X(n), Y(n));
    // सूर्यास्तपछि र सूर्योदयअघि रातो थोप्लाको सट्टा आजको तिथिअनुसारको जून
    const night = n < sr || n >= ss, dot = svg.querySelector(".sun2-now"), moon = svg.querySelector(".sun2-moon");
    dot.style.display = night ? "none" : ""; moon.hidden = !night;
    if (night) { const mx = Math.min(W - 12, Math.max(12, X(n))); moon.setAttribute("transform", `translate(${mx.toFixed(2)},${Y(n).toFixed(2)}) scale(-1,1)`); moon.innerHTML = moonShape(moonPhase(), 10); }
  }
  function boot() {
    const tryB = () => { if (!build()) return setTimeout(tryB, 500); draw(); };
    tryB();
    setInterval(draw, 30000);
    window.addEventListener("focus", draw);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) draw(); });
    setTimeout(draw, 1500); setTimeout(draw, 5000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
