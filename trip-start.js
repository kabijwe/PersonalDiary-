/* One tap starts a trip; name, way, friends, days and money are asked later, one at a time, on the running trip.
   Answers go into the trip itself (name, to, type, with, plannedDays, budget); t.told = questions answered or passed over, t.askAgain = when to ask again. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), app = () => window.MeroApp, st = () => app().state, T = (n, e) => localStorage.getItem("mero.lang") === "en" ? e : n;
  const np = s => T(String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), String(s)), dig = s => String(s).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)), esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const active = () => (st().trips || []).find(t => !t.end), rs = v => T("रु ", "Rs ") + np(v.toLocaleString("en-IN")), LATER = 30 * 6e4, OOPS = 2 * 6e4;
  /* key, question, answers [value, label], what may be typed */
  const ASK = [
    ["to", () => T("कता जाँदै हुनुहुन्छ?", "Where are you going?"), () => (st().settings?.wish || []).slice(-3).reverse().map(w => [w, T(w, window.MeroNepal?.places().find(p => p.n === w)?.e || w)]), () => T("ठाउँको नाम", "Name of the place")],
    ["by", () => T("केमा?", "How do you travel?"), () => [["hike", T("हिँडेर", "On foot")], ["road", T("गाडी / बस", "Car / bus")], ["moto", T("मोटरसाइकल", "Motorbike")], ["cycle", T("साइकल", "Bicycle")]]],
    ["who", () => T("कोसँग?", "With whom?"), () => [["एक्लै", T("एक्लै", "Alone")], ["परिवार", T("परिवार", "Family")], ["साथी", T("साथी", "Friends")]], () => T("साथीको नाम", "Their name")],
    ["days", () => T("कति दिनको?", "How many days?"), () => [1, 2, 3, 5, 7].map(d => [d, T(np(d) + " दिन", d + (d > 1 ? " days" : " day"))])],
    ["budget", () => T("कति खर्च होला?", "How much might it cost?"), () => [1000, 5000, 10000].map(v => [v, rs(v)]), () => T("रु", "Rs")]
  ];
  const left = t => ASK.filter(q => !t.told.includes(q[0]));
  function answer(t, k, v) {
    if (k === "budget") { v = Math.round(+dig(v).replace(/[^\d.]/g, "")); if (!(v > 0)) return app().toast(T("रकम अङ्कमा लेख्नुहोस्।", "Please write the amount in numbers.")); t.budget = v; }
    else if (k === "days") t.plannedDays = +v;
    else if (k === "by") { t.type = v; window.MeroTrips.pace(t); }
    else if (k === "who") t.with = v;
    else { t.to = v; if (!t.named) t.name = T(v + " यात्रा", v + " trip"); window.MeroTripNow?.notify(); }
    done(t, k);
  }
  function done(t, k) { if (!t.told.includes(k)) t.told.push(k); app().persist(); window.MeroTrips.render(); if (k === "to") window.MeroTools?.aim(); if (!left(t).length) app().toast(T("यात्राको विवरण पुरा भयो।", "The trip details are complete.")); }

  /* the card on the running trip; nothing for a trip begun with the full form */
  function card(t) {
    if (!t.told) return ""; const l = left(t), oops = Date.now() - t.start < OOPS && !(t.updates || []).length ? `<button type="button" data-ts="undo">${T("गल्तीले सुरु भयो, रद्द", "Started by mistake, cancel")}</button>` : "";
    if (!l.length || t.askAgain > Date.now()) return (l.length ? `<button type="button" class="ts-more" data-ts="now" data-no-i18n>${T(`विवरण थप्नुहोस् · ${np(l.length)} बाँकी`, `Add details · ${l.length} left`)}</button>` : "") + (oops ? `<div class="ts-foot" data-no-i18n>${oops}</div>` : "");
    const [k, q, chips, type] = l[0];
    return `<section class="ts-ask" data-ts-q="${k}" data-no-i18n><div class="ts-dots" aria-hidden="true">${ASK.map(x => `<i class="${t.told.includes(x[0]) ? "on" : ""}"></i>`).join("")}</div><b>${q()}</b><div class="ts-chips">${chips().map(([v, n]) => `<button type="button" data-ts-v="${esc(v)}">${esc(n)}</button>`).join("")}</div>
      ${type ? `<form class="ts-row"><input id="tsIn" maxlength="40" autocomplete="off" ${k === "budget" ? 'inputmode="numeric" ' : ""}placeholder="${type()}" aria-label="${type()}">${k === "budget" ? "" : window.MeroTripNow?.mic("#tsIn") || ""}<button type="submit">${T("राख्नुहोस्", "Save")}</button></form>` : ""}
      <div class="ts-foot"><button type="button" data-ts="skip">${T("यो छोड्नुहोस्", "Skip this")}</button><button type="button" data-ts="later">${T("पछि सोध्नुहोस्", "Ask me later")}</button></div>${oops ? `<div class="ts-foot">${oops}</div>` : ""}</section>`;
  }

  /* the round button: start, or back to the running trip */
  const b = document.createElement("button"); b.type = "button"; b.id = "tripFab"; b.className = "home-diary-fab"; b.hidden = true; b.dataset.noI18n = ""; $("#homeDiaryFab").after(b);
  let look = "", clock = 0;
  function fab() {
    const page = $("#page-records"), t = active(), hide = !page?.classList.contains("active") || !window.MeroTrips || (page.dataset.tab === "nepal" && !t) || (page.dataset.tab === "trips" && (!!t || !!$("#trForm"))); b.hidden = hide;
    const now = t ? "live" : "start"; if (look !== now + T(1, 2)) { look = now + T(1, 2); b.classList.toggle("live", !!t); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 20c0-7 12-5 12-12M18 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M6 22a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3"/></svg>${t ? "<span></span>" : ""}`; b.title = b.ariaLabel = t ? T("चलिरहेको यात्रा हेर्नुहोस्", "See the running trip") : T("यात्रा सुरु गर्नुहोस्", "Start a trip"); }
    clearTimeout(clock); if (t && !hide) { const m = Math.max(0, Math.floor((Date.now() - t.start) / 6e4)); b.lastChild.textContent = m < 60 ? T(np(m) + " मिनेट", m + " min") : np(Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0")); clock = setTimeout(fab, 3e4); }
  }
  b.addEventListener("click", () => { const t = active(); window.MeroRecordsTab?.("trips"); if (!t) window.MeroTrips.begin(); fab(); scrollTo(0, 0); });

  document.addEventListener("click", e => {
    const x = e.target.closest?.("[data-ts],[data-ts-v]"), t = x && active(); if (!t?.told) return; const k = x.closest("[data-ts-q]")?.dataset.tsQ, a = x.dataset.ts;
    if (!a) answer(t, k, x.dataset.tsV); else if (a === "skip") done(t, k); else if (a === "undo") window.MeroTrips.cancel(t); else { t.askAgain = a === "later" ? Date.now() + LATER : 0; app().persist(); window.MeroTrips.render(); }
  });
  document.addEventListener("submit", e => { const f = e.target.closest?.(".ts-row"); if (!f) return; e.preventDefault(); const t = active(), v = $("#tsIn").value.trim(); if (v && t) answer(t, f.closest("[data-ts-q]").dataset.tsQ, v); else $("#tsIn").focus(); });
  window.MeroTripStart = { card, fab };
})();
