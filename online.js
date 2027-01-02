/* Mero Diary · is there internet? A phone's browser sometimes says "offline" while the internet works (after a change from Wi-Fi to data, with a VPN, or in the app's own window).
   So its "no" is not believed before something outside has really been tried; its "yes" is taken as it is. */
(() => {
  "use strict";
  const get = Object.getOwnPropertyDescriptor(Navigator.prototype, "onLine")?.get; if (!get) return; const says = () => get.call(navigator); let found = false, going = null;
  const places = () => { const b = window.MeroNet?.base, l = ["https://api.open-meteo.com/v1/elevation?latitude=27.7&longitude=85.3", "https://kabijwe.github.io/PersonalDiary-/sw.js"]; if (b) l.unshift(b + "/"); return l; };
  // resolves to true when any of them answers, whatever it answers
  function look() {
    if (says()) { found = false; return Promise.resolve(true); } return going ||= (async () => { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); let ok = false;
      try { await Promise.any(places().map(u => fetch(u, { mode: "no-cors", cache: "no-store", credentials: "omit", signal: c.signal }))); ok = true; } catch {} clearTimeout(t); c.abort(); going = null; const was = found; found = ok; if (ok && !was) dispatchEvent(new Event("online")); return ok; })();
  }
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => says() || found });
  addEventListener("offline", () => { found = false; setTimeout(look, 1500); }); document.addEventListener("visibilitychange", () => { if (!document.hidden && !says()) look(); }); setInterval(() => { if (!document.hidden && !says()) look(); }, 45000); if (!says()) setTimeout(look, 1200);
  window.MeroOnline = { look, get said() { return says(); } };
})();
