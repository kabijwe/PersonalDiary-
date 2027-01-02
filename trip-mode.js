/* यात्रा मोड: while a trip runs, a slim bar stays on top of every page (record, speak, open the trip) and the app uses less data and battery.
   It starts with the trip and ends with it. Choices: settings.tripMode = { on, data, battery, big }. */
(() => {
  "use strict";
  const app = () => window.MeroApp, st = () => app().state, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => T(String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), String(s));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), active = () => (app()?.state?.trips || []).find(t => !t.end), opt = () => ({ on: true, data: true, battery: true, big: false, ...st().settings.tripMode });
  const SW = [["on", ["यात्रा मोड", "Trip mode"], ["यात्रा सुरु हुँदा आफैँ खुल्छ, सकिएपछि आफैँ बन्द हुन्छ", "Opens with the trip and closes with it"]], ["full", ["पुरै पर्दामा", "Whole screen"], ["यात्राका सबै कुरा एउटै पर्दामा आफैँ खुल्छ", "Everything about the trip opens on one screen"]], ["data", ["कम डाटा", "Less data"], ["साथीको फोटो थिचेपछि मात्र, मौसम र फिड कम पटक", "Friends' photos on a tap; weather and feed less often"]], ["battery", ["कम ब्याट्री", "Less battery"], ["चल्ने चित्र बन्द", "Moving pictures are off"]], ["big", ["ठुला अक्षर", "Larger letters"], ["घाममा र हिँड्दा पढ्न सजिलो", "Easier in the sun and on the move"]]];
  const bar = document.createElement("div"); bar.id = "tripBar"; bar.hidden = true; bar.dataset.noI18n = ""; (document.querySelector("#nowBars") || (() => { const w = document.createElement("div"); w.id = "nowBars"; document.querySelector(".topbar").after(w); return w; })()).append(bar);
  const page = () => document.querySelector(".page.active"), card = () => { const h = page()?.id === "page-home" && document.querySelector("#homeSteps.tw"); return !!(h && h.offsetHeight); }, onTrip = () => { const p = page(); return p?.id === "page-records" && p.dataset.tab === "trips"; };
  let was = "", calm = null;
  function draw() {
    if (!app()?.state?.settings) return; const t = active(), o = opt(), on = !!t && o.on, root = document.documentElement;
    document.body.classList.toggle("trip-calm", on && o.battery); if (on && o.big) root.dataset.fontScale = "xlarge"; else if (calm) root.dataset.fontScale = st().settings.fontScale || "normal"; calm = on && o.big;
    const show = on && !onTrip() && !card() && !window.MeroTripFull?.on, m = show && window.MeroTrips?.metrics((st().locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude) && h.timestamp >= t.start)).dist || 0;
    const key = [show, t?.name, m.toFixed(1), en()].join("|"); if (key === was) return; was = key; const flip = bar.hidden === show; bar.hidden = !show;
    if (show) bar.innerHTML = `<button type="button" data-m="open"><b>${esc(t.name)}</b><small>${T("दिन " + np(window.MeroTripNow?.dayNo(t) || 1), "Day " + (window.MeroTripNow?.dayNo(t) || 1))} · ${np(m.toFixed(1))} ${T("कि.मि.", "km")}</small></button><button type="button" data-m="rec">${T("रेकर्ड", "Record")}</button><button type="button" data-m="say">${T("लेख्नुहोस्", "Write")}</button>`;
    if (flip) window.dispatchEvent(new Event("resize"));
  }
  bar.addEventListener("click", e => { const m = e.target.closest("[data-m]")?.dataset.m; if (m === "rec") window.MeroTrips.captureNow(); else if (m === "say") window.MeroTripNow.open(); else if (m) window.MeroTripFull.open(); });
  function open() {
    const o = opt(), B = window.MeroTools.sheet(T("यात्रा मोड", "Trip mode"), SW.map(([k, n, d]) => `<label class="st-row st-toggle"><span>${T(...n)}<small>${T(...d)}</small></span><input type="checkbox" data-md="${k}"${(k === "full" ? window.MeroTripFull.auto() : o[k]) ? " checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>`).join(""));
    B.onchange = e => { const k = e.target.dataset.md; if (!k) return; if (k === "full") return window.MeroTripFull.auto(e.target.checked); st().settings.tripMode = { ...opt(), [k]: e.target.checked }; app().persist(); was = ""; draw(); };
  }
  // friends' pictures wait for a tap
  document.addEventListener("click", e => { const b = e.target.closest?.("[data-fdlate]"); if (!b) return; e.stopPropagation(); const h = b.parentNode; h.querySelectorAll("img[data-src]").forEach(i => { i.src = i.dataset.src; i.removeAttribute("data-src"); }); h.classList.remove("late"); b.remove(); }, true);
  window.MeroTripMode = { open, draw, get on() { return opt().on; }, get data() { return !!(active() && opt().on && opt().data); } };
  setInterval(() => document.hidden || draw(), 1500); const w = setInterval(() => { if (app()?.state?.settings) { clearInterval(w); draw(); } }, 200);
  document.addEventListener("click", () => setTimeout(draw, 60));
})();
