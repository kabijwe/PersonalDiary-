/* Mero Diary · the ear of रियाज: how high, how loud and how steady a voice is, from the sound alone. Everything is worked out on the phone; no sound leaves it.
   Pitch: McLeod's normalised square difference (2005), on a window of 64 ms; the peak is refined by a parabola. What is not a voice (noise, silence) gives no pitch. */
(() => {
  "use strict";
  const LOW = 70, HIGH = 1000;
  // x: Float32Array of samples → { f: Hz or 0, clear: 0–1, db: loudness below the loudest possible }
  function hear(x, rate) {
    const n = x.length; let e = 0, mean = 0; for (let i = 0; i < n; i++) mean += x[i]; mean /= n; for (let i = 0; i < n; i++) e += (x[i] - mean) ** 2; const db = 10 * Math.log10(e / n + 1e-12); if (db < -62) return { f: 0, clear: 0, db };
    const max = Math.min(n >> 1, Math.ceil(rate / LOW)), min = Math.floor(rate / HIGH), N = new Float32Array(max + 2); let m = 2 * e;
    for (let t = 0; t <= max; t++) { let s = 0; for (let i = 0; i < n - t; i++) s += (x[i] - mean) * (x[i + t] - mean); if (t) m -= (x[t - 1] - mean) ** 2 + (x[n - t] - mean) ** 2; N[t] = m > 1e-12 ? 2 * s / m : 0; }
    // the first tall peak after the curve has once gone below zero: a later one would be an octave too low
    let t = 1, best = 0; while (t < max && N[t] > 0) t++; const P = []; while (t < max) { while (t < max && N[t] <= 0) t++; let k = t; while (t < max && N[t] > 0) { if (N[t] > N[k]) k = t; t++; } if (k >= min && k < max && N[k] > 0) { P.push(k); if (N[k] > best) best = N[k]; } }
    const k = P.find(p => N[p] >= .9 * best); if (!k || N[k] < .6) return { f: 0, clear: k ? N[k] : 0, db }; const a = N[k - 1], b = N[k], c = N[k + 1], d = a - 2 * b + c, at = k + (d ? (a - c) / (2 * d) : 0); return { f: rate / at, clear: Math.min(1, b), db };
  }
  const cents = (f, sa) => 1200 * Math.log2(f / sa);
  // the pitch of a moment is the middle one of five: a single wrong one never shows
  function smooth(size = 5) { const q = []; return f => { q.push(f); if (q.length > size) q.shift(); const v = q.filter(Boolean).sort((a, b) => a - b); return v.length > size / 2 ? v[v.length >> 1] : 0; }; }
  // how far from the note, in whichever octave is the nearest: a man follows a woman's line an octave lower
  const offAny = (c, want) => { let d = (c - want) % 1200; if (d > 600) d -= 1200; if (d < -600) d += 1200; return d; };
  /* one's own सा: of what was hummed at ease, the middle; a fifth and a half above it must still be sung, so it stands a little under the middle of the voice */
  function ownSa(list) { const v = list.filter(Boolean).map(f => 1200 * Math.log2(f / 55)).sort((a, b) => a - b); if (v.length < 20) return 0; return 55 * 2 ** (v[v.length >> 1] / 1200); }
  /* a sung line against the asked one. got: [{ t, c, db }] (c = cents above सा or null), want: [{ t, d, c }]; slow: seconds the singer may be late; fold: an octave lower or higher counts as the same */
  function judge(got, want, near = 35, slow = .25, fold = true) { const off = fold ? offAny : (c, w) => c - w;
    const notes = want.map(w => { const in_ = got.filter(g => g.c != null && g.t >= w.t + Math.min(.18, w.d * .25) && g.t <= w.t + w.d + slow * .4), all = got.filter(g => g.t >= w.t && g.t < w.t + w.d).length || 1; if (in_.length < 3) return { ...w, sung: 0, off: null, hit: 0, shake: null };
      let lag = null; for (let l = 0; l <= slow; l += .05) { const p = got.filter(g => g.c != null && g.t >= w.t + l + .05 && g.t <= w.t + l + w.d); if (p.length < 3) continue; const o = p.map(g => off(g.c, w.c)).sort((a, b) => a - b), m = o[o.length >> 1], h = o.filter(x => Math.abs(x) <= near).length / o.length; if (!lag || h > lag.h + .02) lag = { h, m, l, o }; } if (!lag) return { ...w, sung: 0, off: null, hit: 0, shake: null };
      const q = lag.o, sp = (q[Math.floor(q.length * .84)] - q[Math.floor(q.length * .16)]) / 2; return { ...w, sung: Math.min(1, in_.length / all), off: Math.round(lag.m), hit: lag.h, shake: Math.round(sp), late: lag.l }; });
    const T = notes.reduce((s, n) => s + n.d, 0) || 1, sum = f => notes.reduce((s, n) => s + f(n) * n.d, 0) / T; return { notes, sur: Math.round(100 * sum(n => n.hit * Math.min(1, n.sung * 1.15))), held: Math.round(100 * sum(n => n.shake == null ? 0 : Math.max(0, 1 - Math.max(0, n.shake - 30) / 70))), sung: Math.round(100 * sum(n => n.sung)) };
  }
  window.MeroEar = { hear, cents, smooth, off: offAny, ownSa, judge };
})();
