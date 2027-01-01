/* Mero Diary · every sound, wherever it stands (a page, चौतारी, the talk, the recorder's own list), as its own wave.
   The wave is the real loudness of the recording, read on this phone. While it plays the part that has gone is filled smoothly, frame by frame,
   and the bars around the voice swell with it. The native element stays hidden and does the playing. */
(function () {
  "use strict";
  const MANY = 72, LARGEST = 12 * 1048576, KEEP = "mero.wave.peaks", en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), clock = t => { if (!isFinite(t) || t < 0) t = 0; t = Math.round(t); return np(Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0")); };
  let ctx = null, kept = null; const jobs = new Map(), name = src => /\/api\/media\/([a-z]?\d+)/.exec(src || "")?.[1] || "";
  const shelf = () => { if (!kept) try { kept = new Map(JSON.parse(localStorage.getItem(KEEP) || "[]")); } catch { kept = new Map(); } return kept; };
  /* loudness in 72 steps and the length; those of the server's sounds are remembered, so a page seen again fetches nothing */
  function peaks(src) {
    const id = name(src), old = id && shelf().get(id); if (old) return Promise.resolve({ p: [...old[0]].map(c => parseInt(c, 36) / 35), d: old[1] }); if (jobs.has(src)) return jobs.get(src);
    const job = (async () => {
      const r = await fetch(src); if (+r.headers.get("Content-Length") > LARGEST) throw new Error("large"); const buf = await r.arrayBuffer(); if (buf.byteLength > LARGEST) throw new Error("large"); ctx ||= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 22050);
      const a = await new Promise((ok, no) => { const p = ctx.decodeAudioData(buf, ok, no); p?.then?.(ok, no); }), ch = a.getChannelData(0), step = ch.length / MANY, out = [];
      for (let i = 0; i < MANY; i++) { let s = 0, n = 0; for (let j = Math.floor(i * step), e = Math.min(ch.length, Math.floor((i + 1) * step)); j < e; j += 8) { s += ch[j] * ch[j]; n++; } out.push(Math.sqrt(s / (n || 1))); }
      const top = Math.max(...out, .004), p = out.map(v => Math.min(1, (v / top) ** .7)); if (id) { const m = shelf(); m.set(id, [p.map(v => Math.round(v * 35).toString(36)).join(""), +a.duration.toFixed(1)]); while (m.size > 150) m.delete(m.keys().next().value); try { localStorage.setItem(KEEP, JSON.stringify([...m])); } catch {} } return { p, d: a.duration };
    })(); jobs.set(src, job); job.catch(() => jobs.delete(src)); return job;
  }
  /* one wave on a canvas: w.at = how much is gone (0–1), w.on = it plays. It draws only while something moves */
  function wave(cv, src) {
    const w = { at: 0, on: false, p: null, d: 0, show: calm() ? 1 : 0, live: 0, raf: 0, x: 0, src }, g = cv.getContext("2d");
    function draw(t = 0) {
      w.raf = 0; const W = cv.clientWidth, H = cv.clientHeight, q = Math.min(3, devicePixelRatio || 1); if (!W || !H) return; if (cv.width !== Math.round(W * q) || cv.height !== Math.round(H * q)) { cv.width = Math.round(W * q); cv.height = Math.round(H * q); }
      const s = getComputedStyle(cv), done = s.getPropertyValue("--wave").trim() || s.color, rest = s.color, n = Math.max(12, Math.min(MANY, Math.floor((W + 2) / 5))), gap = W / n, bw = Math.max(2, gap * .58); w.show += ((w.p ? 1 : 0) - w.show) * .14; w.live += ((w.on ? 1 : 0) - w.live) * .12; if (calm()) { w.show = w.p ? 1 : 0; w.live = 0; } w.x += (w.at - w.x) * (w.on && Math.abs(w.at - w.x) < .05 ? .35 : 1); const X = w.x * W;
      g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H); const bars = () => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i * MANY / n, v = w.p ? Math.max(...w.p.slice(Math.floor(a), Math.max(Math.floor(a) + 1, Math.floor(a + MANY / n)))) : 0, cx = (i + .5) * gap, near = Math.exp(-(((cx - X) / 26) ** 2)), swell = 1 + w.live * near * (.22 + .16 * Math.sin(t / 95 + i * 1.1)), h = Math.max(bw, Math.min(H, (.1 + .9 * v * w.show) * H * .84 * swell)); g.roundRect ? g.roundRect(cx - bw / 2, (H - h) / 2, bw, h, bw / 2) : g.rect(cx - bw / 2, (H - h) / 2, bw, h); } g.fill(); };
      g.globalAlpha = .34; g.fillStyle = rest; bars(); g.globalAlpha = 1; if (X > 0) { g.save(); g.beginPath(); g.rect(0, 0, X, H); g.clip(); g.fillStyle = done; bars(); g.restore(); }
      if (cv.isConnected && (w.on || w.live > .01 || Math.abs((w.p ? 1 : 0) - w.show) > .01)) w.raf = requestAnimationFrame(tick);
    }
    const tick = t => { w.now?.(); draw(t); }; w.draw = () => { if (!w.raf) w.raf = requestAnimationFrame(tick); };
    w.load = async s => { if (!s || w.asked === s) return; w.asked = s; try { const r = await peaks(s); w.p = r.p; w.d = r.d; } catch { w.p = Array.from({ length: MANY }, (_, i) => .28 + .16 * Math.abs(Math.sin(i * 1.7))); } w.ready?.(); w.draw(); };
    const io = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) { io.disconnect(); w.load(typeof w.src === "function" ? w.src() : w.src); w.draw(); } }, { rootMargin: "200px" }); io.observe(cv); new ResizeObserver(() => { if (cv.isConnected) w.draw(); }).observe(cv); return w;
  }
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.200v13.600l11-6.800z"/></svg>', STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.600v14H7zM13.400 5H17v14h-3.600z"/></svg>';

  function upgrade(a) {
    if (a.dataset.vp || a.closest(".voice-recorder,.vp")) return; a.dataset.vp = "1"; const wrap = document.createElement("div"); wrap.className = "vp"; wrap.dataset.noI18n = "";
    wrap.innerHTML = `<button type="button" class="vp-play" aria-label="${T("बजाउनुहोस्", "Play")}">${PLAY}</button><div class="vp-mid"><canvas class="vp-wave" role="slider" aria-label="${T("आवाजको स्थान", "Place in the sound")}" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></canvas><div class="vp-low"><time class="vp-time"></time><button type="button" class="vp-rate" aria-label="${T("गति", "Speed")}">${np(1)}×</button></div></div>`;
    const host = a.closest(".book-audio") || a; if (host !== a) { host.classList.add("vp-host"); host.querySelector(".book-audio-icon")?.remove(); } a.before(wrap); wrap.append(a); a.hidden = true; a.removeAttribute("controls");
    const $ = s => wrap.querySelector(s), play = $(".vp-play"), time = $(".vp-time"), cv = $(".vp-wave"), rate = $(".vp-rate"), w = wave(cv, () => a.currentSrc || a.src), total = () => isFinite(a.duration) && a.duration > 0 ? a.duration : w.d || 0;
    const say = () => { const d = total(), t = a.paused && !a.currentTime ? clock(d) : clock(a.currentTime) + " / " + clock(d); if (time.textContent !== t) { time.textContent = t; cv.setAttribute("aria-valuenow", d ? Math.round(a.currentTime / d * 100) : 0); cv.setAttribute("aria-valuetext", t); } }; w.now = () => { const d = total(); w.at = d ? Math.min(1, a.currentTime / d) : 0; }; w.ready = () => { wrap.classList.add("vp-ready"); say(); };
    new MutationObserver(() => { w.load(a.src); say(); }).observe(a, { attributes: true, attributeFilter: ["src"] });
    play.onclick = e => { e.stopPropagation(); if (a.paused) { document.querySelectorAll(".vp audio").forEach(o => o !== a && o.pause()); dispatchEvent(new CustomEvent("mero:sound", { detail: a })); a.play().catch(() => window.MeroApp?.toast?.(T("यो आवाज बजाउन सकिएन।", "This sound could not be played."))); w.load(a.currentSrc || a.src); } else a.pause(); };
    const seek = e => { const d = total(); if (!d) return; const r = cv.getBoundingClientRect(); a.currentTime = Math.max(0, Math.min(d - .05, (e.clientX - r.left) / r.width * d)); w.x = a.currentTime / d; say(); w.draw(); }; let held = false;
    cv.addEventListener("pointerdown", e => { held = true; try { cv.setPointerCapture(e.pointerId); } catch {} seek(e); }); cv.addEventListener("pointermove", e => held && seek(e)); ["pointerup", "pointercancel"].forEach(n => cv.addEventListener(n, () => { held = false; })); wrap.addEventListener("click", e => e.stopPropagation());
    cv.addEventListener("keydown", e => { const d = total(), k = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (!d || !k) return; a.currentTime = Math.max(0, Math.min(d, a.currentTime + k)); say(); w.draw(); });
    const RATES = [1, 1.5, 2, .75]; rate.onclick = () => { a.playbackRate = RATES[(RATES.indexOf(a.playbackRate) + 1) % RATES.length] || 1; rate.textContent = np(String(a.playbackRate)) + "×"; };
    a.addEventListener("play", () => { w.on = true; wrap.classList.add("playing"); play.innerHTML = STOP; play.setAttribute("aria-label", T("रोक्नुहोस्", "Pause")); w.draw(); }); a.addEventListener("pause", () => { w.on = false; wrap.classList.remove("playing"); play.innerHTML = PLAY; play.setAttribute("aria-label", T("बजाउनुहोस्", "Play")); say(); w.draw(); }); a.addEventListener("ended", () => { a.currentTime = 0; say(); w.draw(); });
    ["timeupdate", "loadedmetadata", "durationchange"].forEach(ev => a.addEventListener(ev, () => { say(); if (!w.on) w.draw(); })); say();
  }
  const scan = root => (root.matches?.("audio") ? [root] : [...(root.querySelectorAll?.("audio") || [])]).forEach(upgrade);
  function boot() { scan(document.body); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && scan(n)))).observe(document.body, { childList: true, subtree: true }); }
  window.MeroVoicePlayer = { upgrade, scan, wave, peaks }; if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
