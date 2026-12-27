// Kabijwe service worker.
// - App shell (same-origin only) is NETWORK-FIRST so a new app.js/panchang.js is picked up on the next
//   online visit; the cache is only an offline fallback.
// - Cross-origin requests (Trisambat, Open-Meteo, BigDataCloud) are never cached here, so weather and
//   dates can never be served stale from this cache. Pages cache their own data with timestamps.
const CACHE = "kabijwe-shell-v302";
const CORE = ["./", "./index.html", "./styles.css", "./panchang.js", "./auth.js", "./extras.js", "./patro.js", "./sky-solar.js", "./sky.js", "./sky-stars.js", "./sky-3d.js", "./graha.js", "./nakshatra.js", "./day-lines.js", "./story.js", "./sky.css", "./sky-ar.js", "./sky-ar-ui.js", "./letterpad.js", "./din.js", "./din.css", "./letter-studio.js", "./page-share.js", "./year-book.js", "./auto-title.js", "./rashifal.js", "./hijje.js", "./hijje-data.js", "./home-shell.js", "./letterpad.css", "./store.js", "./app.js", "./composer.js", "./friends.js", "./feed.js", "./profile.js", "./backup.js", "./safe-copy.js", "./records.js", "./paila.js", "./records.css", "./features.js", "./features.css", "./features2.js", "./features2.css", "./features3.js", "./features3.css", "./settings-ui.js", "./patro-tabs.js", "./side-menu.js", "./nav-custom.js", "./voice-player.js", "./voice-player.css", "./gratitude.js", "./writing-tools.js", "./expenses.js", "./translit.js", "./sun-card.js", "./theme-bridge.js", "./trips.js", "./yatra.js", "./khoj.js", "./srijana.js", "./homecard.js", "./sms-money.js", "./money-insights.js", "./money-ai.js", "./period-summary.js", "./mind.js", "./mind.css", "./money.css", "./i18n-dict.js", "./i18n.js", "./share-server.js", "./sync.js", "./expenses.css", "./profile2.css", "./friends-x.css", "./manifest.webmanifest", "./icons/icon.svg"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)));
});
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.includes("/api/")) return;
  e.respondWith(
    fetch(req, { cache: "no-cache" }).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match("./index.html")))
  );
});

let bye = 0;
self.addEventListener("message", event => {
  const data = event.data || {};
  if (data.type === "BYE_CANCEL") { bye++; return; }
  // the app was left: if nobody came back after a moment, one gentle reminder
  if (data.type === "BYE") { const mine = ++bye; event.waitUntil((async () => {
    await new Promise(r => setTimeout(r, Math.min(20000, Math.max(0, +data.wait || 0))));
    if (mine !== bye || (await self.clients.matchAll({ type: "window" })).some(c => c.visibilityState === "visible")) return;
    await self.registration.showNotification("Mero Diary", { body: String(data.body || "").slice(0, 200), tag: "mero-bye", icon: "icons/icon.svg", data: { write: true } });
  })()); return; }
  if (data.type !== "SHOW_REMINDER_NOTIFICATION") return;
  const title = typeof data.title === "string" ? data.title : "Mero diary · रिमाइन्डर";
  const options = data.options && typeof data.options === "object" ? data.options : {};
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener("notificationclick", event => {
  const id = event.notification.data?.reminderId, write = event.notification.data?.write, action = event.action || "";
  event.notification.close();
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({type:"window", includeUncontrolled:true}), client = list.find(c => c.visibilityState === "visible") || list[0];
    if (client) {
      if (id) client.postMessage({ type: "REMINDER_ACTION", id, action });
      if (write) client.postMessage({ type: "WRITE" });
      return action ? undefined : client.focus?.();          // "सकियो" and "१० मिनेटपछि" answer without opening the app
    }
    return self.clients.openWindow?.(id ? "./?rem=" + encodeURIComponent(id) + (action ? "&act=" + action : "") : write ? "./?write=1" : "./");
  })());
});
