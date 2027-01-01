/* Mero Diary · the road of the film: the way bends along the real road (FOSSGIS routing, OpenStreetMap data) where the internet can tell it, in a soft curve
   where not; what stands beside Nepal's roads (names, arrows at the crossing, kilometre stones) and one strip with the whole way. */
(() => {
  "use strict";
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), F = (w, z) => `${w} ${z}px Mukta,"Noto Sans Devanagari",sans-serif`, WHITE = "#fff", INK = "#14171a";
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

  /* ── what the film shows of the way, each to be turned on or off by itself: names, a post with arrows, kilometre stones, and one strip with the whole way.
     Nothing drives along it: a dot in the colour of the theme is oneself. k = how far a thing has come out (0–1), a = how visible it is ── */
  const out = k => 1 - (1 - k) ** 3, one = k => Math.max(0, Math.min(1, k)), rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }, wide = (g, f, t) => (g.font = f, g.measureText(t).width);
  const spring = k => { k = one(k); return k === 1 ? 1 : 1 - Math.exp(-5.5 * k) * Math.cos(9 * k); };
  function put(g, t, x, y, f, c, al = "left") { g.font = f; g.textAlign = al; g.textBaseline = "alphabetic"; g.fillStyle = c; g.fillText(t, x, y); }
  function halo(g, t, x, y, f, al = "left") { g.font = f; g.textAlign = al; g.textBaseline = "alphabetic"; g.lineJoin = "round"; g.lineWidth = 3.6; g.strokeStyle = "rgba(0,0,0,.72)"; g.strokeText(t, x, y); g.fillStyle = "#fff"; g.fillText(t, x, y); }
  // oneself, or a place one was at
  function dot(g, x, y, r, c, beat) { if (beat != null) { g.save(); g.globalAlpha = .38 * (1 - beat); g.fillStyle = c; g.beginPath(); g.arc(x, y, r + 15 * beat, 0, 7); g.fill(); g.restore(); } g.save(); g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 4; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r + 2.4, 0, 7); g.fill(); g.restore(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }

  /* The stone at the roadside: cut granite on a plinth, its side in shadow, whitewashed all over as on the roads of Nepal, the place, the number and the road in black, grass around it.
     o = { n: name, km, unit, no: road, k, a }; without a name it is the small stone of a round kilometre. Returns its box */
  function stoneBox(g, x, y, s, o) { const w = o.n ? Math.max(50, wide(g, F(700, 13), o.n) + 15) * s : Math.max(21, wide(g, F(700, 12), o.km) + 10) * s, h = (o.n ? 68 : 30) * s; return { w, h, x: x - w / 2 - 4 * s, y: y - h, W: w + 12 * s, H: h + 5 * s }; }
  function stone(g, x, y, s, o) {
    const k = spring(o.k), { w, h } = stoneBox(g, x, y, s, o); if (o.k <= 0 || o.a <= 0) return; const L = x - w / 2, R = x + w / 2, d = (o.n ? 6 : 3.4) * s, top = y - h, c = (o.n ? 19 : 9) * s, base = (o.n ? 7 : 3) * s, rnd = i => { const v = Math.sin(i * 127.1 + (o.n ? o.n.length : +o.seed || 1) * 311.7) * 43758.5; return v - Math.floor(v); };
    g.save(); g.globalAlpha *= o.a; const sh = g.createRadialGradient(x + 5 * s, y + 1 * s, 1, x + 5 * s, y + 1 * s, w * .8); sh.addColorStop(0, "rgba(0,0,0,.55)"); sh.addColorStop(1, "rgba(0,0,0,0)"); g.save(); g.translate(0, y); g.scale(1, .2); g.translate(0, -y); g.fillStyle = sh; g.beginPath(); g.arc(x + 5 * s, y + 1 * s, w * .8, 0, 7); g.fill(); g.restore();
    g.beginPath(); g.rect(L - 30 * s, top - 40 * s, w + 60 * s, h + 40 * s + 4 * s); g.clip(); g.translate(0, h * (1 - k));
    const face = (dx, dy) => { g.beginPath(); g.moveTo(L + dx, y - base + dy); g.lineTo(L + dx, top + c + dy); g.bezierCurveTo(L + dx, top + c * .3 + dy, L + w * .2 + dx, top + dy, x + dx, top + dy); g.bezierCurveTo(R - w * .2 + dx, top + dy, R + dx, top + c * .3 + dy, R + dx, top + c + dy); g.lineTo(R + dx, y - base + dy); g.closePath(); };
    // the side of the stone, away from the light
    for (let i = 6; i > 0; i--) { face(d * i / 6, -d * .42 * i / 6); g.fillStyle = i > 4 ? "#77736a" : "#8a867c"; g.fill(); }
    face(0, 0); const q = g.createLinearGradient(L, top, R, y); q.addColorStop(0, "#ffffff"); q.addColorStop(.55, "#f6f5f1"); q.addColorStop(1, "#dedbd2"); g.fillStyle = q; g.fill(); g.save(); g.clip();
    const H = o.n ? 26 * s : 0; if (o.n) { g.fillStyle = INK; g.fillRect(x - w * .36, top + H, w * .72, 1.3 * s); }
    for (let i = 0; i < (o.n ? 46 : 12); i++) { g.fillStyle = rnd(i) > .5 ? "rgba(60,54,40,.1)" : "rgba(255,255,255,.55)"; g.beginPath(); g.arc(L + rnd(i + 50) * w, top + H + rnd(i + 90) * (h - H), (.35 + rnd(i + 7) * .6) * s, 0, 7); g.fill(); }   // grains of the granite
    if (o.n) { g.strokeStyle = "rgba(60,54,40,.42)"; g.lineWidth = .8 * s; g.beginPath(); g.moveTo(R, top + h * .62); g.lineTo(R - 5 * s, top + h * .66); g.lineTo(R - 7 * s, top + h * .74); g.lineTo(R - 11 * s, top + h * .77); g.stroke(); const m = g.createLinearGradient(0, y - 16 * s, 0, y); m.addColorStop(0, "rgba(96,110,52,0)"); m.addColorStop(1, "rgba(96,110,52,.42)"); g.fillStyle = m; g.fillRect(L, y - 16 * s, w, 16 * s); }
    g.restore(); face(0, 0); g.strokeStyle = "rgba(40,36,26,.55)"; g.lineWidth = .9 * s; g.stroke(); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = .9 * s; g.beginPath(); g.moveTo(L + 1.6 * s, y - base - 2 * s); g.lineTo(L + 1.6 * s, top + c); g.stroke();
    const cut = (t, X, Y, f) => { put(g, t, X, Y + .9 * s, f, "rgba(255,255,255,.95)", "center"); put(g, t, X, Y, f, "#191710", "center"); };      // the letters are cut in: light on their lower edge
    if (o.n) { cut(o.n, x, top + 20 * s, F(700, 13 * s)); cut(o.km, x, top + 46 * s, F(700, 21 * s)); cut(o.no ? o.unit + " · " + o.no : o.unit, x, top + 56.5 * s, F(600, 8.4 * s)); } else cut(o.km, x, top + 23 * s, F(700, 12 * s));
    // the plinth, and grass
    g.fillStyle = "#a5a093"; g.fillRect(L - 3 * s, y - base, w + 6 * s, base); g.fillStyle = "#c5c0b2"; g.fillRect(L - 3 * s, y - base, w + 6 * s, 1.4 * s); g.beginPath(); g.moveTo(R + 3 * s, y - base); g.lineTo(R + 3 * s + d, y - base - d * .42); g.lineTo(R + 3 * s + d, y - d * .42); g.lineTo(R + 3 * s, y); g.fillStyle = "#7d796e"; g.fill();
    g.lineCap = "round"; const n = o.n ? 11 : 5; for (let i = 0; i < n; i++) { const X = L - 5 * s + (w + 12 * s) * i / (n - 1) + (rnd(i) - .5) * 3 * s, t = (o.n ? 5 + rnd(i + 20) * 6 : 3 + rnd(i) * 3) * s; for (const e of [-1, 0, 1]) { g.strokeStyle = e ? "#4d7a34" : "#6fa046"; g.lineWidth = 1.1 * s; g.beginPath(); g.moveTo(X, y + 1.5 * s); g.quadraticCurveTo(X + e * s, y - t * .6, X + e * 2.6 * s, y - t); g.stroke(); } } g.restore();
  }

  /* The post where roads part: one arrow for each way. rows = [[name, distance, −1 to the left | 1 to the right]…] */
  function postBox(g, x, y, s, rows) { const w = Math.max(...rows.map(r => wide(g, F(700, 13), r[0]) + wide(g, F(700, 13), r[1]) + 44)) * s, h = (rows.length * 27 + 34) * s; return { w, h, x: x - w / 2 - 6 * s, y: y - h, W: w + 12 * s, H: h + 3 * s }; }
  function post(g, x, y, s, rows, o) {
    if (!rows.length || o.k <= 0 || o.a <= 0) return; const { w, h } = postBox(g, x, y, s, rows), up = out(one(o.k / .45)); g.save(); g.globalAlpha *= o.a; g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.ellipse(x + 2 * s, y, 9 * s, 2.8 * s, 0, 0, 7); g.fill();
    const q = g.createLinearGradient(x - 2.6 * s, 0, x + 2.6 * s, 0); q.addColorStop(0, "#8d959c"); q.addColorStop(.35, "#f3f5f6"); q.addColorStop(1, "#727b83"); g.fillStyle = q; g.fillRect(x - 2.6 * s, y - h * up, 5.2 * s, h * up); g.fillStyle = "#dfe3e6"; g.beginPath(); g.arc(x, y - h * up, 3.8 * s, 0, 7); g.fill(); g.strokeStyle = "rgba(0,0,0,.3)"; g.lineWidth = .7 * s; g.stroke();
    rows.forEach((r, i) => { const t = spring((o.k - .3 - i * .16) / .5); if (o.k < .3 + i * .16) return; const H = 23 * s, Y = y - h + 7 * s + i * 27 * s, tip = 12 * s, e = r[2], X0 = x - w / 2 - e * 3 * s, X1 = x + w / 2 - e * 3 * s; g.save(); g.translate(x, 0); g.scale(Math.max(.02, t), 1); g.translate(-x, 0);
      g.beginPath(); if (e > 0) { g.moveTo(X0, Y); g.lineTo(X1 - tip, Y); g.lineTo(X1, Y + H / 2); g.lineTo(X1 - tip, Y + H); g.lineTo(X0, Y + H); } else { g.moveTo(X1, Y); g.lineTo(X0 + tip, Y); g.lineTo(X0, Y + H / 2); g.lineTo(X0 + tip, Y + H); g.lineTo(X1, Y + H); } g.closePath(); g.save(); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 5 * s; g.shadowOffsetY = 1.5 * s; g.fillStyle = WHITE; g.fill(); g.restore(); g.strokeStyle = INK; g.lineWidth = 1.6 * s; g.lineJoin = "round"; g.stroke();
      put(g, r[0], e > 0 ? X0 + 9 * s : X0 + tip + 7 * s, Y + 16.4 * s, F(700, 13 * s), INK); put(g, r[1], e > 0 ? X1 - tip - 5 * s : X1 - 9 * s, Y + 16.4 * s, F(700, 13 * s), INK, "right"); g.restore(); }); g.restore();
  }

  // one thin line at the top: the road, and the next town with the distance still to go
  function pill(g, x, y, w, s, road, next, a) {
    if (a <= 0 || !road && !next) return; const h = 32 * s; g.save(); g.globalAlpha *= a; g.fillStyle = WHITE; rr(g, x, y, w, h, 7 * s); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5 * s; rr(g, x + 2.2 * s, y + 2.2 * s, w - 4.4 * s, h - 4.4 * s, 5 * s); g.stroke(); let L = x + 14 * s; if (road?.no) { const t = road.no, b = wide(g, F(700, 12 * s), t) + 15 * s; g.fillStyle = INK; rr(g, x + 6 * s, y + 6 * s, b, h - 12 * s, 3 * s); g.fill(); put(g, t, x + 5 * s + b / 2, y + 20.4 * s, F(700, 12 * s), "#fff", "center"); L = x + b + 13 * s; }
    const n = next ? next[0] + "  " + next[1] : "", nw = n ? wide(g, F(700, 13.5 * s), n) : 0; if (n) put(g, n, x + w - 14 * s, y + 21 * s, F(700, 13.5 * s), INK, "right"); if (road) { const room = x + w - 24 * s - nw - L; let z = 13.5; while (z > 10 && wide(g, F(600, z * s), road.n) > room) z -= .5; if (wide(g, F(600, z * s), road.n) <= room) put(g, road.n, L, y + 21 * s, F(600, z * s), INK); } g.restore();
  }

  /* The strip: a white road board with black letters lying along the edge of the picture. o = { road, title, left, f: how much of the way is done, stops: [{ n, f }] } */
  function strip(g, x, y, w, s, o) {
    const h = 84 * s; g.save(); g.save(); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 10 * s; g.fillStyle = WHITE; rr(g, x, y, w, h, 8 * s); g.fill(); g.restore(); g.strokeStyle = INK; g.lineWidth = 1.7 * s; rr(g, x + 3.2 * s, y + 3.2 * s, w - 6.4 * s, h - 6.4 * s, 5.500 * s); g.stroke();
    let L = x + 14 * s; if (o.road?.no) { const b = wide(g, F(700, 12.5 * s), o.road.no) + 13 * s; g.fillStyle = INK; rr(g, L, y + 11.5 * s, b, 19 * s, 3 * s); g.fill(); put(g, o.road.no, L + b / 2, y + 25.4 * s, F(700, 12.5 * s), WHITE, "center"); L += b + 8 * s; }
    const lw = wide(g, F(700, 14.5 * s), o.left); put(g, o.left, x + w - 14 * s, y + 26.5 * s, F(700, 14.5 * s), INK, "right"); const nm = o.road?.n || o.title, room = x + w - 24 * s - lw - L; let z = 15.5; while (z > 10.5 && wide(g, F(700, z * s), nm) > room) z -= .5; let t = nm; while (t.length > 3 && wide(g, F(700, z * s), t) > room) t = t.slice(0, -2) + "…"; put(g, t, L, y + 26.5 * s, F(700, z * s), INK);
    const A = x + 20 * s, B = x + w - 20 * s, Y = y + 50 * s, at = f => A + (B - A) * one(f); g.lineCap = "round"; g.lineWidth = 4.6 * s; g.strokeStyle = "rgba(20,23,26,.2)"; g.beginPath(); g.moveTo(A, Y); g.lineTo(B, Y); g.stroke(); g.strokeStyle = o.c; g.beginPath(); g.moveTo(A, Y); g.lineTo(at(o.f), Y); g.stroke();
    // as many names as there is room for: where one is between comes first, then the two ends, then the rest
    const l = o.stops, now = l.filter(q => q.f <= o.f + .002).length - 1, order = [...new Set([now, now + 1, l.length - 1, 0, ...l.map((_, i) => i)])].filter(i => l[i]), taken = []; for (const i of order) { const q = l[i], f = F(i === now ? 700 : 500, 12 * s), b = wide(g, f, q.n), X = Math.max(x + 12 * s + b / 2, Math.min(x + w - 12 * s - b / 2, at(q.f))); if (taken.some(u => Math.abs(u[0] - X) < (u[1] + b) / 2 + 7 * s)) continue; taken.push([X, b]); put(g, q.n, X, y + 72.5 * s, f, INK, "center"); }
    l.forEach(q => { g.beginPath(); g.arc(at(q.f), Y, 4.4 * s, 0, 7); g.fillStyle = q.f <= o.f + .002 ? o.c : WHITE; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.8 * s; g.stroke(); });
    const X = at(o.f); g.fillStyle = WHITE; g.beginPath(); g.arc(X, Y, 8.6 * s, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2 * s; g.stroke(); g.fillStyle = o.c; g.beginPath(); g.arc(X, Y, 6 * s, 0, 7); g.fill(); g.restore();
  }
  window.MeroFilmRoad = { curve, leg, at, ways, road, known, STOPS, SPELT, HW, F, wide, halo, dot, stone, stoneBox, post, postBox, pill, strip };
})();
