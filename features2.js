/* Mero Diary · features2.js — favourites/pin/archive/trash, photo compression, update notice, album,
   habits, tasks & goals, people, quotes, composer helpers (drawing, focus, word goal, title, letters,
   weekly review), read aloud, night/easy mode, calendar export, error log, friend notifications. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = () => window.MeroApp, st = () => app().state;
  const toast = m => app()?.toast?.(m);
  const save = () => app().persist();
  const today = (ms = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(ms));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const bs = ms => { try { const b = window.KabijwePanchang.bsEstimate(ms, 12); return `${np(b.day)} ${b.monthName}`; } catch { return ""; } };
  const isoMs = iso => Date.parse(iso + "T12:00:00+05:45");
  const notify = async (title, body, tag) => {
    try { if ("Notification" in window && Notification.permission === "granted") { const r = await navigator.serviceWorker?.getRegistration(); if (r) return r.showNotification(title, { body, tag, icon: "icons/icon.svg" }); } } catch {}
    toast(title + ": " + body);
  };
  const imgIdb = id => new Promise(res => { try { const r = indexedDB.open("mero-diary-media", 1); r.onsuccess = () => { try { const g = r.result.transaction("files").objectStore("files").get(id); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); } catch { res(null); } }; r.onerror = () => res(null); } catch { res(null); } });
  const urlCache = new Map();
  async function mediaUrl(m) { if (m.data) return m.data; if (!m.id) return ""; if (urlCache.has(m.id)) return urlCache.get(m.id); const b = await imgIdb(m.id); if (!b) return ""; const u = URL.createObjectURL(b); urlCache.set(m.id, u); return u; }

  /* ───── 50–53 · मनपर्ने, पिन, संग्रह, रद्दी टोकरी ───── */
  const view = { fav: false, archived: false };
  function decorateDiary() {
    const list = $("#diaryList"); if (!list) return;
    const rows = [...list.querySelectorAll("[data-entry-open]")];
    rows.forEach(row => {
      const e = st().entries.find(x => x.id === row.dataset.entryOpen); if (!e || row.querySelector(".f2-flags")) return;
      const box = document.createElement("div"); box.className = "f2-flags";
      box.innerHTML = `<button type="button" data-f2="fav" class="${e.fav ? "on" : ""}" aria-label="मनपर्ने">${e.fav ? "★" : "☆"}</button><button type="button" data-f2="pin" class="${e.pinned ? "on" : ""}" aria-label="पिन">📌</button><button type="button" data-f2="arc" class="${e.archived ? "on" : ""}" aria-label="संग्रह">${e.archived ? "↩" : "▢"}</button>`;
      box.addEventListener("click", ev => {
        ev.stopPropagation(); const b = ev.target.closest("[data-f2]"); if (!b) return;
        if (b.dataset.f2 === "fav") { e.fav = !e.fav; toast(e.fav ? "मनपर्नेमा राखियो।" : "मनपर्नेबाट हटाइयो।"); }
        if (b.dataset.f2 === "pin") { e.pinned = !e.pinned; toast(e.pinned ? "माथि पिन गरियो।" : "पिन हटाइयो।"); }
        if (b.dataset.f2 === "arc") { e.archived = !e.archived; toast(e.archived ? "संग्रहमा राखियो (लुकाइयो)।" : "संग्रहबाट फर्काइयो।"); }
        save(); app().renderAll();
      });
      row.appendChild(box);
      if (e.pinned) row.classList.add("f2-pinned");
    });
    const pinned = rows.filter(r => r.classList.contains("f2-pinned"));
    const ordered = pinned.every((r, i) => list.children[i] === r);
    if (!ordered) pinned.reverse().forEach(r => list.prepend(r));
  }
  function extraFilter(e) {
    if (e.archived && !view.archived) return false;
    if (view.archived && !e.archived) return false;
    if (view.fav && !e.fav) return false;
    return true;
  }
  function bootDiaryFlags() {
    const f = $("#ftFilters"); if (!f || $("#f2View")) return;
    const row = document.createElement("div"); row.className = "f2-view"; row.id = "f2View";
    row.innerHTML = `<button type="button" data-v="fav">★ मनपर्ने मात्र</button><button type="button" data-v="archived">▢ संग्रह</button><select id="f2Weather" aria-label="मौसम"><option value="">सबै मौसम</option><option value="सफा">घाम / सफा</option><option value="बादल">बादल</option><option value="वर्षा">पानी परेको</option><option value="हिउँ">हिउँ</option><option value="कुहिरो">कुहिरो</option></select>`;
    f.appendChild(row);
    row.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { view[b.dataset.v] = !view[b.dataset.v]; b.classList.toggle("on", view[b.dataset.v]); window.MeroFeatures.refresh?.(); });
    $("#f2Weather").onchange = e => { view.weather = e.target.value; window.MeroFeatures.refresh?.(); };
  }
  const extraWithWeather = e => extraFilter(e) && (!view.weather || String(e.context?.weatherCondition || "").includes(view.weather === "सफा" ? "सफा" : view.weather));
  // trash
  function trash() { st().trash ||= []; return st().trash; }
  function bootTrash() {
    document.addEventListener("click", e => {
      if (!e.target.closest("#deleteEntry")) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const id = $("#entryId").value, entry = st().entries.find(x => x.id === id); if (!entry) return;
      if (!confirm("यो पाना रद्दी टोकरीमा सार्ने? ३० दिनभित्र सेटिङबाट फर्काउन सकिन्छ।")) return;
      trash().push({ entry, deletedAt: Date.now() }); st().entries = st().entries.filter(x => x.id !== id); save();
      try { window.dispatchEvent(new CustomEvent("mero:entry-deleted", { detail: id })); } catch {}
      $("#editorDialog").close(); app().renderAll(); toast("रद्दी टोकरीमा सारियो।");
    }, true);
    // purge after 30 days (and delete their media)
    const keep = [], old = [];
    trash().forEach(t => (Date.now() - t.deletedAt > 30 * 864e5 ? old : keep).push(t));
    if (old.length) {
      st().trash = keep; save();
      try { const r = indexedDB.open("mero-diary-media", 1); r.onsuccess = () => { const s = r.result.transaction("files", "readwrite").objectStore("files"); old.forEach(t => (t.entry.media || []).forEach(m => m.id && s.delete(m.id))); }; } catch {}
    }
  }
  function renderTrash() {
    const box = $("#f2Trash"); if (!box) return;
    const t = trash();
    box.innerHTML = t.length ? t.slice().reverse().map(x => `<div class="f2-trash-row"><span><b>${esc(x.entry.title || "पाना")}</b><small>${esc(x.entry.date || "")} · मेटाइएको ${np(Math.floor((Date.now() - x.deletedAt) / 864e5))} दिन भयो</small></span><button type="button" class="small-btn" data-restore="${esc(x.entry.id)}">फर्काउनुहोस्</button><button type="button" class="small-btn f2-danger" data-forever="${esc(x.entry.id)}">सधैँका लागि</button></div>`).join("") : `<p class="st-note">रद्दी टोकरी खाली छ।</p>`;
    box.querySelectorAll("[data-restore]").forEach(b => b.onclick = () => { const i = trash().findIndex(x => x.entry.id === b.dataset.restore); if (i < 0) return; st().entries.push(trash()[i].entry); trash().splice(i, 1); save(); app().renderAll(); renderTrash(); toast("पाना फर्काइयो।"); });
    box.querySelectorAll("[data-forever]").forEach(b => b.onclick = () => { if (!confirm("सधैँका लागि मेटाउने?")) return; const i = trash().findIndex(x => x.entry.id === b.dataset.forever); if (i < 0) return; const [x] = trash().splice(i, 1); save(); try { const r = indexedDB.open("mero-diary-media", 1); r.onsuccess = () => { const s = r.result.transaction("files", "readwrite").objectStore("files"); (x.entry.media || []).forEach(m => m.id && s.delete(m.id)); }; } catch {} renderTrash(); });
  }

  /* ───── 42 · फोटो आफैँ सानो ───── */
  function bootCompress() {
    document.addEventListener("change", async e => {
      const input = e.target; if (!input.matches?.("#entryPhoto,#entryPhotoCamera") || input.dataset.f2Done === "1") { if (input.dataset) input.dataset.f2Done = ""; return; }
      const file = input.files?.[0]; if (!file || !/^image\/(jpeg|png|webp|heic|heif)/.test(file.type) || file.size < 900 * 1024) return;
      e.stopImmediatePropagation();
      try {
        const bmp = await createImageBitmap(file), max = 2048, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .86));
        const out = blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
        const dt = new DataTransfer(); dt.items.add(out); input.files = dt.files;
        if (out !== file) toast(`तस्बिर ${np((file.size / 1048576).toFixed(1))} MB बाट ${np((out.size / 1048576).toFixed(1))} MB बनाइयो।`);
      } catch {}
      input.dataset.f2Done = "1"; input.dispatchEvent(new Event("change", { bubbles: true }));
    }, true);
  }

  /* ───── 43 · नयाँ संस्करण ───── */
  function bootUpdate() {
    if (!navigator.serviceWorker) return;
    navigator.serviceWorker.getRegistration().then(reg => {
      if (!reg) return;
      const show = () => {
        if ($(".f2-update")) return; const b = document.createElement("div"); b.className = "f2-update";
        b.innerHTML = `<span>Mero Diary को नयाँ संस्करण आयो।</span><button type="button">अहिले अपडेट</button>`;
        b.querySelector("button").onclick = () => location.reload(); document.body.appendChild(b);
      };
      reg.addEventListener("updatefound", () => { const w = reg.installing; w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) show(); }); });
      setInterval(() => reg.update().catch(() => {}), 30 * 60000);
    }).catch(() => {});
  }

  /* ───── 13, 16 · एल्बम र स्लाइड शो ───── */
  async function renderAlbum() {
    const page = $("#page-album"); if (!page) return;
    const items = [];
    st().entries.forEach(e => (e.media || []).forEach(m => { if ((m.type || "").startsWith("image/")) items.push({ e, m }); }));
    items.sort((a, b) => (b.e.date || "").localeCompare(a.e.date || ""));
    const groups = new Map(); items.forEach(x => { const k = (x.e.date || "").slice(0, 7); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    page.innerHTML = `<div class="page-heading"><div><p class="eyebrow">तस्बिर</p><h1>एल्बम</h1><p class="muted">${np(items.length)} तस्बिर, महिनाअनुसार।</p></div>${items.length ? `<button type="button" class="btn primary" id="f2Slide">▶ स्लाइड शो</button>` : ""}</div>
      ${items.length ? [...groups.entries()].map(([k, list]) => `<h3 class="f2-month">${esc(bs(isoMs(list[0].e.date)).split(" ")[1] || k)} ${np(k.slice(0, 4))}</h3><div class="f2-grid">${list.map((x, i) => `<button type="button" class="f2-ph" data-eid="${esc(x.e.id)}" data-mid="${esc(x.m.id || "")}"><img alt="${esc(x.e.title || "")}" loading="lazy"></button>`).join("")}</div>`).join("") : `<div class="f2-empty">पानामा तस्बिर राख्दा यहाँ देखिन्छ।</div>`}`;
    const btns = [...page.querySelectorAll(".f2-ph")];
    for (const b of btns) { const x = items.find(i => i.e.id === b.dataset.eid && (i.m.id || "") === b.dataset.mid); if (x) { b.querySelector("img").src = await mediaUrl(x.m); b.onclick = () => app().openPostView(x.e); } }
    const sl = $("#f2Slide"); if (sl) sl.onclick = () => slideshow(items);
  }
  async function slideshow(items) {
    const box = document.createElement("div"); box.className = "f2-slide"; box.innerHTML = `<img alt=""><p></p><button type="button" aria-label="बन्द">×</button>`; document.body.appendChild(box);
    let i = 0, timer = 0; const img = box.querySelector("img"), cap = box.querySelector("p");
    const show = async () => { const x = items[i % items.length]; img.classList.remove("in"); img.src = await mediaUrl(x.m); cap.textContent = `${x.e.title || ""} · ${bs(isoMs(x.e.date))} ${np((x.e.date || "").slice(0, 4))}`; requestAnimationFrame(() => img.classList.add("in")); };
    const close = () => { clearInterval(timer); box.remove(); };
    box.querySelector("button").onclick = close; box.onclick = e => { if (e.target === box || e.target === img) { i++; show(); } };
    show(); timer = setInterval(() => { i++; show(); }, 3500);
  }

  /* ───── 18, 19, 20, 21 · बानी, सास, निद्रा–मूड, मनको क्यालेन्डर ───── */
  function habits() { st().habits ||= { list: [{ id: "water", name: "८ गिलास पानी" }, { id: "walk", name: "३० मिनेट हिँडाइ" }, { id: "read", name: "पढाइ" }], log: {} }; return st().habits; }
  function streak(h) { let n = 0; for (let i = 0; i < 400; i++) { const d = today(Date.now() - i * 864e5); if (habits().log[d]?.includes(h.id)) n++; else if (i > 0) break; } return n; }
  const MOOD_COLOR = { "उत्साहित": "#e53935", "खुसी": "#fb8c00", "कृतज्ञ": "#fdd835", "शान्त": "#43a047", "सोचमग्न": "#1e88e5", "उदास": "#6d6d8a" };
  function renderHabits() {
    const page = $("#page-habits"); if (!page) return;
    const H = habits(), d = today(), done = H.log[d] || [];
    const days = []; for (let i = 6; i >= 0; i--) days.push(today(Date.now() - i * 864e5));
    // mood calendar for this month
    const now = new Date(), y = +d.slice(0, 4), m = +d.slice(5, 7), first = new Date(Date.UTC(y, m - 1, 1)), len = new Date(Date.UTC(y, m, 0)).getUTCDate();
    let cal = ""; for (let i = 0; i < first.getUTCDay(); i++) cal += "<span></span>";
    for (let k = 1; k <= len; k++) { const iso = `${y}-${String(m).padStart(2, "0")}-${String(k).padStart(2, "0")}`; const e = st().entries.find(x => x.date === iso && x.mood); cal += `<span class="${iso === d ? "t" : ""}" style="${e ? "background:" + (MOOD_COLOR[e.mood] || "#555") : ""}" title="${e ? esc(e.mood) : ""}">${np(k)}</span>`; }
    // sleep vs mood insight
    const withSleep = st().entries.filter(e => Number.isFinite(e.sleep) && e.mood);
    const score = { "उत्साहित": 5, "खुसी": 4, "कृतज्ञ": 4, "शान्त": 3, "सोचमग्न": 2.5, "उदास": 1 };
    const good = withSleep.filter(e => e.sleep >= 7), poor = withSleep.filter(e => e.sleep < 6);
    const avg = a => a.length ? a.reduce((s, e) => s + (score[e.mood] || 3), 0) / a.length : null;
    let insight = "निद्रा र मूड दुवै भएका ५ भन्दा बढी पाना भएपछि यहाँ सम्बन्ध देखिन्छ।";
    if (good.length >= 3 && poor.length >= 2) { const g = avg(good), p = avg(poor); insight = g - p > .4 ? `७ घण्टाभन्दा बढी सुतेका दिन तपाईंको मूड प्रायः राम्रो हुन्छ (${np(g.toFixed(1))} बनाम ${np(p.toFixed(1))})।` : p - g > .4 ? "कम सुतेका दिन पनि मूड खराब देखिँदैन।" : "निद्राले मूडमा खासै फरक पारेको देखिँदैन।"; }
    page.innerHTML = `<div class="page-heading"><div><p class="eyebrow">दैनिक</p><h1>बानी</h1><p class="muted">आजको बानीमा चिन्ह लगाउनुहोस्; लगातार दिन गनिन्छ।</p></div></div>
      <div class="f2-card"><div class="f2-habits">${H.list.map(h => `<div class="f2-habit"><button type="button" class="f2-check${done.includes(h.id) ? " on" : ""}" data-h="${esc(h.id)}" aria-label="${esc(h.name)}">${done.includes(h.id) ? "✓" : ""}</button><span><b>${esc(h.name)}</b><small>${streak(h) ? np(streak(h)) + " दिन लगातार" : "आज सुरु गर्नुहोस्"}</small></span><span class="f2-week">${days.map(dd => `<i class="${H.log[dd]?.includes(h.id) ? "on" : ""}"></i>`).join("")}</span><button type="button" class="f2-x" data-hdel="${esc(h.id)}" aria-label="हटाउनुहोस्">×</button></div>`).join("")}</div>
        <form class="f2-add" id="f2HabitAdd"><input maxlength="40" placeholder="नयाँ बानी: जस्तै ध्यान, व्यायाम" required><button class="btn primary" type="submit">थप्नुहोस्</button></form></div>
      <div class="f2-card"><div class="f2-head"><b>सास फेर्ने अभ्यास</b><button type="button" class="btn secondary" id="f2Breath">१ मिनेट सुरु</button></div><p class="muted small">४ सेकेन्ड सास लिने, ४ रोक्ने, ६ छोड्ने।</p></div>
      <div class="f2-card"><div class="f2-head"><b>यो महिनाको मन</b></div><div class="f2-cal">${["आ", "सो", "मं", "बु", "बि", "शु", "श"].map(x => `<b>${x}</b>`).join("")}${cal}</div>
        <div class="f2-legend">${Object.entries(MOOD_COLOR).map(([k, c]) => `<span><i style="background:${c}"></i>${k}</span>`).join("")}</div></div>
      <div class="f2-card"><div class="f2-head"><b>निद्रा र मूड</b></div><p class="small">${insight}</p></div>`;
    page.querySelectorAll("[data-h]").forEach(b => b.onclick = () => { const l = H.log[d] ||= []; const i = l.indexOf(b.dataset.h); i < 0 ? l.push(b.dataset.h) : l.splice(i, 1); save(); renderHabits(); });
    page.querySelectorAll("[data-hdel]").forEach(b => b.onclick = () => { if (!confirm("यो बानी हटाउने?")) return; H.list = H.list.filter(h => h.id !== b.dataset.hdel); save(); renderHabits(); });
    $("#f2HabitAdd").onsubmit = e => { e.preventDefault(); const v = e.target.querySelector("input").value.trim(); if (!v) return; H.list.push({ id: uid(), name: v }); save(); renderHabits(); };
    $("#f2Breath").onclick = breathe;
  }
  function breathe() {
    const box = document.createElement("div"); box.className = "f2-breath"; box.innerHTML = `<div class="f2-orb"></div><p>सास लिनुहोस्</p><button type="button">बन्द</button>`; document.body.appendChild(box);
    const orb = box.querySelector(".f2-orb"), p = box.querySelector("p"); let t = 0, alive = true;
    const phases = [["सास लिनुहोस्", 4000, 1.6], ["रोक्नुहोस्", 4000, 1.6], ["बिस्तारै छोड्नुहोस्", 6000, 1]];
    const run = i => { if (!alive) return; const [txt, ms, sc] = phases[i % 3]; p.textContent = txt; orb.style.transition = `transform ${ms}ms ease-in-out`; orb.style.transform = `scale(${sc})`; t += ms; if (t >= 60000) { p.textContent = "राम्रो! एक मिनेट सकियो।"; return; } setTimeout(() => run(i + 1), ms); };
    box.querySelector("button").onclick = () => { alive = false; box.remove(); }; setTimeout(() => run(0), 100);
  }

  /* ───── 71, 73 · काम र लक्ष्य ───── */
  function tasks() { st().tasks ||= { items: [], goals: [] }; return st().tasks; }
  function renderTasks() {
    const page = $("#page-tasks"); if (!page) return;
    const T = tasks(), open = T.items.filter(x => !x.done), done = T.items.filter(x => x.done).slice(-15).reverse();
    page.innerHTML = `<div class="page-heading"><div><p class="eyebrow">योजना</p><h1>काम र लक्ष्य</h1><p class="muted">सकिएका काम आजको डायरीमा थप्न सकिन्छ।</p></div></div>
      <div class="f2-card"><form class="f2-add" id="f2TaskAdd"><input maxlength="120" placeholder="नयाँ काम…" required><input type="date" aria-label="कहिलेसम्म"><button class="btn primary" type="submit">थप्नुहोस्</button></form>
        <div class="f2-tasks">${open.map(x => taskRow(x)).join("") || `<p class="muted small">कुनै काम बाँकी छैन।</p>`}</div>
        ${done.length ? `<details class="f2-done"><summary>सकिएका (${np(done.length)})</summary>${done.map(x => taskRow(x)).join("")}</details>` : ""}
        <button type="button" class="btn secondary" id="f2ToDiary">आज सकिएका काम डायरीमा थप्नुहोस्</button></div>
      <div class="f2-card"><div class="f2-head"><b>वर्षका लक्ष्य</b></div>
        ${T.goals.map(g => `<div class="f2-goal"><span><b>${esc(g.name)}</b><small>${np(g.progress || 0)}%</small></span><input type="range" min="0" max="100" step="5" value="${g.progress || 0}" data-g="${esc(g.id)}" aria-label="${esc(g.name)} प्रगति"><button type="button" class="f2-x" data-gdel="${esc(g.id)}" aria-label="हटाउनुहोस्">×</button></div>`).join("") || `<p class="muted small">यस वर्ष के गर्ने? ५ वटा लक्ष्य राख्नुहोस्।</p>`}
        <form class="f2-add" id="f2GoalAdd"><input maxlength="80" placeholder="नयाँ लक्ष्य: जस्तै १२ किताब पढ्ने" required><button class="btn primary" type="submit">थप्नुहोस्</button></form></div>`;
    $("#f2TaskAdd").onsubmit = e => { e.preventDefault(); const [t, d] = e.target.querySelectorAll("input"); if (!t.value.trim()) return; T.items.push({ id: uid(), title: t.value.trim(), due: d.value || "", done: false, created: Date.now() }); save(); renderTasks(); };
    page.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { const x = T.items.find(i => i.id === b.dataset.t); x.done = !x.done; x.doneAt = x.done ? Date.now() : null; save(); renderTasks(); });
    page.querySelectorAll("[data-tdel]").forEach(b => b.onclick = () => { T.items = T.items.filter(i => i.id !== b.dataset.tdel); save(); renderTasks(); });
    page.querySelectorAll("[data-g]").forEach(r => r.onchange = () => { T.goals.find(g => g.id === r.dataset.g).progress = +r.value; save(); renderTasks(); });
    page.querySelectorAll("[data-gdel]").forEach(b => b.onclick = () => { T.goals = T.goals.filter(g => g.id !== b.dataset.gdel); save(); renderTasks(); });
    $("#f2GoalAdd").onsubmit = e => { e.preventDefault(); const v = e.target.querySelector("input").value.trim(); if (!v) return; T.goals.push({ id: uid(), name: v, progress: 0 }); save(); renderTasks(); };
    $("#f2ToDiary").onclick = () => {
      const d = today(), list = T.items.filter(x => x.done && x.doneAt && today(x.doneAt) === d); if (!list.length) return toast("आज सकिएको काम छैन।");
      const text = "आज सकिएका काम:\n" + list.map(x => "☑ " + x.title).join("\n");
      let e = st().entries.find(x => x.date === d);
      if (e) { e.content = (e.content ? e.content + "\n\n" : "") + text; e.updated = Date.now(); }
      else st().entries.push({ id: uid(), title: "आजका काम", date: d, mood: "शान्त", content: text, type: "diary", visibility: "private", tags: "काम", media: [], created: Date.now(), updated: Date.now(), context: {} });
      save(); app().renderAll(); toast("आजको डायरीमा थपियो।");
    };
  }
  function taskRow(x) {
    const late = !x.done && x.due && x.due < today();
    return `<div class="f2-task${x.done ? " done" : ""}"><button type="button" class="f2-check${x.done ? " on" : ""}" data-t="${esc(x.id)}" aria-label="सकियो">${x.done ? "✓" : ""}</button><span><b>${esc(x.title)}</b>${x.due ? `<small class="${late ? "late" : ""}">${late ? "म्याद नाघ्यो · " : ""}${bs(isoMs(x.due))}</small>` : ""}</span><button type="button" class="f2-x" data-tdel="${esc(x.id)}" aria-label="हटाउनुहोस्">×</button></div>`;
  }

  /* ───── 63, 64 · मान्छेहरू (@नाम) ───── */
  function people() {
    const map = new Map();
    st().entries.forEach(e => { const found = String(e.content || "").match(/@([^\s@,.।!?:;]+)/g) || []; new Set(found.map(x => x.slice(1))).forEach(n => { if (!map.has(n)) map.set(n, []); map.get(n).push(e); }); });
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }
  function renderPeople() {
    const page = $("#page-people"); if (!page) return;
    const P = people(), info = st().peopleInfo ||= {};
    page.innerHTML = `<div class="page-heading"><div><p class="eyebrow">सम्बन्ध</p><h1>मान्छेहरू</h1><p class="muted">पानामा <b>@नाम</b> लेख्दा (जस्तै @आमा, @राम) ती मान्छेसँगका सबै पाना यहाँ जम्मा हुन्छन्।</p></div></div>
      ${P.length ? P.map(([n, list]) => `<details class="f2-person"><summary><span class="f2-av">${esc(n.charAt(0))}</span><b>${esc(n)}</b><small>${np(list.length)} पाना${info[n]?.bday ? " · 🎂 " + esc(info[n].bday) : ""}</small></summary>
        <label class="f2-pinfo"><span>जन्मदिन</span><input type="date" data-pbday="${esc(n)}" value="${info[n]?.bday ? "2000-" + esc(info[n].bday) : ""}"></label>
        ${list.sort((a, b) => (b.date || "").localeCompare(a.date || "")).map(e => `<button type="button" class="f2-pentry" data-eid="${esc(e.id)}"><small>${esc(bs(isoMs(e.date)))} ${np((e.date || "").slice(0, 4))}</small><b>${esc(e.title || "पाना")}</b></button>`).join("")}</details>`).join("") : `<div class="f2-empty">अझै कुनै @नाम लेखिएको छैन।</div>`}`;
    page.querySelectorAll("[data-eid]").forEach(b => b.onclick = () => app().openPostView(st().entries.find(e => e.id === b.dataset.eid)));
    page.querySelectorAll("[data-pbday]").forEach(i => i.onchange = () => { info[i.dataset.pbday] = { ...(info[i.dataset.pbday] || {}), bday: i.value ? i.value.slice(5) : "" }; save(); toast("सुरक्षित भयो।"); });
    const md = today().slice(5), key = "mero.people.bday." + today();
    const b = Object.entries(info).filter(([, v]) => v.bday === md).map(([k]) => k);
    if (b.length && !localStorage.getItem(key)) { localStorage.setItem(key, "1"); notify("आज जन्मदिन", b.join(", ") + " 🎂", "mero-pbday"); }
  }

  /* ───── 54 · मेरा मनपर्ने भनाइ ───── */
  function renderQuote() {
    const host = $("#ftInsights") || $("#diaryInsights"); if (!host) return;
    let box = $("#f2Quote"); if (!box) { box = document.createElement("div"); box.id = "f2Quote"; box.className = "f2-quote"; host.after(box); }
    const Q = st().quotes ||= [];
    const pick = Q.length ? Q[Math.floor(isoMs(today()) / 864e5) % Q.length] : null;
    box.innerHTML = `<div class="f2-head"><b>आजको भनाइ</b><button type="button" class="small-btn" id="f2QAdd">＋ थप्नुहोस्</button></div>${pick ? `<blockquote>${esc(pick.text)}${pick.by ? `<cite>— ${esc(pick.by)}</cite>` : ""}</blockquote>` : `<p class="muted small">आफूलाई मनपर्ने भनाइ थप्नुहोस्; हरेक दिन एउटा यहाँ देखिन्छ।</p>`}
      <form id="f2QForm" class="f2-add" hidden><input maxlength="300" placeholder="भनाइ" required><input maxlength="60" placeholder="कसको (ऐच्छिक)"><button class="btn primary" type="submit">सुरक्षित</button></form>`;
    $("#f2QAdd").onclick = () => { $("#f2QForm").hidden = !$("#f2QForm").hidden; };
    $("#f2QForm").onsubmit = e => { e.preventDefault(); const [t, b] = e.target.querySelectorAll("input"); Q.push({ id: uid(), text: t.value.trim(), by: b.value.trim() }); save(); renderQuote(); toast("भनाइ थपियो।"); };
  }

  /* ───── composer: 8 शब्द लक्ष्य, 9 फोकस, 10 कोर्ने, 11 भविष्यको पत्र, 49 शीर्षक, 72 हप्ताको समीक्षा ───── */
  function bootComposer2() {
    const dlg = $("#editorDialog"), bar = $("#editorDialog .ft-chips"), body = $("#entryContent"), title = $("#entryTitle");
    if (!dlg || !bar || dlg.dataset.f2) return; dlg.dataset.f2 = "1";
    bar.insertAdjacentHTML("beforeend", `<button type="button" data-f2c="week">हप्ताको समीक्षा</button><button type="button" data-f2c="letter">✉ भविष्यको पत्र</button><button type="button" data-f2c="title">शीर्षक सुझाव</button><button type="button" data-f2c="draw">✎ कोर्नुहोस्</button><button type="button" data-f2c="focus">फोकस</button>`);
    bar.addEventListener("click", e => {
      const b = e.target.closest("[data-f2c]"); if (!b) return; const k = b.dataset.f2c;
      if (k === "week") { body.value += (body.value.trim() ? "\n\n" : "") + "यो हप्ता:\nके राम्रो भयो: \nके सिकेँ: \nके गाह्रो भयो: \nअर्को हप्ताको ३ काम:\n१. \n२. \n३. "; if (!title.value) title.value = "हप्ताको समीक्षा"; body.dispatchEvent(new Event("input", { bubbles: true })); }
      if (k === "letter") {
        const d = prompt("यो पत्र कहिले खुल्ने? (जस्तै 2027-12-07)", today(Date.now() + 365 * 864e5)); if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
        const o = $("#entryOpenOn"); if (o) { o.value = d; o.dispatchEvent(new Event("change", { bubbles: true })); }
        if (!title.value) title.value = "भविष्यको मलाई"; if (!body.value.trim()) body.value = "प्रिय भविष्यको म,\n\n"; toast(`यो पाना ${np(d)} सम्म ताल्चामा रहन्छ।`);
      }
      if (k === "title") { const t = String(body.value).split(/[\n।!?]/).map(s => s.trim()).find(s => s.length > 3 && !/^(कहाँ गएँ|आज म यी)/.test(s)); if (t) { title.value = t.length > 50 ? t.slice(0, 48) + "…" : t; toast("शीर्षक राखियो।"); } else toast("पहिले केही लेख्नुहोस्।"); }
      if (k === "draw") openDraw();
      if (k === "focus") { dlg.classList.toggle("f2-focus"); b.classList.toggle("on"); }
    });
    // word goal
    const count = $("#cmpCount"), goal = () => +(localStorage.getItem("mero.wordgoal") || 0);
    const upd = () => { if (!count || !goal()) return; const n = String(body.value).trim().split(/\s+/).filter(Boolean).length; count.textContent = `${np(n)} / ${np(goal())} शब्द`; count.classList.toggle("f2-goal-hit", n >= goal()); };
    body.addEventListener("input", () => setTimeout(upd, 0));
    new MutationObserver(() => { if (dlg.open) { setTimeout(upd, 50); } else dlg.classList.remove("f2-focus"); }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
  }
  function openDraw() {
    const box = document.createElement("div"); box.className = "f2-draw";
    box.innerHTML = `<div class="f2-draw-bar"><span>कोर्नुहोस् / हातले लेख्नुहोस्</span>${["#111111", "#C40014", "#1e88e5", "#2e7d32"].map((c, i) => `<button type="button" data-c="${c}" class="${i ? "" : "on"}" style="background:${c}"></button>`).join("")}<button type="button" data-clear>सफा</button><button type="button" data-cancel>रद्द</button><button type="button" data-save class="f2-save">जोड्नुहोस्</button></div><canvas></canvas>`;
    ($("#editorDialog")?.open ? $("#editorDialog") : document.body).appendChild(box);
    const cv = box.querySelector("canvas"), ctx = cv.getContext("2d"), dpr = window.devicePixelRatio || 1;
    const size = () => { const r = cv.getBoundingClientRect(); cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.scale(dpr, dpr); ctx.fillStyle = "#fffdf6"; ctx.fillRect(0, 0, r.width, r.height); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 3; ctx.strokeStyle = "#111111"; };
    size();
    let drawing = false;
    const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener("pointerdown", e => { drawing = true; cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); });
    cv.addEventListener("pointermove", e => { if (!drawing) return; const [x, y] = pos(e); ctx.lineWidth = e.pressure ? 1.5 + e.pressure * 4 : 3; ctx.lineTo(x, y); ctx.stroke(); });
    cv.addEventListener("pointerup", () => { drawing = false; });
    box.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { ctx.strokeStyle = b.dataset.c; box.querySelectorAll("[data-c]").forEach(x => x.classList.toggle("on", x === b)); });
    box.querySelector("[data-clear]").onclick = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); size(); };
    box.querySelector("[data-cancel]").onclick = () => box.remove();
    box.querySelector("[data-save]").onclick = () => cv.toBlob(blob => {
      const input = $("#entryPhoto"), dt = new DataTransfer(); dt.items.add(new File([blob], "chitra-" + Date.now() + ".png", { type: "image/png" }));
      input.files = dt.files; input.dataset.f2Done = "1"; input.dispatchEvent(new Event("change", { bubbles: true })); box.remove(); toast("चित्र पानामा जोडियो।");
    }, "image/png");
  }

  /* ───── 79 · ठूलो स्वरमा पढ्ने ───── */
  function bootReadAloud() {
    const head = $("#postViewDialog .modal-head"); if (!head || $("#f2Speak")) return;
    const b = document.createElement("button"); b.type = "button"; b.id = "f2Speak"; b.className = "icon-btn"; b.setAttribute("aria-label", "पाना पढेर सुनाउनुहोस्"); b.textContent = "🔊";
    head.insertBefore(b, $("#bookClose"));
    b.onclick = () => {
      if (!("speechSynthesis" in window)) return toast("यो browser मा पढेर सुनाउने सुविधा छैन।");
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); b.textContent = "🔊"; return; }
      const page = $("#postViewContent"); const text = page?.querySelector(".book-page, .letterhead-page, article")?.innerText || page?.innerText || "";
      const u = new SpeechSynthesisUtterance(text.slice(0, 4000)); const voices = speechSynthesis.getVoices();
      u.voice = voices.find(v => /^ne/i.test(v.lang)) || voices.find(v => /^hi/i.test(v.lang)) || null; u.lang = u.voice?.lang || "ne-NP"; u.rate = .95;
      u.onend = () => b.textContent = "🔊"; speechSynthesis.speak(u); b.textContent = "⏹";
      if (!u.voice) toast("नेपाली आवाज फोनमा नभए हिन्दी/अरू आवाजमा पढ्छ।");
    };
    $("#postViewDialog")?.addEventListener("close", () => { try { speechSynthesis.cancel(); } catch {} b.textContent = "🔊"; });
  }

  /* ───── settings: 81 रात्रि मोड, 82 सजिलो मोड, 8 शब्द लक्ष्य, 27 .ics, 53 रद्दी टोकरी ───── */
  function bootSettings2() {
    const host = $("#ftSettings"); if (!host || $("#f2Settings")) return;
    const w = document.createElement("div"); w.id = "f2Settings";
    w.innerHTML = `<h4 class="st-title">पढ्न र प्रयोग गर्न सजिलो</h4>
      <div class="st-group">
        <label class="st-row st-toggle"><span>रात्रि मोड (रातो प्रकाश, आँखा नबिझाउने)</span><input type="checkbox" id="f2Night"><b class="st-switch" aria-hidden="true"></b></label>
        <label class="st-row st-toggle"><span>सजिलो मोड (ठूला अक्षर र बटन)</span><input type="checkbox" id="f2Easy"><b class="st-switch" aria-hidden="true"></b></label>
        <label class="st-color"><span>दैनिक शब्द लक्ष्य</span><select id="f2Goal"><option value="0">छैन</option><option value="50">५०</option><option value="100">१००</option><option value="200">२००</option><option value="500">५००</option></select></label>
      </div>
      <h4 class="st-title">क्यालेन्डर निर्यात</h4>
      <div class="st-group"><button class="st-row" type="button" id="f2Ics"><span>रिमाइन्डर, मेरा दिन र तिथि सम्झना (.ics) — Google/फोन क्यालेन्डरमा</span><i>↓</i></button></div>
      <h4 class="st-title">रद्दी टोकरी</h4>
      <div class="st-group"><div id="f2Trash"></div></div>`;
    host.appendChild(w);
    const night = $("#f2Night"), easy = $("#f2Easy"), goal = $("#f2Goal");
    night.checked = localStorage.getItem("mero.night") === "1"; easy.checked = localStorage.getItem("mero.easy") === "1"; goal.value = localStorage.getItem("mero.wordgoal") || "0";
    night.onchange = () => { localStorage.setItem("mero.night", night.checked ? "1" : "0"); applyModes(); };
    easy.onchange = () => { localStorage.setItem("mero.easy", easy.checked ? "1" : "0"); applyModes(); if (easy.checked) { const s = $("#settingFontScale"); if (s) { s.value = "large"; $("#applyFontScale")?.click(); } } };
    goal.onchange = () => { localStorage.setItem("mero.wordgoal", goal.value); toast(+goal.value ? `दैनिक ${np(goal.value)} शब्दको लक्ष्य।` : "शब्द लक्ष्य हटाइयो।"); };
    $("#f2Ics").onclick = exportIcs;
    renderTrash();
    const page = $("#page-settings"); if (page) new MutationObserver(() => { if (page.classList.contains("active")) renderTrash(); }).observe(page, { attributes: true, attributeFilter: ["class"] });
  }
  function applyModes() { document.documentElement.classList.toggle("f2-night", localStorage.getItem("mero.night") === "1"); document.documentElement.classList.toggle("f2-easy", localStorage.getItem("mero.easy") === "1"); }
  function exportIcs() {
    const pad = n => String(n).padStart(2, "0"), dt = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
    const escI = s => String(s || "").replace(/[\\;,]/g, m => "\\" + m).replace(/\n/g, "\\n");
    const ev = [];
    (st().reminders || []).filter(r => !r.done).forEach(r => { const d = new Date(r.dueAt); const rr = { daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY", yearly: "YEARLY" }[r.repeat]; ev.push(`BEGIN:VEVENT\nUID:${r.id}@merodiary\nDTSTAMP:${dt(new Date())}\nDTSTART:${dt(d)}\nSUMMARY:${escI(r.title)}\n${r.note ? "DESCRIPTION:" + escI(r.note) + "\n" : ""}${rr ? "RRULE:FREQ=" + rr + "\n" : ""}BEGIN:VALARM\nACTION:DISPLAY\nDESCRIPTION:${escI(r.title)}\nTRIGGER:PT0M\nEND:VALARM\nEND:VEVENT`); });
    (st().events || []).forEach(e => { const d = e.date.replace(/-/g, ""); ev.push(`BEGIN:VEVENT\nUID:${e.id || d}@merodiary-ev\nDTSTAMP:${dt(new Date())}\nDTSTART;VALUE=DATE:${d}\nSUMMARY:${escI(e.title)}\n${e.note ? "DESCRIPTION:" + escI(e.note) + "\n" : ""}END:VEVENT`); });
    try {
      const M = window.MeroPatro; const start = Date.parse(today() + "T00:00:00Z");
      M.tithiEvents().forEach(t => { let from = start; for (let k = 0; k < 3; k++) { const o = M.nextOccurrence(t, from); if (!o) break; const d = new Date(o.utcDay).toISOString().slice(0, 10).replace(/-/g, ""); ev.push(`BEGIN:VEVENT\nUID:${t.id}-${d}@merodiary-tithi\nDTSTAMP:${dt(new Date())}\nDTSTART;VALUE=DATE:${d}\nSUMMARY:${escI(t.name)} (तिथि)\nEND:VEVENT`); from = o.utcDay + 864e5; } });
    } catch {}
    if (!ev.length) return toast("निर्यात गर्ने केही छैन।");
    const text = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Mero Diary//NE\nCALSCALE:GREGORIAN\n${ev.join("\n")}\nEND:VCALENDAR\n`.replace(/\n/g, "\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" })); a.download = "mero-diary.ics"; document.body.appendChild(a); a.click(); a.remove();
    toast(`${np(ev.length)} वटा कार्यक्रम .ics मा तयार।`);
  }

  /* ───── 44 · error लग, 33 · साथीको सूचना ───── */
  function bootErrorLog() {
    let sent = 0;
    const send = (msg, src, stack) => { if (sent++ > 20) return; try { fetch("/api/log", { method: "POST", headers: { "Content-Type": "application/json", ...(localStorage.getItem("mero.server.token") ? { Authorization: "Bearer " + localStorage.getItem("mero.server.token") } : {}) }, body: JSON.stringify({ msg, src, stack, ua: navigator.userAgent }), keepalive: true }).catch(() => {}); } catch {} };
    window.addEventListener("error", e => send(e.message, `${e.filename}:${e.lineno}`, e.error?.stack || ""));
    window.addEventListener("unhandledrejection", e => send(String(e.reason?.message || e.reason), "promise", e.reason?.stack || ""));
  }
  async function pollFriends() {
    const tok = localStorage.getItem("mero.server.token"); if (!tok || document.hidden) return;
    try {
      const h = { Authorization: "Bearer " + tok };
      const [u, f] = await Promise.all([fetch("/api/messages/unread", { headers: h }).then(r => r.ok ? r.json() : null), fetch("/api/friends", { headers: h }).then(r => r.ok ? r.json() : null)]);
      const unread = u?.total || 0, req = f?.incoming?.length || 0, last = JSON.parse(localStorage.getItem("mero.f2.notif") || "{}");
      if (unread > (last.unread || 0)) notify("नयाँ सन्देश", `${np(unread)} नपढेको सन्देश`, "mero-msg");
      if (req > (last.req || 0)) notify("साथी अनुरोध", `${np(req)} नयाँ अनुरोध`, "mero-req");
      localStorage.setItem("mero.f2.notif", JSON.stringify({ unread, req }));
      $$("[data-fr-badge]").forEach(b => { const n = unread + req; b.textContent = n ? np(n) : ""; b.hidden = !n; });
    } catch {}
  }

  function onPage(id, fn) { const p = $("#page-" + id); if (p) new MutationObserver(() => { if (p.classList.contains("active")) fn(); }).observe(p, { attributes: true, attributeFilter: ["class"] }); }
  function boot() {
    if (!app() || !window.MeroFeatures) return setTimeout(boot, 300);
    applyModes(); bootTrash(); bootCompress(); bootUpdate(); bootErrorLog();
    window.MeroFeatures.extraFilter = extraWithWeather;
    bootDiaryFlags(); bootComposer2(); bootReadAloud(); bootSettings2();
    const list = $("#diaryList"); if (list) { new MutationObserver(() => decorateDiary()).observe(list, { childList: true }); decorateDiary(); window.MeroFeatures.refresh?.(); }
    onPage("album", renderAlbum); onPage("habits", renderHabits); onPage("tasks", renderTasks); onPage("people", renderPeople);
    renderQuote(); onPage("home", renderQuote);
    setTimeout(() => { try { renderPeople(); } catch {} }, 4000);
    setTimeout(pollFriends, 5000); setInterval(pollFriends, 120000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
