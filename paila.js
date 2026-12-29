/* Mero Diary · मेरा पाइलाहरू, बुझिने रूपमा: the GPS records of a day as a line of stops (where, from when to when, what was spent
   and finished there), a name for a place one keeps coming back to, and the month in one card.
   Times come only from the records themselves; between two records nothing is claimed. */
(function () {
  "use strict";
  const app = () => window.MeroApp, st = () => app().state, R = () => window.MeroRecords, H = () => window.MeroThau, DAY = 864e5, ZONE = 207e5;
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), ymd = t => { const x = new Date((typeof t === "number" ? t : +new Date(t)) + ZONE); return Number.isNaN(+x) ? "" : x.toISOString().slice(0, 10); }, num = v => np(Math.round(+v || 0).toLocaleString("en-IN"));
  const clock = t => { const d = new Date(t + ZONE), h = d.getUTCHours(), m = String(d.getUTCMinutes()).padStart(2, "0"); return en() ? (h % 12 || 12) + ":" + m + (h < 12 ? " am" : " pm") : (h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "साँझ" : "राति") + " " + np((h % 12 || 12) + ":" + m); };
  const long = ms => { const m = Math.round(ms / 6e4), h = Math.floor(m / 60); return m < 60 ? np(m) + T(" मिनेट", " min") : np(h) + T(" घण्टा", " h") + (m % 60 >= 5 ? " " + np(m % 60) + T(" मिनेट", " min") : ""); }, dist = k => k < 1 ? np(Math.round(k * 1000)) + T(" मि.", " m") : np(k.toFixed(1)) + T(" कि.मि.", " km");
  const name = r => { const n = R().nameOf(r); return /^GPS/.test(n) ? T("नाम नभएको ठाउँ", "Unnamed place") : String(n).split(",")[0].trim(); };
  const rows = () => (st().locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude) && Number.isFinite(h.longitude) && h.timestamp);

  /* ── a day → stops ── */
  function stops(list, date) {
    const l = list.slice().sort((a, b) => a.timestamp - b.timestamp), o = [];
    for (const r of l) { const s = o[o.length - 1]; const a = s && H().own(s.at), b = H().own(r); if (s && (s.name === name(r) && R().km(s.at, r) < .6 || R().km(s.at, r) < .2 && !(a && b && a !== b))) { s.to = r.timestamp; s.n++; if (b && !a) { s.name = name(r); s.at = r; } } else o.push({ name: name(r), at: r, from: r.timestamp, to: r.timestamp, n: 1, gap: s ? R().km(s.at, r) : 0, items: [] }); }
    const put = (t, text, cls) => { if (!Number.isFinite(t) || ymd(t) !== date) return; let k = -1; o.forEach((s, i) => { if (s.from - 15 * 6e4 <= t) k = i; }); const s = o[k], nx = o[k + 1]; if (!s || t > s.to + (nx ? (nx.from - s.to) / 2 : 3 * 36e5)) return; s.items.push({ t, text, cls }); };
    (window.MeroExpenses?.elsewhere() === false ? [] : st().expenses || []).forEach(x => { if (x.type === "expense" && x.date === date && !x.fromDiary) put(+(x.at || x.created), `${window.MeroMoneyAI?.textOf(x) || window.MeroExpenses?.catName(x.type, x.cat) || T("खर्च", "Spent")} ${T("रु ", "Rs ")}${num(x.amount)}`, "m"); });
    (st().tasks?.items || []).forEach(x => x.done && put(typeof x.doneAt === "number" ? x.doneAt : Date.parse(x.doneAt), "✓ " + x.title, "w")); (st().entries || []).forEach(e => e.date === date && !e.locked && put(e.created, "✎ " + (e.title || T("डायरी", "Diary")), "e"));
    o.forEach(s => s.items.sort((a, b) => a.t - b.t)); return o;
  }
  function timeline(g) {
    const s = stops(g.list, g.date); if (!s.length) return "";
    return `<ol class="pl-line" data-no-i18n>${s.map((x, i) => `${i && x.gap >= .2 ? `<li class="go" aria-hidden="true">${dist(x.gap)}</li>` : ""}<li>${H().tag(x.at)}<span>${x.to - x.from >= 6e5 ? `${clock(x.from)} – ${clock(x.to)} · ${T("करिब", "about")} ${long(x.to - x.from)}` : clock(x.from)}</span>${x.items.slice(0, 5).map(i => `<em class="${i.cls}">${esc(i.text)}</em>`).join("")}${x.items.length > 5 ? `<em>+${np(x.items.length - 5)}</em>` : ""}</li>`).join("")}</ol>`;
  }

  /* ── places without a name of one's own ── */
  function often() {
    const no = new Set(st().settings?.placeNo || []), saved = st().settings?.savedPlaces || [], c = [], cells = new Map(); const from = Date.now() - 120 * DAY;   // neighbours are looked for in squares of 200 m
    for (const r of rows()) { if (r.label || r.timestamp < from || saved.some(p => R().km(p, r) * 1000 <= (p.radius || 150))) continue; const gy = Math.floor(r.latitude * 500), gx = Math.floor(r.longitude * 500); let k = null; for (let y = gy - 1; y <= gy + 1 && !k; y++) for (let x = gx - 1; x <= gx + 1 && !k; x++) k = (cells.get(y + "," + x) || []).find(q => R().km(q, r) < .15); if (!k) { c.push(k = { latitude: r.latitude, longitude: r.longitude, days: new Set(), hours: [], place: "" }); const q = gy + "," + gx; if (cells.has(q)) cells.get(q).push(k); else cells.set(q, [k]); } k.days.add(ymd(r.timestamp)); k.hours.push(new Date(r.timestamp + ZONE).getUTCHours()); k.place ||= r.place || ""; }
    return c.map(k => ({ ...k, key: k.latitude.toFixed(3) + "," + k.longitude.toFixed(3), n: k.days.size })).filter(k => k.n >= 4 && !no.has(k.key)).sort((a, b) => b.n - a.n)[0] || null;
  }
  const taken = () => new Set((st().settings?.savedPlaces || []).map(p => p.name));
  function guess(k) { const night = k.hours.filter(h => h >= 18 || h < 9).length / k.hours.length, t = taken(), l = night > .4 ? ["घर", "अफिस", "पसल"] : ["अफिस", "घर", "कलेज", "चिया पसल"]; return l.filter(x => !t.has(x)); }
  function month() {
    const P = window.MeroPatro, b = P?.adToBs?.(Date.parse(ymd(Date.now()))); if (!b) return null; const a = P.bsToAdAny(b.year, b.month, 1).ms - ZONE, all = rows(), now = all.filter(r => r.timestamp >= a); if (!now.length) return null;
    const before = new Set(all.filter(r => r.timestamp < a).map(name)), by = {}; now.forEach(r => { (by[name(r)] ||= new Set()).add(ymd(r.timestamp)); }); const un = T("नाम नभएको ठाउँ", "Unnamed place"), names = Object.keys(by).filter(n => n !== un), top = names.sort((x, y) => by[y].size - by[x].size)[0], days = {}; now.forEach(r => (days[ymd(r.timestamp)] ||= []).push(r)); let km = 0; Object.values(days).forEach(l => { km += window.MeroTrips?.metrics?.(l)?.dist || 0; });
    return { name: window.KabijwePanchang.bsEstimate(Date.now(), 12).monthName, places: names.length, fresh: names.filter(n => !before.has(n)), km, top, topDays: top ? by[top].size : 0 };
  }
  function card() {
    const page = document.getElementById("rcStepsPane"); if (!page || !app()) return; let box = document.getElementById("plCard"); if (!box) { box = document.createElement("div"); box.id = "plCard"; box.setAttribute("data-no-i18n", ""); page.prepend(box); box.addEventListener("click", click); box.addEventListener("submit", e => { e.preventDefault(); keep(e.target.querySelector("input").value); }); }
    const m = month(), k = often(), trM = m && T(m.name, window.MeroLang?.t(m.name) || m.name);
    box.innerHTML = (k ? `<section class="pl-name"><p>${T(`<b>${esc(k.place.split(",")[0] || "एउटै ठाउँ")}</b>मा ${np(k.n)} दिन पुग्नुभयो। यसको नाम राख्ने?`, `You were at <b>${esc(k.place.split(",")[0] || "the same place")}</b> on ${k.n} days. Give it a name?`)}</p><div>${guess(k).map(n => `<button type="button" data-name="${n}">${T(n, { "घर": "Home", "अफिस": "Office", "कलेज": "College", "पसल": "Shop", "चिया पसल": "Tea shop" }[n])}</button>`).join("")}<button type="button" data-other>${T("अरू…", "Other…")}</button><button type="button" class="no" data-no="${k.key}">${T("पर्दैन", "No")}</button></div><form hidden><input maxlength="40" aria-label="${T("ठाउँको नाम", "Name of the place")}"><button>${T("राख्नुहोस्", "Keep")}</button></form></section>` : "")
      + (m ? `<section class="pl-month"><h3>${trM} ${T("महिना", "")}</h3><p><b>${np(m.places)}</b> ${T("ठाउँ", "places")}${m.fresh.length ? ` · <b>${np(m.fresh.length)}</b> ${T("नयाँ", "new")}` : ""} · <b>${dist(m.km)}</b></p>${m.top ? `<small>${T(`धेरै पुगेको: ${esc(m.top)} (${np(m.topDays)} दिन)`, `Most often: ${esc(m.top)} (${m.topDays} days)`)}${m.fresh.length ? T("। पहिलो पटक: ", ". First time: ") + esc(m.fresh.slice(0, 3).join(", ")) : ""}</small>` : ""}</section>` : "");
  }
  function keep(n) { n = String(n || "").trim(); const k = often(); if (!n || !k) return; ((st().settings ||= {}).savedPlaces ||= []).push({ id: "p" + Date.now().toString(36), name: n, k: H().kindOf(n), lat: k.latitude, lon: k.longitude, radius: 150 }); app().persist(); app().toast(T(`“${n}” नाम राखियो।`, `Named “${n}”.`)); R().render(); }
  function click(e) { const b = e.target.closest("button"), d = b?.dataset; if (!d) return; if (d.name) keep(d.name); else if ("other" in d) { const f = b.closest("section").querySelector("form"); f.hidden = false; f.querySelector("input").focus(); } else if (d.no) { ((st().settings ||= {}).placeNo ||= []).push(d.no); app().persist(); card(); } }
  window.MeroPaila = { timeline, stops, often, month, card };
})();
