/* Mero Diary · घेरा: one ring of fine ticks, shared by मेरो मन and बानी. It is a string: a touch runs both ways round and
   meets on the far side, and the mood says how it moves and how long it rings.
   MeroRing.make(box, { mood(), parts(), active(), tap(a), turn(a), up(a, moved), cancel() }) → { pluck, beat, stop }; */
(function () {
  "use strict";
  // name, height, number of waves (whole, so the ring closes), speed, sharpness, damping
  const M = [["खुसी", .7, 5, 1.3, 0, 1.5], ["उत्साहित", .9, 9, 2.8, 0, 1], ["कृतज्ञ", .55, 4, .8, 0, 1.6], ["शान्त", .3, 3, .5, 0, 1.1], ["सोचमग्न", .4, 2, .45, 0, 1.6], ["थकित", .12, 2, .25, 0, 4.5], ["चिन्तित", .45, 18, 3.2, .3, 1.2], ["उदास", .2, 1, .35, 0, 3.4], ["रिसाएको", .9, 12, 4.2, 1, .8]];
  const ORDER = M.map(m => m[0]), TAU = Math.PI * 2, N = 144, st = () => window.MeroApp.state, calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches, buzz = n => { try { navigator.vibrate?.(n); } catch {} };
  const gap = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); }, ease = (a, b, k) => a + (b - a) * k;
  function tint(el) { const e = document.createElement("i"), v = c => { e.style.color = c; return getComputedStyle(e).color; }; el.append(e); const o = { ink: v("var(--ink)"), faint: v("color-mix(in srgb,var(--ink) 22%,transparent)"), half: v("color-mix(in srgb,var(--ink) 50%,transparent)"), red: v("var(--rt,#C40014)") }; e.remove(); return o; }

  // habits that are counted (glasses, times): how many make a day
  const dig = s => +String(s).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d));
  const goal = h => { if (h.of > 1) return Math.min(30, h.of); if (h.of === 1) return 1; const m = /([0-9०-९]+)\s*(गिलास|पटक|कप|glass|times|cups?)/i.exec(h.name || ""); return m ? Math.max(1, Math.min(30, dig(m[1]))) : 1; };
  function count(h, d) { const H = st().habits || {}, of = goal(h); return H.log?.[d]?.includes(h.id) ? of : Math.min(of - 1, H.cnt?.[d]?.[h.id] || 0); }
  function make(box, o) {
    const cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true"); box.prepend(cv); const g = cv.getContext("2d"), Y = new Float32Array(N), V = new Float32Array(N), wave = M.map(() => 0), part = []; let C = tint(box), amp = .25, sharp = 0, t = 0, last = 0, ang = 0, la = 0, down = false, moved = false, held = null, x0 = 0, y0 = 0, alive = true, raf = 0, sweep = -1, stillFor = 0;
    const pluck = (a, f, w = 26) => { stillFor = 0; for (let i = 0; i < N; i++) V[i] += f * Math.exp(-((gap((i + .5) / N, a) * w) ** 2)); wake(); }, beat = (f = 300) => { stillFor = 0; for (let i = 0; i < N; i++) V[i] += f; wake(); };
    const mi = () => { const m = o.mood?.(); return m ? ORDER.indexOf(m) : -1; };
    function swing(dt) {
      const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n, m = M[mi()], damp = 1.1 + (m && !o.parts ? m[5] : 1.4);
      for (let s = 0; s < n; s++) { for (let i = 0; i < N; i++) { let f = 3844 * (Y[(i + N - 1) % N] + Y[(i + 1) % N] - 2 * Y[i]) - 26 * Y[i] - damp * V[i]; if (down) f += Math.exp(-((gap((i + .5) / N, ang) * 24) ** 2)) * (46 - Y[i]) * 260; V[i] += f * h; } for (let i = 0; i < N; i++) { Y[i] += V[i] * h; if (Y[i] > 60) { Y[i] = 60; V[i] *= .5; } if (Y[i] < -40) { Y[i] = -40; V[i] *= .5; } } }
    }
    function draw(now) {
      raf = 0; if (!alive) return; if (!cv.isConnected) { stop(); return; } if (document.hidden || !cv.offsetParent) return;   // woken again when seen
      const dt = Math.min(.05, (now - last) / 1000 || 0), rest = calm(); last = now; if (rest) { Y.fill(0); V.fill(0); } else { t += dt; swing(dt); }
      const w = cv.clientWidth, r = Math.min(3, devicePixelRatio || 1), P = Math.round(w * r); if (cv.width !== P) cv.width = cv.height = P; g.setTransform(P / 400, 0, 0, P / 400, P / 2, P / 2); g.clearRect(-200, -200, 400, 400); g.lineCap = "round";
      const k = rest ? 1 : 1 - Math.exp(-dt * 8), F = o.parts?.(), m = M[mi()]; let going = down || sweep >= 0;
      {
        if (sweep >= 0) { sweep += dt; if (sweep > 1.2 || rest) sweep = -1; }
        if (F) F.forEach((v, i) => { const to = held && held[0] === i ? held[1] : v; part[i] = part[i] == null ? v : ease(part[i], to, rest ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(part[i] - to) > .003) going = true; });
        else { const q = m || ["", .25, 3, .5, 0]; amp = ease(amp, q[1], k); sharp = ease(sharp, q[4], k); wave.forEach((x, i) => { wave[i] = ease(x, i === (m ? mi() : 3) ? 1 : 0, k); }); }
        const act = o.active?.() ?? -1;
        for (let i = 0; i < N; i++) {
          const a = (i + .5) / N; let len, col = C.ink, lw = 2.2, y = Y[i];
          if (F) {
            const n = F.length || 1, z = N / n, j = Math.min(n - 1, Math.floor(i / z)), x = (i + .5 - j * z) / z, e = n > 1 ? Math.min(2.4, z * .1) / z : 0; if (x < e || x > 1 - e) continue;
            const on = F.length && (x - e) / (1 - 2 * e) <= part[j] + 1e-6 && part[j] > .02; len = on ? 27 : j === act ? 12 : 8; col = on ? j === act ? C.red : C.ink : j === act ? C.half : C.faint; lw = on ? 3 : 2.2;
            if (sweep >= 0) { len += 24 * Math.exp(-(((sweep - .1 - a) * 9) ** 2)); if (Math.abs(sweep - .1 - a) < .1) col = C.red; }
          } else { let s = 0; wave.forEach((x, n) => { if (x > .01) s += x * Math.sin(a * TAU * M[n][2] + t * M[n][3]); }); s = ease(.5 + s / 2, Math.abs(s) ** .5 * (i % 2 ? 1 : .35), sharp); len = 10 + amp * 26 * s; if (sharp > .5) y *= i % 2 ? 1.25 : .5; if (!m) col = Math.abs(y) > 4 ? C.ink : C.faint; else if (o.mark ? (K => K && a >= K[0] && a < K[1])(o.mark()) : Math.floor(a * M.length) === mi()) col = C.red; }
          const c = Math.sin(a * TAU), z = -Math.cos(a * TAU), r0 = 120 + Math.max(-14, y * .22), r1 = Math.min(196, r0 + Math.max(4, len + y * .85)); g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(c * r0, z * r0); g.lineTo(c * r1, z * r1); g.stroke();
        }
      }
      for (let i = 0; i < N && !going; i += 3) if (Math.abs(Y[i]) > .3 || Math.abs(V[i]) > 2) going = true;
      stillFor = going ? 0 : stillFor + dt; if ((F || rest) && stillFor > .4 || rest && !going) return;   // nothing moves: no battery used
      wake();
    }
    function wake() { if (alive && !raf) raf = requestAnimationFrame(draw); }
    const at = e => { const b = box.getBoundingClientRect(); return ((Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) + Math.PI / 2) / TAU + 1) % 1; };
    box.addEventListener("pointerdown", e => { if (!e.isPrimary || e.target.closest("button")) return; const b = box.getBoundingClientRect(), r = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) / b.width; if (r < .2) { beat(); buzz(10); return; } if (r > .53) return; down = true; moved = false; x0 = e.clientX; y0 = e.clientY; la = ang = at(e); try { box.setPointerCapture(e.pointerId); } catch {} pluck(ang, 420); buzz(8); });
    box.addEventListener("pointermove", e => { if (!down || !moved && Math.hypot(e.clientX - x0, e.clientY - y0) < 9) return; moved = true; const a = at(e); let d = a - la; d -= Math.round(d); la = ang = a; if (Math.abs(d) > .002) pluck(a, Math.min(170, Math.abs(d) * 5200), 30); o.turn?.(a); });
    box.addEventListener("pointerup", () => { if (!down) return; down = false; held = null; if (moved) o.up?.(ang); else o.tap?.(ang); wake(); });
    box.addEventListener("pointercancel", () => { if (!down) return; down = false; held = null; o.cancel?.(); wake(); });
    const theme = new MutationObserver(() => { C = tint(box); wake(); }); theme.observe(document.body, { attributes: true, attributeFilter: ["class", "style"] }); theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    const seen = new IntersectionObserver(wake); seen.observe(box); document.addEventListener("visibilitychange", wake);
    function stop() { alive = false; if (raf) cancelAnimationFrame(raf); theme.disconnect(); seen.disconnect(); document.removeEventListener("visibilitychange", wake); }
    wake(); return { pluck, beat, stop, wake, prime: l => { l.forEach((v, i) => { part[i] = v; }); wake(); }, hold: (i, v) => { held = i == null ? null : [i, v]; wake(); }, sweep: () => { sweep = 0; wake(); }, get down() { return down; }, still: () => !raf };
  }
  window.MeroRing = { ORDER, make, goal, count, centre: i => (i + .5) / M.length, moodAt: a => ORDER[Math.floor(a * M.length) % M.length] };
})();
