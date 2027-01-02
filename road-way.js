/* Mero Diary · the way between the kept points, laid along the real road. One place for the map of footsteps, the trips, the trip card and the film.
   Every stretch from one point to the next is asked for once and stays on this phone; nothing but the two points is sent (routing.openstreetmap.de, © OpenStreetMap contributors).
   Where no road is near, where the road would be a long way round, or where one flew, the straight line stands: it is nearer to the truth. */
(() => {
  "use strict";
  const KEY = "mero.way2", ROOM = 5e5, HOST = "https://routing.openstreetmap.de/", BY = { car: "routed-car/route/v1/driving/", foot: "routed-foot/route/v1/foot/", bike: "routed-bike/route/v1/bike/" }, FAST = { car: 130, foot: 9, bike: 45 };
  const km = (a, b) => { const r = Math.PI / 180, x = (b.latitude - a.latitude) * r, y = (b.longitude - a.longitude) * r, h = Math.sin(x / 2) ** 2 + Math.cos(a.latitude * r) * Math.cos(b.latitude * r) * Math.sin(y / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); }, hours = (a, b) => Math.max(.005, Math.abs(b.timestamp - a.timestamp) / 36e5);
  // a line in few letters: each step to the next point, in hundred-thousandths of a degree
  const enc = l => { let o = "", A = 0, B = 0; const put = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { o += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } o += String.fromCharCode(v + 63); }; l.forEach(([a, b]) => { a = Math.round(a * 1e5); b = Math.round(b * 1e5); put(a - A); put(b - B); A = a; B = b; }); return o; };
  const dec = s => { const o = []; let i = 0, a = 0, b = 0; const get = () => { let v = 0, n = 0, c; do { c = s.charCodeAt(i++) - 63; v |= (c & 31) << n; n += 5; } while (c >= 32); return v & 1 ? ~(v >> 1) : v >> 1; }; while (i < s.length) { a += get(); b += get(); o.push([a / 1e5, b / 1e5]); } return o; };
  // leaves out what is nearer than eight metres to the line: every bend stays
  function thin(c, off = 8e-5) {
    if (c.length < 3) return c; const q = Math.cos(c[0][0] * Math.PI / 180), keep = new Uint8Array(c.length), todo = [[0, c.length - 1]]; keep[0] = keep[c.length - 1] = 1;
    while (todo.length) { const [a, b] = todo.pop(), x1 = c[a][1] * q, y1 = c[a][0], dx = c[b][1] * q - x1, dy = c[b][0] - y1, l = dx * dx + dy * dy; let m = off, j = -1; for (let i = a + 1; i < b; i++) { const x = c[i][1] * q - x1, y = c[i][0] - y1, t = l ? Math.max(0, Math.min(1, (x * dx + y * dy) / l)) : 0, d = Math.hypot(x - t * dx, y - t * dy); if (d > m) { m = d; j = i; } } if (j > 0) { keep[j] = 1; todo.push([a, j], [j, b]); } }
    return c.filter((_, i) => keep[i]);
  }

  let kept = null, last = 0, line = Promise.resolve(), stop = 0; const mem = new Map();
  const store = () => { if (!kept) { try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { kept = {}; } ["mero.ways", "mero.film.roads"].forEach(k => localStorage.removeItem(k)); } return kept; };
  function save() {
    const S = store(), size = e => 60 + (e[1].g || "").length * 1.1; let all = Object.entries(S), n = all.reduce((s, e) => s + size(e), 0);
    if (n > ROOM) { all.sort((a, b) => a[1].t - b[1].t); while (n > ROOM * .8 && all.length) { const e = all.shift(); n -= size(e); delete S[e[0]]; } } try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { try { localStorage.removeItem(KEY); } catch {} }
  }
  // on foot only where the stretches before and after are slow as well: a bus that waits is not a walk
  function modes(p, by) { const slow = p.slice(1).map((r, i) => km(p[i], r) / hours(p[i], r) < 7); return slow.map((s, i) => by || (s && slow[i - 1] !== false && slow[i + 1] !== false ? "foot" : "car")); }
  const id = (a, b, m) => m[0] + enc([[a.latitude, a.longitude], [b.latitude, b.longitude]]);
  // 0 = the straight line stands
  function plain(a, b) { const d = km(a, b); return d < .05 || d / hours(a, b) > 160; }
  function got(k) { const e = store()[k]; if (!e) return e; if (!e.g) return 0; let v = mem.get(k); if (!v) { mem.set(k, v = { g: dec(e.g), n: e.n || [], km: e.km }); if (mem.size > 1500) mem.delete(mem.keys().next().value); } return v; }

  async function fetchLegs(q, m) {
    const w = 1100 - (Date.now() - last); if (w > 0) await new Promise(r => setTimeout(r, w)); last = Date.now();
    const c = new AbortController(), k = setTimeout(() => c.abort(), 15000); let r, d; try { r = await fetch(HOST + BY[m] + q.map(r => r.longitude.toFixed(5) + "," + r.latitude.toFixed(5)).join(";") + "?overview=false&steps=true&geometries=geojson&continue_straight=false", { signal: c.signal }); if (r.status === 429 || r.status >= 500) throw new Error("busy"); d = await r.json(); } finally { clearTimeout(k); }
    const R = d.routes?.[0], far = (d.waypoints || []).map(w => w.distance ?? 0); if (!R) { if (d.code === "NoRoute" || d.code === "NoSegment") return q.slice(1).map(() => 0); throw new Error(d.code || "none"); }
    return R.legs.map((l, j) => {
      const a = q[j], b = q[j + 1], s = km(a, b), L = l.distance / 1000; if (!(far[j] < 600 && far[j + 1] < 600) || L > (s < 1 ? s * 3 + .25 : s * 4 + 1) || L / hours(a, b) > FAST[m] && L > s * 1.6 + .2) return 0;
      const g = [], n = []; let at = 0; l.steps.forEach(x => { const c = (x.geometry?.coordinates || []).map(([lo, la]) => [la, lo]); g.push(...(g.length ? c.slice(1) : c)); if (x.distance > 1500 && (x.name || x.ref)) n.push([+(at / (l.distance || 1)).toFixed(3), +((at + x.distance) / (l.distance || 1)).toFixed(3), x.name || "", x.ref || ""]); at += x.distance; }); if (g.length < 2) return 0;
      // a point beside the road lies on it; one that is really away from it (a house up the hill) keeps its own short line
      const own = (r, f) => f > Math.max(120, Math.min(300, r.accuracyM || 0)); if (own(a, far[j])) g.unshift([a.latitude, a.longitude]); if (own(b, far[j + 1])) g.push([b.latitude, b.longitude]); return { g: thin(g), n, km: +L.toFixed(2) };
    });
  }
  /* points in order → for every stretch {g: [[lat, lon]…], n: [[from, to, name, number]…], km} or 0. came(i, legs) is told of every piece as it is known; true when the whole way is known */
  async function legs(p, { by = "", came = () => {}, alive = () => true, most = 30 } = {}) {
    const M = modes(p, by), K = M.map((m, i) => plain(p[i], p[i + 1]) ? "" : id(p[i], p[i + 1], m)), know = i => !K[i] ? 0 : got(K[i]); let i = 0, from = -1, all = true; const ready = []; const tell = e => { if (from >= 0) came(from, ready.splice(0)); from = -1; };
    for (i = 0; i < K.length; i++) { const v = know(i); if (v === undefined) { tell(); continue; } if (from < 0) from = i; ready.push(v); } tell();
    for (i = 0; i < K.length; i++) {
      if (know(i) !== undefined) continue; let e = i; while (e < K.length && e - i < 24 && know(e) === undefined && M[e] === M[i]) e++;
      if (!alive()) return false; if (navigator.onLine === false || most-- <= 0 || Date.now() < stop) return false;
      const a = i, run = line.then(() => alive() ? fetchLegs(p.slice(a, e + 1), M[a]) : null); line = run.catch(() => {}); let L; try { L = await run; } catch { stop = Date.now() + 3e4; return false; } if (!L) return false;
      L.forEach((l, j) => { store()[K[a + j]] = l ? { t: Date.now(), g: enc(l.g), km: l.km, ...(l.n.length ? { n: l.n } : {}) } : { t: Date.now() }; mem.delete(K[a + j]); }); save(); came(a, L); i = e - 1;
    } return all;
  }
  const slim = l => l.reduce((o, r) => (!o.length || km(o[o.length - 1], r) > .05) && (r.accuracyM ?? 0) <= 500 ? [...o, r] : o, []);
  function known(p, by) { const M = modes(p, by), o = []; for (let i = 0; i < M.length; i++) { const a = p[i], b = p[i + 1], v = plain(a, b) ? 0 : got(id(a, b, M[i])); if (v === undefined) return null; if (v) v.g.forEach(c => { const l = o.at(-1); if (!l || l[0] !== c[0] || l[1] !== c[1]) o.push(c); }); else { if (!o.length) o.push([a.latitude, a.longitude]); o.push([b.latitude, b.longitude]); } } return o; }
  const asked = new Map();
  /* the whole way as one line, if it is known; else null, and `came` is called once it is */
  function path(pts, came, by = "") {
    const p = slim(pts); if (p.length < 2) return null; const c = known(p, by); if (c || !came) return c; const k = by + p.length + ":" + p[0].timestamp + ":" + p.at(-1).timestamp; if (asked.has(k)) { asked.set(k, came); return null; }
    asked.set(k, came); legs(p, { by }).then(ok => { const f = asked.get(k); asked.delete(k); if (ok) f(); }); return null;
  }
  async function whole(pts, by = "") { const p = slim(pts); if (p.length < 2) return null; await legs(p, { by }); return known(p, by); }
  addEventListener("online", () => { stop = 0; });
  window.MeroWay = { legs, path, whole, slim, modes, enc, dec, thin, km };
})();
