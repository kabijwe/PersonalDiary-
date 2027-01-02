/* Mero Diary · the parts around the pages on a phone:
   the menu drawer (profile, every feature, settings; opened by ☰ and by the bottom bar), two shortcut buttons next to dark/light,
   the last-footstep line on the home page, and the phone's back button (page → home → "really leave?"). */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, nav = () => window.MeroNav;
  const np = v => String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const page = () => $(".page.active")?.id.replace("page-", "") || "home";
  const locked = () => !!$(".auth-wrap");
  const day = t => new Date(+new Date(t) + 207e5).toISOString().slice(0, 10);   // Nepal, 5:45 ahead
  const clock = t => {
    const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t)).split(":").map(Number);
    return (h < 4 ? "राति " : h < 12 ? "बिहान " : h < 16 ? "दिउँसो " : h < 19 ? "साँझ " : "राति ") + np((h % 12 || 12) + ":" + String(m).padStart(2, "0"));
  };
  function dialog(id, cls, label) {
    const d = document.createElement("dialog"); d.id = id; d.className = cls; d.setAttribute("aria-label", label);
    d.addEventListener("click", e => { if (e.target === d) d.close(); });   // a tap outside
    document.body.append(d); return d;
  }

  /* ───── menu drawer ───── */
  const ORDER = ["poetry", "calendar", "expenses", "reminders", "feed", "records", "tasks", "habits", "mind", "album", "sky", "letterpad"];
  /* The menu never grows: the chosen favourites (any number), everything else under "सबै सुविधा" by group.
     A new feature only needs a line in GROUPS (or none: then it lands in the last group). */
  const GROUPS = [["मेरो दिन", ["calendar", "reminders", "tasks", "habits", "mind", "breath", "dhyan", "expenses"]], ["लेख्ने, पढ्ने, गाउने", ["poetry", "letterpad", "album", "book", "story", "week", "khoj", "riyaz"]], ["औजार", ["radio", "compass", "torch", "baro", "alarm"]], ["घुमफिर र आकाश", ["records", "passport", "himal", "sky"]], ["मान्छे", ["feed", "chat"]]];
  const TOOL = { radio: ["रेडियो", "Radio", () => window.MeroFm.open()], chat: ["च्याट", "Chat", () => window.MeroHub.go("chat")], book: ["वर्षको किताब", "Year book", () => window.MeroBook.open()], baro: ["ब्यारोमिटर", "Barometer", () => window.MeroBaro.open()], khoj: ["सबैतिर खोज", "Search everything", () => window.MeroKhoj.open()], story: ["दिनको कथा", "Story of the day", () => window.MeroStory.open()], week: ["साताको कथा", "Story of the week", () => window.MeroWeek.open()], alarm: ["अलार्म", "Alarm, ringtone", () => window.MeroRinger.open()], himal: ["हिमाल चिन्ने", "Name peaks", () => window.MeroHimal.open()], compass: ["कम्पास", "Compass", () => window.MeroCompass.open()], breath: ["सास", "Breathing", () => window.MeroBreath.open()], dhyan: ["ध्यान", "Meditation", () => window.MeroDhyan.open()], riyaz: ["रियाज", "Singing practice", () => window.MeroRiyaz.open()], torch: ["टर्च", "Torch", () => window.MeroTorch.open()], passport: ["यात्रा पासपोर्ट", "Travel passport", () => window.MeroPassport.open()] }, NEW = ["dhyan", "riyaz", "torch", "passport", "breath", "himal", "compass", "baro", "khoj", "story", "week", "sky", "chat", "radio"], FAV = ["feed", "chat", "radio", "poetry", "calendar", "expenses", "reminders", "records", "passport", "mind", "breath", "dhyan", "himal", "compass", "baro"];
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : d; } catch { return d; } };
  // how often each feature is opened; older use counts for less (half after three weeks)
  const USE = "mero.menu.use", uses = () => { try { const v = JSON.parse(localStorage.getItem(USE)); return v && typeof v === "object" ? v : {}; } catch { return {}; } }, worth = u => u ? u.n * Math.pow(.5, (Date.now() - u.t) / 18e8) : 0;
  function used(p) { if (!p || ["home", "settings", "all"].includes(p)) return; const u = uses(); u[p] = { n: Math.round((worth(u[p]) + 1) * 100) / 100, t: Date.now() }; try { localStorage.setItem(USE, JSON.stringify(u)); } catch {} }
  const byUse = l => { const u = uses(); return l.map((p, i) => [p, i, Math.round(worth(u[p]))]).sort((a, b) => b[2] - a[2] || a[1] - b[1]).map(x => x[0]); };
  const every = () => { const c = nav().config(), show = p => p === "chat" ? !document.documentElement.classList.contains("alone") : TOOL[p] || !c.hidden.includes(p) || c.bottom.includes(p), known = GROUPS.flatMap(g => g[1]), rest = nav().features.map(f => f[0]).filter(p => !known.includes(p)); return [...GROUPS, ["अरू", rest]].map(([t, l]) => [t, byUse(l.filter(show))]).filter(g => g[1].length); };
  const favs = () => { const ok = every().flatMap(g => g[1]); let own = localStorage.getItem("mero.menu.fav"); if (own && !localStorage.getItem("mero.menu.baro")) { const l = read("mero.menu.fav", FAV); if (!l.includes("baro")) localStorage.setItem("mero.menu.fav", own = JSON.stringify([...l, "baro"])); } localStorage.setItem("mero.menu.baro", "1"); if (own) return byUse(read("mero.menu.fav", FAV).filter(p => ok.includes(p)));
    // nothing chosen by hand: the most used come in and push out what is never opened
    const u = uses(), top = ok.filter(p => worth(u[p]) >= 2 && !FAV.includes(p)), base = FAV.filter(p => ok.includes(p)), idle = base.filter(p => worth(u[p]) < 1).reverse(), out = new Set(idle.slice(0, top.length)); return byUse([...base.filter(p => !out.has(p)), ...byUse(top)]).slice(0, Math.max(7, base.length)); };
  // two features in each row, the most used on top; where room is left, the next most used come in below, never an empty space
  function laid() {
    const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--font-scale")) || 1, room = innerHeight / scale - (innerHeight <= 720 ? 222 : 280), l = favs(), rows = Math.max(Math.ceil(l.length / 2), Math.floor(room / 54));
    const off = read("mero.menu.off", []), all = [...l, ...byUse(every().flatMap(g => g[1]).filter(p => !l.includes(p) && !off.includes(p))).slice(0, rows * 2 - l.length)]; return { l: all, n: Math.ceil(all.length / 2) };
  }
  const fresh = p => NEW.includes(p) && !read("mero.menu.seen", []).includes(p);
  const label = p => { const en = document.documentElement.lang === "en"; return TOOL[p] ? TOOL[p][0] : nav().feature(p)[en && !["letterpad", "calendar", "records"].includes(p) ? 3 : 2]; };
  const badge = p => { const b = p === "chat" ? $("[data-hub-msgs]") : $(`#sidebar [data-page="${p}"] .fr-badge`); return b && !b.hidden ? `<i class="fr-badge">${esc(b.textContent)}</i>` : ""; };
  const go = p => { if (fresh(p)) localStorage.setItem("mero.menu.seen", JSON.stringify([...read("mero.menu.seen", []), p])); if (TOOL[p]) used(p); TOOL[p] ? TOOL[p][2]() : app().showPage(p); };
  let drawer, view = "fav", first = "fav", editing = false;
  function drawMenu() {
    const here = page(), all = every(), list = favs(), lay = laid(), news = all.flatMap(g => g[1]).filter(fresh).length, count = all.reduce((n, g) => n + g[1].length, 0);
    const acc = window.MeroAuth?.account?.(), name = acc?.name || "मेरो प्रोफाइल"; let photo = "", cover = ""; try { const m = JSON.parse(localStorage.getItem("mero.profile.media") || "{}"); photo = m.avatar || ""; cover = m.cover || ""; } catch {} const bio = String(acc?.bio || "").trim();
    drawer.dataset.view = view; drawer.classList.toggle("editing", editing);
    drawer.innerHTML = view === "all"
      ? `<div class="md-head"><button type="button" data-menu-back aria-label="फर्कनुहोस्">‹</button><b>सबै सुविधा</b><button type="button" class="md-edit" data-menu-edit aria-pressed="${editing}">${editing ? "सकियो" : "★ छान्नुहोस्"}</button></div>
      ${editing ? `<p class="md-tip">मेनुमा राख्न वा हटाउन थिच्नुहोस्</p>` : '<input type="search" class="md-find" placeholder="सुविधा खोज्नुहोस्…" aria-label="सुविधा खोज्नुहोस्">'}
      <button type="button" class="md-wide" data-menu-khoj data-no-i18n hidden></button><div class="md-all">${all.map(([t, l]) => `<section${t === "औजार" ? ' class="tools"' : ""}><h3>${t}</h3><div class="md-grid">${l.map(p => `<button type="button" data-menu-page="${p}"${p === here ? ' class="on" aria-current="page"' : ""}${editing ? ` aria-pressed="${list.includes(p)}"` : ""}><span aria-hidden="true">${nav().icon(p)}</span><b>${esc(label(p))}</b>${editing ? `<em aria-hidden="true">${list.includes(p) ? "★" : "☆"}</em>` : fresh(p) ? '<em class="new">नयाँ</em>' : badge(p)}</button>`).join("")}</div></section>`).join("")}</div>`
      : `<button type="button" class="md-me" data-menu-tool="profile"${cover ? ` style="--cov:url('${esc(cover)}')"` : ""}><i aria-hidden="true">${photo ? `<img src="${esc(photo)}" alt="">` : esc(window.meroInitial(name))}</i><span><b data-no-i18n>${esc(name)}</b>${bio ? `<small class="bio" data-no-i18n>${esc(bio)}</small>` : "<small>प्रोफाइल हेर्नुहोस्</small>"}</span><em aria-hidden="true">›</em></button><button type="button" class="md-khoj" data-menu-khoj aria-label="सबैतिर खोज">${nav().icon("khoj")}</button>
      <div class="md-list two" style="--n:${lay.n}">${lay.l.map(p => `<button type="button" data-menu-page="${p}"${p === here ? ' class="on" aria-current="page"' : ""}><span aria-hidden="true">${nav().icon(p)}</span><b>${esc(label(p))}</b>${badge(p)}</button>`).join("")}</div>
      <button type="button" class="md-more" data-menu-all><span aria-hidden="true">${nav().icon("all")}</span><b>सबै सुविधा<small>${np(count)} वटा${news ? " · " + np(news) + " नयाँ" : ""}</small></b><em aria-hidden="true">›</em></button>
      <div class="md-foot">${[["settings", "सेटिङ"], ["theme", document.body.classList.contains("dark") ? "उज्यालो" : "अँध्यारो"], ["lang", document.documentElement.lang === "en" ? "नेपाली" : "English"], ["lock", "लक"], ["out", "लगआउट"]].map(([k, t]) => `<button type="button" data-menu-tool="${k}"><span aria-hidden="true">${nav().icon(k)}</span><b${k === "lang" ? " data-no-i18n" : ""}>${t}</b>${k === "settings" && $("#insBackup") ? '<i class="fr-badge" aria-label="ब्याकअप बाँकी">!</i>' : ""}</button>`).join("")}</div>`;
  }
  function openMenu(which = "fav") {
    if (drawer.open) return drawer.close();
    view = first = which; editing = false; drawMenu(); drawer.showModal(); $("#menuToggle").setAttribute("aria-expanded", "true");
  }
  function toggleFav(p) {
    const l = favs(), on = l.includes(p); if (on && l.length === 1) return app().toast("कम्तीमा एउटा राख्नुहोस्।");
    localStorage.setItem("mero.menu.fav", JSON.stringify(on ? l.filter(x => x !== p) : [...l, p])); const off = read("mero.menu.off", []).filter(x => x !== p); localStorage.setItem("mero.menu.off", JSON.stringify(on ? [...off, p] : off)); return true;
  }
  // a menu chosen by hand gets the new tools once; taking them out again stays
  function addPassport() { try { if (localStorage.getItem("mero.menu.add329")) return; localStorage.setItem("mero.menu.add329", "1"); const l = read("mero.menu.fav", null); if (!localStorage.getItem("mero.menu.fav") || !Array.isArray(l) || l.includes("passport")) return; const i = l.indexOf("records"); l.splice(i < 0 ? l.length : i + 1, 0, "passport"); localStorage.setItem("mero.menu.fav", JSON.stringify(l)); } catch {} }   // once, beside the footsteps
  function addOnce() { try { if (localStorage.getItem("mero.menu.add324")) return; localStorage.setItem("mero.menu.add324", "1"); if (localStorage.getItem("mero.menu.fav")) localStorage.setItem("mero.menu.fav", JSON.stringify([...new Set([...read("mero.menu.fav", FAV), "himal", "compass", "breath"])])); } catch {} }
  // the three old lines of a menu chosen by hand become one, with the talks beside it
  function joinThree() { try { if (localStorage.getItem("mero.menu.add353")) return; localStorage.setItem("mero.menu.add353", "1"); const l = read("mero.menu.fav", null); if (!localStorage.getItem("mero.menu.fav") || !Array.isArray(l)) return; const old = ["friends", "people", "feed"], i = l.findIndex(p => old.includes(p)), k = l.filter(p => !old.includes(p) && p !== "chat"); k.splice(i < 0 ? 0 : Math.min(i, k.length), 0, "feed", "chat"); localStorage.setItem("mero.menu.fav", JSON.stringify(k)); } catch {} }
  function addRadio() { try { if (localStorage.getItem("mero.menu.add354")) return; localStorage.setItem("mero.menu.add354", "1"); const l = read("mero.menu.fav", null); if (!localStorage.getItem("mero.menu.fav") || !Array.isArray(l) || l.includes("radio")) return; const i = l.indexOf("chat"); l.splice(i < 0 ? l.length : i + 1, 0, "radio"); localStorage.setItem("mero.menu.fav", JSON.stringify(l)); } catch {} }
  function bootMenu() {
    addOnce(); addPassport(); joinThree(); addRadio();
    drawer = dialog("menuDrawer", "menu-drawer", "मेनु"); window.MeroMenu = { all: () => openMenu("all"), favs, label, badge, go, tool: k => document.querySelector({ theme: "#themeToggle", lang: "#langToggle", lock: "#accLock", out: "#accOut" }[k])?.click() }; dispatchEvent(new Event("mero-menu"));
    drawer.addEventListener("close", () => $("#menuToggle").setAttribute("aria-expanded", "false"));
    let timer = 0, held = false; const stop = () => clearTimeout(timer);
    const again = () => { const y = drawer.scrollTop; drawMenu(); drawer.scrollTop = y; };
    drawer.addEventListener("pointerdown", e => { held = false; stop(); const b = e.target.closest(".md-grid [data-menu-page]"); if (b && !editing) timer = setTimeout(() => { held = true; navigator.vibrate?.(20); editing = true; again(); }, 550); });
    ["pointerup", "pointercancel", "pointermove"].forEach(n => drawer.addEventListener(n, e => { if (n !== "pointermove" || Math.abs(e.movementY) > 3) stop(); }));
    drawer.addEventListener("contextmenu", e => { if (e.target.closest(".md-grid")) e.preventDefault(); });
    drawer.addEventListener("input", e => { if (!e.target.matches(".md-find")) return; const q = e.target.value.trim().toLowerCase(), wide = drawer.querySelector(".md-wide"); if (wide) { wide.hidden = !q; wide.dataset.q = e.target.value.trim(); wide.textContent = document.documentElement.lang === "en" ? `Search “${e.target.value.trim()}” in the whole diary` : `“${e.target.value.trim()}” डायरीभरि खोज्नुहोस्`; } drawer.querySelectorAll(".md-all section").forEach(s => { let n = 0; s.querySelectorAll("button").forEach(b => { const p = b.dataset.menuPage, f = TOOL[p] || nav().feature(p); b.hidden = !!q && ![b.innerText, p, ...f.filter(x => typeof x === "string")].some(x => x.toLowerCase().includes(q)); n += !b.hidden; }); s.hidden = !n; }); });
    drawer.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return; if (held) { held = false; return; } const d = b.dataset, p = d.menuPage;
      if ("menuAll" in d) { view = "all"; drawMenu(); drawer.scrollTop = 0; return; }
      if ("menuBack" in d) { view = "fav"; editing = false; drawMenu(); return; }
      if ("menuEdit" in d) { editing = !editing; return again(); }
      if (editing && p) { if (toggleFav(p)) again(); return; }
      const top = drawer.scrollTop; drawer.close(); if ("menuKhoj" in d) { used("khoj"); return window.MeroKhoj.open(d.q || ""); }
      if (p) { const t = { view, top, p, on: page() }; go(p); return came(t); }
      const press = { theme: "#themeToggle", lang: "#langToggle", lock: "#accLock", out: "#accOut" }[d.menuTool]; if (press) return $(press)?.click();
      app().showPage("settings"); window.MeroSettings?.shut();
    });
    let x0 = null;   // swipe right closes it
    drawer.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
    drawer.addEventListener("touchend", e => { if (x0 != null && e.changedTouches[0].clientX - x0 > 60) drawer.close(); x0 = null; });
    ["#menuToggle", "#navMenu"].forEach(s => $(s)?.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); openMenu(); }));
    $("#poetryBook")?.addEventListener("click", () => window.MeroBook.open());
  }

  /* ───── two chosen features next to dark/light: tap opens one, hold changes it ───── */
  const quick = []; let chooser, slot = 0;
  function paintQuick() { nav().config().quicks.forEach((p, i) => { const b = quick[i], name = nav().feature(p)[3]; b.innerHTML = nav().icon(p); b.title = b.ariaLabel = name; b.dataset.quick = p; }); }
  function choose(i) {
    slot = i; const now = nav().config().quicks[i];
    chooser.innerHTML = `<h2>यो बटनमा के राख्ने?</h2><div class="quick-grid">${ORDER.map(p => `<button type="button" data-q="${p}"${p === now ? ' class="on"' : ""}><span aria-hidden="true">${nav().icon(p)}</span><small>${esc(nav().feature(p)[2])}</small></button>`).join("")}</div>`;
    chooser.showModal();
  }
  function addQuick(i) {
    const b = document.createElement("button"); b.type = "button"; b.className = "icon-btn quick-btn"; quick.push(b); $("#themeToggle").before(b);
    let timer = 0, held = false; const stop = () => clearTimeout(timer);
    b.addEventListener("pointerdown", () => { held = false; stop(); timer = setTimeout(() => { held = true; navigator.vibrate?.(20); choose(i); }, 550); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(n => b.addEventListener(n, stop));
    b.addEventListener("contextmenu", e => e.preventDefault());
    b.addEventListener("click", e => {
      e.stopPropagation(); if (held) { held = false; return; }
      app().showPage(b.dataset.quick);
      if (!localStorage.getItem("mero.quick.tip")) { localStorage.setItem("mero.quick.tip", "1"); app().toast("यो बटन थिचिराखे अर्को सुविधा छान्न मिल्छ।"); }
    });
  }
  function bootQuick() {
    chooser = dialog("quickChooser", "quick-chooser", "यो बटनमा के राख्ने?");
    chooser.addEventListener("click", e => { const b = e.target.closest("[data-q]"); if (!b) return; nav().setQuick(slot, b.dataset.q); chooser.close(); });
    addQuick(0); addQuick(1); paintQuick();
  }

  /* ───── last footstep on the home page ───── */
  const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.latitude - a.latitude) * r / 2) ** 2 + Math.cos(a.latitude * r) * Math.cos(b.latitude * r) * Math.sin((b.longitude - a.longitude) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  let lastSteps = "";
  function paintSteps() {
    const el = $("#homeSteps"), s = app()?.state; if (!el || !s || page() !== "home") return;
    const all = (s.locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude)), trip = (s.trips || []).find(t => !t.end);
    const key = [all.length, all[0]?.id, all[all.length - 1]?.id, trip?.id, trip?.updates?.length, trip && [window.MeroTripNow?.ask(), Math.floor(Date.now() / 6e4), (trip.plan || []).map(p => [p.id, p.done, p.day].join()), (s.expenses || []).length], day(Date.now())].join(); if (key === lastSteps) return; lastSteps = key;
    const at = h => +new Date(h.timestamp), rows = all.slice().sort((a, b) => at(a) - at(b)), last = rows[rows.length - 1];
    let head = "अहिलेसम्म पाइला छैन", sub = "माथिको रातो बटन थिच्दा पहिलो पाइला बन्छ";
    if (last) {
      const d = day(at(last)), same = rows.filter(h => day(at(h)) === d), dist = same.reduce((n, h, i) => n + (i ? km(same[i - 1], h) : 0), 0);
      const ago = Math.round((Date.parse(day(Date.now())) - Date.parse(d)) / 864e5);
      head = "पछिल्लो पाइला · " + (last.label || last.place || "स्थान");
      sub = [(ago <= 0 ? "आज " : ago === 1 ? "हिजो " : np(ago) + " दिनअघि ") + clock(at(last)), np(same.length) + " पाइला", dist >= .1 ? np(dist.toFixed(1)) + " किमी" : ""].filter(Boolean).join(" · ");
    }
    el.classList.toggle("tw", !!trip);
    if (trip) {   // the running trip as a small box: how far, how long, how much, and what comes next; a tap opens the whole screen of the trip
      const E = document.documentElement.lang === "en", T = (n, e) => E ? e : n, N = v => E ? String(v) : np(v), K = window.MeroKaam, m = window.MeroTrips?.summary(trip), d = m?.all?.dist || 0, mins = Math.floor((Date.now() - trip.start) / 6e4), D = window.MeroTripNow?.dayNo(trip) || 1, next = K?.sort(trip).find(p => !p.done), q = window.MeroTripNow?.ask() || "";
      const long = mins < 60 ? T(`${N(mins)} मिनेट`, `${mins} min`) : mins < 1440 ? T(`${N(Math.floor(mins / 60))} घण्टा`, `${Math.floor(mins / 60)} h`) : T(`${N(Math.floor(mins / 1440))} दिन`, `${Math.floor(mins / 1440)} d`);
      el.innerHTML = `<span class="tw-h"><b>${esc(trip.name)}${T(" · दिन ", " · day ")}${N(D)}</b><em aria-hidden="true">›</em></span><span class="tw-n"><span><b>${N(d < 10 ? d.toFixed(1) : Math.round(d))}</b><small>${T("कि.मि.", "km")}</small></span><span><b>${long}</b><small>${T("बितेको", "gone")}</small></span><span><b>${N(Math.round(m?.spent || 0).toLocaleString("en-IN"))}</b><small>${T("रुपैयाँ खर्च", "Rs spent")}</small></span></span><span class="tw-l">${next ? `${K.icon(next.text)}<span>${K.now(trip, next) && !/आज|today/i.test(next.text) ? `<b>${T("आज", "Today")}</b> ` : ""}${esc(next.text)}</span>` : `<span>${esc(q)}</span>`}</span>`; el.setAttribute("data-no-i18n", ""); return;
    }
    el.removeAttribute("data-no-i18n"); el.innerHTML = `<i class="gps-i" aria-hidden="true"></i><span><b>${esc(head)}</b><small>${esc(sub)}</small></span><em aria-hidden="true">›</em>`;
  }

  /* ───── home on one screen: tighten step by step until the last row clears the bottom bar ───── */
  let fitting = 0;
  function fitHome() {
    cancelAnimationFrame(fitting);
    // what plays stands in the top bar of the home page, left of the buttons (theme.css): how much room there is
    { const z = parseFloat(getComputedStyle(document.body).zoom) || 1, t = $(".topbar").getBoundingClientRect(), b = [...document.querySelectorAll(".topbar .top-actions>*")].map(e => e.getBoundingClientRect()).filter(r => r.width).sort((p, q) => p.left - q.left)[0], w = b ? Math.round((b.left - t.left) / z - 20) + "px" : ""; if (w && document.body.style.getPropertyValue("--bar-w") !== w) document.body.style.setProperty("--bar-w", w); }
    fitting = requestAnimationFrame(() => {
      const home = $("#page-home"), bar = $(".mobile-nav"); if (!home.classList.contains("active")) return;
      if (!bar || getComputedStyle(bar).display === "none") return home.removeAttribute("data-fit"); home.removeAttribute("data-roll");
      // lying on its side: two columns that scroll, nothing to squeeze
      if (matchMedia("(orientation:landscape) and (pointer:coarse) and (min-width:560px)").matches) { home.removeAttribute("data-fit"); for (const v of ["--home-h", "--sun-h", "--sun-own", "--sun-min"]) home.style.removeProperty(v); return; }
      // whatever stands between the top line and the page (a trip, a place shown, the radio, an update) takes its room from the page
      const above = Math.max(0, $(".app-shell").getBoundingClientRect().top + scrollY - $(".topbar").getBoundingClientRect().height);
      const zoom = parseFloat(getComputedStyle(document.body).zoom) || 1, want = Math.floor((innerHeight - bar.getBoundingClientRect().height - $(".topbar").getBoundingClientRect().height - above) / zoom - 16);
      home.style.setProperty("--home-h", want + "px"); home.style.removeProperty("--sun-h");
      // cards put in one's own order and size: nothing is squeezed; the sun takes what is left of the screen, and beyond that the page scrolls
      if (home.classList.contains("arr")) { home.dataset.fit = ""; home.style.setProperty("--home-h", want + "px"); home.style.removeProperty("--sun-min"); const w = home.clientWidth, z = home.dataset.sun || "m", base = Math.round(z === "l" ? w * .5 + 30 : z === "s" ? 96 : w * .285 + 29); home.style.setProperty("--sun-own", base + "px"); if (z !== "m") return; const low = Math.max(...[...home.querySelectorAll("[data-hc]")].map(e => e.getBoundingClientRect().bottom)), left = want - (low - home.getBoundingClientRect().top) / zoom; return home.style.setProperty("--sun-own", Math.round(Math.max(104, Math.min(base + 130, base + left - 2))) + "px"); }
      home.style.removeProperty("--sun-own");
      // on a trip the bar above and the note below want room as well: the boxes around give way, the wave of the sun does not
      const tiny = innerWidth <= 340 && above <= 20, trip = !!$("#homeSteps.tw"), wave = Math.round(home.clientWidth * .285) + 29; trip ? home.style.setProperty("--sun-min", (above > 20 ? Math.min(wave, 84) : wave) + "px") : home.style.removeProperty("--sun-min");
      // the height of the page itself, so where the page is scrolled to does not matter
      const tail = ["#homeFeatures", "#homeOwn", ".home-pages", "#homeSteps", ".hero-grid"].map(s => $(s)).filter(e => e && e.getBoundingClientRect().height), tall = () => (Math.max(...tail.map(e => e.getBoundingClientRect().bottom)) - home.getBoundingClientRect().top) / zoom;
      for (let n = 0; n <= (trip ? 6 : tiny ? 2 : 5); n++) { home.dataset.fit = Array.from({ length: n }, (_, i) => i + 1).join(" "); if (tall() <= want + 1.5) break; }
      // a very small phone hides nothing: the page is a little longer than the screen instead, and the wave of the sun stays a wave
      if (!trip && tiny && !home.classList.contains("own") && tall() > want + 1.5) { home.dataset.fit = "1"; home.style.removeProperty("--home-h"); home.dataset.roll = ""; return; }
      // with cards added by hand it may not fit any more: then it stands at its usual size and scrolls
      if (home.classList.contains("own") && tall() > want + 1.5) { home.dataset.fit = ""; home.style.removeProperty("--home-h"); home.style.setProperty("--sun-min", wave + "px"); }
      const sun = ($(".sun-card.sun-v2")?.getBoundingClientRect().height || 0) / zoom;
      if (sun > 134) home.style.setProperty("--sun-h", Math.round(Math.max(132, wave, sun - 40)) + "px");
    });
  }

  /* ───── phone back button: one step at a time ─────
     Every page opened is one entry in the browser's history: {meroGuard, page, d}. Entry 0 is the home page and below it lies
     the entry the app started with; landing there means "leaving?". Windows close first, and the step they used is walked forward again.
     Entries are only added right after a tap: Chrome's back button jumps over entries a page adds by itself, and that closed the app unasked. */
  let exitBox, asking = false, leaving = false, cur = null, moving = 0;
  const ours = s => (s && s.meroGuard ? s : null);
  function walk(n) { clearTimeout(moving); moving = setTimeout(() => { moving = 0; }, 700); history.go(n); }   // our own step: nothing to decide when it arrives
  const add = (p, d) => { try { cur = { meroGuard: 1, page: p, d }; history.pushState(cur, ""); } catch {} };
  function sync() {
    if (leaving || moving || locked() || asking) return;
    if (!cur) { if (ours(history.state)) cur = history.state; else add("home", 0); }
    const now = page(); if (now === cur.page) return;
    if (now === "home" && ours(history.state)) return cur.d ? walk(-cur.d) : undefined;   // home is where every way begins: the steps are folded up
    add(now, cur.d + 1);
  }
  function left() {
    const now = Date.now(), list = (app().state.reminders || []).filter(r => !r.done && !(r.dismissed && !r.repeat) && Number.isFinite(+new Date(r.dueAt)) && day(r.dueAt) <= day(now)).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
    if (!list.length) return "";
    const r = list[0], t = +new Date(r.dueAt);
    return `<p class="exit-left"><span aria-hidden="true">⏰</span> <span>आज बाँकी: <b>${esc(r.title || "रिमाइन्डर")}</b> · ${day(t) === day(now) ? clock(t) : "समय बितिसक्यो"}${list.length > 1 ? " · अरू " + np(list.length - 1) : ""}</span></p>`;
  }
  // what of today is still open; leaving the app reminds of it once
  const BYE = "mero.bye", byeOn = () => localStorage.getItem(BYE) !== "0";
  function today() {
    const s = app().state, d = day(Date.now()), ed = $("#editorDialog"), half = !!(ed?.open && ($("#entryContent")?.value || "").trim());
    return { half, wrote: (s.entries || []).some(e => String(e.date || "").slice(0, 10) === d || (e.updated && day(e.updated) === d)), mood: !!s.mind?.days?.[d] };
  }
  const canTell = () => "Notification" in window && Notification.permission === "granted";
  function bye(wait) {
    if (!byeOn() || !canTell() || locked()) return; const t = today(); if (t.wrote && !t.half) return;
    const last = +localStorage.getItem("mero.bye.last") || 0; if (!t.half && Date.now() - last < 3 * 36e5) return;
    const sw = navigator.serviceWorker?.controller; if (!sw) return;
    byeSent = Date.now(); localStorage.setItem("mero.bye.last", byeSent); sw.postMessage({ type: "BYE", wait, body: t.half ? "लेख अधुरै छ, सुरक्षित गर्नुभएको छैन। फर्केर पूरा गर्नुहोस्।" : "आज केही लेख्न वा अपडेट गर्न बिर्सनुभयो कि? दुई लाइन भए पनि लेख्नुहोस्।" });
  }
  let byeSent = 0;
  function bootBye() {
    // a reload also looks like leaving
    if (Date.now() - (+localStorage.getItem("mero.bye.last") || 0) < 12000) { localStorage.removeItem("mero.bye.last"); navigator.serviceWorker?.controller?.postMessage({ type: "BYE_CANCEL" }); }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return bye(leaving ? 0 : 12000);
      if (byeSent && Date.now() - byeSent < 12000) { navigator.serviceWorker?.controller?.postMessage({ type: "BYE_CANCEL" }); localStorage.removeItem("mero.bye.last"); } byeSent = 0;
    });
    const write = () => { if (!locked() && !$("#editorDialog")?.open) $("#homeDiaryFab").click(); };
    navigator.serviceWorker?.addEventListener("message", e => { if (e.data?.type === "WRITE") write(); });
    if (/[?&]write=1/.test(location.search)) { history.replaceState(history.state, "", location.pathname); const wait = setInterval(() => { if (!locked()) { clearInterval(wait); write(); } }, 600); }
  }
  function askExit() {
    const t = today(), ask = "Notification" in window && Notification.permission === "default";
    exitBox.innerHTML = `<h2>साँच्चै निस्कने?</h2><p>${t.wrote ? "आजको डायरी लेखिसक्नुभयो।" : "आज केही लेख्न वा अपडेट गर्न बिर्सनुभयो कि?"}</p><ul class="exit-list"><li${t.wrote ? ' class="ok"' : ""}>आजको डायरी</li><li${t.mood ? ' class="ok"' : ""}>आजको मन</li></ul>${left()}${ask ? '<button type="button" class="exit-ask" data-allow>एप बन्द गर्दा पनि सम्झाउनुहोस्</button>' : ""}<div><button type="button" class="btn secondary" data-exit>निस्कनुहोस्</button><button type="button" class="btn primary" data-write>✎ लेख्छु</button></div>`;
    asking = true; exitBox.showModal();
  }
  /* One step at a time, everywhere. What was opened from the menu goes back to the menu, at the same place in it; inside a page or a window the way back
     leads first through its own "‹", then through the tabs in the order they were chosen. trail: what was opened from the menu, the last one at the end */
  let trail = []; const top = () => [...document.querySelectorAll("dialog[open]")].filter(d => d !== exitBox).pop(), sees = b => b.offsetWidth > 0 && getComputedStyle(b).visibility !== "hidden" && !b.closest("[hidden],[inert]");
  function came(t) { const put = () => { const d = top(); if (page() !== t.on) trail.push({ ...t, page: page() }); else if (d) { const x = { ...t, d }; trail.push(x); d.addEventListener("close", () => setTimeout(() => { trail = trail.filter(y => y !== x); }, 60), { once: true }); } }; if (top() || page() !== t.on) put(); else setTimeout(put, 250); }
  function menuAgain(t) { trail = trail.filter(x => x !== t); if (drawer.open || top()) return; view = t.view; first = "fav"; editing = false; drawMenu(); drawer.showModal(); drawer.scrollTop = t.top; $("#menuToggle").setAttribute("aria-expanded", "true"); }
  const tabs = new WeakMap(), rootOf = e => e.closest("dialog[open]") || e.closest(".page"), nameOf = b => { const a = [...b.attributes].find(x => x.name.startsWith("data-")); return a ? `[role="tab"][${a.name}="${CSS.escape(a.value)}"]` : ""; };
  addEventListener("click", e => { const b = e.isTrusted ? e.target.closest?.('[role="tab"]') : null, r = b && rootOf(b), l = b?.closest('[role="tablist"]'); if (!r || !l) return; const was = [...l.querySelectorAll('[role="tab"]')].find(x => x.getAttribute("aria-selected") === "true" || x.classList.contains("on")), a = was && nameOf(was), z = nameOf(b); if (!a || !z || a === z) return; const k = tabs.get(r) || [], i = k.indexOf(z); tabs.set(r, i >= 0 ? k.slice(0, i) : [...k, a]); }, true);
  function tabBack(r) { const k = tabs.get(r) || []; while (k.length) { const b = [...r.querySelectorAll(k.pop())].find(sees); if (b && b.getAttribute("aria-selected") !== "true" && !b.classList.contains("on")) { b.click(); return true; } } return false; }
  const ownBack = r => { const b = [...r.querySelectorAll('[data-back],[data-a="back"],.tt-back')].find(x => x.closest("dialog") === r.closest("dialog") && sees(x)); if (b) b.click(); return !!b; };
  // a window on top: one step inside it, or it closes and what lay under it is there again
  function windowBack(d) {
    if (!d.dispatchEvent(new Event("cancel", { cancelable: true }))) return; const t = trail.find(x => x.d === d); if (!tabBack(d) && !ownBack(d)) d.close(); if (d.open) return; tabs.delete(d); if (t) menuAgain(t);
  }
  const pageBack = () => { const r = $(".page.active"); return !!r && page() !== "home" && (ownBack(r) || page() === "settings" && !!window.MeroSettings?.list() || tabBack(r)); };
  function arrived(from) { const t = trail.findLast(x => x.page === from); document.querySelectorAll(".page:not(.active)").forEach(p => tabs.delete(p)); if (t && t.on === page()) { trail = trail.slice(0, trail.indexOf(t)); menuAgain(t); return true; } return false; }
  function bootBack() {
    exitBox = dialog("exitBox", "exit-box", "साँच्चै निस्कने?");
    exitBox.addEventListener("click", e => {
      const allow = e.target.closest("[data-allow]"); if (allow) { Notification.requestPermission().then(p => { allow.textContent = p === "granted" ? "ठिक छ, सम्झाउनेछु ✓" : "ब्राउजरले सूचना रोकेको छ।"; }); return; }
      if (e.target.closest("[data-write]")) { exitBox.close(); $("#homeDiaryFab").click(); }
      else if (e.target.closest("[data-exit]")) {
        leaving = true; exitBox.close(); if (window.MeroNative) return void window.MeroNative.call("exit"); history.back();
        // a page may not close itself; when there is nothing before it, the next back press closes the app
        setTimeout(() => { if (document.visibilityState === "visible") app().toast("back फेरि एक पटक थिच्नुहोस्, एप बन्द हुन्छ।"); }, 500);
        setTimeout(() => { leaving = false; }, 6000);
      }
    });
    let byBack = false; exitBox.addEventListener("cancel", () => { byBack = true; });
    // stayed with a tap: back onto the home step. Closed with back itself: the next back leaves.
    exitBox.addEventListener("close", () => { asking = false; if (!leaving && !byBack) walk(1); byBack = false; });
    ["pointerup", "click", "keydown"].forEach(n => document.addEventListener(n, e => { if (e.key !== "Escape") sync(); }, true));
    let seen = ""; document.querySelectorAll(".page").forEach(p => new MutationObserver(() => { const n = page(); if (n && n !== seen) { seen = n; used(n); } sync(); }).observe(p, { attributes: true, attributeFilter: ["class"] }));
    new MutationObserver(() => { if (!cur && navigator.userActivation?.hasBeenActive) sync(); }).observe(document.body, { childList: true });   // unlocked: ready before the next tap
    // steps inside a window
    drawer.addEventListener("cancel", e => { if (view === "all" && (editing || first === "fav")) { e.preventDefault(); if (editing) editing = false; else view = "fav"; drawMenu(); } });
    $("#postViewDialog")?.addEventListener("cancel", e => { const b = e.target.querySelector(".lpg-editing [data-done]"); if (b && !e.defaultPrevented) { e.preventDefault(); b.click(); } });
    window.addEventListener("popstate", e => {
      const s = ours(e.state);
      if (moving) { clearTimeout(moving); moving = 0; if (s) cur = s; return setTimeout(sync); }
      if (leaving || locked() || (e.state && !s) || (s && cur && s.d === cur.d)) return;   // a sheet with its own step has just closed
      const open = top(); if (exitBox.open) { exitBox.dispatchEvent(new Event("cancel", { cancelable: true })); exitBox.close(); return; }
      if (open) { windowBack(open); return walk(1); }
      if (pageBack()) return walk(1);
      const from = page(); if (s) { cur = s; if (from !== s.page) { app().showPage(s.page, true); arrived(from); } return; }
      if (from !== "home") { app().showPage("home"); arrived(from); return walk(1); }
      cur = null; askExit();
    });
  }

  // Android app: back with nothing left behind it. Asks once; back again leaves
  window.MeroExit = () => { const open = top(); if (open) return windowBack(open); if (locked() || asking || exitBox?.open || !exitBox) return void window.MeroNative?.call("exit"); if (pageBack()) return; const from = page(); if (from !== "home") { app().showPage("home"); return void arrived(from); } cur = null; askExit(); };

  // height taken by the phone keyboard, in the page's own units: sheets at the bottom stand on top of it
  function bootKeys() {
    const v = window.visualViewport; let was = ""; if (!v) return; const fit = () => { const z = parseFloat(getComputedStyle(document.body).zoom) || 1, k = v.scale > 1.05 ? 0 : innerHeight - v.height - v.offsetTop; const s = (k > 90 ? Math.round(k / z) : 0) + "px"; if (s !== was) document.documentElement.style.setProperty("--kb", was = s); };
    v.addEventListener("resize", fit); v.addEventListener("scroll", fit); fit();
  }
  function boot() {
    if (!window.MeroApp || !window.MeroNav?.config) return setTimeout(boot, 100);
    bootMenu(); bootQuick(); bootKeys(); bootBack(); bootBye();
    $("#homeWrite").addEventListener("click", () => $("#homeDiaryFab").click());
    $("#homeSteps").addEventListener("click", e => { const box = $("#homeSteps"); if (box.classList.contains("tw") && !e.target.closest(".tw-l") && window.MeroTripFull?.open()) return; if (!window.MeroTripNow?.open()) app().showPage("records"); });
    paintSteps(); setInterval(() => { paintSteps(); fitHome(); }, 3000); new MutationObserver(fitHome).observe($(".topbar").parentElement, { childList: true });
    new MutationObserver(paintSteps).observe($("#page-home"), { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("mero:nav", paintQuick);
    fitHome(); ["resize", "pageshow", "focus"].forEach(n => window.addEventListener(n, fitHome)); document.fonts?.ready.then(fitHome);
    new MutationObserver(fitHome).observe($("#page-home"), { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(fitHome).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "lang", "style", "data-font-scale"] });
    const watch = new ResizeObserver(fitHome); ["#timeCard", "#homeSteps", ".home-pages", "#homeFeatures"].forEach(s => watch.observe($(s)));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
