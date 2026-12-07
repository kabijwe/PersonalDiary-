/* Mero Diary · saved voice/audio plays in the same look as the recorder: red dot, title, time,
   a row of red bars (the recording's real loudness) that fill as it plays, and a thin progress line.
   Every <audio> outside the recorder is upgraded; the native element stays hidden and does the playing. */
(function () {
  "use strict";
  const BARS = 30;
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const clock = t => { if (!isFinite(t) || t < 0) t = 0; t = Math.round(t); return np(String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0")); };
  let ctx = null;
  const peaksCache = new Map();

  async function peaksFor(src) {
    if (peaksCache.has(src)) return peaksCache.get(src);
    const job = (async () => {
      const buf = await (await fetch(src)).arrayBuffer();
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const audio = await new Promise((ok, bad) => { const p = ctx.decodeAudioData(buf, ok, bad); if (p?.then) p.then(ok, bad); });
      const ch = audio.getChannelData(0), step = Math.floor(ch.length / BARS) || 1, out = [];
      for (let i = 0; i < BARS; i++) { let m = 0; for (let j = i * step, e = Math.min(ch.length, j + step); j < e; j += 16) m = Math.max(m, Math.abs(ch[j])); out.push(m); }
      const top = Math.max(...out, 0.01);
      return { peaks: out.map(v => Math.max(0.12, v / top)), duration: audio.duration };
    })();
    peaksCache.set(src, job);
    job.catch(() => peaksCache.delete(src));
    return job;
  }

  function upgrade(a) {
    if (a.dataset.vp || a.closest(".voice-recorder,.vp")) return;
    a.dataset.vp = "1";
    const wrap = document.createElement("div"); wrap.className = "vp";
    const title = a.getAttribute("aria-label") || a.closest("[data-voice-title]")?.dataset.voiceTitle || "आवाज";
    wrap.innerHTML = `<div class="vp-row"><button type="button" class="vp-play" aria-label="बजाउनुहोस्"><span class="vp-ic"></span></button><span class="vp-title"></span><button type="button" class="vp-rate" aria-label="गति">१x</button><span class="vp-time">००:००</span></div>
      <div class="vp-wave" role="slider" aria-label="आवाजको स्थान" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">${"<i></i>".repeat(BARS)}</div>
      <div class="vp-progress"><span></span></div>`;
    wrap.querySelector(".vp-title").textContent = title;
    const host = a.closest(".book-audio") || a;
    if (host !== a) { host.classList.add("vp-host"); host.querySelector(".book-audio-icon")?.remove(); }
    a.before(wrap); wrap.appendChild(a); a.hidden = true; a.removeAttribute("controls");
    const play = wrap.querySelector(".vp-play"), time = wrap.querySelector(".vp-time"), wave = wrap.querySelector(".vp-wave"),
      bars = [...wave.children], line = wrap.querySelector(".vp-progress span"), rate = wrap.querySelector(".vp-rate");
    let dur = 0, decoded = false;
    const total = () => (isFinite(a.duration) && a.duration > 0 ? a.duration : dur);
    function paint() {
      const d = total(), f = d ? Math.min(1, a.currentTime / d) : 0, lit = Math.round(f * BARS);
      bars.forEach((b, i) => b.classList.toggle("on", i < lit));
      line.style.width = (f * 100) + "%"; wave.setAttribute("aria-valuenow", Math.round(f * 100));
      time.textContent = a.paused && !a.currentTime ? clock(d) : clock(a.currentTime) + " / " + clock(d);
    }
    async function decode() {
      if (decoded || !a.currentSrc && !a.src) return; decoded = true;
      try { const r = await peaksFor(a.currentSrc || a.src); dur = r.duration; r.peaks.forEach((p, i) => bars[i].style.height = Math.round(p * 100) + "%"); wrap.classList.add("vp-ready"); paint(); }
      catch { decoded = false; }
    }
    const local = () => /^(blob:|data:)/.test(a.src || "");
    if (local()) decode();
    new MutationObserver(() => { if (local()) decode(); paint(); }).observe(a, { attributes: true, attributeFilter: ["src"] });
    play.onclick = () => {
      if (a.paused) { document.querySelectorAll(".vp audio").forEach(o => { if (o !== a) o.pause(); }); a.play().catch(() => window.MeroApp?.toast?.("यो आवाज बजाउन सकिएन।")); decode(); }
      else a.pause();
    };
    const seek = x => { const d = total(); if (!d) return; const r = wave.getBoundingClientRect(); a.currentTime = Math.max(0, Math.min(d - 0.05, ((x - r.left) / r.width) * d)); paint(); };
    wave.addEventListener("click", e => seek(e.clientX));
    wave.addEventListener("keydown", e => { const d = total(); if (!d) return; if (e.key === "ArrowRight") a.currentTime = Math.min(d, a.currentTime + 5); if (e.key === "ArrowLeft") a.currentTime = Math.max(0, a.currentTime - 5); paint(); });
    const RATES = [1, 1.5, 2, 0.75];
    rate.onclick = () => { const n = RATES[(RATES.indexOf(a.playbackRate) + 1) % RATES.length] || 1; a.playbackRate = n; rate.textContent = np(String(n)) + "x"; };
    a.addEventListener("play", () => { wrap.classList.add("playing"); play.setAttribute("aria-label", "रोक्नुहोस्"); });
    a.addEventListener("pause", () => { wrap.classList.remove("playing"); play.setAttribute("aria-label", "बजाउनुहोस्"); paint(); });
    a.addEventListener("ended", () => { a.currentTime = 0; paint(); });
    ["timeupdate", "loadedmetadata", "durationchange"].forEach(ev => a.addEventListener(ev, paint));
    paint();
  }

  function scan(root) { (root.matches?.("audio") ? [root] : [...(root.querySelectorAll?.("audio") || [])]).forEach(upgrade); }
  function boot() {
    scan(document.body);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && scan(n)))).observe(document.body, { childList: true, subtree: true });
  }
  window.MeroVoicePlayer = { upgrade, scan };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
