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

  /* ───── 50–53 · मनपर्ने, पिन, सङ्ग्रह, रद्दी टोकरी ───── */
  const view = { fav: false, archived: false };
  function decorateDiary() {
    const list = $("#diaryList"); if (!list) return;
    const rows = [...list.querySelectorAll("[data-entry-open]")];
    rows.forEach(row => {
      const e = st().entries.find(x => x.id === row.dataset.entryOpen); if (!e || row.querySelector(".f2-flags")) return;
      const box = document.createElement("div"); box.className = "f2-flags";
      box.innerHTML = `<button type="button" data-f2="fav" class="${e.fav ? "on" : ""}" aria-label="मनपर्ने">${e.fav ? "★" : "☆"}</button><button type="button" data-f2="pin" class="${e.pinned ? "on" : ""}" aria-label="पिन">📌</button><button type="button" data-f2="arc" class="${e.archived ? "on" : ""}" aria-label="सङ्ग्रह">${e.archived ? "↩" : "▢"}</button>`;
      box.addEventListener("click", ev => {
        ev.stopPropagation(); const b = ev.target.closest("[data-f2]"); if (!b) return;
        if (b.dataset.f2 === "fav") { e.fav = !e.fav; toast(e.fav ? "मनपर्नेमा राखियो।" : "मनपर्नेबाट हटाइयो।"); }
        if (b.dataset.f2 === "pin") { e.pinned = !e.pinned; toast(e.pinned ? "माथि पिन गरियो।" : "पिन हटाइयो।"); }
        if (b.dataset.f2 === "arc") { e.archived = !e.archived; toast(e.archived ? "सङ्ग्रहमा राखियो (लुकाइयो)।" : "सङ्ग्रहबाट फर्काइयो।"); }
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
    row.innerHTML = `<button type="button" data-v="fav">★ मनपर्ने मात्र</button><button type="button" data-v="archived">▢ सङ्ग्रह</button><select id="f2Weather" aria-label="मौसम"><option value="">सबै मौसम</option><option value="सफा">घाम / सफा</option><option value="बादल">बादल</option><option value="वर्षा">पानी परेको</option><option value="हिउँ">हिउँ</option><option value="कुहिरो">कुहिरो</option></select>`;
    f.appendChild(row);
    row.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { view[b.dataset.v] = !view[b.dataset.v]; b.classList.toggle("on", view[b.dataset.v]); window.MeroFeatures.refresh?.(); });
    $("#f2Weather").onchange = e => { view.weather = e.target.value; window.MeroFeatures.refresh?.(); };
  }
  const extraWithWeather = e => extraFilter(e) && (!view.weather || String(e.context?.weatherCondition || "").includes(view.weather === "सफा" ? "सफा" : view.weather));
  // trash
  function trash() { st().trash ||= []; return st().trash; }
  function bootTrash() {
    document.addEventListener("click", async e => {
      if (!e.target.closest("#deleteEntry")) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const id = $("#entryId").value, entry = st().entries.find(x => x.id === id); if (!entry) return;
      if (!await MeroAsk.yes("यो पाना रद्दी टोकरीमा सार्ने? ३० दिनभित्र सेटिङबाट फर्काउन सकिन्छ।", { cut: true })) return;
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
    box.querySelectorAll("[data-forever]").forEach(b => b.onclick = async () => { if (!await MeroAsk.yes("सधैँका लागि मेटाउने?")) return; const i = trash().findIndex(x => x.entry.id === b.dataset.forever); if (i < 0) return; const [x] = trash().splice(i, 1); save(); try { const r = indexedDB.open("mero-diary-media", 1); r.onsuccess = () => { const s = r.result.transaction("files", "readwrite").objectStore("files"); (x.entry.media || []).forEach(m => m.id && s.delete(m.id)); }; } catch {} renderTrash(); });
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
  // the page carries its number (mero-version); the server's number is asked when the app comes back into view. A page left open
  // in the phone's memory is the old one: it is loaded again by itself if nothing was touched yet, or on coming back to a resting home page; otherwise one tap does it
  function bootUpdate() {
    if (!navigator.serviceWorker || window.MeroNative || !/^http/.test(location.protocol)) return; const mine = +$('meta[name="mero-version"]')?.content || 0; let last = 0;
    const show = v => {
      if ($(".f2-update")) return; const b = document.createElement("div"); b.className = "f2-update";
      b.innerHTML = `<span>Mero Diary को नयाँ संस्करण आयो।</span><button type="button">अहिले अपडेट</button>`;
      b.querySelector("button").onclick = async () => { try { await window.MeroStore?.settled(); } catch {} location.reload(); }; document.body.appendChild(b);
    };
    const idle = () => $("#page-home")?.classList.contains("active") && !$("dialog[open]") && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "");
    const ask = async back => {
      if (document.hidden || Date.now() - last < 30000) return; last = Date.now(); let v = 0; try { const r = await fetch("./index.html", { cache: "no-store" }); v = r.ok ? +((await r.text()).match(/mero-version" content="(\d+)"/) || [])[1] || 0 : 0; } catch {}
      if (v <= mine) return; if ((!navigator.userActivation?.hasBeenActive || back === true && idle()) && sessionStorage.getItem("mero.fresh") !== String(v)) { sessionStorage.setItem("mero.fresh", v); return location.reload(); } show(v); navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {});
    };
    document.addEventListener("visibilitychange", () => ask(true)); setInterval(ask, 10 * 60000); setTimeout(ask, 2500);
  }

  /* ───── 13, 16 · एल्बम र स्लाइड शो ───── */
  async function renderAlbum() {
    const page = $("#page-album"); if (!page) return;
    const items = [];
    st().entries.forEach(e => (e.media || []).forEach(m => { if ((m.type || "").startsWith("image/")) items.push({ e, m }); }));
    items.sort((a, b) => (b.e.date || "").localeCompare(a.e.date || ""));
    const groups = new Map(); items.forEach(x => { const k = (x.e.date || "").slice(0, 7); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    page.innerHTML = `<div class="page-heading"><div><p class="eyebrow">तस्बिर</p><h1>एल्बम</h1><p class="muted">${np(items.length)} तस्बिर, महिनाअनुसार।</p></div>${items.length ? `<button type="button" class="btn primary" id="f2Slide">▶ स्लाइड शो</button>` : ""}</div>${st().memories?.length ? `<button type="button" class="btn secondary" id="f2Old">◷ पहिले राखेका सम्झना · ${np(st().memories.length)}</button>` : ""}
      ${items.length ? [...groups.entries()].map(([k, list]) => `<h3 class="f2-month">${esc(bs(isoMs(list[0].e.date)).split(" ")[1] || k)} ${np(k.slice(0, 4))}</h3><div class="f2-grid">${list.map((x, i) => `<button type="button" class="f2-ph" data-eid="${esc(x.e.id)}" data-mid="${esc(x.m.id || "")}"><img alt="${esc(x.e.title || "")}" loading="lazy"></button>`).join("")}</div>`).join("") : `<div class="f2-empty">पानामा तस्बिर राख्दा यहाँ देखिन्छ।</div>`}`;
    const btns = [...page.querySelectorAll(".f2-ph")];
    for (const b of btns) { const x = items.find(i => i.e.id === b.dataset.eid && (i.m.id || "") === b.dataset.mid); if (x) { b.querySelector("img").src = await mediaUrl(x.m); b.onclick = () => app().openPostView(x.e); } }
    if ($("#f2Old")) $("#f2Old").onclick = () => app().showPage("memories");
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

  /* ───── composer: 8 शब्द लक्ष्य, 9 फोकस, 10 कोर्ने, 11 भविष्यको पत्र, 49 शीर्षक, 72 हप्ताको समीक्षा ───── */
  function bootComposer2() {
    const dlg = $("#editorDialog"), bar = $("#editorDialog .ft-chips"), body = $("#entryContent"), title = $("#entryTitle");
    if (!dlg || !bar || dlg.dataset.f2) return; dlg.dataset.f2 = "1";
    bar.insertAdjacentHTML("beforeend", `<button type="button" data-f2c="week">हप्ताको समीक्षा</button><button type="button" data-f2c="letter">✉ भविष्यको पत्र</button><button type="button" data-f2c="title">शीर्षक सुझाव</button><button type="button" data-f2c="draw">✎ कोर्नुहोस्</button><button type="button" data-f2c="focus">फोकस</button>`);
    bar.addEventListener("click", async e => {
      const b = e.target.closest("[data-f2c]"); if (!b) return; const k = b.dataset.f2c;
      if (k === "week") { body.value += (body.value.trim() ? "\n\n" : "") + "यो हप्ता:\nके राम्रो भयो: \nके सिकेँ: \nके गाह्रो भयो: \nअर्को हप्ताको ३ काम:\n१. \n२. \n३. "; if (!title.value) title.value = "हप्ताको समीक्षा"; body.dispatchEvent(new Event("input", { bubbles: true })); }
      if (k === "letter") {
        const d = await MeroAsk.text("यो पत्र कहिले खुल्ने?", today(Date.now() + 365 * 864e5), { type: "date" }); if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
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

  /* ───── settings: 81 रात्रि मोड, 82 सजिलो मोड, 8 शब्द लक्ष्य, 27 .ics, 53 रद्दी टोकरी ───── */
  function bootSettings2() {
    const host = $("#ftSettings"); if (!host || $("#f2Settings")) return;
    const w = document.createElement("div"); w.id = "f2Settings";
    w.innerHTML = `<h4 class="st-title">पढ्न र प्रयोग गर्न सजिलो</h4>
      <div class="st-group">
        <label class="st-row st-toggle"><span>रात्रि मोड (रातो प्रकाश, आँखा नबिझाउने)</span><input type="checkbox" id="f2Night"><b class="st-switch" aria-hidden="true"></b></label>
        <label class="st-row st-toggle"><span>सजिलो मोड (ठुला अक्षर र बटन)</span><input type="checkbox" id="f2Easy"><b class="st-switch" aria-hidden="true"></b></label>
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
    const send = (msg, src, stack) => { if (sent++ > 20 || /\.github\.io$/.test(location.hostname)) return; try { fetch("/api/log", { method: "POST", headers: { "Content-Type": "application/json", ...(localStorage.getItem("mero.server.token") ? { Authorization: "Bearer " + localStorage.getItem("mero.server.token") } : {}) }, body: JSON.stringify({ msg, src, stack, ua: navigator.userAgent }), keepalive: true }).catch(() => {}); } catch {} };
    window.addEventListener("error", e => send(e.message, `${e.filename}:${e.lineno}`, e.error?.stack || ""));
    window.addEventListener("unhandledrejection", e => send(String(e.reason?.message || e.reason), "promise", e.reason?.stack || ""));
  }
  let polled = 0;
  async function pollFriends() {
    if (window.MeroTripMode?.data && Date.now() - polled < 15 * 6e4) return; polled = Date.now();
    const tok = localStorage.getItem("mero.server.token"); if (!tok || document.hidden) return;
    try {
      const h = { Authorization: "Bearer " + tok };
      const [u, f] = await Promise.all([fetch("/api/messages/unread", { headers: h }).then(r => r.ok ? r.json() : null), fetch("/api/friends", { headers: h }).then(r => r.ok ? r.json() : null)]);
      const unread = u?.total || 0, req = f?.incoming?.length || 0, last = JSON.parse(localStorage.getItem("mero.f2.notif") || "{}");
      if (unread > (last.unread || 0)) notify("नयाँ सन्देश", `${np(unread)} नपढेको सन्देश`, "mero-msg");
      if (req > (last.req || 0)) notify("साथी अनुरोध", `${np(req)} नयाँ अनुरोध`, "mero-req");
      const pals = (f?.friends || []).map(x => x.id), fresh = last.pals ? (f?.friends || []).filter(x => !last.pals.includes(x.id)) : []; if (fresh.length) notify("नयाँ साथी", `${fresh[0].name} अब तपाईंको साथी`, "mero-pal");
      localStorage.setItem("mero.f2.notif", JSON.stringify({ unread, req, pals: f ? pals : last.pals }));
      $$("[data-fr-badge]").forEach(b => { const n = unread + req; b.textContent = n ? np(n) : ""; b.hidden = !n; });
    } catch {}
  }

  function onPage(id, fn) { const p = $("#page-" + id); if (p) new MutationObserver(() => { if (p.classList.contains("active")) fn(); }).observe(p, { attributes: true, attributeFilter: ["class"] }); }
  function boot() {
    if (!app() || !window.MeroFeatures) return setTimeout(boot, 300);
    applyModes(); bootTrash(); bootCompress(); bootUpdate(); bootErrorLog();
    window.MeroFeatures.extraFilter = extraWithWeather;
    bootDiaryFlags(); bootComposer2(); bootSettings2();
    const list = $("#diaryList"); if (list) { new MutationObserver(() => decorateDiary()).observe(list, { childList: true }); decorateDiary(); window.MeroFeatures.refresh?.(); }
    onPage("album", renderAlbum); onPage("people", renderPeople);
    setTimeout(() => { try { renderPeople(); } catch {} }, 4000);
    setTimeout(pollFriends, 5000); setInterval(pollFriends, 120000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
