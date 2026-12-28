/* Mero Diary · कम्पास: one reader of the phone's direction sensor for every page, and the compass itself (trip tools, आकाश).
   MeroCompass.watch(cb) → stop(); cb(heading 0–360 from north, or null when the phone gives none). Works without internet. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), RAD = Math.PI / 180, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const DIR = [["उत्तर", "North"], ["उत्तर-पूर्व", "North-east"], ["पूर्व", "East"], ["दक्षिण-पूर्व", "South-east"], ["दक्षिण", "South"], ["दक्षिण-पश्चिम", "South-west"], ["पश्चिम", "West"], ["उत्तर-पश्चिम", "North-west"]], dir = a => T(...DIR[Math.round((((a % 360) + 360) % 360) / 45) % 8]), CARD = () => en() ? ["N", "E", "S", "W"] : ["उ", "पू", "द", "प"];
  const turnTo = (a, b) => ((b - a + 540) % 360) - 180;   // the short way round

  /* ── the sensor ── */
  function watch(cb) {
    let v = null, on = true, got = 0; const S = window.MeroSkyAR;
    function turn(e) {
      let a = e.alpha; if (typeof e.webkitCompassHeading === "number") a = 360 - e.webkitCompassHeading; else if (e.type === "deviceorientation" && e.absolute !== true) return; if (a == null || !Number.isFinite(a)) return;
      let h; if (e.beta == null) h = 360 - a; else {   // flat: where the top of the phone points; held up: where its back points
        const b = S.basisFromDevice(a, e.beta, e.gamma || 0, screen.orientation?.angle || 0); const f = Math.abs(b.f[2]) > .7 ? b.u.map(x => x * (b.f[2] > 0 ? -1 : 1)) : b.f; h = Math.atan2(f[0], f[1]) / RAD;
      }
      h = (h + 360) % 360; got = 1; v = v == null ? h : (v + turnTo(v, h) * .25 + 360) % 360; if (on) cb(v);
    }
    addEventListener("deviceorientationabsolute", turn); addEventListener("deviceorientation", turn); try { DeviceOrientationEvent.requestPermission?.().catch(() => {}); } catch {}
    const t = setTimeout(() => { if (on && !got) cb(null); }, 1600);
    return () => { on = false; clearTimeout(t); removeEventListener("deviceorientationabsolute", turn); removeEventListener("deviceorientation", turn); };
  }

  /* ── the dial: a turning card with fine marks; marks = [{ az, svg | c, n }] sit on its edge ── */
  const ticks = (() => { let s = ""; for (let a = 0; a < 360; a += 5) { const r = a % 90 ? a % 30 ? 128 : 124 : 121; s += `<path class="${a % 30 ? "" : "b"}" transform="rotate(${a} 150 150)" d="M150 ${150 - 134}V${150 - r}"/>`; } return s; })();
  function dial(marks = []) {
    return `<svg class="cp-dial" viewBox="0 0 300 300" role="img" aria-label="${T("कम्पास", "Compass")}"><circle class="rim" cx="150" cy="150" r="141"/><g class="cp-card">${ticks}${CARD().map((c, i) => `<g transform="rotate(${i * 90} 150 150)"><text class="${i ? "" : "n"}" x="150" y="52" data-up="${i * 90}">${c}</text></g>`).join("")}${[30, 60, 120, 150, 210, 240, 300, 330].map(a => `<g transform="rotate(${a} 150 150)"><text class="d" x="150" y="44">${np(a)}</text></g>`).join("")}${marks.map((m, i) => `<g class="cp-m" transform="rotate(${m.az.toFixed(1)} 150 150)"><circle cx="150" cy="70" r="5.500" style="fill:${m.c}"/>${marks.slice(0, i).some(o => Math.abs((o.az - m.az + 540) % 360 - 180) < 24) ? "" : `<text class="t" x="150" y="88">${esc(m.n)}</text>`}</g>`).join("")}<path class="nd" d="M150 98L160 150H140Z"/><path class="sd" d="M150 202L160 150H140Z"/><circle class="hub" cx="150" cy="150" r="4"/></g><path class="cp-top" d="M150 3l8 13h-16z"/></svg>`;
  }
  const setDial = (box, h) => { const g = $(".cp-card", box); if (!g) return; const was = +g.dataset.a || 0, a = was + turnTo(((was % 360) + 360) % 360, (360 - h) % 360); g.dataset.a = a; g.style.transform = `rotate(${a}deg)`; };

  /* ── the page ── */
  function open(back) {
    const N = window.MeroTools, gps = (window.MeroApp.state.locationHistory || []).filter(r => r.source === "gps" && Number.isFinite(r.latitude)); let at = N.last?.() || null, stop = null, h = null, none = false, wid = null;
    const trip = (window.MeroApp.state.trips || []).find(t => !t.end), own = window.MeroApp.state.settings.savedPlaces || [], home = own.find(p => p.k === "home"), first = trip && gps.filter(r => r.timestamp >= trip.start).sort((a, b) => a.timestamp - b.timestamp)[0];
    const aims = () => { if (!at) return []; const o = [], add = (p, n, c) => { const la = p.latitude ?? p.lat, lo = p.longitude ?? p.lon; if (!Number.isFinite(la)) return; const q = { latitude: la, longitude: lo }, km = window.MeroRecords.km(at, q); if (km > .05) o.push({ az: N.bearing(at, q), km, n, c }); }; if (trip?.next && Number.isFinite(trip.next.latitude)) add(trip.next, trip.next.name || T("गन्तव्य", "Goal"), "var(--theme-accent,#C40014)"); if (first) add(first, T("यात्रा सुरु", "Start"), "#1d7a4b"); if (home) add(home, T("घर", "Home"), "currentColor"); return o; };
    const sun = () => { const la = at?.latitude ?? 27.7172, lo = at?.longitude ?? 85.324; try { const s = window.MeroSkyAR.sky(Date.now(), la, lo, window.MeroSolar, window.KabijwePanchang).list.find(x => x.name === "सूर्य"); return s && s.alt > 0 ? s : null; } catch { return null; } };
    const B = N.sheet(T("कम्पास", "Compass"), `<div class="cp"><p class="cp-h" aria-live="off"><b data-d>…</b><span data-w></span></p><div data-dial></div><p class="cp-say" data-say role="status"></p><div class="cp-aims" data-aims></div><dl class="cp-at" data-at></dl></div>`, back);
    const paint = () => {
      const A = aims(), s = sun(); $("[data-dial]", B).innerHTML = dial([...A, ...(s ? [{ az: s.az, n: T("घाम", "Sun"), c: "#f2a900" }] : [])]); if (h != null) setDial(B, h);
      $("[data-aims]", B).innerHTML = A.map(a => `<p><i style="background:${a.c}"></i><b>${esc(a.n)}</b><span>${dir(a.az)} · ${np(a.km < 1 ? Math.round(a.km * 100) * 10 + T(" मि.", " m") : (a.km < 10 ? a.km.toFixed(1) : Math.round(a.km)) + T(" कि.मि.", " km"))}</span></p>`).join("");
      const f = (v, p, n) => `${np(Math.abs(v).toFixed(5))}° ${T(v < 0 ? n[0] : p[0], v < 0 ? n[1] : p[1])}`;
      $("[data-at]", B).innerHTML = at ? `<div><dt>${T("ठाउँ", "Place")}</dt><dd>${f(at.latitude, ["उत्तर", "N"], ["दक्षिण", "S"])}<br>${f(at.longitude, ["पूर्व", "E"], ["पश्चिम", "W"])}</dd></div>${Number.isFinite(at.altitudeM) ? `<div><dt>${T("उचाइ", "Height")}</dt><dd>${np(Math.round(at.altitudeM))} ${T("मि.", "m")}</dd></div>` : ""}` : "";
      if (none) { $("[data-d]", B).textContent = T("दिशा आएन", "No direction"); $("[data-w]", B).textContent = ""; $("[data-say]", B).textContent = s ? T(`यो फोनले दिशा दिएन। अहिले घाम ${dir(s.az)}तिर छ, त्यही हेरेर मिलाउनुहोस्।`, `This phone gives no direction. The sun is in the ${dir(s.az).toLowerCase()} now; use that.`) : T("यो फोनले दिशा दिएन। माथि उत्तर मानेर हेर्नुहोस्।", "This phone gives no direction. Take the top as north."); }
    };
    paint(); let said = false;
    stop = watch(x => { if (!B.isConnected) return stop?.(); if (x == null) { none = true; return paint(); } if (none) { none = false; paint(); } h = x; const d = Math.round(x) % 360; $("[data-d]", B).textContent = np(d) + "°"; $("[data-w]", B).textContent = dir(x); setDial(B, x); if (!said) { said = true; $("[data-say]", B).textContent = T("फोन समतल राख्नुहोस्। नमिले हावामा ८ आकारमा घुमाउनुहोस्।", "Keep the phone flat. If it is off, move it in a figure 8."); } });
    try { wid = navigator.geolocation?.watchPosition(p => { if (!B.isConnected) return end(); at = { latitude: p.coords.latitude, longitude: p.coords.longitude, altitudeM: p.coords.altitude }; paint(); }, () => {}, { enableHighAccuracy: true, maximumAge: 10000 }); } catch {}
    const end = () => { stop?.(); if (wid != null) navigator.geolocation.clearWatch(wid); wid = null; }; N.onLeave(end);
  }
  window.MeroCompass = { watch, dial, setDial, open, dir, turnTo, CARD };
})();
