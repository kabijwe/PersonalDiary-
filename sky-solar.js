/* Mero Diary · सौर्यमण्डल v2 — smooth, time-based live view with two frames:
   "sun"   सूर्य केन्द्र  — heliocentric, top-down (rashi = direction as seen from the Sun)
   "earth" पृथ्वी केन्द्र — geocentric (rashi = exactly what the patro/kundali uses)
   SVG is built once per view; each frame only moves things (no innerHTML rebuild). */
(function (root) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const KEY = { "सूर्य": "su", "चन्द्र": "mo", "बुध": "me", "शुक्र": "ve", "पृथ्वी": "ea", "मङ्गल": "ma", "बृहस्पति": "ju", "शनि": "sa", "अरुण": "ur", "वरुण": "ne", "प्लुटो": "pl" };
  const PLANETS = ["बुध", "शुक्र", "पृथ्वी", "मङ्गल", "बृहस्पति", "शनि", "अरुण", "वरुण", "प्लुटो"];
  const SIZE = { me: 4, ve: 6, ea: 6.6, ma: 5, ju: 11, sa: 9.2, ur: 7, ne: 7, pl: 3, mo: 4.2 };
  const PAL = {   // highlight, base, rim
    me: ["#e6e3df", "#a09a94", "#4d4844"], ve: ["#fff4d6", "#e9c98a", "#8a6a33"], ea: ["#b9e3ff", "#2f86d6", "#0c2d5c"],
    ma: ["#ffb199", "#d9502f", "#6b1c0e"], ju: ["#fbe8cc", "#d6a874", "#6e4a26"], sa: ["#fff1c9", "#e2c47f", "#7a6132"],
    ur: ["#e2fbff", "#7fd6e3", "#2c6d78"], ne: ["#b8c6ff", "#4d63d6", "#1a2470"], pl: ["#efe0cf", "#b59a84", "#5b4a3c"], mo: ["#ffffff", "#d5d9de", "#6d737a"]
  };
  const COLOR = { su: "#ffc107", mo: "#e3e7ec", me: "#b3aea8", ve: "#f0d49a", ea: "#42a5f5", ma: "#ef5a3a", ju: "#e0b27c", sa: "#ead08a", ur: "#80deea", ne: "#7986f0", pl: "#c4a88f", ra: "#b39ddb", ke: "#bcaaa4" };
  const RASHI = ["मेष","वृष","मिथुन","कर्कट","सिंह","कन्या","तुला","वृश्चिक","धनु","मकर","कुम्भ","मीन"];
  const RING_IN = 152, RING_OUT = 178;
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const polar = (r, deg) => { const a = (180 + deg) * Math.PI / 180; return [r * Math.cos(a), -r * Math.sin(a)]; };   // मेष left, anticlockwise
  const norm = x => ((x % 360) + 360) % 360;
  const rSun = d => 20 + 122 * Math.sqrt(d) / Math.sqrt(40);          // heliocentric distance (AU) → px
  const rEarth = d => 34 + 108 * Math.sqrt(d) / Math.sqrt(41);        // geocentric distance (AU) → px
  function rand(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

  function create(svg, deps) {
    const { S, P, ayan, view = "sun", onPick } = deps;
    svg.innerHTML = "";
    svg.setAttribute("class", "sky-solar2 v-" + view);
    const defs = el("defs", {}, svg);
    let g = el("radialGradient", { id: "s2Sun" }, defs);
    el("stop", { offset: "0", "stop-color": "#fffbe6" }, g); el("stop", { offset: ".45", "stop-color": "#ffd54f" }, g); el("stop", { offset: "1", "stop-color": "#ff8f00" }, g);
    g = el("radialGradient", { id: "s2Corona" }, defs);
    el("stop", { offset: "0", "stop-color": "#ffcc33", "stop-opacity": ".55" }, g); el("stop", { offset: ".5", "stop-color": "#ff9800", "stop-opacity": ".18" }, g); el("stop", { offset: "1", "stop-color": "#ff6f00", "stop-opacity": "0" }, g);
    g = el("radialGradient", { id: "s2EarthGlow" }, defs);
    el("stop", { offset: "0", "stop-color": "#42a5f5", "stop-opacity": ".35" }, g); el("stop", { offset: "1", "stop-color": "#42a5f5", "stop-opacity": "0" }, g);
    for (const k of Object.keys(PAL)) {
      const [hi, base, rim] = PAL[k];
      g = el("radialGradient", { id: "s2B" + k, cx: ".38", cy: ".35", r: ".75" }, defs);
      el("stop", { offset: "0", "stop-color": hi }, g); el("stop", { offset: ".55", "stop-color": base }, g); el("stop", { offset: "1", "stop-color": rim }, g);
      g = el("linearGradient", { id: "s2N" + k }, defs);
      el("stop", { offset: "0", "stop-color": "#000", "stop-opacity": "0" }, g); el("stop", { offset: ".47", "stop-color": "#000", "stop-opacity": "0" }, g);
      el("stop", { offset: ".6", "stop-color": "#000", "stop-opacity": k === "mo" ? ".85" : ".55" }, g); el("stop", { offset: "1", "stop-color": "#000", "stop-opacity": k === "mo" ? ".92" : ".82" }, g);
      el("clipPath", { id: "s2C" + k }, defs).appendChild(el("circle", { r: SIZE[k] }));
    }

    // stars
    const stars = el("g", { class: "s2-stars" }, svg), rnd = rand(2084);
    for (let i = 0; i < 90; i++) {
      const x = rnd() * 360 - 180, y = rnd() * 360 - 180, r = rnd() < .85 ? .35 + rnd() * .4 : .9;
      el("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: r.toFixed(2), class: rnd() < .3 ? "tw" : "", style: `animation-delay:${(rnd() * 4).toFixed(2)}s` }, stars);
    }

    // rashi ring: clear band with alternating sectors, 30° dividers, 10°/5° ticks, bright labels
    const zod = el("g", { class: "s2-zod" }, svg);
    for (let i = 0; i < 12; i++) {
      const a0 = i * 30, a1 = a0 + 30, [x0, y0] = polar(RING_OUT, a0), [x1, y1] = polar(RING_OUT, a1), [x2, y2] = polar(RING_IN, a1), [x3, y3] = polar(RING_IN, a0);
      el("path", { d: `M${x0.toFixed(2)} ${y0.toFixed(2)}A${RING_OUT} ${RING_OUT} 0 0 0 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${RING_IN} ${RING_IN} 0 0 1 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`, class: "s2-sector" + (i % 2 ? " alt" : "") }, zod);
    }
    for (let d = 0; d < 360; d += 5) {
      const len = d % 10 === 0 ? 4 : 2.2, [xa, ya] = polar(RING_IN, d), [xb, yb] = polar(d % 30 === 0 ? RING_OUT : RING_IN + len, d);
      el("line", { x1: xa.toFixed(2), y1: ya.toFixed(2), x2: xb.toFixed(2), y2: yb.toFixed(2), class: d % 30 === 0 ? "s2-div" : "s2-tk" }, zod);
      if (d % 30 === 0) el("line", { x1: 0, y1: 0, x2: xa.toFixed(1), y2: ya.toFixed(1), class: "s2-spoke" }, zod);
    }
    el("circle", { r: RING_OUT, class: "s2-ringline" }, zod); el("circle", { r: RING_IN, class: "s2-ringline" }, zod);
    for (let i = 0; i < 12; i++) { const [tx, ty] = polar((RING_IN + RING_OUT) / 2 + 1, i * 30 + 15); el("text", { x: tx.toFixed(1), y: ty.toFixed(1), class: "s2-rashi" }, zod).textContent = RASHI[i]; }
    const marks = el("g", { class: "s2-marks" }, svg);   // exact-longitude pointers on the ring

    // orbits / distance guides
    const orb = el("g", {}, svg);
    if (view === "sun") {
      const ss0 = S.solarSystem(Date.now());
      for (const n of PLANETS) el("circle", { r: rSun(ss0[n].a).toFixed(1), class: "s2-orbit" + (n === "पृथ्वी" ? " ea" : "") }, orb);
    } else {
      [[1, "१ AU"], [5, "५ AU"], [10, "१० AU"], [30, "३० AU"]].forEach(([d, t]) => { const r = rEarth(d); el("circle", { r: r.toFixed(1), class: "s2-orbit guide" }, orb); el("text", { x: 0, y: (-r - 1.5).toFixed(1), class: "s2-au" }, orb).textContent = t; });
      el("circle", { r: 22, class: "s2-orbit ea" }, orb);   // Moon's track (not to scale)
    }
    const trails = el("g", { class: "s2-trails" }, svg);

    function makeSun(parent, r) {
      el("circle", { r: r * 2.6, fill: "url(#s2Corona)", class: "s2-corona" }, parent);
      el("circle", { r, fill: "url(#s2Sun)" }, parent);
    }
    function ring(s, front) { const rx = s * 1.95, ry = s * .5; return `M${-rx} 0 A${rx} ${ry} 0 0 ${front ? 0 : 1} ${rx} 0`; }
    function makePlanet(parent, k) {
      const s = SIZE[k];
      if (k === "sa") el("path", { d: ring(s, 0), class: "s2-ring back", transform: "rotate(-22)" }, parent);
      el("circle", { r: s, fill: `url(#s2B${k})` }, parent);
      const det = el("g", { "clip-path": `url(#s2C${k})` }, parent);
      if (k === "ju") { [[-.55, .16, "#b07a4a"], [-.2, .12, "#f3dcb8"], [.12, .2, "#a8693c"], [.45, .1, "#e9cfa6"]].forEach(([y, h, c]) => el("rect", { x: -s, y: (y * s).toFixed(2), width: 2 * s, height: (h * s).toFixed(2), fill: c, opacity: ".75" }, det)); el("ellipse", { cx: (s * .35).toFixed(1), cy: (s * .3).toFixed(1), rx: (s * .2).toFixed(1), ry: (s * .12).toFixed(1), fill: "#c1440e", opacity: ".85" }, det); }
      if (k === "sa") [[-.4, .14], [.1, .12]].forEach(([y, h]) => el("rect", { x: -s, y: (y * s).toFixed(2), width: 2 * s, height: (h * s).toFixed(2), fill: "#c9a862", opacity: ".55" }, det));
      if (k === "ea") { [[-2.2, -1.6, 2.4, 1.6], [1.8, 1.4, 1.9, 2.6], [-1, 3.2, 2.6, 1]].forEach(([cx, cy, rx, ry]) => el("ellipse", { cx, cy, rx, ry, fill: "#4caf50", opacity: ".9" }, det)); el("ellipse", { cx: 0, cy: -s + .8, rx: 3.4, ry: 1.2, fill: "#fff", opacity: ".8" }, det); }
      if (k === "ma") { el("ellipse", { cx: -1, cy: .8, rx: 2.2, ry: 1.1, fill: "#7a2614", opacity: ".55" }, det); el("ellipse", { cx: 0, cy: -s + .6, rx: 1.6, ry: .7, fill: "#fff", opacity: ".8" }, det); }
      if (k === "me") [[-1.2, -.8, .8], [1.3, .9, .6], [.2, 1.8, .5]].forEach(([cx, cy, r]) => el("circle", { cx, cy, r, fill: "#6e6964", opacity: ".6" }, det));
      if (k === "mo") [[-1.3, -.9, 1], [1.2, .8, .7], [.3, 1.9, .55]].forEach(([cx, cy, r]) => el("circle", { cx, cy, r, fill: "#9aa0a6", opacity: ".55" }, det));
      if (k === "ne") el("ellipse", { cx: 1.6, cy: -1.2, rx: 1.6, ry: .9, fill: "#1a2470", opacity: ".7" }, det);
      el("circle", { r: s + .2, fill: `url(#s2N${k})` }, parent);
      if (k === "sa") el("path", { d: ring(s, 1), class: "s2-ring", transform: "rotate(-22)" }, parent);
      if (k === "ur") el("ellipse", { rx: s * .55, ry: s * 1.7, class: "s2-ring faint", transform: "rotate(-8)" }, parent);
    }

    // centre body
    const centre = view === "sun" ? "सूर्य" : "पृथ्वी";
    const c = el("g", { class: "s2-pl s2-centre", "data-name": centre }, svg);
    el("circle", { r: 14, class: "s2-hit" }, c);
    if (centre === "सूर्य") { makeSun(c, 8.5); el("text", { y: 19, class: "s2-label sun" }, c).textContent = "सूर्य"; }
    else { el("circle", { r: 20, fill: "url(#s2EarthGlow)" }, c); makePlanet(el("g", { transform: "scale(1.45)" }, c), "ea"); el("text", { y: 18, class: "s2-label" }, c).textContent = "पृथ्वी"; }
    c.addEventListener("click", () => onPick && onPick(centre));

    const B = {};
    if (view === "earth") for (const [n, k] of [["राहु", "ra"], ["केतु", "ke"]]) {
      const grp = el("g", { class: "s2-pl s2-node", "data-name": n }, svg);
      el("circle", { r: 8, class: "s2-hit" }, grp); el("circle", { r: 5.4, fill: "#0b0e18", stroke: COLOR[k], "stroke-width": 1.2 }, grp);
      el("text", { y: 2.4, class: "s2-node-t", fill: COLOR[k] }, grp).textContent = n === "राहु" ? "रा" : "के";
      grp.addEventListener("click", () => onPick && onPick(n));
      B[n] = { grp, mark: el("line", { stroke: COLOR[k], class: "s2-mark" }, marks) };
    }
    const bodyNames = view === "sun" ? PLANETS : ["सूर्य", "चन्द्र"].concat(PLANETS.filter(n => n !== "पृथ्वी"));
    for (const n of bodyNames) {
      const k = KEY[n], s = k === "su" ? 7 : SIZE[k], grp = el("g", { class: "s2-pl", "data-name": n }, svg);
      el("circle", { r: s + 7, class: "s2-hit" }, grp);
      if (k === "su") makeSun(grp, 7); else makePlanet(grp, k);
      const label = el("text", { y: -(s + 6), class: "s2-label" + (k === "su" ? " sun" : "") }, grp); label.textContent = n;
      grp.addEventListener("click", () => onPick && onPick(n));
      B[n] = { grp, label, s, k, shade: k === "su" ? null : defs.querySelector("#s2N" + k), mark: el("line", { stroke: COLOR[k], class: "s2-mark" }, marks), trail: [] };
      if (k !== "mo") B[n].trail = Array.from({ length: 10 }, (_, i) => el("line", { stroke: COLOR[k], "stroke-opacity": (0.05 + i * 0.05).toFixed(2), "stroke-width": Math.max(1.2, s * 0.42).toFixed(1) }, trails));
    }
    let earthMoon = null;
    if (view === "sun") { const ea = B["पृथ्वी"].grp; el("circle", { r: 12, class: "s2-moonorbit" }, ea); earthMoon = el("circle", { r: 2.4, class: "s2-moon" }, ea); }

    /* positions: { name: { lon (sidereal °), dist (AU), x, y } } */
    let mcache = { ms: -1e18 };
    function geoMoonNodes(ms) {
      if (Math.abs(ms - mcache.ms) > 60e3) { mcache = { ms, pp: Object.fromEntries(P.planetaryPositions(ms).map(p => [p.name, p])) }; }
      return mcache.pp;
    }
    function positions(ms, light) {
      const ss = S.solarSystem(ms), ay = ayan(ms), out = {};
      if (view === "sun") {
        out["सूर्य"] = { lon: 0, dist: 0, x: 0, y: 0 };
        for (const n of PLANETS) { const p = ss[n], lon = norm(p.lon - ay), [x, y] = polar(rSun(p.r), lon); out[n] = { lon, dist: p.r, x, y }; }
        if (!light) out._moonLon = geoMoonNodes(ms)["चन्द्र"].longitude;
      } else {
        const E = ss["पृथ्वी"];
        out["सूर्य"] = { lon: norm(E.lon + 180 - ay), dist: E.r };
        for (const n of PLANETS) if (n !== "पृथ्वी") out[n] = { lon: norm(ss[n].geoLonTropical - ay), dist: ss[n].fromEarth };
        for (const n in out) [out[n].x, out[n].y] = polar(rEarth(out[n].dist), out[n].lon);
        if (!light) {
          const g = geoMoonNodes(ms), m = g["चन्द्र"], [mx, my] = polar(22, m.longitude);
          out["चन्द्र"] = { lon: m.longitude, dist: 0.00257, x: mx, y: my };
          for (const n of ["राहु", "केतु"]) { const [x, y] = polar(RING_IN - 8, g[n].longitude); out[n] = { lon: g[n].longitude, x, y }; }
        }
      }
      return out;
    }

    function update(ms) {
      const pos = positions(ms), sun = pos["सूर्य"];
      for (const n in B) {
        const o = B[n], p = pos[n]; if (!p) continue;
        o.grp.setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
        if (o.shade) {   // lit side faces the Sun (gives the Moon its real phase in the Earth view)
          let dx = p.x - sun.x, dy = p.y - sun.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
          o.shade.setAttribute("x1", (.5 - .5 * dx).toFixed(3)); o.shade.setAttribute("y1", (.5 - .5 * dy).toFixed(3));
          o.shade.setAttribute("x2", (.5 + .5 * dx).toFixed(3)); o.shade.setAttribute("y2", (.5 + .5 * dy).toFixed(3));
        }
        const [ax, ay] = polar(RING_IN, p.lon), [bx, by] = polar(RING_IN + 10, p.lon);
        o.mark.setAttribute("x1", ax.toFixed(2)); o.mark.setAttribute("y1", ay.toFixed(2)); o.mark.setAttribute("x2", bx.toFixed(2)); o.mark.setAttribute("y2", by.toFixed(2));
      }
      if (view === "earth" && pos["चन्द्र"]) {   // Moon phase: lit side toward the real Sun direction
        const o = B["चन्द्र"], m = pos["चन्द्र"], [sx, sy] = polar(1, sun.lon), [mx, my] = polar(1, m.lon);
        let dx = mx * 400 - sx * 400 * 389, dy = my * 400 - sy * 400 * 389; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        o.shade.setAttribute("x1", (.5 - .5 * dx).toFixed(3)); o.shade.setAttribute("y1", (.5 - .5 * dy).toFixed(3));
        o.shade.setAttribute("x2", (.5 + .5 * dx).toFixed(3)); o.shade.setAttribute("y2", (.5 + .5 * dy).toFixed(3));
      }
      if (earthMoon) { const [mx, my] = polar(12, pos._moonLon); earthMoon.setAttribute("cx", mx.toFixed(2)); earthMoon.setAttribute("cy", my.toFixed(2)); }
      // trails: last ~5% of an orbit (Sun view) or last 30 days (Earth view — shows वक्री loops)
      const cacheT = {};
      for (const n in B) {
        const o = B[n]; if (!o.trail || !o.trail.length) continue;
        const span = view === "sun" ? S.PERIOD[n] * 864e5 * 0.05 : 30 * 864e5;
        let prev = null;
        for (let i = 0; i <= 10; i++) {
          let q;
          if (i === 10) q = pos[n];
          else {
            const t = ms - span * (1 - i / 10);
            if (view === "sun") { const h = S.helio(n, t), [x, y] = polar(rSun(h.r), norm(h.lon - ayan(t))); q = { x, y }; }
            else { const key = Math.round(t / 6e4); q = (cacheT[key] = cacheT[key] || positions(t, true))[n]; }
          }
          if (prev) { const L = o.trail[i - 1]; L.setAttribute("x1", prev.x.toFixed(1)); L.setAttribute("y1", prev.y.toFixed(1)); L.setAttribute("x2", q.x.toFixed(1)); L.setAttribute("y2", q.y.toFixed(1)); }
          prev = q;
        }
      }
      // labels: avoid overlaps (try above, below, right, left)
      const placed = [[0, 18]], bodies = Object.keys(B).map(n => pos[n] && [pos[n].x, pos[n].y, (B[n].s || 5) + 2]).filter(Boolean).concat([[0, 0, view === "sun" ? 10 : 11]]);
      for (const n of Object.keys(B).filter(n => B[n].label).sort((a, b) => B[b].s - B[a].s)) {
        const o = B[n], p = pos[n];
        const opts = [[0, -(o.s + 6)], [0, o.s + 11], [o.s + 17, 3], [-(o.s + 17), 3]];
        let best = opts[0];
        for (const [dx, dy] of opts) { const X = p.x + dx, Y = p.y + dy; if (Math.hypot(X, Y) < RING_IN - 4 && !placed.some(q => Math.abs(q[0] - X) < 24 && Math.abs(q[1] - Y) < 9) && !bodies.some(q => (q[0] !== p.x || q[1] !== p.y) && Math.abs(q[0] - X) < 12 + q[2] && Math.abs(q[1] - Y) < 3.5 + q[2])) { best = [dx, dy]; break; } }
        o.label.setAttribute("x", best[0]); o.label.setAttribute("y", best[1]); placed.push([p.x + best[0], p.y + best[1]]);
      }
      return pos;
    }
    function select(name) { svg.querySelectorAll(".s2-pl").forEach(g => g.classList.toggle("sel", g.dataset.name === name)); }
    return { update, select, view };
  }

  /* Clock: live (real time), tween (eased glide to a target), play (continuous), hold (fixed moment). */
  function clock(onFrame) {
    let mode = "live", sim = Date.now(), raf = 0, last = 0, speed = 3600e3, tw = null, lastLive = 0, dirty = false;
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(now - last, 100) : 0; last = now;
      if (tw) {
        const k = Math.min(1, (now - tw.t0) / tw.dur);
        sim = tw.from + (tw.to - tw.from) * ease(k);
        if (k >= 1) { mode = tw.then; tw = null; }
      } else if (mode === "play") sim += dt / 1000 * speed;
      else if (mode === "hold") { if (!dirty) return; }
      else { if (now - lastLive < 1000 && !dirty) return; lastLive = now; sim = Date.now(); }
      dirty = false;
      onFrame(sim, tw ? "tween" : mode);
    }
    const glide = (to, then) => { const dist = Math.abs(to - sim); tw = { from: sim, to, t0: performance.now(), dur: Math.min(1400, 450 + Math.log10(1 + dist / 3600e3) * 380), then }; };
    return {
      start() { if (!raf) { last = 0; lastLive = 0; dirty = true; raf = requestAnimationFrame(frame); } },
      stop() { cancelAnimationFrame(raf); raf = 0; },
      jump(ms) { glide((tw ? tw.to : sim) + ms, "hold"); },
      goto(ms) { glide(ms, "hold"); },
      now() { glide(Date.now(), "live"); },
      play(sp) { if (sp) speed = sp; tw = null; mode = "play"; },
      pause() { tw = null; mode = "hold"; dirty = true; },
      refresh() { dirty = true; },
      get mode() { return tw ? "tween" : mode; }, get sim() { return sim; }
    };
  }

  root.MeroSolarView = { create, clock, KEY, COLOR, RASHI };
})(typeof window !== "undefined" ? window : globalThis);
