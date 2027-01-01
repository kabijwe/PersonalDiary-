/* Mero Diary · the road of the film: the way bends along the real road (FOSSGIS routing, OpenStreetMap data) where the internet can tell it, in a soft curve
   where not; green boards, as they stand beside Nepal's roads, fall from above and are planted where one passes; the name of the highway one drives on. */
(() => {
  "use strict";
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), F = (w, z) => `${w} ${z}px Mukta,"Noto Sans Devanagari",sans-serif`, GREEN = "#00693e";
  /* ── the way between two records ── */
  // a soft curve through the points (Catmull–Rom, drawn in so that it never swings far out)
  function curve(P, i) {
    const a = P[i], b = P[i + 1], z = P[i - 1] || a, c = P[i + 2] || b, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, t = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1, k = Math.min(l, L * 1.3) * .42; return [x / l * k, y / l * k]; }, u = t(z, b), v = t(a, c), o = [];
    for (let s = 0; s <= 12; s++) { const k = s / 12, k2 = k * k, k3 = k2 * k, A = 2 * k3 - 3 * k2 + 1, B = k3 - 2 * k2 + k, C = -2 * k3 + 3 * k2, D = k3 - k2; o.push([A * a[0] + B * u[0] + C * b[0] + D * v[0], A * a[1] + B * u[1] + C * b[1] + D * v[1]]); } return o;
  }
  const leg = (pts, road) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { p: pts, c, road: road || null }; };
  function at(l, k) { const all = l.c.at(-1), d = all * k; if (!all) return l.p[0]; let a = 0, b = l.c.length - 1; while (b - a > 1) { const m = (a + b) >> 1; l.c[m] <= d ? a = m : b = m; } const s = (d - l.c[a]) / Math.max(1e-9, l.c[b] - l.c[a]); return [l.p[a][0] + (l.p[b][0] - l.p[a][0]) * s, l.p[a][1] + (l.p[b][1] - l.p[a][1]) * s]; }
  function thin(c, most) { if (c.length <= most) return c; const keep = new Set([0, c.length - 1]), far = (a, b) => { let m = 0, j = -1; const [x1, y1] = c[a], [x2, y2] = c[b], l = Math.hypot(x2 - x1, y2 - y1) || 1e-9; for (let i = a + 1; i < b; i++) { const d = Math.abs((x2 - x1) * (y1 - c[i][1]) - (x1 - c[i][0]) * (y2 - y1)) / l; if (d > m) { m = d; j = i; } } return [m, j, a, b]; }; let L = [far(0, c.length - 1)]; while (keep.size < most && L.length) { L.sort((a, b) => b[0] - a[0]); const [m, j, a, b] = L.shift(); if (j < 0 || m < 1e-6) break; keep.add(j); L.push(far(a, j), far(j, b)); } return [...keep].sort((a, b) => a - b).map(i => c[i]); }

  /* ── the names of the roads ── */
  /* the national highways by the numbers of the Department of Roads (NH 01–80): number | name | name | how it is found in the map. A name is trusted
     before a number: the old numbers, still on many maps (NH04 for Prithvi), mean other roads today. Roads of other numbers have no name of their own */
  const HW = `1|महेन्द्र राजमार्ग|Mahendra Highway|mahendra (highway|raj|marg)|east.?west|महेन्द्र राज|पूर्व.?पश्चिम
2|मेची राजमार्ग|Mechi Highway|mechi|मेची
3|पुष्पलाल राजमार्ग|Pushpalal Highway|pushpa ?lal|mid.?hill|पुष्पलाल|मध्य.?पहाडी
5|हुलाकी राजमार्ग|Hulaki Highway|hulaki|postal (road|highway)|हुलाकी
6|तमोर करिडोर|Tamor Corridor|tam[ao]r|तमोर
8|कोशी राजमार्ग|Koshi Highway|koshi (highway|raj)|कोशी राज
9|मदन भण्डारी राजमार्ग|Madan Bhandari Highway|madan bhandari|मदन भण्डारी
12|सुनकोशी करिडोर|Sunkoshi Corridor|sun ?koshi|सुनकोशी
13|बी.पी. राजमार्ग|BP Highway|\\bb\\.?\\s?p\\.?\\b.*(highway|raj|koirala|marg)|बी\\.?\\s?पी
16|सगरमाथा राजमार्ग|Sagarmatha Highway|sagarmatha|सगरमाथा
17|पृथ्वी राजमार्ग|Prithvi Highway|prit?h[vw]i|पृथ्वी
18|पासाङ ल्हामु राजमार्ग|Pasang Lhamu Highway|pas+ang|पासाङ
20|सिद्धिचरण राजमार्ग|Siddhicharan Highway|siddhi ?charan|सिद्धिचरण
25|भानुभक्त आचार्य राजमार्ग|Bhanubhakta Highway|bhanu ?bhakta|भानुभक्त
28|तामाकोशी करिडोर|Tamakoshi Corridor|tama ?koshi|तामाकोशी
33|काठमाडौँ–तराई द्रुतमार्ग|Kathmandu–Terai Expressway|fast ?track|expressway|द्रुतमार्ग
34|अरनिको राजमार्ग|Araniko Highway|arani?ko|अरनिको
36|वीरेन्द्र राजमार्ग|Birendra Highway|birendra|[वब]ीरेन्द्र
37|कान्ति राजपथ|Kanti Rajpath|kanti (highway|raj|lok)|कान्ति (राज|लोक)
38|बाहिरी चक्रपथ|Outer Ring Road|outer ring|बाहिरी चक्रपथ
39|चक्रपथ|Ring Road|ring ?road|चक्रपथ
41|त्रिभुवन राजपथ|Tribhuvan Rajpath|tribhu[vw]an|त्रिभुवन
42|त्रिशूली करिडोर|Trishuli Corridor|trish?uli|त्रिश[ुू]ली
43|कालु पाण्डे राजमार्ग|Kalu Pande Highway|kalu pande|कालु पाण्डे
44|मदन आश्रित राजमार्ग|Madan Ashrit Highway|madan a+shrit|मदन आश्रित
47|सिद्धार्थ राजमार्ग|Siddhartha Highway|sidd?h?arth|सिद्धार्थ
48|कालीगण्डकी करिडोर|Kaligandaki Corridor|kali ?gandaki|कालीगण्डकी
49|बडिगाड करिडोर|Badigad Corridor|badigad|बडिगाड
52|लुम्बिनी राजमार्ग|Lumbini Highway|lumbini|लुम्बिनी
53|स्वर्गद्वारी राजमार्ग|Swargadwari Highway|swarga?d[vw]ari|स्वर्गद्वारी
54|सहिद राजमार्ग|Sahid Highway|sh?ah?id (highway|raj|marg)|[सश]हिद (राज|मार्ग)
55|राप्ती राजमार्ग|Rapti Highway|rapti|राप्ती
56|रारा राजमार्ग|Rara Highway|rara|रारा
57|भेरी करिडोर|Bheri Corridor|bheri|भेरी
58|कर्णाली राजमार्ग|Karnali Highway|karnali|कर्णाली
60|पञ्चकोशी राजमार्ग|Panchakoshi Highway|panch?a? ?koshi|पञ्चकोशी
62|दक्षिण सेती राजमार्ग|South Seti Highway|(south|dakshin) seti|दक्षिण सेती
64|जयपृथ्वी बहादुर सिंह राजमार्ग|Jaya Prithvi Bahadur Singh Highway|jaya? ?prit?h[vw]i|जय.?पृथ्वी
65|सेती करिडोर|Seti Corridor|seti|सेती
66|महाकाली राजमार्ग|Mahakali Highway|maha ?kali|महाकाली
67|महाकाली करिडोर|Mahakali Corridor|maha ?kali corr?idor|महाकाली (कोरिडोर|करिडोर)
68|भीमकाली राजमार्ग|Bhimkali Highway|bhim ?kali|भीमकाली`.split("\n").map(l => { const [no, n, e, ...x] = l.split("|"); return { no: +no, n, e, x: new RegExp(x.join("|"), "i") }; }), BY = new Map(HW.map(h => [h.no, h]));
  // the first numbering (H01 …), where the map still has it
  const OLD = { 1: 1, 2: 41, 3: 34, 4: 17, 6: 13, 7: 2, 8: 8, 9: 16, 10: 47, 11: 55, 13: 58, 14: 66 }, FIRST = [67, 64, 62];      // those whose name holds another's are asked first
  const known = n => { if (!n) return null; for (const k of FIRST) if (BY.get(k).x.test(n)) return BY.get(k); return HW.find(h => h.x.test(n)) || null; };
  // only main roads get a board: those with a number, or called highway in one language or the other
  function road(name, ref) {
    const n = String(name || "").split(";")[0].trim(), big = /high ?way|raj ?marg|raj ?path|corr?idor|lok ?marg|ring ?road|express|fast ?track|राजमार्ग|राजपथ|लोकमार्ग|कोरिडोर|करिडोर|चक्रपथ|द्रुतमार्ग/i.test(n), q = /\b(N?H)\s?-?0*(\d{1,2})\b/i.exec(ref || ""); if (!big && !q) return null;
    const h = (big && known(n)) || (q ? /^n/i.test(q[1]) ? BY.get(+q[2]) : BY.get(OLD[+q[2]]) : null), no = h ? h.no : q && /^n/i.test(q[1]) ? +q[2] : 0;
    let t = h ? T(h.n, h.e) : big ? en() ? n : n.replace(/\b(High ?way|Raj ?marg)\b/gi, "राजमार्ग").replace(/\bCorr?idor\b/gi, "करिडोर") : T("राष्ट्रिय राजमार्ग", "National Highway");
    return { n: t, e: h ? T(h.e, h.n) : "", no: no ? T("रा.मा. ", "NH ") + np(String(no).padStart(2, "0")) : "", id: no || n };
  }
  // where the big roads meet, beside the towns the app knows
  const STOPS = `अत्तरिया|Attariya|28.808|80.558
मुग्लिङ|Mugling|27.857|84.558
नौबिसे|Naubise|27.735|85.118
कोहलपुर|Kohalpur|28.199|81.691
हेटौंडा|Hetauda|27.4287|85.0322
दमौली|Damauli|27.977|84.272
तानसेन|Tansen|27.867|83.547
घोराही|Ghorahi|28.041|82.486
तुलसीपुर|Tulsipur|28.131|82.297
इटहरी|Itahari|26.6646|87.2718
बिर्तामोड|Birtamod|26.646|87.99
लहान|Lahan|26.7196|86.4826
भैरहवा|Bhairahawa|27.5055|83.4503
दिपायल|Dipayal|29.266|80.94
बाग्लुङ|Baglung|28.271|83.589
बेनी|Beni|28.345|83.566
गोरखा|Gorkha|28|84.633
बनेपा|Banepa|27.6298|85.5214
चरिकोट|Charikot|27.668|86.03`.split("\n").map(l => { const [n, e, a, o] = l.split("|"); return { n, e, latitude: +a, longitude: +o }; });
  // the map often has a town in one script only: how the board writes it in the other
  const SPELT = "अमरगढी Amargadhi,बुडर Budar,लम्की Lamki,चिसापानी Chisapani,टीकापुर Tikapur,सुख्खड Sukhad,गोदावरी Godawari,जोगबुढा Jogbudha,पाटन Patan,बैतडी Baitadi,गोकुलेश्वर Gokuleshwar,दार्चुला Darchula,सिलगढी Silgadhi,मङ्गलसेन Mangalsen,साँफेबगर Sanfebagar,मार्तडी Martadi,चैनपुर Chainpur,गुलरिया Gulariya,कलङ्की Kalanki,थानकोट Thankot,मलेखु Malekhu,गजुरी Gajuri,डुम्रे Dumre,बन्दीपुर Bandipur,लेखनाथ Lekhnath,स्याङ्जा Syangja,पाल्पा Palpa,कपिलवस्तु Kapilvastu,लमही Lamahi,चनौटा Chanauta,बर्दघाट Bardaghat,कावासोती Kawasoti,सिमरा Simara,पथलैया Pathlaiya,निजगढ Nijgadh,बर्दिबास Bardibas,मिर्चैया Mirchaiya,राजविराज Rajbiraj,दमक Damak,काँकडभिट्टा Kakarbhitta,पनौती Panauti,कीर्तिपुर Kirtipur,थिमी Thimi,दोलखा Dolakha,जिरी Jiri,धुन्चे Dhunche,त्रिशूली Trishuli,विदुर Bidur,चौतारा Chautara,मेलम्ची Melamchi".split(",").map(x => x.split(" "));
  const KEY = "mero.film.roads"; let kept = null, last = 0; const store = () => { if (!kept) try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { kept = {}; } return kept; };
  /* pts: records in order → for every stretch [[lat, lon]…] with the roads on it, told piece by piece as they come. Kept on the phone; at most one question a second */
  async function ways(pts, km, came, alive) {
    if (pts.length < 2 || pts.length > 420) return; const hours = (a, b) => Math.max(.02, (b.timestamp - a.timestamp) / 36e5), sp = pts.slice(1).map((r, i) => km(pts[i], r) / hours(pts[i], r)).sort((a, b) => a - b), foot = sp[Math.floor(sp.length * .8)] < 7, base = foot ? "https://routing.openstreetmap.de/routed-foot/route/v1/foot/" : "https://routing.openstreetmap.de/routed-car/route/v1/driving/", S = store();
    for (let i = 0; i < pts.length - 1; i += 20) {
      const q = pts.slice(i, i + 21), id = (foot ? "f" : "c") + q.length + ":" + q[0].timestamp + ":" + q.at(-1).timestamp; let L = S[id]?.l; if (!alive()) return;
      if (!L) {
        if (navigator.onLine === false) continue; const w = 1100 - (Date.now() - last); if (w > 0) await new Promise(r => setTimeout(r, w)); if (!alive()) return; last = Date.now();
        try {
          const c = new AbortController(), k = setTimeout(() => c.abort(), 15000), r = await fetch(base + q.map(r => r.longitude.toFixed(5) + "," + r.latitude.toFixed(5)).join(";") + "?overview=false&steps=true&geometries=geojson", { signal: c.signal }); clearTimeout(k); if (r.status === 429 || r.status >= 500) return; const d = await r.json(), R = d.routes?.[0]; if (!r.ok && !R) { S[id] = { t: Date.now(), l: [] }; continue; } const near = (d.waypoints || []).map(w => w.distance < 600);
          L = R.legs.map((l, j) => { const straight = km(q[j], q[j + 1]); if (!near[j] || !near[j + 1] || l.distance / 1000 > straight * 3 + 2 || straight < .15) return 0; const g = [], n = []; let m = 0; l.steps.forEach(s => { const c = (s.geometry?.coordinates || []).map(([lo, la]) => [+la.toFixed(4), +lo.toFixed(4)]); g.push(...(g.length ? c.slice(1) : c)); const x = road(s.name, s.ref); if (x && s.distance > 1500) n.push([+(m / (l.distance || 1)).toFixed(3), +((m + s.distance) / (l.distance || 1)).toFixed(3), s.name || "", s.ref || ""]); m += s.distance; }); return g.length > 1 ? { g: thin(g, 60), n } : 0; });
          S[id] = { t: Date.now(), l: L }; const old = Object.entries(S).sort((a, b) => b[1].t - a[1].t).slice(40); old.forEach(x => delete S[x[0]]); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { kept = {}; }
        } catch { return; }
      }
      came(i, L);
    }
  }

  /* ── what stands beside and over the road. Nepal's main-road signs: green plate, white letters and a white line inside its edge, the name in Nepali with
     English under it, grey steel posts. age = seconds since one came to its place ── */
  const ease = k => k * k, out = k => 1 - (1 - k) ** 3, one = k => Math.max(0, Math.min(1, k)), box_ = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  function plate(g, x, y, w, h, s) { g.save(); g.shadowColor = "#0007"; g.shadowBlur = 9 * s; g.shadowOffsetY = 2.5 * s; g.fillStyle = GREEN; box_(g, x, y, w, h, 5 * s); g.fill(); g.restore(); g.strokeStyle = "#fff"; g.lineWidth = 1.5 * s; box_(g, x + 2.8 * s, y + 2.8 * s, w - 5.6 * s, h - 5.6 * s, 3.4 * s); g.stroke(); }
  function post(g, x, y0, y1, w) { const q = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); q.addColorStop(0, "#8d959c"); q.addColorStop(.4, "#eef1f3"); q.addColorStop(1, "#79828a"); g.fillStyle = q; g.fillRect(x - w / 2, y0, w, y1 - y0); }
  function streak(g, x, y, s, fall, land) {
    if (fall < 1 || land < .5) { const k = fall < 1 ? .6 * fall : .6 * (1 - land / .5), q = g.createLinearGradient(0, 0, 0, y); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(1, `rgba(255,255,255,${k})`); g.fillStyle = q; g.beginPath(); g.moveTo(x - s, 0); g.lineTo(x + s, 0); g.lineTo(x + 7 * s, y); g.lineTo(x - 7 * s, y); g.fill(); }
    if (land > 0 && land < .9) { const k = land / .9; g.strokeStyle = `rgba(255,255,255,${.85 * (1 - k)})`; g.lineWidth = 2.5 * s * (1 - k) + .5; g.beginPath(); g.ellipse(x, y, (8 + 46 * out(k)) * s, (3 + 17 * out(k)) * s, 0, 0, 7); g.stroke(); }
  }
  // the board at the roadside. It falls with a streak of light, sinks a little into the ground, and stands
  function board(g, x, y, s, o) {      // o = { name, en, sub, far, icon, age, leave (0–1), W, H }
    const fall = Math.min(1, o.age / .55), up = (1 - ease(fall)) * Math.max(200, y + 120), land = Math.max(0, o.age - .55), hit = Math.exp(-land * 5.5) * Math.cos(land * 24), sq = 1 - (land > 0 ? .1 * hit : 0), a = 1 - (o.leave || 0); if (a <= 0) return;
    g.save(); g.globalAlpha = a; g.font = F(700, 17 * s); const tw = g.measureText(o.name).width; g.font = F(600, 11 * s); const e = o.en && o.en !== o.name ? o.en : "", ew = e ? g.measureText(e).width : 0; g.font = F(700, 13.5 * s); const fw = o.far ? g.measureText(o.far).width + 15 * s : 0, ic = o.icon ? 25 * s : 0, tx = Math.max(tw, ew, 40 * s), w = tx + ic + fw + 24 * s, h = (e ? 45 : 33) * s, pole = 36 * s, cx = Math.max(w / 2 + 6, Math.min(o.W - w / 2 - 6, x));
    streak(g, x, y, s, fall, land); g.fillStyle = `rgba(0,0,0,${.3 * fall})`; g.beginPath(); g.ellipse(x, y, 13 * s * fall, 3.5 * s * fall, 0, 0, 7); g.fill();
    g.translate(0, y - up); g.scale(1, sq); const top = -pole - h; if (w > 96 * s && Math.abs(cx - x) < 4) { post(g, x - 9 * s, top + h - 2 * s, 0, 3 * s); post(g, x + 9 * s, top + h - 2 * s, 0, 3 * s); } else post(g, x, top + h - 2 * s, 0, 3.4 * s);
    plate(g, cx - w / 2, top, w, h, s); const L = cx - w / 2 + 12 * s; if (o.icon) { g.save(); g.translate(L - 2 * s, top + h / 2 - 11 * s); g.scale(22 * s / 24, 22 * s / 24); g.strokeStyle = "#fff"; g.lineWidth = 1.9; g.lineCap = g.lineJoin = "round"; g.stroke(new Path2D(o.icon)); g.restore(); }
    g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = F(700, 17 * s); g.fillText(o.name, L + ic, top + (e ? 21.5 : 22.5) * s); if (e) { g.font = F(600, 11 * s); g.fillText(e, L + ic, top + 36.5 * s); }
    if (o.far) { const X = L + ic + tx + 8 * s; g.fillRect(X - 1 * s, top + 8 * s, 1 * s, h - 16 * s); g.font = F(700, 13.5 * s); g.fillText(o.far, X + 6 * s, top + h / 2 + 5 * s); } g.restore();
  }
  // the arch over the road where one enters a town: what it is called, how far one has come, how far the next ones are
  function arch(g, x, y, s, o) {      // o = { name, en, rows: [[words, distance]…], age, leave, W, H }
    const a = 1 - (o.leave || 0); if (a <= 0) return; const rows = o.rows || [], meas = (f, t) => (g.font = f, g.measureText(t).width), want = () => Math.max(meas(F(700, 18 * s), o.name) + (o.en ? meas(F(600, 11.5 * s), o.en) + 9 * s : 0), ...rows.map(r => meas(F(600, 13 * s), r[0]) + meas(F(700, 13.5 * s), r[1]) + 26 * s), 92 * s) + 26 * s; let w = want(); if (w + 26 * s > o.W - 10) { s *= (o.W - 10) / (w + 26 * s); w = want(); }
    const h = (31 + rows.length * 19 + (rows.length ? 5 : 0)) * s, leg = 34 * s, span = w + 20 * s, cx = Math.max(span / 2 + 5, Math.min(o.W - span / 2 - 5, x)), rise = out(one(o.age / .38)), drop = one((o.age - .22) / .5), land = Math.max(0, o.age - .72), bob = land > 0 ? Math.exp(-land * 6) * Math.cos(land * 26) * 5 * s : 0, hi = h + leg + 9 * s, by = y - (1 - ease(drop)) * Math.max(160, y) + bob;
    g.save(); g.globalAlpha = a * one(o.age / .12); for (const q of [-1, 1]) { const X = cx + q * span / 2; g.fillStyle = `rgba(0,0,0,${.32 * rise})`; g.beginPath(); g.ellipse(X, y, 8 * s, 3 * s, 0, 0, 7); g.fill(); g.fillStyle = "#6f777e"; g.fillRect(X - 5 * s, y - 4 * s, 10 * s, 4 * s); post(g, X, y - hi * rise, y - 3 * s, 5 * s); }
    if (drop > 0) {
      const top = by - leg - h, bar = top + 6 * s; g.strokeStyle = "#dfe3e6"; g.lineWidth = 2 * s; g.lineCap = "round"; g.beginPath(); for (const d of [0, 9 * s]) { g.moveTo(cx - span / 2, bar - 9 * s + d); g.lineTo(cx + span / 2, bar - 9 * s + d); } g.stroke(); g.lineWidth = 1.1 * s; g.beginPath(); const n = Math.max(6, Math.round(span / (13 * s))); for (let i = 0; i <= n; i++) { const X = cx - span / 2 + span * i / n; g[i ? "lineTo" : "moveTo"](X, bar - (i % 2 ? 9 * s : 0)); } g.stroke();
      plate(g, cx - w / 2, top, w, h, s); g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; g.textAlign = "left"; const L = cx - w / 2 + 13 * s, R = cx + w / 2 - 13 * s, nw = meas(F(700, 18 * s), o.name); g.fillText(o.name, L, top + 22.5 * s); if (o.en) { g.font = F(600, 11.5 * s); g.fillText(o.en, L + nw + 9 * s, top + 22 * s); }
      if (rows.length) g.fillRect(cx - w / 2 + 3 * s, top + 30 * s, w - 6 * s, 1.2 * s); rows.forEach((r, i) => { const yy = top + (47 + i * 19) * s; g.font = F(600, 13 * s); g.textAlign = "left"; g.fillText(r[0], L, yy); g.font = F(700, 13.5 * s); g.textAlign = "right"; g.fillText(r[1], R, yy); });
    }
    if (land > 0 && land < .7) { const k = land / .7; g.strokeStyle = `rgba(255,255,255,${.7 * (1 - k)})`; g.lineWidth = 2 * s; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(cx + q * span / 2, y, (6 + 22 * out(k)) * s, (2 + 8 * out(k)) * s, 0, 0, 7); g.stroke(); } } g.restore();
  }
  // the kilometre stone: white, round on top, a green head; k = how far it has come out of the ground
  function stone(g, x, y, s, n, k) {
    k = out(one(k)); if (k <= 0) return; const w = Math.max(17, 9 + n.length * 6.6) * s, h = 23 * s * k; g.save(); g.fillStyle = "#0005"; g.beginPath(); g.ellipse(x + 2 * s, y, w * .62, 3 * s, 0, 0, 7); g.fill(); g.beginPath(); g.rect(x - w, y - 40 * s, w * 2, 40 * s); g.clip(); const t = y - h, r = Math.min(w / 2, 8.5 * s);
    g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, t + r); g.quadraticCurveTo(x - w / 2, t, x - w / 2 + r, t); g.lineTo(x + w / 2 - r, t); g.quadraticCurveTo(x + w / 2, t, x + w / 2, t + r); g.lineTo(x + w / 2, y); g.closePath(); g.fillStyle = "#fbfbf8"; g.fill(); g.save(); g.clip(); g.fillStyle = GREEN; g.fillRect(x - w, t, w * 2, 7 * s); g.fillStyle = "#0000001c"; g.fillRect(x + w / 2 - 3 * s, t, 3 * s, 40 * s); g.restore(); g.strokeStyle = "#1a1d20b0"; g.lineWidth = .9 * s; g.stroke();
    g.fillStyle = "#15181b"; g.font = F(700, 11 * s); g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(n, x, t + 18 * s); g.restore();
  }
  // the hanging sign at the top: the highway one is on, and the next town with the distance still to go
  function gantry(g, x, y, s, r, k, next) {
    if (!r || k <= 0) return; g.save(); g.globalAlpha = Math.min(1, k); g.translate(0, -(1 - out(Math.min(1, k))) * 30 * s); const M = (f, t) => (g.font = f, g.measureText(t).width), a = M(F(700, 14.5 * s), r.n), b = r.no ? M(F(700, 12 * s), r.no) + 13 * s : 0, c = next ? M(F(600, 12.5 * s), next[0]) + M(F(700, 13 * s), next[1]) + 34 * s : 0, w = Math.max(a + b + (b ? 8 * s : 0), c) + 24 * s, h = (next ? 51 : 31) * s, x0 = x - w;
    for (const q of [.2, .8]) post(g, x0 + w * q, y - 30 * s, y + 3 * s, 3 * s); plate(g, x0, y, w, h, s); g.textBaseline = "middle"; g.textAlign = "left"; let L = x0 + 12 * s; if (b) { g.fillStyle = "#fff"; box_(g, L - 2 * s, y + 7.5 * s, b, 17 * s, 3 * s); g.fill(); g.fillStyle = GREEN; g.font = F(700, 12 * s); g.fillText(r.no, L + 4.5 * s, y + 16.8 * s); L += b + 6 * s; }
    g.fillStyle = "#fff"; g.font = F(700, 14.5 * s); g.fillText(r.n, L, y + 16.5 * s);
    if (next) { const Y = y + 37.5 * s, A = x0 + 15 * s; g.globalAlpha *= .5; g.fillRect(x0 + 3 * s, y + 27.5 * s, w - 6 * s, 1 * s); g.globalAlpha *= 2; g.strokeStyle = "#fff"; g.lineWidth = 2 * s; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(A, Y + 5 * s); g.lineTo(A, Y - 5 * s); g.moveTo(A - 4 * s, Y - 1 * s); g.lineTo(A, Y - 5 * s); g.lineTo(A + 4 * s, Y - 1 * s); g.stroke(); g.font = F(600, 12.5 * s); g.fillText(next[0], A + 11 * s, Y); g.font = F(700, 13 * s); g.textAlign = "right"; g.fillText(next[1], x0 + w - 12 * s, Y); }
    g.restore();
  }
  // oneself on the way: a painted truck of the Nepali road, or a walker; side = −1 to the left, 1 to the right
  function traveller(g, x, y, s, side, foot, t) {
    g.save(); g.translate(x, y); g.fillStyle = "#0005"; g.beginPath(); g.ellipse(0, 1 * s, (foot ? 7 : 17) * s, 3 * s, 0, 0, 7); g.fill(); g.scale(side, 1); const b = Math.sin(t * 11) * .5 * s; g.lineJoin = g.lineCap = "round";
    if (foot) { const q = Math.sin(t * 7) * 4.5 * s; g.strokeStyle = "#fff"; const body = () => { g.beginPath(); g.moveTo(-q, 0); g.lineTo(0, -8 * s); g.lineTo(q, 0); g.moveTo(0, -8 * s); g.lineTo(.5 * s, -16 * s); g.moveTo(.5 * s, -14.5 * s); g.lineTo(q * .8 + 2 * s, -9.5 * s); g.stroke(); }; g.lineWidth = 6 * s; body(); g.strokeStyle = "#b3202a"; g.lineWidth = 3 * s; body(); g.fillStyle = "#fff"; g.beginPath(); g.arc(1 * s, -20 * s, 4.4 * s, 0, 7); g.fill(); g.fillStyle = "#b3202a"; g.beginPath(); g.arc(1 * s, -20 * s, 3 * s, 0, 7); g.fill(); return g.restore(); }
    const R = (c, x, y, w, h, r = 0) => { g.fillStyle = c; box_(g, x * s, y * s + b, w * s, h * s, r * s); g.fill(); }; g.strokeStyle = "#fff"; g.lineWidth = 3 * s; box_(g, -17 * s, -20 * s + b, 34 * s, 17 * s, 2.5 * s); g.stroke();
    R("#1a4f8b", -17, -18, 22, 14, 1.5); R("#c8202f", -17, -18, 22, 3); R("#f2f2ee", -17, -15, 22, 1.2); R("#2c8a4a", -17, -6.5, 22, 2.5); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "#f2f2ee" : "#f08a24"; g.beginPath(); const X = (-14.3 + i * 5.5) * s, Y = -10.3 * s + b; g.moveTo(X, Y - 2.6 * s); g.lineTo(X + 2.4 * s, Y); g.lineTo(X, Y + 2.6 * s); g.lineTo(X - 2.4 * s, Y); g.fill(); }
    R("#c8202f", 5.5, -20, 11.5, 16, 2); R("#f08a24", 4.5, -20.5, 13.5, 2.6, 1.2); R("#cfe6f2", 9.5, -16, 6, 5.5, 1); R("#f2f2ee", 5.5, -8.2, 11.5, 1.2); for (const X of [-11, -5.5, 11]) { g.fillStyle = "#17191b"; g.beginPath(); g.arc(X * s, -2.6 * s, 3.4 * s, 0, 7); g.fill(); g.fillStyle = "#cfd4d8"; g.beginPath(); g.arc(X * s, -2.6 * s, 1.4 * s, 0, 7); g.fill(); } g.restore();
  }
  window.MeroFilmRoad = { curve, leg, at, ways, road, board, arch, stone, gantry, traveller, known, STOPS, SPELT, HW, GREEN };
})();
