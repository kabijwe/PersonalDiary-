/* Mero Diary · एक क्षण: what is shown on top of the day sheet, opened by the small red dot of a GPS record or a diary page.
   The moment, the place (how often, since when) and that whole day in plain lines; a note, who one was with and photos can be added
   to a record here. record.note, record.with = text · record.photos = [data URL]. The long tables of app.js follow under it. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), app = () => window.MeroApp, st = () => app().state, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), num = v => np(Math.round(+v || 0).toLocaleString("en-IN")), rs = v => T("रु ", "Rs ") + num(v), tr = s => en() ? window.MeroLang?.t(s) || s : s, ymd = t => new Date(t + 207e5).toISOString().slice(0, 10);
  const rows = () => (st().locationHistory || []).filter(r => r.source === "gps" && Number.isFinite(r.latitude) && Number.isFinite(r.longitude) && r.timestamp), rec = id => rows().find(r => r.id === id), km = (a, b) => window.MeroRecords.km(a, b);
  const WD = [["आइतबार", "Sunday"], ["सोमबार", "Monday"], ["मङ्गलबार", "Tuesday"], ["बुधबार", "Wednesday"], ["बिहीबार", "Thursday"], ["शुक्रबार", "Friday"], ["शनिबार", "Saturday"]], bs = t => { const b = window.KabijwePanchang.bsEstimate(t, 12); return `${np(b.day)} ${tr(b.monthName)} ${np(b.year)}`; };
  const hm = t => { const d = new Date(t + 207e5), h = d.getUTCHours(), m = String(d.getUTCMinutes()).padStart(2, "0"); return en() ? `${h % 12 || 12}:${m} ${h < 12 ? "am" : "pm"}` : `${h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "बेलुका" : "राति"} ${np(h % 12 || 12)}:${np(m)}`; };
  const far = k => k < 1 ? np(Math.round(k * 100) * 10) + T(" मि.", " m") : np(k < 10 ? k.toFixed(1) : Math.round(k)) + T(" कि.मि.", " km"), long = ms => { const m = Math.round(ms / 6e4); return m < 60 ? np(m) + T(" मिनेट", " min") : m < 2880 ? np(Math.floor(m / 60)) + T(" घण्टा", " h") + (m % 60 && m < 1440 ? " " + np(m % 60) + T(" मिनेट", " min") : "") : np(Math.round(m / 1440)) + T(" दिन", " days"); };
  const same = (a, b) => km(a, b) < .1, good = v => v && !/--|लोड|सेवा|स्थान|उपलब्ध|विवरण/.test(v);

  function facts(r, c) {
    const o = [], h = r?.altitudeM ?? c.altitudeM, add = (k, v) => v && o.push(`<div><dt>${k}</dt><dd>${v}</dd></div>`); if (Number.isFinite(h)) add(T("उचाइ", "Height"), num(h) + T(" मि.", " m"));
    if (good(c.weatherTemp) || good(c.weatherCondition)) add(T("मौसम", "Weather"), esc([good(c.weatherTemp) && np(c.weatherTemp), good(c.weatherCondition) && tr(c.weatherCondition)].filter(Boolean).join(" ")));
    if (r) { const p = rows().filter(x => x.timestamp < r.timestamp).reduce((a, b) => !a || b.timestamp > a.timestamp ? b : a, null), d = p && km(p, r); if (p && r.timestamp - p.timestamp < 864e5) add(T("अघिल्लोबाट", "Since the last"), d < .05 ? T(long(r.timestamp - p.timestamp) + "देखि यहीँ", long(r.timestamp - p.timestamp) + " here") : far(d) + ` <small>${long(r.timestamp - p.timestamp)}</small>`); if (Number.isFinite(r.accuracyM)) add(T("GPS को फरक", "GPS within"), num(r.accuracyM) + T(" मि.", " m")); }
    return o.length ? `<dl class="mo-f">${o.join("")}</dl>` : "";
  }
  function place(r) {   // how this place stands in one's life
    const l = rows().filter(x => same(x, r)).sort((a, b) => a.timestamp - b.timestamp), days = new Set(l.map(x => ymd(x.timestamp))).size; if (l.length < 2) return `<p class="mo-p">${T("यहाँको पहिलो रेकर्ड हो।", "This is the first record here.")}</p>`;
    const a = l[0], z = l[l.length - 1]; return `<p class="mo-p"><b>${T(`${np(days)} दिन, ${np(l.length)} पटक`, `${days} ${days === 1 ? "day" : "days"}, ${l.length} times`)}</b> ${T(`यहाँ आउनुभयो। पहिलो पटक ${bs(a.timestamp)}, पछिल्लो पटक ${bs(z.timestamp)}।`, `here. First on ${bs(a.timestamp)}, last on ${bs(z.timestamp)}.`)}</p>`;
  }
  function day(d, skip) {   // that day, only what is there
    const M = window.MeroStory, o = [], add = (k, v, x = "") => v && o.push(`<li${x}><span>${k}</span><b>${v}</b></li>`), list = l => esc(l.slice(0, 4).join(", ")) + (l.length > 4 ? T(` र अरू ${np(l.length - 4)}`, ` and ${l.length - 4} more`) : "");
    const t = (st().trips || []).find(t => ymd(t.start) <= d && (!t.end || ymd(t.end) >= d)); if (t) o.push(`<li><span>${T("यात्रा", "Trip")}</span><button type="button" data-mo-trip="${esc(t.id)}">${esc(t.name)} ›</button></li>`);
    (st().entries || []).filter(e => String(e.date).slice(0, 10) === d && e.id !== skip && !e.locked).slice(0, 3).forEach(e => o.push(`<li><span>${T("पाना", "Page")}</span><button type="button" data-mo-page="${esc(e.id)}">${esc(e.title || T("शीर्षक नभएको", "Untitled"))} ›</button></li>`));
    const l = M.gps(d), pl = M.placesOf(l), m = l.length > 1 && window.MeroTrips?.metrics(l); add(T("ठाउँ", "Places"), pl.length && list(pl)); add(T("हिँडडुल", "Moved"), m && m.dist >= .1 && far(m.dist)); add(T("काम", "Work"), list(M.work(d))); add(T("बानी", "Habits"), list(M.habits(d).done.map(h => h.name)));
    const x = M.money(d, "expense"), s = x.reduce((a, q) => a + (+q.amount || 0), 0); add(T("खर्च", "Spent"), s && rs(s) + ` <small>${list([...new Set(x.map(M.about))])}</small>`); const q = st().mind?.days?.[d]; add(T("मन", "Mood"), q?.mood && esc(tr(q.mood)));
    return o.length ? `<ul class="mo-d">${o.join("")}</ul>` : "";
  }
  const pics = r => (r.photos || []).map((p, i) => `<span class="mo-ph"><img src="${esc(p)}" alt="${T("यहाँको फोटो", "Photo from here")}"><button type="button" data-mo-del="${i}" aria-label="${T("फोटो हटाउनुहोस्", "Remove photo")}">×</button></span>`).join("");
  const own = r => `<div class="mo-own"><textarea data-mo-note rows="1" maxlength="300" aria-label="${T("टिपोट", "Note")}" placeholder="${T("यहाँ के गर्नुभयो?", "What did you do here?")}">${esc(r.note || "")}</textarea><div class="mo-2"><input data-mo-with maxlength="60" value="${esc(r.with || "")}" aria-label="${T("कोसँग", "With whom")}" placeholder="${T("कोसँग हुनुहुन्थ्यो?", "Who were you with?")}"><label class="mo-add">${T("फोटो", "Photo")}<input type="file" accept="image/*" multiple hidden data-mo-pic></label></div><div class="mo-pics" data-mo-pics>${pics(r)}</div></div>`;

  function html(e) {
    try {
      const r = rec(e.id), c = e.context || {}, t = r ? r.timestamp : null, d = r ? ymd(t) : String(e.date).slice(0, 10), noon = Date.parse(d + "T06:15:00Z"), at = r || (Number.isFinite(c.latitude) && Number.isFinite(c.longitude) ? c : null), dd = day(d, e.id);
      return `<section class="mo" data-title="झलक" data-no-i18n data-mo="${esc(e.id)}"><p class="mo-w"><b>${T(...WD[new Date(d).getUTCDay()])}, ${bs(noon)}</b>${r ? `<span>${hm(t)}</span>` : e.created ? `<span>${hm(e.created)}</span>` : ""}</p>${r ? window.MeroThau.tag(r) : ""}${facts(r, c)}${window.MeroDetail?.button(e) || ""}${r ? own(r) : ""}${at ? `<h3>${T("यो ठाउँ", "This place")}</h3>${place(at)}<div class="mo-go"><a href="https://www.google.com/maps/dir/?api=1&destination=${(+at.latitude).toFixed(5)},${(+at.longitude).toFixed(5)}" target="_blank" rel="noopener noreferrer">${T("फेरि जाने बाटो", "Way there")}</a><button type="button" data-mo-copy="${(+at.latitude).toFixed(5)}, ${(+at.longitude).toFixed(5)}">${T("ठेगाना कपी", "Copy place")}</button>${r ? `<button type="button" data-mo-write>${T("यसबारे लेख्नुहोस्", "Write about it")}</button>` : ""}</div>` : ""}${dd ? `<h3>${T("त्यो दिन", "That day")}</h3>${dd}` : ""}</section>`;
    } catch (x) { console.warn("moment", x); return ""; }
  }
  function bind(box, e, close) {
    const M = $(".mo", box), r = rec(e.id); if (!M) return; const grow = x => { if (x) { x.style.height = "auto"; x.style.height = Math.max(46, x.scrollHeight + 2) + "px"; } }; grow($("[data-mo-note]", M)); let t = 0; const save = () => { clearTimeout(t); t = setTimeout(() => app().persist(), 400); }, paint = () => { $("[data-mo-pics]", M).innerHTML = pics(r); };
    M.addEventListener("input", x => { const n = x.target.dataset; if ("moNote" in n) { r.note = x.target.value.trimStart().slice(0, 300); grow(x.target); save(); } else if ("moWith" in n) { r.with = x.target.value.trim(); save(); } });
    M.addEventListener("change", async x => { if (!("moPic" in x.target.dataset)) return; const fs = [...x.target.files].slice(0, Math.max(0, 4 - (r.photos || []).length)); x.target.value = ""; if (!fs.length) return app().toast(T("यहाँ ४ वटा फोटो राख्न मिल्छ।", "Up to 4 photos fit here.")); try { for (const f of fs) (r.photos ||= []).push(await window.MeroTrips.shrink(f)); app().persist(); } catch (q) { app().toast(q.message); } paint(); });
    M.addEventListener("click", async x => {
      const b = x.target.closest("button"), n = b?.dataset; if (!n) return;
      if (n.moDel) { if (!await MeroAsk.yes(T("यो फोटो हटाउने?", "Remove this photo?"))) return; r.photos.splice(+n.moDel, 1); app().persist(); paint(); }
      else if (n.moPage) { const p = st().entries.find(q => q.id === n.moPage); close(); if (p) setTimeout(() => app().openPostView(p), 60); } else if (n.moTrip) { close(); document.querySelector(".tr-modal") || setTimeout(() => window.MeroTrips.open(n.moTrip), 60); }
      else if (n.moCopy) { try { await navigator.clipboard.writeText(n.moCopy); b.textContent = T("कपी भयो", "Copied"); } catch { app().toast(n.moCopy); } }
      else if ("moWrite" in n) { close(); setTimeout(() => { app().openEditor(); const a = $("#entryTitle"), c = $("#entryContent"); if (a) a.value = window.MeroThau.nameOf(r).split(",")[0]; c.value = [r.note, r.with && T(`${r.with}सँग थिएँ।`, `I was with ${r.with}.`)].filter(Boolean).join("\n"); c.dispatchEvent(new Event("input", { bubbles: true })); }, 60); }
    });
  }
  window.MeroMoment = { html, bind };
})();
