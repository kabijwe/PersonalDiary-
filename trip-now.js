/* Mero Diary · यात्राको छिटो टिपोट: while a trip runs, one small strip asks one question and takes the answer by typing, by Nepali
   voice or as a photo. It stands on the app's own lock screen (writing only, nothing kept is shown there), on the home page (a sheet)
   and, as a notification, on the phone's lock screen. What is spoken about plans becomes the itinerary, line by line; "रु १५०" in a
   note is kept as an expense too. trip.updates[] = { id, created, day, text, photos, q } · trip.plan[] = { id, text, done } · trip.lock */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), app = () => window.MeroApp, st = () => app().state, DAY = 864e5, ZONE = 207e5, H3 = 108e5;
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), ymd = (t = Date.now()) => new Date(t + ZONE).toISOString().slice(0, 10), uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const active = () => (app()?.state?.trips || []).find(t => !t.end), locked = () => !!$(".auth-wrap"), hour = () => new Date(Date.now() + ZONE).getUTCHours(), native = () => window.MeroNative?.call, toast = m => app()?.toast?.(m);
  const dayNo = t => Math.round((Date.parse(ymd()) - Date.parse(ymd(t.start))) / DAY) + 1;

  /* ── one question at a time, by the hour ── */
  const ASK = [["go", 0, "आज कहाँ-कहाँ जाने?", "Where to today?"], ["way", 0, "बाटो र मौसम कस्तो छ?", "How are the road and the weather?"], ["at", 10, "अहिले कहाँ पुग्नुभयो?", "Where are you now?"], ["food", 10, "के खानुभयो, कति लाग्यो?", "What did you eat, and what did it cost?"],
    ["see", 15, "आज देखेको राम्रो कुरा?", "Something good you saw today?"], ["met", 15, "बाटोमा को भेटिनुभयो?", "Who did you meet on the way?"], ["stay", 18, "आज कहाँ बस्ने?", "Where are you staying tonight?"], ["best", 18, "आजको सम्झिने क्षण?", "The moment to remember today?"]], MORE = ["", 0, "अहिले के हुँदै छ?", "What is happening now?"];
  let turn = 0;
  function question(t) {
    const d = ymd(), done = new Set([...(t.updates || []).filter(u => u.day === d).map(u => u.q), ...(t.asked?.d === d ? t.asked.q : [])]), h = hour(), left = ASK.filter(a => a[1] <= h && !done.has(a[0])).sort((a, b) => b[1] - a[1]), l = [...left, MORE]; return l[turn % l.length];
  }
  const said = q => T(q[2], q[3]);

  /* ── understanding what was said ── */
  // "भोलि पोखरा जाने त्यसपछि सारङकोट हेर्ने अनि फेवाताल" → three lines; speech has no commas, so a finished "…ने" also ends one
  const KEEP = "ठाउँ|कुरा|बेला|समय|काम|योजना|बाटो|मान्छे|छ|हो|भनेर|भए|र|वा|पनि|मन|होटल";
  const plans = s => String(s || "").replace(/(^|\s)(?:त्यसपछि|त्यस पछि|त्यसपछी|अनि|and then|then)(?=\s|$)/gi, "$1,").replace(new RegExp(`([\\u0900-\\u097F]+ने)\\s+(?!(?:${KEEP})(?=\\s|$))`, "g"), "$1,").split(/[,;।\n]+/).map(x => x.replace(/^\s*(?:र|and)\s+/, "").replace(/\s+/g, " ").trim()).filter(x => x.length > 1).map(x => [...x].slice(0, 80).join("")).slice(0, 15);
  const val = s => +String(s).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).replace(/,/g, "") || 0, N = "([\\d०-९][\\d०-९,]*(?:\\.[\\d०-९]+)?)", AMT = new RegExp(`(?:रु\\.?|रुपैयाँ|rs\\.?|npr)\\s*${N}|${N}\\s*(?:रुपैयाँ|रूपैयाँ|रुपैँया|रुपिया|रुपियाँ|रु(?![\\u0900-\\u097F])|rupees|rs\\b)`, "gi");
  const amount = s => { let n = 0; for (const m of String(s || "").matchAll(AMT)) n += val(m[1] || m[2]); return n; };

  function save(o) {   // o = { text, q, photos, id, at, plan }
    const t = active(), text = String(o.text || "").trim().slice(0, 2000), photos = o.photos || []; if (!t || (!text && !photos.length)) return null; if (o.id && (t.updates || []).some(u => u.id === o.id)) return null;
    const at = o.at || Date.now(); if (o.q) { const d = ymd(at); if (t.asked?.d !== d) t.asked = { d, q: [] }; t.asked.q.push(o.q); }
    if (o.q === "go" && text && !photos.length) { const l = plans(text); l.forEach(x => (t.plan ||= []).push({ id: uid("p"), text: x, done: false })); done(); return T(`योजनामा ${np(l.length)} कुरा थपियो`, `${l.length} added to the plan`); }
    const u = { id: o.id || uid("u"), created: at, day: ymd(at), text, photos, q: o.q || undefined }, a = amount(text), here = (st().locationHistory || []).filter(p => p.source === "gps" && Math.abs(at - p.timestamp) < 36e5).pop(); if (here) u.place = String(window.MeroRecords?.nameOf?.(here) || here.place || "").split(",")[0].trim() || undefined;
    if (a > 0) { const x = { id: uid("x"), created: at, date: u.day, type: "expense", amount: a, note: text.replace(AMT, " ").replace(/\s+/g, " ").trim().slice(0, 40) || T("यात्रा खर्च", "Trip expense"), tripId: t.id }, g = window.MeroMoneyAI?.guess?.(x); x.cat = g?.cat || "travel"; (st().expenses ||= []).push(x); u.expenseId = x.id; }
    (t.updates ||= []).push(u); done(); return a > 0 ? T(`थपियो, रु ${np(a.toLocaleString("en-IN"))} खर्चमा पनि`, `Added, with Rs ${a.toLocaleString("en-IN")} spent`) : T("थपियो", "Added");
  }
  function done() { turn = 0; app().persist(); window.MeroTrips?.render?.(); notify(); }

  /* ── voice: one listener for every box ── */
  let rec = null;
  function listen(get, btn, after) {
    if (rec) return rec.stop(); const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast(T("यो ब्राउजरमा बोलेर लेख्न मिल्दैन। Chrome मा खोल्नुहोस्, वा किबोर्डको माइक थिच्नुहोस्।", "This browser cannot listen. Use Chrome, or the microphone on your keyboard."));
    const r = rec = new SR(), had = (get()?.value || "").trim(); let words = ""; r.lang = en() ? "en-US" : "ne-NP"; r.interimResults = true; r.continuous = false;
    r.onresult = e => { words = [...e.results].map(x => x[0].transcript).join(" ").trim(); const i = get(); if (i) { i.value = (had ? had + " " : "") + words; i.dispatchEvent(new Event("input", { bubbles: true })); } };
    r.onerror = e => { if (e.error !== "aborted") toast(e.error === "not-allowed" ? T("माइक्रोफोन अनुमति दिनुहोस्।", "Please allow the microphone.") : e.error === "network" ? T("बोलेर लेख्न इन्टरनेट चाहिन्छ। अहिले टाइप गर्नुहोस्।", "Voice needs the internet. Please type for now.") : T("बुझिएन, फेरि बोल्नुहोस्।", "Not understood, please say it again.")); };
    r.onend = () => { rec = null; document.querySelectorAll(".tn-mic.on").forEach(b => b.classList.remove("on")); if (words) after?.(words); }; try { r.start(); btn?.classList.add("on"); navigator.vibrate?.(8); } catch { rec = null; }
  }
  const IC = { mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>', go: '<path d="M5 12h14M13 6l6 6-6 6"/>' }, svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  const micBtn = (for_, label) => `<button type="button" class="tn-mic" data-tn-mic="${for_}" aria-label="${label || T("बोलेर लेख्नुहोस्", "Speak")}">${svg("mic")}</button>`;

  /* ── the strip ── */
  let pics = [];
  function strip(host, lock) {
    const t = active(); if (!t) { host.replaceChildren(); return; } const q = question(t), keep = $(".tn-in", host)?.value || "", nx = !lock && (t.plan || []).find(p => !p.done);
    host.innerHTML = `<section class="tn" data-no-i18n><div class="tn-h"><i></i><b>${esc(t.name)}</b><span>${T("दिन " + np(dayNo(t)), "Day " + dayNo(t))}</span></div>
      <div class="tn-q"><b>${esc(said(q))}</b><button type="button" data-tn="next">${T("अर्को", "Next")}</button></div>
      <div class="tn-box"><button type="button" data-tn="cam" aria-label="${T("फोटो", "Photo")}">${svg("cam")}</button><textarea class="tn-in" rows="1" maxlength="2000" aria-label="${esc(said(q))}" placeholder="${T("लेख्नुहोस्…", "Write…")}">${esc(keep)}</textarea>${micBtn(".tn-in")}<button type="button" class="tn-go" data-tn="save" aria-label="${T("राख्नुहोस्", "Save")}">${svg("go")}</button></div>
      <p class="tn-s" role="status"></p><input type="file" accept="image/*" multiple hidden>
      ${lock ? "" : `${nx ? `<label class="tn-nx"><input type="checkbox" data-pl="${esc(nx.id)}"><span>${T("अब: ", "Next: ")}${esc(nx.text)}</span></label>` : ""}<div class="tn-ft"><label><input type="checkbox" data-tn-lock${t.lock === false ? "" : " checked"}><span>${T("लक स्क्रिनमा राख्ने", "Keep on the lock screen")}</span></label><button type="button" data-tn="trip">${T("पूरा यात्रा", "Whole trip")} ›</button></div>`}</section>`;
    host.dataset.q = q[0]; host.dataset.lock = lock ? 1 : ""; hint(host); grow($(".tn-in", host));
  }
  const grow = x => { x.style.height = "auto"; x.style.height = Math.min(120, Math.max(44, x.scrollHeight)) + "px"; };
  function hint(host, msg) {
    const s = $(".tn-s", host), v = $(".tn-in", host)?.value || "", a = host.dataset.q === "go" ? 0 : amount(v), l = host.dataset.q === "go" && v.trim() ? plans(v) : []; if (!s) return;
    s.textContent = msg || (pics.length ? T(`${np(pics.length)} फोटो तयार`, `${pics.length} photo(s) ready`) : a ? T(`रु ${np(a.toLocaleString("en-IN"))} खर्चमा पनि राखिन्छ`, `Rs ${a.toLocaleString("en-IN")} goes to expenses too`) : l.length > 1 ? T("योजना: ", "Plan: ") + l.join(" → ") : "");
  }
  function put(host) {
    const i = $(".tn-in", host), text = i.value, m = save({ text, q: host.dataset.q, photos: pics }); if (!m) { i.focus(); return; } pics = []; i.value = ""; strip(host, !!host.dataset.lock); hint(host, "✓ " + m); navigator.vibrate?.(12);
  }
  function wire(host) {
    host.addEventListener("input", e => { if (e.target.matches(".tn-in")) { grow(e.target); hint(host); } });
    host.addEventListener("keydown", e => { if (e.target.matches(".tn-in") && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); put(host); } });
    host.addEventListener("change", async e => {
      const t = active(); if (!t) return; if (e.target.type === "file") { try { for (const f of [...e.target.files].slice(0, 6)) pics.push(await window.MeroTrips.shrink(f)); } catch (x) { toast(x.message); } e.target.value = ""; return hint(host); }
      if (e.target.dataset.pl) { const p = t.plan.find(x => x.id === e.target.dataset.pl); if (p) { p.done = true; done(); strip(host); } } if ("tnLock" in e.target.dataset) { t.lock = e.target.checked; app().persist(); notify(); if (t.lock) permit(); }
    });
    host.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return; if (b.dataset.tnMic) return listen(() => $(".tn-in", host), b);
      const a = b.dataset.tn; if (a === "next") { turn++; strip(host, !!host.dataset.lock); } else if (a === "cam") $("input[type=file]", host).click(); else if (a === "save") put(host); else if (a === "trip") { dlg.close(); app().showPage("records"); window.MeroRecordsTab?.("trips"); }
    });
  }
  let dlg = null;
  function open() {
    if (!active() || locked()) return false; if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "tripNow"; dlg.className = "sy tn-dlg"; dlg.setAttribute("aria-label", T("यात्राको टिपोट", "Trip note")); const d = document.createElement("div"); dlg.append(d); document.body.append(dlg); wire(d); dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); }); dlg.addEventListener("close", () => { rec?.abort?.(); pics = []; }); }
    strip(dlg.firstChild); if (!dlg.open) dlg.showModal(); return true;
  }
  // the app's own lock: the strip stands above the password and can only add
  function onLock() { const w = $(".auth-wrap"), c = w && $("#li-pass", w)?.closest(".auth-card"); if (!c || $(".tn-lock", w)) return; const t = active(); if (!t || t.lock === false) return; const d = document.createElement("div"); d.className = "tn-lock"; c.before(d); w.classList.add("has-trip"); wire(d); strip(d, true); }

  /* ── the phone's lock screen ── */
  const granted = () => "Notification" in window && Notification.permission === "granted";
  async function permit() { try { if (native()) await native()("trip.allow"); else if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission(); } catch {} notify(); }
  let shown = "";
  async function notify(ring) {
    const t = active(), on = t && t.lock !== false, q = t && question(t); try {
      if (native()) return void await native()(on ? "trip.show" : "trip.hide", on ? { title: t.name + " · " + T("दिन " + np(dayNo(t)), "Day " + dayNo(t)), text: said(q), q: q[0], reply: T("लेख्नुहोस्", "Write"), open: T("बोल्नुहोस्", "Speak"), hint: T("यहाँ लेख्नुहोस्", "Write here"), asks: ASK.map(a => ({ q: a[0], h: a[1], t: said(a) })), done: T("थपियो ✓", "Added ✓") } : {});
      const reg = await navigator.serviceWorker?.getRegistration(); if (!reg) return; if (!on) { shown = ""; (await reg.getNotifications({ tag: "mero-trip" })).forEach(n => n.close()); return; } if (!granted()) return;
      const key = t.id + q[0] + ymd(); if (!ring && key === shown && (await reg.getNotifications({ tag: "mero-trip" })).length) return; shown = key;
      await reg.showNotification(t.name + " · " + T("दिन " + np(dayNo(t)), "Day " + dayNo(t)), { body: said(q), tag: "mero-trip", silent: !ring, renotify: !!ring, requireInteraction: true, icon: "icons/icon.svg", data: { trip: true, q: q[0], ok: T("थपियो ✓", "Added ✓") }, actions: [{ action: "tripnote", type: "text", title: T("लेख्नुहोस्", "Write"), placeholder: said(q) }, { action: "tripopen", title: T("बोल्नुहोस्", "Speak") }] });
    } catch (e) { console.warn("trip-now", e); }
  }
  // answers given on the lock screen wait here until the app is open
  let busy = false;
  async function drain() {
    if (busy || !app()?.state || !active()) return; busy = true; let n = 0; try {
      if (native()) { for (const x of await native()("trip.take") || []) if (save({ ...x })) n++; }
      else if (window.caches && await caches.has("mero-trip-notes")) { const c = await caches.open("mero-trip-notes"); for (const r of await c.keys()) { const x = await (await c.match(r)).json(); if (save({ text: x.text, q: x.q, id: x.id, at: x.at })) n++; await c.delete(r); } }
    } catch (e) { console.warn("trip-now", e); } busy = false; if (n) toast(T(`लक स्क्रिनबाट ${np(n)} टिपोट थपियो`, `${n} note(s) added from the lock screen`));
  }
  // three hours without a word, by day: one gentle call
  function remind() { const t = active(), h = hour(); if (!t || t.lock === false || h < 7 || h > 20) return; const last = Math.max(t.start, t.rung || 0, ...(t.updates || []).map(u => u.created || 0)); if (Date.now() - last < H3) return; t.rung = Date.now(); app().persist(); notify(true); }

  /* ── the boxes on the phone's home screen ── */
  async function moods() {   // moods touched there; each keeps its own time
    if (!native() || !window.MeroMind) return; let l; try { l = await native()("home.take"); } catch { return; } let n = 0;
    for (const x of Array.isArray(l) ? l : []) { const r = /^\d{4}-\d\d-\d\d$/.test(x.day) && window.MeroMind.record(x.mood, { d: x.day }); if (r) { r.t = +x.t || Date.now(); n++; } } if (n) { app().persist(); toast(T("होम स्क्रिनको मन राखियो", "Mood from the home screen kept")); }
  }
  function goHome(what) {
    const w = setInterval(() => { if (locked() || !window.MeroMind || !window.MeroExpenses) return; clearInterval(w); if (document.querySelector("dialog[open]") && what !== "trip") return; if (what === "mind") app().showPage("mind"); else if (what === "exp") window.MeroExpenses.openSheet("expense"); else if (what === "txt") { if (!open()) app().openEditor(); } else if (!open()) { app().showPage("records"); } }, 200);
  }

  function boot() {
    if (!app()?.state) return setTimeout(boot, 200); onLock(); new MutationObserver(onLock).observe(document.body, { childList: true });
    const want = () => { const go = setInterval(() => { if (!active()) return clearInterval(go); if (!locked()) { clearInterval(go); open(); } }, 400); }; if (/[?&]rec=1/.test(location.search)) { history.replaceState(history.state, "", location.pathname); const w = setInterval(() => { if (!locked()) { clearInterval(w); window.MeroTrips?.quick(); } }, 500); } if (/[?&]trip=1/.test(location.search)) { history.replaceState(history.state, "", location.pathname); want(); }
    navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.type === "TRIP_NOTES") drain(); if (e.data?.type === "TRIP_OPEN") want(); }); window.MeroNativeEvent = n => { if (n === "trip.open") want(); if (n === "trip.notes") drain(); if (n === "track.new") window.MeroTrips?.importPoints(); if (n === "track.rec") window.MeroTrips?.quick(); if (n === "home.mood") moods(); else if (/^home\./.test(n)) goHome(n.slice(5)); };
    const g = /[?&]go=(exp|txt|trip|mind)/.exec(location.search); if (g) { history.replaceState(history.state, "", location.pathname); goHome(g[1]); }
    document.addEventListener("click", e => { const b = e.target.closest("[data-tn-for]"); if (b) listen(() => $(b.dataset.tnFor), b, () => { if (b.dataset.tnAfter) $(b.dataset.tnAfter)?.click(); }); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) notify(); else { drain(); moods(); } }); setInterval(() => { remind(); if (!document.hidden) drain(); }, 6e4); setTimeout(() => { drain(); moods(); notify(); }, 1500);
  }
  window.MeroTripNow = { open, save, plans, amount, listen, notify, permit, drain, remind, ask: () => { const t = active(); return t ? said(question(t)) : ""; }, dayNo, mic: (sel, after) => `<button type="button" class="tn-mic" data-tn-for="${sel}"${after ? ` data-tn-after="${after}"` : ""} aria-label="${T("बोलेर लेख्नुहोस्", "Speak")}">${svg("mic")}</button>` };
  boot();
})();
