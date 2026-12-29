/* Mero Diary · ठाउँको नाम: every GPS record gets the name of its place by itself, and any place can carry a name of one's own
   (home, office, tea shop …) beside the name the GPS found. Own names live in settings.savedPlaces = [{ id, name, lat, lon, radius, k }].
   A trip begun with one tap takes the name of the farthest place it reached, until a name is given by hand (t.named) or the way is told (t.to). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), app = () => window.MeroApp, st = () => app().state, R = () => window.MeroRecords, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), km = (a, b) => R().km(a, b);
  const saved = () => (st().settings ||= {}).savedPlaces ||= [], good = r => r && r.source === "gps" && Number.isFinite(r.latitude) && Number.isFinite(r.longitude) && r.timestamp, rows = () => (st().locationHistory || []).filter(good);

  /* name, icon (from the kinds of Mero Nepal, or its own), how far the name reaches in metres, words that tell the kind of a typed name */
  const NAMES = [["home", "घर", "Home", "", 150, /घर|home|डेरा|कोठा/i], ["office", "अफिस", "Office", "M4 8h16v11H4zM9 8V5h6v3M4 13h16", 150, /अफिस|कार्यालय|office|काम/i], ["tea", "चिया पसल", "Tea shop", "M5 9h11v5a5 5 0 01-5 5h-1a5 5 0 01-5-5zM16 10h2a2.500 2.500 0 010 5h-2M9 3v3M12 3v3", 60, /चिया|कफी|tea|coffee|cafe|क्याफे/i],
    ["market", "पसल", "Shop", "", 60, /पसल|मार्ट|बजार|shop|mart|market/i], ["food", "खाजा घर", "Eatery", "", 60, /खाजा|भोजनालय|रेस्टु|restaurant|eatery/i], ["hotel", "होटल", "Hotel", "", 80, /होटल|लज|होमस्टे|hotel|lodge|homestay/i],
    ["school", "कलेज", "College", "", 150, /कलेज|स्कुल|विद्यालय|college|school/i], ["health", "अस्पताल", "Hospital", "", 150, /अस्पताल|क्लिनिक|औषधि|hospital|clinic|pharmacy/i], ["ride", "बसपार्क", "Bus park", "", 100, /बस|bus|स्टेसन|station/i], ["temple", "मन्दिर", "Temple", "", 100, /मन्दिर|temple|गुम्बा/i],
    ["friend", "साथीको घर", "Friend's home", "M9 11a3 3 0 100-6 3 3 0 000 6zM16 11a2.500 2.500 0 100-5M3 19c0-3 2.500-5 6-5s6 2 6 5M16 14c3 0 5 2 5 5", 80, /साथी|friend/i], ["town", "गाउँ", "Village", "", 300, /गाउँ|village/i], ["pin", "अरू", "Other", "M12 21s7-6.500 7-12a7 7 0 00-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5", 80, null]];
  const path = k => { const n = NAMES.find(x => x[0] === k) || NAMES[12]; return n[3] || window.MeroNepal?.KINDS.find(x => x[0] === k)?.[3] || NAMES[12][3]; }, icon = k => `<svg class="th-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${path(k)}"/></svg>`;
  const kindOf = n => (NAMES.find(x => x[1] === n || x[2] === n) || [NAMES[10], ...NAMES].find(x => x[5]?.test(n)) || NAMES[12])[0];

  /* ── names ── */
  const ownPlace = r => { let b = null, d = 1e9; for (const p of st().settings?.savedPlaces || []) { const m = km(p, r) * 1000; if (m <= (p.radius || 150) && m < d) { b = p; d = m; } } return b; };
  const own = r => r.label || ownPlace(r)?.name || "";
  const isWard = s => /^(वडा|ward)\b|वडा नं|ward no/i.test(s) || /^[\d०-९\s-]+$/.test(s);
  const parts = r => { const p = String(r.place || "").trim(); if (!p || /^GPS/.test(p)) return []; const a = p.split(",").map(s => s.trim()).filter(Boolean), l = a.filter(s => !isWard(s)); return l.length ? l : a; };
  const seen = new Map(); let mark = "";
  function landmark(r) {   // a known place one is standing at: Phewa Lake, Pashupatinath, a place added by oneself
    const N = window.MeroNepal; if (!N?.places) return ""; const all = N.places(), m = all.length + (all.at(-1)?.n || "") + en(); if (m !== mark) { seen.clear(); mark = m; } const k = r.latitude.toFixed(4) + "," + r.longitude.toFixed(4); if (seen.has(k)) return seen.get(k);
    let b = "", d = 1e9; for (const p of all) { if (Math.abs(p.latitude - r.latitude) > .01) continue; const x = km(p, r); if (x <= Math.min(p.r || .3, .3) && x < d) { d = x; b = T(p.n, p.e); } } if (seen.size > 60000) seen.clear(); seen.set(k, b); return b;
  }
  const gpsName = r => { const l = landmark(r), p = parts(r); return [l, ...p.filter(x => x !== l)].filter(Boolean).slice(0, 4).join(", "); };
  const nameOf = r => own(r) || gpsName(r) || "GPS स्थान";
  // nothing was found and nothing was given: the nearest known town, said as near
  function nearTown(r) { let b = null, d = 15; for (const p of [...(window.MeroTools?.TOWNS || []), ...(window.MeroNepal?.PLACES || [])]) { const x = km(p, r); if (x < d) { d = x; b = p; } } return b && T(b.n, b.e); }
  const about = r => { const n = nearTown(r); return n ? T(`${n} नजिक`, `Near ${n}`) : ""; };
  const inner = r => { const o = own(r), g = gpsName(r); return `<b>${o && !r.label ? icon(ownPlace(r)?.k || kindOf(o)) : ""}${esc(o || g.split(",")[0] || about(r) || T("नाम नभएको ठाउँ", "Unnamed place"))}</b>${o ? (g ? `<small>${esc(g)}</small>` : "") : g.includes(",") ? `<small>${esc(g.split(",").slice(1).join(",").trim())}</small>` : ""}`; };
  /* a name that can be touched: own name with the GPS name under it */
  const tag = r => `<button type="button" class="th-tag" data-th="${esc(r.id)}" data-no-i18n aria-label="${esc((own(r) || gpsName(r) || T("नाम नभएको ठाउँ", "Unnamed place")) + ", " + T("नाम राख्ने वा फेर्ने", "name this place"))}"><span data-thn="${esc(r.id)}">${inner(r)}</span><i>${own(r) ? "✎" : T("+ नाम", "+ Name")}</i></button>`;

  /* ── giving a name: one touch ── */
  function put(r, name, k) {
    name = String(name || "").trim().slice(0, 40); if (!name) return; k ||= kindOf(name); const L = saved(), o = ownPlace(r), reach = NAMES.find(x => x[0] === k)[4];
    // standing on a named place changes its name; beside it, it is another place
    if (o && km(o, r) < .04) Object.assign(o, { name, k }); else L.push({ id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, k, lat: r.latitude, lon: r.longitude, radius: reach });
    if (r.label) rows().forEach(x => { if (x.label === r.label && km(x, r) < .2) delete x.label; }); app().persist(); redraw(); app().toast(T(`“${name}” नाम राखियो। फेरि यहाँ आउँदा यही नाम आउँछ।`, `Named “${name}”. It will show whenever you are here.`));
  }
  function drop(r) { const o = ownPlace(r); if (r.label) delete r.label; else if (o) st().settings.savedPlaces = saved().filter(p => p !== o); app().persist(); redraw(); app().toast(T("आफ्नो नाम हटाइयो।", "Your name was removed.")); }
  function redraw() { R().render(); window.MeroTrips?.render(); document.querySelectorAll("dialog [data-thn],.tr-pop [data-thn],.day-sheet [data-thn]").forEach(e => { const r = rows().find(x => x.id === e.dataset.thn); if (r) { e.innerHTML = inner(r); const i = e.nextElementSibling; if (i?.tagName === "I") i.textContent = own(r) ? "✎" : T("+ नाम", "+ Name"); } }); }

  const OSM = { cafe: "tea", tea: "tea", coffee: "tea", restaurant: "food", fast_food: "food", hotel: "hotel", guest_house: "hotel", hostel: "hotel", school: "school", college: "school", university: "school", hospital: "health", clinic: "health", pharmacy: "health", bus_station: "ride", place_of_worship: "temple" };
  async function around(r) {   // asked only by a touch; the place goes out rounded to about a hundred metres
    const q = `[out:json][timeout:20];nwr["name"][~"^(amenity|shop|tourism|office|historic|leisure)$"~"."](around:220,${r.latitude.toFixed(3)},${r.longitude.toFixed(3)});out center 60;`, x = await fetch("https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(q)); if (!x.ok) throw new Error(x.status);
    const l = ((await x.json()).elements || []).map(e => ({ n: (en() ? e.tags["name:en"] : e.tags["name:ne"]) || e.tags.name, k: OSM[e.tags.amenity] || OSM[e.tags.tourism] || OSM[e.tags.shop] || (e.tags.shop ? "market" : e.tags.office ? "office" : "pin"), latitude: +(e.lat ?? e.center?.lat), longitude: +(e.lon ?? e.center?.lon) })).filter(e => e.n && Number.isFinite(e.latitude)).sort((a, b) => km(a, r) - km(b, r));
    return l.filter((e, i) => l.findIndex(y => y.n === e.n) === i).slice(0, 8);
  }
  function sheet(r) {
    const o = own(r), g = gpsName(r) || about(r), S = window.MeroTools.sheet, B = S(T("यो ठाउँको नाम", "Name of this place"), `<p class="th-g"><small>${T("GPS ले दिएको", "Found by GPS")}</small><b>${esc(g || T("अझै आएको छैन", "Not found yet"))}</b></p>
      <div class="th-grid" role="group" aria-label="${T("आफ्नो नाम", "Your own name")}">${NAMES.slice(0, 12).map(n => `<button type="button" data-k="${n[0]}" aria-pressed="${o === n[1] || o === n[2]}">${icon(n[0])}<span>${T(n[1], n[2])}</span></button>`).join("")}</div>
      <form class="tt-form th-form"><input name="n" maxlength="40" autocomplete="off" enterkeyhint="done" value="${esc(o)}" placeholder="${T("जस्तै: रामको चिया पसल", "e.g. Ram's tea shop")}" aria-label="${T("आफ्नो नाम", "Your own name")}"><button type="submit" class="mt-b mt-main">${T("राख्नुहोस्", "Keep")}</button></form>
      <div data-near><button type="button" class="mt-b mt-wide" data-find>${T("वरिपरिका पसल र ठाउँको नाम खोज्ने", "Find names of shops and places around")}</button></div>${o ? `<button type="button" class="mt-b mt-wide th-no" data-no>${T("आफ्नो नाम हटाउने", "Remove my name")}</button>` : ""}`), close = () => B.closest("dialog").close();
    const F = $("form", B); F.onsubmit = e => { e.preventDefault(); const n = F.n.value.trim(); if (!n) return F.n.focus(); close(); put(r, n); };
    B.onclick = async e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset, N = $("[data-near]", B);
      if (d.k) { const n = NAMES.find(x => x[0] === d.k); close(); put(r, T(n[1], n[2]), n[0]); } else if (d.nn) { close(); put(r, d.nn, d.nk); } else if ("no" in d) { close(); drop(r); }
      else if ("find" in d) { b.disabled = true; b.textContent = T("खोज्दै…", "Searching…"); let l = null; try { l = await around(r); } catch {} if (!B.isConnected || !N.isConnected) return; if (!l) { b.disabled = false; b.textContent = T("ल्याउन सकिएन। इन्टरनेट हेरेर फेरि थिच्नुहोस्।", "Could not fetch. Check the internet and press again."); return; }
        N.innerHTML = l.length ? `<div class="th-list">${l.map(x => `<button type="button" data-nn="${esc(x.n)}" data-nk="${x.k}">${icon(x.k)}<span>${esc(x.n)}</span><small>${np(Math.round(km(x, r) * 100) * 10)} ${T("मि.", "m")}</small></button>`).join("")}</div><p class="mt-mu">© OpenStreetMap</p>` : `<p class="mt-mu">${T("यहाँको नाम खुला नक्सामा छैन। आफैं लेख्नुहोस्।", "The open map has no names here. Please write your own.")}</p>`; }
    };
  }

  /* ── names found by themselves ── */
  const cell = r => (Math.round(r.latitude * 200) / 200).toFixed(3) + "," + (Math.round(r.longitude * 200) / 200).toFixed(3), got = new Map(); let busy = false;
  const cleanD = d => String(d || "").replace(/\s*(District|जिल्ला)\s*$/i, "").trim();
  async function fill() {
    if (busy || !app()?.state || navigator.onLine === false) return 0; const todo = rows().filter(r => !parts(r).length && !(got.has(cell(r)) && !got.get(cell(r)))).sort((a, b) => b.timestamp - a.timestamp); if (!todo.length) { tripNames(); return 0; }
    busy = true; let calls = 0, n = 0;
    try {
      for (const r of todo) {
        const k = cell(r); let i = got.get(k);
        if (i === undefined) {
          if (calls >= 25) break; if (calls++) await new Promise(ok => setTimeout(ok, 400)); const [la, lo] = [r.latitude.toFixed(3), r.longitude.toFixed(3)]; let g; try { const x = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${la}&longitude=${lo}&localityLanguage=ne`); if (!x.ok) break; g = await x.json(); } catch { break; }   // no network: later
          const A = g.localityInfo?.administrative || [], by = (l, re) => (A.find(x => x.adminLevel === l) || A.find(x => re.test((x.description || "") + " " + (x.name || ""))))?.name || "", d = cleanD(by(6, /district|जिल्ला/i)), m = by(7, /municipal|पालिका/i) || g.city || ""; i = { name: [...new Set([g.locality, m, d].map(s => String(s || "").trim()).filter(s => s && !isWard(s)))].join(", "), d, m, p: g.principalSubdivision || "" }; if (!i.name) i = null; got.set(k, i);
        }
        if (!i || !st().locationHistory.includes(r)) continue; r.place = i.name; const c = r.context ||= {}, a = c.address || {}; c.address = { ...a, district: a.district || i.d, municipality: a.municipality || i.m, province: a.province || i.p }; n++;
      }
    } finally { busy = false; }
    const t = tripNames(true); if (n || t) { app().persist(); redraw(); } return n;
  }

  /* ── the name of a trip ── */
  const auto = t => t.told && !t.to && !t.named && (t.auto || /^Trip of |को यात्रा$/.test(t.name) && /[\d०-९]/.test(t.name));
  function farName(t) {
    const p = rows().filter(r => r.timestamp >= t.start && r.timestamp <= (t.end || Date.now())).sort((a, b) => a.timestamp - b.timestamp); if (p.length < 2) return ""; let f = null, d = 1.5; for (const r of p) { const x = km(p[0], r); if (x > d) { d = x; f = r; } } if (!f) return "";
    const l = landmark(f), town = String(f.context?.address?.municipality || "").replace(/\s*(उपमहानगरपालिका|महानगरपालिका|नगरपालिका|गाउँपालिका|(sub-?)?metropolitan city|rural municipality|municipality)\s*$/i, "").trim(); return l || (d > 25 && town) || parts(f)[0] || nearTown(f) || "";
  }
  function tripNames(quiet) { let c = 0; for (const t of st().trips || []) { if (!auto(t)) continue; const n = farName(t), x = n && T(n + " यात्रा", n + " trip"); if (!x || (t.auto && t.at === n)) continue; Object.assign(t, { name: x, at: n, auto: true }); c++; if (!t.end) window.MeroTripNow?.notify(); } if (c && !quiet) { app().persist(); window.MeroTrips?.render(); } return c; }
  function tripSheet(t) {
    const far = farName(t), pts = rows().filter(r => r.timestamp >= t.start && r.timestamp <= (t.end || Date.now())), l = [...new Set([far, ...pts.map(r => gpsName(r).split(",")[0])].filter(Boolean))].slice(0, 6), B = window.MeroTools.sheet(T("यात्राको नाम", "Name of the trip"), `${l.length ? `<div class="th-chips">${l.map(n => `<button type="button" class="mt-b" data-n="${esc(T(n + " यात्रा", n + " trip"))}">${esc(n)}</button>`).join("")}</div>` : ""}<form class="tt-form th-form"><input name="n" maxlength="60" autocomplete="off" enterkeyhint="done" value="${esc(t.name)}" aria-label="${T("यात्राको नाम", "Name of the trip")}"><button type="submit" class="mt-b mt-main">${T("राख्नुहोस्", "Keep")}</button></form>`);
    const F = $("form", B), set = n => { n = n.trim(); if (!n) return F.n.focus(); t.name = n; t.named = true; delete t.auto; app().persist(); B.closest("dialog").close(); window.MeroTrips.render(); if (!t.end) window.MeroTripNow?.notify(); document.querySelectorAll(`[data-th-tn="${CSS.escape(t.id)}"]`).forEach(e => { e.textContent = n; }); app().toast(T("यात्राको नाम फेरियो।", "The trip was renamed.")); };
    F.onsubmit = e => { e.preventDefault(); set(F.n.value); }; B.querySelectorAll("[data-n]").forEach(b => { b.onclick = () => set(b.dataset.n); });
  }

  document.addEventListener("click", e => {
    const b = e.target.closest?.("[data-th],[data-th-trip]"); if (!b) return; e.stopPropagation(); if (b.dataset.thTrip) { const t = (st().trips || []).find(x => x.id === b.dataset.thTrip); return t && tripSheet(t); } const r = rows().find(x => x.id === b.dataset.th); if (r) sheet(r);
  }, true);
  const soon = ms => setTimeout(() => { if (!document.hidden) fill().catch(() => {}); }, ms); soon(6000); addEventListener("online", () => soon(3000)); setInterval(() => soon(0), 5 * 6e4);
  window.MeroThau = { NAMES, icon, kindOf, own, ownPlace, gpsName, nameOf, about, inner, tag, put, drop, sheet, fill, soon, tripNames, tripSheet, farName };
})();
