// Kabijwe service worker.
// - App shell (same-origin only) is NETWORK-FIRST so a new app.js/panchang.js is picked up on the next
//   online visit; the cache is only an offline fallback.
// - Cross-origin requests (Trisambat, Open-Meteo, BigDataCloud) are never cached here, so weather and
//   dates can never be served stale from this cache. Pages cache their own data with timestamps.
const CACHE = "kabijwe-shell-v371";
const CORE = ["./", "./index.html", "./styles.css", "./ui-fonts.css", "./privacy.html", "./papers.js", "./alone.js", "./net.js", "./wide.js", "./update.js", "./leaflet.js", "./leaflet.css", "./panchang.js", "./auth.js", "./img/sat/nepal.webp", "./img/kose/stone.webp", "./img/kose/ground.webp", "./img/kose/wear.webp", "./img/pana/gaida.webp", "./img/pana/annapurna.webp", "./img/pana/bauddha.webp", "./img/pana/fewa.webp", "./img/pana/patan.webp", "./img/pana/gurans.webp", "./img/pana/sagarmatha.webp", "./img/pana/basantapur.webp", "./img/pana/khet.webp", "./img/pana/pashupati.webp", "./img/pana/dunga.webp", "./img/pana/fasidega.webp", "./img/pana/singha.webp", "./img/kagaj/pat.webp", "./img/kagaj/garmi.webp", "./img/kagaj/bihani.webp", "./img/kagaj/purano.webp", "./img/kagaj/jaleko.webp", "./img/kagaj/hariyo.webp", "./img/kagaj/saanjh.webp", "./extras.js", "./patro.js", "./sky-solar.js", "./sky.js", "./sky-now.js", "./sky-night.js", "./photo-crop.js", "./app-icon.js", "./moment.js", "./trip-full.js", "./compass.js", "./sky-stars.js", "./sky-3d.js", "./graha.js", "./nakshatra.js", "./day-lines.js", "./story.js", "./trip-now.js", "./trip-start.js", "./trip-tools.js", "./film-sky.js", "./road-way.js", "./name-pen.js", "./film-road.js", "./alarm-screen.js", "./ringer.js", "./ringer.css", "./keeper.js", "./keeper.css", "./kalam.js", "./kalam.css", "./home-boxes.js", "./kabita.js", "./kabita-photo.js", "./kabita.css", "./wp-import.js", "./bring-in.js", "./torch.js", "./torch.css", "./looks.js", "./kaam.js", "./detail.js", "./baro.js", "./nepal.js", "./nepal-map.js", "./himal.js", "./own-dialog.js", "./passstamps.js", "./covers.js", "./passphoto.js", "./card-back.js", "./passport.js", "./passport.css", "./himal-data.js", "./auto-kinds.js", "./sky.css", "./theme.css", "./breath.js", "./dhyan.js", "./dhyan.css", "./mic.js", "./online.js", "./riyaz-ear.js", "./riyaz.js", "./sound/raag.json", "./google-gps.js", "./img/kagaj/kitabpana.webp", "./img/kagaj/khula.webp", "./img/kagaj/spiral.webp", "./img/kagaj/mohar.webp", "./img/kagaj/jadibuti.webp", "./img/kagaj/sharad.webp", "./img/kagaj/yatri.webp", "./img/kagaj/lahara.webp", "./img/kagaj/gulab.webp", "./img/kagaj/phoolrekha.webp", "./img/kagaj/jirna.webp", "./img/kagaj/khata.webp", "./sky-ar.js", "./sky-ar-ui.js", "./letterpad.js", "./din.js", "./mero-ring.js", "./din.css", "./letter-studio.js", "./page-share.js", "./post-tools.js", "./book-art.js", "./book-motif.js", "./year-book.js", "./auto-title.js", "./rashifal.js", "./hijje.js", "./hijje-data.js", "./home-shell.js", "./letterpad.css", "./store.js", "./app.js", "./composer.js", "./friends.js", "./safety.js", "./talk.js", "./hub.js", "./near.js", "./here.js", "./radio.js", "./fm-more.js", "./fm.js", "./pull.js", "./auto-gps.js", "./home-own.js", "./feed.js", "./profile.js", "./backup.js", "./safe-copy.js", "./records.js", "./thau.js", "./paila.js", "./records.css", "./features.js", "./features.css", "./features2.js", "./features2.css", "./features3.js", "./features3.css", "./settings-ui.js", "./patro-tabs.js", "./side-menu.js", "./nav-custom.js", "./voice-player.js", "./voice-player.css", "./gratitude.js", "./writing-tools.js", "./expenses.js", "./translit.js", "./sun-card.js", "./theme-bridge.js", "./trips.js", "./yatra.js", "./khoj.js", "./srijana.js", "./homecard.js", "./sms-read.js", "./sms-money.js", "./money-insights.js", "./money-ai.js", "./period-summary.js", "./mind.js", "./day-ring.js", "./trip-mode.js", "./mic-all.js", "./mind.css", "./money.css", "./i18n-dict.js", "./i18n.js", "./share-server.js", "./notice.js", "./sync.js", "./safe-page.js", "./expenses.css", "./profile2.css", "./friends-x.css", "./manifest.webmanifest", "./icons/icon.svg"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))));
});
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== "mero-trip-notes" && k !== "mero-photo-whole").map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.includes("/api/") || url.pathname.startsWith("/admin")) return;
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
  const about = event.notification.data || {};
  // an answer written on the lock screen is kept here first; the app takes it in when it is open
  if (about.trip) { event.waitUntil((async () => {
    const text = typeof event.reply === "string" ? event.reply.trim().slice(0, 2000) : "", list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (event.action === "tripnote" && text) {
      const id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), c = await caches.open("mero-trip-notes"); await c.put("./trip-note-" + id, new Response(JSON.stringify({ id, at: Date.now(), q: about.q || "", text }), { headers: { "Content-Type": "application/json" } }));
      await self.registration.showNotification(event.notification.title, { body: about.ok + "  " + text.slice(0, 80), tag: "mero-trip", silent: true, requireInteraction: true, icon: "icons/icon.svg", data: { ...about, q: "" }, actions: [...(event.notification.actions || [])].map(a => ({ action: a.action, title: a.title, type: a.action === "tripnote" ? "text" : "button" })) });
      list.forEach(x => x.postMessage({ type: "TRIP_NOTES" })); return;
    }
    event.notification.close(); const w = list.find(x => x.visibilityState === "visible") || list[0]; if (w) { w.postMessage({ type: "TRIP_OPEN" }); return w.focus?.(); } return self.clients.openWindow?.("./?trip=1");
  })()); return; }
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
