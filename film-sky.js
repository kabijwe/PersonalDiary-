/* Mero Diary · फिल्मको उपग्रह चित्र र लेखाइ: what the film of the footsteps (nepal.js) lays under and over the way.
   Under: the country as seen from space, bundled for the whole land (img/sat) and, near and online, Sentinel-2 cloudless 2016 of EOX (CC BY 4.0).
   Over: where, when, how far, how high, how warm, with the height of the whole way; a title and a closing card for a video. */
(() => {
  "use strict";
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), num = v => np(Math.round(v).toLocaleString("en-IN")), ok = Number.isFinite;
  const F = (w, z) => `${w} ${z}px Mukta,"Noto Sans Devanagari",sans-serif`, EOX = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/", CREDIT = "Sentinel-2 cloudless · s2maps.eu · EOX IT Services GmbH (modified Copernicus Sentinel data 2016 & 2017)", HOME = "ESA WorldCover · modified Copernicus Sentinel data";
  const C = new Map(); let bad = 0, came = false;   // pictures by address, the longest unused go first
  function pic(url, then) {
    let i = C.get(url); if (i) { C.delete(url); C.set(url, i); return i.ok ? i : null; } if (/^http/.test(url) && (bad > 6 || navigator.onLine === false)) return null;
    i = new Image(); if (/^http/.test(url)) i.crossOrigin = "anonymous"; C.set(url, i); if (C.size > 420) C.delete(C.keys().next().value); i.onload = () => { i.ok = true; if (/^http/.test(url)) { bad = 0; came = true; } then?.(); i.done?.(); }; i.onerror = () => { if (/^http/.test(url)) { bad++; C.delete(url); } i.done?.(); }; i.src = url; return null;
  }
  const wait = (url, ms) => new Promise(r => { if (pic(url)) return r(); const i = C.get(url); if (!i) return r(); const k = setTimeout(r, ms); i.done = () => { clearTimeout(k); r(); }; });
  // web map tiles that cover a view; N = { X, Y, K (units in one km), SQ }
  const lonOf = (N, x) => 80 + (x - N.X(80)) / (N.X(81) - N.X(80)), latOf = (N, y) => 28 + (y - N.Y(28)) / (N.Y(29) - N.Y(28)), tx = (lo, n) => (lo + 180) / 360 * n, ty = (la, n) => (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n, back = (y, n) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI;
  function tiles(N, v, px) {
    const a = lonOf(N, v.x), b = lonOf(N, v.x + v.w), z = Math.max(7, Math.min(14, Math.round(Math.log2(px / 300 * 360 / (b - a))))), n = 2 ** z, o = []; for (let i = Math.floor(tx(a, n)); i <= tx(b, n); i++) for (let j = Math.floor(ty(latOf(N, v.y), n)); j <= ty(latOf(N, v.y + v.h), n); j++) o.push([z, j, i]); return o.length > 90 ? [] : o;
  }
  const near = (N, v) => v.w * N.KM < 110, small = (N, v) => { const o = []; if (v.w < 260) for (let x = Math.floor(v.x / 50); x <= (v.x + v.w) / 50; x++) for (let y = Math.floor(v.y / 50); y <= (v.y + v.h) / 50; y++) if (N.SQ.has(x + "-" + y)) o.push([x, y]); return o; };
  // g already stands in the units of the sheet; s = pixels for one unit
  function under(g, N, v, s, px, then) {
    g.fillStyle = "#101820"; g.fillRect(v.x, v.y, v.w, v.h); const e = .6 / s, put = (i, x, y, w, h) => g.drawImage(i, x - e, y - e, w + 2 * e, h + 2 * e), whole = pic("img/sat/nepal.webp", then); if (whole) g.drawImage(whole, 0, 0, 800, 470);
    for (const [x, y] of small(N, v)) { const i = pic(`img/sat/${x}-${y}.webp`, then); if (i) put(i, x * 50, y * 50, 50, 50); } let web = false;
    if (near(N, v)) for (const [z, j, i] of tiles(N, v, px)) { const n = 2 ** z, box = (z, j, i, n) => { const x = N.X(i / n * 360 - 180), y = N.Y(back(j, n)); return [x, y, N.X((i + 1) / n * 360 - 180) - x, N.Y(back(j + 1, n)) - y]; }; const p = pic(`${EOX}${z}/${j}/${i}.jpg`, then); if (p) { put(p, ...box(z, j, i, n)); web = true; } else for (let u = 1; u < 4; u++) { const q = C.get(`${EOX}${z - u}/${j >> u}/${i >> u}.jpg`); if (!q?.ok) continue; const k = 2 ** u, w = q.width / k, h = q.height / k; g.drawImage(q, (i % k) * w, (j % k) * h, w, h, ...box(z, j, i, n)); web = true; break; } }
    return web ? CREDIT : HOME;
  }
  // everything the coming film needs, before it is recorded
  async function fetchAll(N, views, px, tell) {
    const U = new Set(["img/sat/nepal.webp"]); for (const v of views) { small(N, v).forEach(([x, y]) => U.add(`img/sat/${x}-${y}.webp`)); if (near(N, v) && navigator.onLine !== false) tiles(N, v, px).forEach(([z, j, i]) => U.size < 360 && U.add(`${EOX}${z}/${j}/${i}.jpg`)); } const L = [...U], end = Date.now() + 25000; let n = 0; bad = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (L.length && Date.now() < end) { const u = L.shift(); if (/^http/.test(u) && bad > 6) continue; await wait(u, 8000); tell?.(++n, U.size); } }));
  }

  /* ── the words over the picture ── */
  function over(g, o) {   // o = { W, H, sat, tall, col, title, place, area, when, day, km, up, temp, seen, prof, at, whole, open, end, credit, names }
    const { W, H } = o, wide = W > H * 1.2, L = 20, R = W - (o.tall ? 54 : 20), top = o.tall ? 66 : 34, base = o.tall ? H - 130 : H - 20, light = o.sat || o.dark, ink = light ? "#fff" : "#111", soft = light ? "#ffffffd0" : "#333", acc = o.sat ? "#ffd84d" : o.col;
    const veil = (y0, y1, a) => { const q = g.createLinearGradient(0, y0, 0, y1), c = light ? "8,12,16" : "255,255,255"; q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
    const fit = (t, f, z, max) => { let k = z; g.font = F(f, k); while (k > 9 && g.measureText(t).width > max) g.font = F(f, --k); return t; }, say = (t, x, y, f, z, c = ink, a = "left", max = 999) => { if (!t) return; g.textAlign = a; g.fillStyle = c; g.shadowColor = light ? "#000a" : "#fffc"; g.shadowBlur = 3; g.fillText(fit(String(t), f, z, max), x, y); g.shadowBlur = 0; };
    const word = Math.max(0, Math.min(1, o.open)) * (1 - o.end); g.save(); g.globalAlpha = word;
    if (o.plain) { veil(0, top + 40, .5); veil(H, base - 46, .55); say(o.title, L, top, 700, 22, ink, "left", R - L); say(o.when, L, top + 19, 500, 13, soft); say(o.km, L, base, 700, 24); }
    else {
      const rows = wide ? 0 : 1, sH = 22, y3 = base - (o.prof ? sH + 12 : 0), y2 = y3 - 15, y1 = y2 - 44, S = [[o.km, T("दूरी", "distance")], [o.up, T("उचाइ", "height")], [o.temp, T("तापक्रम", "temperature")], [np(o.seen) + (o.names ? "" : ""), T("जिल्ला", o.seen === 1 ? "district" : "districts")], wide ? [o.days, T("दिन", "days")] : [""]].filter(x => x[0]);
      veil(0, top + 44, .55); veil(H, y1 - 60, .82); say(o.title, L, top, 700, 21, ink, "left", R - L - 6); say([o.day, o.when].filter(Boolean).join(" · "), L, top + 19, 500, 13, soft, "left", R - L);
      if (o.names) { say(o.place || o.area, L, y1 - 14, 700, 23, ink, "left", R - L); if (o.place) say(o.area, L, y1 + 4, 500, 12.5, soft, "left", R - L); } else say(o.area.split(",").pop(), L, y1 - 2, 700, 20, ink, "left", R - L);
      const w = (R - L) / S.length; S.forEach((x, i) => { say(x[0], L + i * w, y2, 700, 17, ink, "left", w - 6); say(x[1], L + i * w, y2 + 13, 500, 10.5, soft, "left", w - 6); });
      if (o.prof) { const P = o.prof, X = f => L + f * (R - L), Y = f => base - f * sH; g.beginPath(); P.forEach(([f, h], i) => g[i ? "lineTo" : "moveTo"](X(f), Y(h))); g.lineTo(X(1), base + 2); g.lineTo(X(0), base + 2); g.closePath(); g.fillStyle = light ? "#ffffff3d" : "#0000001f"; g.fill(); g.save(); g.beginPath(); g.rect(L, base - sH - 4, (R - L) * o.whole, sH + 8); g.clip(); g.beginPath(); P.forEach(([f, h], i) => g[i ? "lineTo" : "moveTo"](X(f), Y(h))); g.lineWidth = 2; g.lineJoin = "round"; g.strokeStyle = acc; g.stroke(); g.restore(); const q = P.reduce((a, b) => Math.abs(b[0] - o.whole) < Math.abs(a[0] - o.whole) ? b : a); g.beginPath(); g.arc(X(o.whole), Y(q[1]), 3.5, 0, 7); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 2; g.strokeStyle = acc; g.stroke(); }
      if (o.sat) say(o.credit, L, base + 13, 400, 7, "#ffffffb0", "left", R - L);
    }
    g.restore();
    // the closing card: the whole way in a few numbers
    if (o.end > 0) { g.save(); g.globalAlpha = Math.min(1, o.end); g.fillStyle = light ? "rgba(8,12,16,.72)" : "rgba(255,255,255,.86)"; g.fillRect(0, 0, W, H); const cx = W / 2, E = o.sum, cols = wide ? E.length : 2, cw = Math.min(150, (W - 60) / cols), rowsN = Math.ceil(E.length / cols), y0 = H / 2 - (rowsN * 62 + 74) / 2; say(o.title, cx, y0 + 6, 700, 26, ink, "center", W - 50); say(o.span, cx, y0 + 28, 500, 13, soft, "center", W - 50); E.forEach((x, i) => { const c = i % cols, r = Math.floor(i / cols), n = r === rowsN - 1 ? E.length - r * cols : cols, X = cx + (c - (n - 1) / 2) * cw, Y = y0 + 84 + r * 62; say(x[0], X, Y, 700, 25, i ? ink : acc, "center", cw - 8); say(x[1], X, Y + 18, 500, 12.5, soft, "center", cw - 8); }); say(T("मेरो डायरी", "Mero Diary"), cx, y0 + 84 + rowsN * 62 + 4, 500, 12, soft, "center"); g.restore(); }
  }
  const FORM = [["tt", "TikTok / Reels / Shorts", 360, 640], ["yt", "YouTube", 640, 360], ["sq", ["चारपाटे", "Square"], 360, 360]];
  window.MeroFilmSky = { under, over, fetchAll, FORM, get came() { return came; } };
})();
