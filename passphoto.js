/* Mero Diary · the photograph in the travel passport: the reader's own picture, printed in one of several ways. Only light and line are changed, never the
   face; everything is worked out on the phone and nothing is sent anywhere. */
(function () {
  "use strict";
  const LOOK = { "": ["रंगीन", "Colour"], bw: ["श्यामश्वेत", "Black and white"], old: ["पुरानो", "Old print"], line: ["कुँदेको रेखा", "Engraved"], duo: ["गाताको रङ", "Cover colour"], dot: ["छापाका थोप्ला", "Print dots"], pen: ["पेन्सिल", "Pencil"] };
  const EDGE = { "": ["सादा", "Plain"], w: ["सेतो किनारा", "White border"], t: ["टिकट", "Stamp edge"], o: ["अण्डाकार", "Oval"], c: ["कुनामा टाँसेको", "Album corners"], s: ["छाप लागेको", "With a stamp"] };
  const W = 420, H = 540, done = new Map(), wait = new Map(), load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  function print(img, look, ink) {
    const c = canvas(W, H), g = c.getContext("2d", { willReadFrequently: true }), k = Math.max(W / img.width, H / img.height), put = (q, w, h) => q.drawImage(img, (w - img.width * k * w / W) / 2, (h - img.height * k * h / H) / 2 * (img.height * k > H ? .6 : 1), img.width * k * w / W, img.height * k * h / H); put(g, W, H); const D = g.getImageData(0, 0, W, H), p = D.data, L = new Float32Array(W * H), bin = new Uint32Array(256);
    for (let i = 0; i < L.length; i++) { const v = .3 * p[i * 4] + .59 * p[i * 4 + 1] + .11 * p[i * 4 + 2]; L[i] = v; bin[v | 0]++; }
    // the darkest and the lightest two in a hundred are stretched to black and white, so a dull photo prints clearly
    let lo = 0, hi = 255, s = 0; while (lo < 120 && (s += bin[lo]) < L.length * .02) lo++; s = 0; while (hi > 135 && (s += bin[hi]) < L.length * .02) hi--; for (let i = 0; i < L.length; i++) L[i] = Math.min(1, Math.max(0, (L[i] - lo) / (hi - lo)));
    const blur = r => { const a = Float32Array.from(L), b = new Float32Array(L.length); for (const [n, m, x, y] of [[H, W, 1, W], [W, H, W, 1]]) { const from = x === 1 ? a : b, to = x === 1 ? b : a; for (let j = 0; j < n; j++) { let q = 0; const at = i => from[j * y + Math.min(m - 1, Math.max(0, i)) * x]; for (let i = -r; i <= r; i++) q += at(i); for (let i = 0; i < m; i++) { to[j * y + i * x] = q / (2 * r + 1); q += at(i + r + 1) - at(i - r); } } } return a; }, C = rgb(ink);
    if (look === "line" || look === "dot") {
      const B = blur(look === "line" ? 2 : 3), at = (x, y) => B[Math.min(H - 1, Math.max(0, y | 0)) * W + Math.min(W - 1, Math.max(0, x | 0))]; g.clearRect(0, 0, W, H); g.fillStyle = ink; const S = 2, z = canvas(W * S, H * S), q = z.getContext("2d"); q.scale(S, S); q.fillStyle = ink;
      if (look === "dot") { for (let j = -2; j < 110; j++) for (let i = -40; i < 100; i++) { const x = (i + j * .5) * 7 - 60, y = j * 6.1 - 4 + i * 0, r = Math.sqrt(1 - at(x, y)) * 4.5; if (x > -5 && x < W + 5 && r > .5) { q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); } } }
      else for (const [gap, floor, tilt] of [[5.2, 0, 0], [6.4, .52, 1]]) for (let y0 = tilt ? -W : -14; y0 < H + 14; y0 += gap) { const up = [], dn = []; for (let x = -2; x <= W + 2; x += 3) { const y = y0 + (tilt ? x * .9 : 6 * Math.sin(x / 46) + 3 * Math.sin(x / 19 + y0 / 60)), d = Math.max(0, 1 - at(x, y) - floor) / (1 - floor), w = gap * Math.min(.5, d * .52 + Math.min(.05, d)); up.push([x, y - w]); dn.push([x, y + w]); } q.beginPath(); up.forEach((v, i) => q[i ? "lineTo" : "moveTo"](...v)); dn.reverse().forEach(v => q.lineTo(...v)); q.fill(); }
      return z.toDataURL("image/png");
    }
    const S1 = look === "pen" ? blur(7) : null; for (let i = 0; i < L.length; i++) { let v = L[i], a, b; if (look === "bw") { v = v * v * (3 - 2 * v) * .55 + v * .45; a = [14, 14, 15]; b = [250, 250, 248]; } else if (look === "old") { a = [52, 32, 18]; b = [246, 232, 205]; v = .06 + v * .9; } else if (look === "duo") { a = C.map(x => x * .72); b = [252, 249, 240]; } else { v = Math.min(1, v / Math.max(.02, S1[i])); v = v * v * v * .9 + (L[i] > .3 ? .1 : L[i] * .33); a = [38, 38, 42]; b = [253, 252, 248]; } for (let n = 0; n < 3; n++) p[i * 4 + n] = a[n] + (b[n] - a[n]) * v; }
    g.putImageData(D, 0, 0); return c.toDataURL("image/jpeg", .9);
  }
  /* the picture at once if it is ready; otherwise the plain one, and `ready` is called when it has been printed */
  function get(src, look, ink, ready) {
    if (!src || !look) return src; const key = [look, look === "line" || look === "dot" || look === "duo" ? ink : "", src.length, src.slice(-60)].join("|"); if (done.has(key)) return done.get(key);
    if (!wait.has(key)) wait.set(key, load(src).then(i => { if (done.size > 24) done.clear(); done.set(key, print(i, look, ink)); }).catch(() => done.set(key, src)).finally(() => wait.delete(key))); wait.get(key)?.then(ready); return src;
  }
  window.MeroPassPhoto = { LOOK, EDGE, get };
})();
