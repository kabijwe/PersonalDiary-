/* Mero Diary · मेरो नेपाल: which of the 77 districts and which known places the GPS records have reached, and the year's footsteps
   drawn one after another. Everything is worked out on the phone from the records; the district outlines come with the app. */
(function () {
  "use strict";
  const app = () => window.MeroApp, st = () => app().state, ZONE = 207e5, $ = (s, r = document) => r.querySelector(s);
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const PROV = [["कोशी", "Koshi"], ["मधेश", "Madhesh"], ["बागमती", "Bagmati"], ["गण्डकी", "Gandaki"], ["लुम्बिनी", "Lumbini"], ["कर्णाली", "Karnali"], ["सुदूरपश्चिम", "Sudurpashchim"]];
  const bsOf = t => { const b = window.KabijwePanchang.bsEstimate(t, 12); return { y: b.year, text: np(b.day) + " " + (window.MeroLang?.t && en() ? window.MeroLang.t(b.monthName) || b.monthName : b.monthName) + " " + np(b.year) }; };

  /* ── known places: name, lat, lon, how near counts (km) ── */
  const KINDS = [["lake", "ताल", "Lakes", "M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0M7 11l5-7 5 7"], ["temple", "मन्दिर र तीर्थ", "Temples and shrines", "M12 3v3M5 11l7-5 7 5zM7 11v8M17 11v8M4 20h16M11 20v-5h2v5"],
    ["trek", "हिमाली पाइला", "High trails", "M3 19l6-11 4 6 2-3 6 8zM9 8V3l4 2-4 2"], ["park", "निकुञ्ज", "National parks", "M12 21v-6M12 15c-4 0-6-2-6-5 0-4 3-7 6-7s6 3 6 7c0 3-2 5-6 5z"], ["view", "घुम्ने ठाउँ", "Sights", "M4 20V9l8-5 8 5v11M9 20v-6h6v6"]];
  const PLACES = `lake|फेवाताल|Phewa Lake|28.2130|83.9450|2.5
lake|बेगनासताल|Begnas Lake|28.1700|84.0970|3
lake|रारा ताल|Rara Lake|29.5270|82.0880|5
lake|तिलिचो ताल|Tilicho Lake|28.6880|83.8550|4
lake|गोसाइँकुण्ड|Gosaikunda|28.0820|85.4150|2
lake|शे-फोक्सुन्डो|Shey Phoksundo|29.2000|82.9500|5
lake|गोक्यो|Gokyo|27.9540|86.6950|3
lake|इन्द्र सरोवर|Indra Sarovar|27.6050|85.1600|4
temple|पशुपतिनाथ|Pashupatinath|27.7105|85.3487|0.6
temple|स्वयम्भू|Swayambhu|27.7149|85.2904|0.5
temple|बौद्धनाथ|Boudhanath|27.7215|85.3620|0.4
temple|चाँगुनारायण|Changunarayan|27.7163|85.4279|0.7
temple|लुम्बिनी|Lumbini|27.4696|83.2757|2.5
temple|मुक्तिनाथ|Muktinath|28.8167|83.8717|1.5
temple|जानकी मन्दिर|Janaki Temple|26.7305|85.9255|0.8
temple|मनकामना|Manakamana|27.9045|84.5842|1.3
trek|सगरमाथा आधार|Everest Base Camp|28.0040|86.8560|2.5
trek|कालापत्थर|Kala Patthar|27.9956|86.8285|1
trek|नाम्चे|Namche|27.8057|86.7131|1.5
trek|अन्नपूर्ण आधार|Annapurna Base Camp|28.5306|83.8781|2
trek|थोराङ ला|Thorong La|28.7935|83.9380|1.5
trek|क्यान्जिन गोम्पा|Kyanjin Gompa|28.2117|85.5667|2
trek|पुनहिल|Poon Hill|28.4000|83.6890|1
park|चितवन (सौराहा)|Chitwan (Sauraha)|27.5800|84.4960|8
park|बर्दिया|Bardiya|28.4500|81.2400|10
park|कोशी टप्पु|Koshi Tappu|26.6500|87.0000|9
view|वसन्तपुर|Basantapur|27.7043|85.3070|0.4
view|पाटन दरबार|Patan Durbar|27.6727|85.3253|0.4
view|भक्तपुर दरबार|Bhaktapur Durbar|27.6722|85.4281|0.6
view|नगरकोट|Nagarkot|27.7172|85.5200|2.5
view|सारङकोट|Sarangkot|28.2439|83.9487|1.2
view|बन्दीपुर|Bandipur|27.9350|84.4070|1.5`.split("\n").map(l => { const [k, n, e, a, o, r] = l.split("|"); return { k, n, e, latitude: +a, longitude: +o, r: +r }; });

  /* ── the sheet the districts are drawn on ── */
  const K = Math.cos(28.4 * Math.PI / 180), SC = 800 / (8.25 * K), X = lo => (lo - 80) * K * SC, Y = la => (30.55 - la) * SC;
  let loading = null, D = null, zoom = 0, sel = "", film = 0, rest = false;
  function load() {
    return loading ||= new Promise((ok, no) => {
      const done = () => { D = window.MERO_NEPAL.map(([e, n, p, d]) => { const rings = d.split("Z").filter(Boolean).map(r => r.slice(1).split("L").map(q => q.split(",").map(Number))), all = rings.flat(), xs = all.map(q => q[0]), ys = all.map(q => q[1]); return { e, n, p, d, rings, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; }); ok(D); };
      if (window.MERO_NEPAL) return done(); const s = document.createElement("script"); s.src = "nepal-map.js"; s.onload = done; s.onerror = () => { loading = null; no(new Error("map")); }; document.head.append(s);
    });
  }
  const inside = (d, x, y) => { let c = false; for (const r of d.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const memo = new Map();
  function district(la, lo) {
    const key = la.toFixed(3) + "," + lo.toFixed(3); if (memo.has(key)) return memo.get(key); const x = X(lo), y = Y(la); let hit = null;
    // the outlines are rounded: a point just beside a line belongs to the nearest one
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 2], [-2, -2], [2, -2], [-2, 2]]) { hit = D.find(d => x + dx >= d.box[0] && x + dx <= d.box[2] && y + dy >= d.box[1] && y + dy <= d.box[3] && inside(d, x + dx, y + dy)); if (hit) break; }
    memo.set(key, hit || null); return hit || null;
  }
  const rows = () => (st().locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude) && Number.isFinite(h.longitude) && h.timestamp).sort((a, b) => a.timestamp - b.timestamp);
  function reached(list = rows()) {
    const been = new Map(), got = new Map(), km = window.MeroRecords.km;
    for (const r of list) {
      const d = district(r.latitude, r.longitude); if (d) { const b = been.get(d.e); if (b) { b.n++; b.last = r.timestamp; b.days.add(Math.floor((r.timestamp + ZONE) / 864e5)); } else been.set(d.e, { n: 1, first: r.timestamp, last: r.timestamp, days: new Set([Math.floor((r.timestamp + ZONE) / 864e5)]) }); }
      for (const p of PLACES) if (!got.has(p.n) && Math.abs(p.latitude - r.latitude) < .12 && km(p, r) <= p.r) got.set(p.n, r.timestamp);
    }
    return { been, got };
  }

  /* ── the page ── */
  const nm = d => en() ? d.e : d.n, look = () => st().settings?.nepalLook === "theme" ? "theme" : "green";
  const boxOf = l => { const a = Math.min(...l.map(d => d.box[0])), b = Math.min(...l.map(d => d.box[1])); return [a - 5, b - 5, Math.max(...l.map(d => d.box[2])) - a + 10, Math.max(...l.map(d => d.box[3])) - b + 10]; };
  function render() {
    const host = $("#rcNepalPane"); if (!host || host.hidden || !app()) return; if (!D) { host.innerHTML = `<p class="mt-mu" data-no-i18n>${T("नक्सा खुल्दै छ…", "Opening the map…")}</p>`; load().then(render, () => { host.firstChild.textContent = T("नक्सा खुलेन। एप फेरि खोल्नुहोस्।", "The map did not open. Please reopen the app."); }); return; }
    const { been, got } = reached(), n = been.size, next = [1, 5, 10, 15, 25, 40, 60, 77].find(x => x > n) || 77, show = D.filter(d => !zoom || d.p === zoom); if (!sel || !show.some(d => d.e === sel)) sel = (show.filter(d => been.has(d.e)).sort((a, b) => been.get(b.e).last - been.get(a.e).last)[0] || show[0]).e;
    const all = rows(), s = D.find(d => d.e === sel), b = been.get(sel), y = scrollY, many = all.length > 1, wish = new Set(st().settings?.wish || []);
    const pl = p => { const on = got.has(p.n), want = !on && wish.has(p.n), ic = KINDS.find(k => k[0] === p.k)[3], tag = on ? "div" : "button"; return `<${tag} class="mt-pl${on ? " on" : want ? " want" : ""}"${on ? "" : ` type="button" data-np-wish="${esc(p.n)}" aria-pressed="${want}"`}><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ic}"/></svg></i><span><b>${esc(en() ? p.e : p.n)}</b><small>${on ? bsOf(got.get(p.n)).text : want ? T("जाने मन", "Want to go") : T("बाँकी", "Not yet")}</small></span></${tag}>`; };
    host.innerHTML = `<div data-no-i18n class="mt-np ${look()}"><section class="mt-card"><div class="mt-row"><p class="mt-big">${np(n)} <small>/ ${T("७७ जिल्ला", "77 districts")}</small></p>${zoom ? `<button type="button" class="mt-b" data-np-z="0">${T("पुरा नेपाल", "All Nepal")}</button>` : `<p class="mt-mu">${n >= 77 ? T("सबै पुगियो", "All reached") : T(`${np(next - n)} जिल्लापछि ${np(next)}`, `${next - n} more to ${next}`)}</p>`}</div>
      <svg class="mt-map" viewBox="${boxOf(show).join(" ")}" role="group" aria-label="${T("पुगेका जिल्लाको नक्सा", "Map of the districts reached")}">${show.slice().sort((a, b) => (a.e === sel) - (b.e === sel)).map(d => `<path d="${d.d}" data-np="${esc(d.e)}" class="${been.has(d.e) ? "on" : ""}${d.e === sel ? " sel" : ""}"><title>${esc(nm(d))}</title></path>`).join("")}</svg>
      <div class="mt-row" aria-live="polite"><div><b class="mt-name">${esc(nm(s))}</b><p class="mt-mu">${b ? T(`पहिलो पटक ${bsOf(b.first).text} · ${np(b.days.size)} दिन · ${np(b.n)} रेकर्ड`, `First ${bsOf(b.first).text} · ${b.days.size} days · ${b.n} records`) : T("अझै पुगेको छैन", "Not reached yet")}</p></div></div>
      ${many ? `<button type="button" class="mt-b mt-wide" data-np-film>${T("▶ पाइलाको फिल्म हेर्नुहोस्", "▶ Watch my footsteps")}</button>` : `<p class="mt-mu">${T("GPS रेकर्ड गर्दै जाँदा पुगेका जिल्ला आफैँ हरिया हुन्छन्।", "Districts turn green by themselves as you record places.")}</p>`}</section>
      ${yearCard(all)}<section class="mt-card mt-pvs"><b>${T("प्रदेश", "Provinces")}</b>${PROV.map((p, i) => { const l = D.filter(d => d.p === i + 1), k = l.filter(d => been.has(d.e)).length; return `<button type="button" class="mt-pv" data-np-z="${i + 1}" aria-pressed="${zoom === i + 1}"><span>${T(...p)}</span><span class="mt-bar"><i style="width:${k / l.length * 100}%"></i></span><span>${np(k)}/${np(l.length)}</span></button>`; }).join("")}</section>
      <section class="mt-card"><div class="mt-row"><b>${T("पुगेका ठाउँ", "Places reached")}</b><span class="mt-mu">${np(got.size)}/${np(PLACES.length)}</span></div>${got.size || wish.size ? `<div class="mt-pls">${PLACES.filter(p => got.has(p.n)).sort((a, b) => got.get(b.n) - got.get(a.n)).map(pl).join("")}${PLACES.filter(p => !got.has(p.n) && wish.has(p.n)).map(pl).join("")}</div>` : `<p class="mt-mu">${T("ताल, मन्दिर, हिमाली पाइला वा निकुञ्ज पुग्दा यहाँ आफैँ चिन्ह आउँछ।", "Lakes, temples, high trails and parks mark themselves here when you reach them.")}</p>`}
      <button type="button" class="mt-b mt-wide" data-np-rest aria-expanded="${rest}">${rest ? T("बाँकी ठाउँ लुकाउनुहोस्", "Hide the rest") : T(`पुग्न बाँकी ${np(PLACES.length - got.size)} ठाउँ`, `${PLACES.length - got.size} places to go`)}</button>${rest ? `<p class="mt-mu">${T("जान मन लागेको ठाउँ थिच्नुहोस्, माथि बस्छ।", "Tap a place you want to visit; it stays above.")}</p>` + KINDS.map(([k, ne, e]) => { const l = PLACES.filter(p => p.k === k && !got.has(p.n)); return l.length ? `<p class="mt-sub">${T(ne, e)}</p><div class="mt-pls">${l.map(pl).join("")}</div>` : ""; }).join("") : ""}</section>
      <div class="mt-seg" role="group" aria-label="${T("नक्साको रङ", "Map colour")}"><button type="button" data-np-look="green" aria-pressed="${look() === "green"}">${T("हरियो", "Green")}</button><button type="button" data-np-look="theme" aria-pressed="${look() === "theme"}">${T("थिमको रङ", "Theme colour")}</button></div></div>`;
    scrollTo(0, y);
  }
  /* this year in four numbers */
  function yearCard(all) {
    if (all.length < 2) return ""; const y = bsOf(Date.now()).y, l = all.filter(r => bsOf(r.timestamp).y === y); if (l.length < 2) return ""; const m = window.MeroTrips.metrics(l), top = l.filter(r => Number.isFinite(r.altitudeM) && !(r.accuracyM > 100)).reduce((a, r) => Math.max(a, r.altitudeM), -1), days = new Set(l.map(r => Math.floor((r.timestamp + ZONE) / 864e5))).size, tr = (st().trips || []).filter(t => bsOf(t.start).y === y).length, num = v => np(Math.round(v).toLocaleString("en-IN"));
    return `<section class="mt-card"><b>${T(`${np(y)} साल`, `Year ${y}`)}</b><div class="mt-yr">${[[num(m.dist), T("कि.मि.", "km")], [np(days), T("दिन रेकर्ड", "days recorded")], [np(tr), T("यात्रा", "trips")], top >= 0 ? [num(top), T("मि. सबैभन्दा माथि", "m, the highest")] : null].filter(Boolean).map(x => `<p><b>${x[0]}</b><small>${x[1]}</small></p>`).join("")}</div></section>`;
  }
  document.addEventListener("click", e => {
    const b = e.target.closest?.("[data-np],[data-np-z],[data-np-look],[data-np-film],[data-np-rest],[data-np-wish]"); if (!b) return; const d = b.dataset;
    if (d.np) { sel = d.np; render(); } else if (d.npZ != null) { zoom = zoom === +d.npZ ? 0 : +d.npZ; render(); $("#rcNepalPane").scrollIntoView({ block: "start" }); scrollBy(0, -90); } else if ("npRest" in d) { rest = !rest; render(); } else if (d.npWish) { const S = st().settings ||= {}, w = S.wish ||= [], i = w.indexOf(d.npWish); if (i < 0) w.push(d.npWish); else w.splice(i, 1); app().persist(); render(); } else if (d.npLook) { (st().settings ||= {}).nepalLook = d.npLook; app().persist(); render(); } else openFilm();
  });

  /* ── the film: the way drawn in the order it was walked ── */
  function openFilm(year = 0) {
    cancelAnimationFrame(film); const all = rows(), years = [...new Set(all.map(r => bsOf(r.timestamp).y))].sort((a, b) => b - a), src = year ? all.filter(r => bsOf(r.timestamp).y === year) : all, km = window.MeroRecords.km; let pts = [];
    for (const r of src) if (!pts.length || km(pts[pts.length - 1], r) > .15) pts.push(r); const step = Math.ceil(pts.length / 1200); pts = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    const P = pts.map(r => [X(r.longitude), Y(r.latitude)]), xs = P.map(p => p[0]), ys = P.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, w = Math.max(24, (Math.max(...xs) - Math.min(...xs)) * 1.3, (Math.max(...ys) - Math.min(...ys)) * 1.3), vb = [cx - w / 2, cy - w / 2, w, w];
    const where = pts.map(r => district(r.latitude, r.longitude)?.e || ""), secs = Math.min(30, Math.max(6, pts.length * .22));
    const box = window.MeroTools.sheet(T("पाइलाको फिल्म", "My footsteps"), `<div class="mt-np ${look()}"><svg class="mt-map mt-film" viewBox="${vb.join(" ")}" role="img" aria-label="${T("पाइला एक-एक गरी कोरिँदै", "Footsteps drawn one by one")}">${D.filter(d => d.box[2] > vb[0] && d.box[0] < vb[0] + w && d.box[3] > vb[1] && d.box[1] < vb[1] + w).map(d => `<path d="${d.d}" data-f="${esc(d.e)}"/>`).join("")}<polyline class="way"/><circle class="me" r="${w / 52}"/></svg>
      <p class="mt-name" data-when></p><p class="mt-mu" data-what></p><input type="range" min="0" max="1000" value="0" aria-label="${T("समय", "Time")}"><button type="button" class="mt-b mt-main" data-play></button>${years.length > 1 ? `<div class="mt-seg">${[0, ...years.slice(0, 4)].map(y => `<button type="button" data-year="${y}" aria-pressed="${y === year}">${y ? np(y) : T("सबै", "All")}</button>`).join("")}</div>` : ""}</div>`);
    if (!pts.length) return; const way = $(".way", box), me = $(".me", box), range = $("input", box), play = $("[data-play]", box); let f = 0, on = !matchMedia("(prefers-reduced-motion:reduce)").matches, last = 0;
    const draw = () => {
      const x = f * (P.length - 1), i = Math.floor(x), k = x - i, a = P[i], b = P[Math.min(P.length - 1, i + 1)], p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; way.setAttribute("points", [...P.slice(0, i + 1), p].map(q => q[0].toFixed(2) + "," + q[1].toFixed(2)).join(" ")); me.setAttribute("cx", p[0]); me.setAttribute("cy", p[1]);
      const seen = new Set(where.slice(0, i + 1).filter(Boolean)); box.querySelectorAll("[data-f]").forEach(d => d.classList.toggle("on", seen.has(d.dataset.f))); const r = pts[i], n = String(window.MeroRecords.nameOf(r)).split(",")[0];
      $("[data-when]", box).textContent = bsOf(r.timestamp).text; $("[data-what]", box).textContent = [/^GPS/.test(n) ? "" : n, T(`${np(seen.size)} जिल्ला`, `${seen.size} districts`)].filter(Boolean).join(" · "); range.value = f * 1000; play.textContent = on ? T("रोक्नुहोस्", "Pause") : f >= 1 ? T("फेरि हेर्नुहोस्", "Watch again") : T("चलाउनुहोस्", "Play");
    };
    const tick = t => { if (!box.isConnected || !on || !box.closest("dialog")?.open) return; f = Math.min(1, f + (last ? Math.min(.1, (t - last) / 1000) : 0) / secs); last = t; if (f >= 1) on = false; draw(); if (on) film = requestAnimationFrame(tick); };
    const go = () => { last = 0; if (on) { if (f >= 1) f = 0; film = requestAnimationFrame(tick); } draw(); };
    play.onclick = () => { on = !on; go(); }; range.oninput = () => { on = false; f = range.value / 1000; draw(); }; box.querySelectorAll("[data-year]").forEach(b => b.onclick = () => openFilm(+b.dataset.year)); if (!on) f = 1; go();
  }
  window.MeroNepal = { render, load, district, reached, PLACES, film: openFilm };
})();
