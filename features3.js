/* Mero Diary · features3.js — page lock (AES-GCM), photo rotate + caption, checklists, add-later,
   expense notes, FTTH site-visit template + export, trips, revisit memories, diary on map hook,
   week view, rahukaal now, Nepal Sambat, printable patro, home card toggles, backup check, text import. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = () => window.MeroApp, st = () => app().state, save = () => app().persist(), toast = m => app()?.toast?.(m);
  const today = (ms = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(ms));
  const P = () => window.KabijwePanchang;
  const b64 = buf => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ───── 2 · पानामा पासवर्ड ताल्चा ───── */
  const unlocked = new Map();               // id → {pass, content, gratitude}  (this session only)
  async function keyFrom(pass, salt) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 200000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function lockEntry(e, pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = JSON.stringify({ content: e.content || "", gratitude: e.gratitude || [] });
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFrom(pass, salt), new TextEncoder().encode(plain));
    e.locked = { salt: b64(salt), iv: b64(iv), ct: b64(ct) }; e.content = ""; e.gratitude = []; if (e.autoTitle) e.title = "आजको डायरी";   // a name made from the writing would give it away
    unlocked.set(e.id, { pass, ...JSON.parse(plain) });
  }
  async function unlockEntry(e, pass) {
    const k = await keyFrom(pass, unb64(e.locked.salt));
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(e.locked.iv) }, k, unb64(e.locked.ct));
    const d = JSON.parse(new TextDecoder().decode(pt)); unlocked.set(e.id, { pass, ...d }); return d;
  }
  function askPass(title) {
    return new Promise(res => {
      const host = $("#postViewDialog")?.open ? $("#postViewDialog") : document.body;
      const box = document.createElement("div"); box.className = "f3-pass";
      box.innerHTML = `<form><b>${esc(title)}</b><input type="password" autocomplete="off" placeholder="पानाको पासवर्ड" required><div><button type="button" data-x>रद्द</button><button type="submit">खोल्नुहोस्</button></div></form>`;
      host.appendChild(box); const inp = box.querySelector("input"); setTimeout(() => inp.focus(), 30);
      box.querySelector("[data-x]").onclick = () => { box.remove(); res(null); };
      box.querySelector("form").onsubmit = ev => { ev.preventDefault(); const v = inp.value; box.remove(); res(v); };
    });
  }
  window.MeroLock = {
    isOpen: e => unlocked.has(e.id),
    display(e) {
      const u = unlocked.get(e.id);
      if (u) return Object.assign({}, e, { content: u.content, gratitude: u.gratitude });
      return Object.assign({}, e, { content: "", gratitude: [], media: [], __lockedView: true });
    },
    async edit(e) {
      let u = unlocked.get(e.id);
      if (!u) { const pass = await askPass("यो पाना ताल्चामा छ"); if (!pass) return; try { await unlockEntry(e, pass); u = unlocked.get(e.id); } catch { return toast("पासवर्ड मिलेन।"); } }
      app().openEditor(Object.assign({}, e, { content: u.content, gratitude: u.gratitude, __plain: true }));
      setTimeout(() => { const c = $("#f3LockOn"); if (c) { c.checked = true; c.dataset.keep = "1"; } }, 60);
    }
  };
  async function onSavedLock(item) {
    const e = st().entries.find(x => x.id === item.id); if (!e) return;
    const box = $("#f3LockOn"), pin = $("#f3LockPass");
    const wants = box?.checked, newPass = pin?.value || "";
    if (wants) {
      const pass = newPass || unlocked.get(e.id)?.pass;
      if (!pass) { toast("ताल्चाका लागि पासवर्ड लेख्नुहोस्।"); return; }
      await lockEntry(e, pass); save(); app().renderAll(); toast("पाना ताल्चामा राखियो।");
    } else if (e.locked && box?.dataset.keep === "1") { delete e.locked; unlocked.delete(e.id); save(); toast("पानाको ताल्चा हटाइयो।"); }
    if (box) { box.checked = false; box.dataset.keep = ""; } if (pin) pin.value = "";
  }
  function bootLockUI() {
    const more = $("#entryOpenOn")?.closest("label"); if (!more || $("#f3LockOn")) return;
    more.insertAdjacentHTML("afterend", `<label class="f3-lockrow"><input type="checkbox" id="f3LockOn"> यो पाना पासवर्डले ताल्चा लगाउनुहोस्</label><input type="password" id="f3LockPass" class="f3-lockpass" placeholder="पानाको पासवर्ड (बिर्सिए खोल्न सकिँदैन)" autocomplete="new-password" hidden>`);
    $("#f3LockOn").onchange = e => { $("#f3LockPass").hidden = !e.target.checked; if (e.target.checked && !e.target.dataset.keep) $("#f3LockPass").focus(); };
    window.addEventListener("mero:entry-saved", ev => onSavedLock(ev.detail));
    const dlg = $("#editorDialog"); if (dlg) new MutationObserver(() => { if (!dlg.open) { const c = $("#f3LockOn"); if (c && !c.dataset.keep) { c.checked = false; $("#f3LockPass").hidden = true; } } }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
  }

  /* ───── book page: unlock button, checklist toggles, add-later ───── */
  function bootBook() {
    const content = $("#postViewContent"); if (!content) return;
    const decorate = () => {
      const e = app().bookEntry?.(); if (!e) return;
      if (e.locked && !unlocked.get(e.id) && !content.querySelector(".f3-locked")) {
        const target = content.querySelector(".lpg-bd") || content;
        const d = document.createElement("div"); d.className = "f3-locked"; d.innerHTML = `<b>🔒 यो पाना ताल्चामा छ</b><button type="button">पासवर्डले खोल्नुहोस्</button>`;
        target.prepend(d);
        d.querySelector("button").onclick = async () => { const pass = await askPass("पानाको पासवर्ड"); if (!pass) return; try { await unlockEntry(e, pass); app().renderBookPage(); } catch { toast("पासवर्ड मिलेन।"); } };
      }
      if (!content.querySelector(".f3-addlater") && !e.locked) {
        const host = content.querySelector(".book-actions") || content;
        const b = document.createElement("button"); b.type = "button"; b.className = "f3-addlater"; b.textContent = "＋ पछि थप्नुहोस्";
        b.onclick = async () => {
          const t = await MeroAsk.text("यो पानामा थप्ने कुरा:", ""); if (!t || !t.trim()) return;
          const real = st().entries.find(x => x.id === e.id); if (!real) return;
          const p = P().nptDateParts(Date.now());
          real.content = (real.content || "") + `\n\n— ${np(today())} ${np(String(p.hh).padStart(2, "0"))}:${np(String(p.mm).padStart(2, "0"))} मा थपिएको —\n` + t.trim();
          real.updated = Date.now(); save(); app().renderBookPage(); toast("पानामा थपियो।");
        };
        host.appendChild(b);
      }
    };
    window.addEventListener("mero:book-page", decorate);
    content.addEventListener("click", e => {
      const ck = e.target.closest("[data-ck]"); if (!ck) return;
      e.preventDefault(); e.stopPropagation();
      const cur = app().bookEntry?.(); const real = cur && st().entries.find(x => x.id === cur.id); if (!real || real.locked) return;
      let i = -1; const n = +ck.dataset.ck;
      real.content = String(real.content).replace(/^(\s*)([☐☑])/gm, (m, sp, box) => (++i === n ? sp + (box === "☐" ? "☑" : "☐") : m));
      real.updated = Date.now(); save(); app().renderBookPage();
    }, true);
  }

  /* ───── 1 · फोटो घुमाउने र क्याप्सन ───── */
  window.MeroMediaEdit = el => {
    const list = app().pendingMedia;
    el.querySelectorAll(".media-item").forEach(item => {
      const idx = +item.querySelector(".media-remove")?.dataset.mediaIndex, m = list[idx];
      if (!m || !(m.type || "").startsWith("image/") || item.querySelector(".f3-med")) return;
      const bar = document.createElement("div"); bar.className = "f3-med";
      bar.innerHTML = `<button type="button" aria-label="घुमाउनुहोस्">⟳</button><input placeholder="क्याप्सन" maxlength="120" value="${esc(m.caption || "")}" aria-label="क्याप्सन">`;
      item.appendChild(bar);
      bar.querySelector("input").oninput = ev => { m.caption = ev.target.value; };
      bar.querySelector("button").onclick = async () => {
        try {
          const img = item.querySelector("img"); const bmp = await createImageBitmap(await (await fetch(img.src)).blob());
          const c = document.createElement("canvas"); c.width = bmp.height; c.height = bmp.width; const x = c.getContext("2d");
          x.translate(c.width / 2, c.height / 2); x.rotate(Math.PI / 2); x.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
          const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .9));
          const next = await app().storeMediaBlob(blob, m.name || "photo.jpg", "image/jpeg"); next.caption = m.caption || "";
          list[idx] = next; app().updateMediaPreview();
        } catch { toast("घुमाउन सकिएन।"); }
      };
    });
  };

  /* ───── composer: ☐ चेकलिस्ट, B बोल्ड, • सूची, खर्च, FTTH साइट भ्रमण ───── */
  function bootComposer3() {
    const bar = $("#editorDialog .ft-chips"), body = $("#entryContent"); if (!bar || bar.dataset.f3) return; bar.dataset.f3 = "1";
    bar.insertAdjacentHTML("afterbegin", `<button type="button" data-f3="ck">☐ चेकलिस्ट</button><button type="button" data-f3="b"><b>B</b></button><button type="button" data-f3="li">• सूची</button><button type="button" data-f3="h"># शीर्षक</button><button type="button" data-f3="exp">रु खर्च</button><button type="button" data-f3="site">FTTH साइट</button>`);
    const ins = (t, wrapSel) => {
      const s = body.selectionStart ?? body.value.length, e = body.selectionEnd ?? s, sel = body.value.slice(s, e);
      const text = wrapSel ? `**${sel || "बोल्ड"}**` : t;
      body.value = body.value.slice(0, s) + text + body.value.slice(e); body.selectionStart = body.selectionEnd = s + text.length;
      body.dispatchEvent(new Event("input", { bubbles: true })); body.focus();
    };
    const lineStart = () => (body.value && !body.value.endsWith("\n") ? "\n" : "");
    bar.addEventListener("click", e => {
      const b = e.target.closest("[data-f3]"); if (!b) return; const k = b.dataset.f3;
      if (k === "ck") ins(lineStart() + "☐ ");
      if (k === "b") ins("", true);
      if (k === "li") ins(lineStart() + "- ");
      if (k === "h") ins(lineStart() + "# ");
      if (k === "exp") ins(lineStart() + "खर्च: रु ");
      if (k === "site") {
        ins((body.value.trim() ? "\n\n" : "") + "# FTTH साइट भ्रमण\nग्राहक / ठाउँ: \nग्राहक ID: \nकाम: (जडान / मर्मत / सर्वे)\nप्रयोग गरेको सामग्री: \nसमस्या: \nस्थिति: ☐ सकियो\nअर्को काम: ");
        const t = $("#entryTags"); if (t && !/साइट/.test(t.value)) t.value = (t.value ? t.value + ", " : "") + "साइट, FTTH";
        const ti = $("#entryTitle"); if (ti && !ti.value) ti.value = "FTTH साइट भ्रमण";
        toast("साइट भ्रमण टेम्प्लेट राखियो। GPS बटन थिचेर ठाउँ पनि जोड्नुहोस्।");
      }
    });
  }
  function expensesOf(e) { let sum = 0; String(e.content || "").split("\n").filter(l => !/आम्दानी|कमाइ|तलब|बचत|जम्मा|बाँकी/.test(l)).join("\n").replace(/रु\.?\s*([\d०-९,]+(?:\.\d+)?)/g, (m, n) => { sum += +String(n).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).replace(/,/g, "") || 0; }); return sum; }
  function renderExpense() {
    const host = $("#ftInsights"); if (!host) return;
    const month = today().slice(0, 7), list = st().entries.filter(e => (e.date || "").startsWith(month));
    const total = list.reduce((a, e) => a + expensesOf(e), 0) + (window.MeroExpenses?.monthTotal?.() || 0);
    let box = $("#f3Exp"); if (!total) { box?.remove(); return; }
    if (!box) { box = document.createElement("div"); box.id = "f3Exp"; box.className = "ft-card f3-expcard"; box.style.cursor = "pointer"; box.onclick = () => window.MeroApp?.showPage("expenses"); host.after(box); }
    const prev = new Date(Date.now() - 30 * 864e5), pm = today(prev.getTime()).slice(0, 7), ptotal = st().entries.filter(e => (e.date || "").startsWith(pm)).reduce((a, e) => a + expensesOf(e), 0);
    box.innerHTML = `<div class="ft-card-head"><b>यो महिनाको खर्च</b><span>${ptotal ? "गत महिना रु " + np(ptotal.toLocaleString("en-IN")) : ""}</span></div><div class="f3-exp">रु ${np(total.toLocaleString("en-IN"))}</div><small class="ft-muted">पानामा “रु ५००” जस्तो लेखेका रकमको जोड।</small>`;
  }
  function exportSites() {
    const rows = st().entries.filter(e => /साइट|FTTH/i.test(e.tags || "") || /FTTH साइट भ्रमण/.test(e.content || ""));
    if (!rows.length) return toast("“साइट” ट्याग भएका पाना छैनन्।");
    const field = (txt, label) => { const m = String(txt || "").match(new RegExp(label + "\\s*:\\s*(.*)")); return m ? m[1].trim() : ""; };
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = "﻿" + ["मिति", "वि.सं.", "समय", "ग्राहक / ठाउँ", "ग्राहक ID", "काम", "सामग्री", "समस्या", "स्थिति", "अर्को काम", "GPS ठाउँ", "अक्षांश", "देशान्तर", "खर्च (रु)"].map(q).join(",") + "\n" +
      rows.sort((a, b) => (a.date || "").localeCompare(b.date || "")).map(e => { const c = e.context || {}; return [e.date, c.bsDate, c.nepalTime, field(e.content, "ग्राहक / ठाउँ"), field(e.content, "ग्राहक ID"), field(e.content, "काम"), field(e.content, "प्रयोग गरेको सामग्री"), field(e.content, "समस्या"), /☑\s*सकियो/.test(e.content) ? "सकियो" : field(e.content, "स्थिति").replace(/☐\s*/, "बाँकी "), field(e.content, "अर्को काम"), c.place, c.latitude ?? c.lat ?? "", c.longitude ?? c.lon ?? "", expensesOf(e) || ""].map(q).join(","); }).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = "ftth-site-visits.csv"; document.body.appendChild(a); a.click(); a.remove();
    toast(`${np(rows.length)} साइट भ्रमण Excel (CSV) मा तयार।`);
  }

  /* ───── 58 · यात्रा मोड, 61 · पहिले आएको ठाउँ ───── */
  function trips() { st().trips ||= []; return st().trips; }
  const active = () => trips().find(t => !t.end);
  function km(a, b) { const R = 6371, t = x => x * Math.PI / 180, dLat = t(b.latitude - a.latitude), dLon = t(b.longitude - a.longitude); const h = Math.sin(dLat / 2) ** 2 + Math.cos(t(a.latitude)) * Math.cos(t(b.latitude)) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
  function renderTrips() {
    if (window.MeroTrips) { $("#f3Trips")?.remove(); return; }   // trips.js owns the trip UI now
    const page = $("#page-records .rc-wrap"); if (!page) return;
    let box = $("#f3Trips"); if (!box) { box = document.createElement("div"); box.id = "f3Trips"; box.className = "f3-trips"; page.insertBefore(box, page.children[1] || null); }
    const a = active(), gps = (st().locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude));
    const sum = t => { const pts = gps.filter(h => h.timestamp >= t.start && h.timestamp <= (t.end || Date.now())).sort((x, y) => x.timestamp - y.timestamp); let d = 0; for (let i = 1; i < pts.length; i++) { const k = km(pts[i - 1], pts[i]); if (k < 300) d += k; } const es = st().entries.filter(e => e.created >= t.start && e.created <= (t.end || Date.now())); return { pts: pts.length, d, es: es.length, photos: es.reduce((n, e) => n + (e.media || []).filter(m => (m.type || "").startsWith("image/")).length, 0) }; };
    box.innerHTML = `<div class="f3-trip-head"><b>यात्राहरू</b>${a ? `<button type="button" class="btn primary" id="f3TripEnd">यात्रा सकियो</button>` : `<button type="button" class="btn secondary" id="f3TripStart">＋ यात्रा सुरु</button>`}</div>
      ${a ? (() => { const s = sum(a); return `<div class="f3-trip on"><b>● ${esc(a.name)}</b><small>सुरु ${np(today(a.start))} · ${np(s.pts)} ठाउँ · ${np(s.d.toFixed(1))} कि.मि. · ${np(s.es)} पाना</small></div>`; })() : ""}
      ${trips().filter(t => t.end).slice(-5).reverse().map(t => { const s = sum(t); return `<button type="button" class="f3-trip" data-trip="${esc(t.id)}"><b>${esc(t.name)}</b><small>${np(today(t.start))} – ${np(today(t.end))} · ${np(s.d.toFixed(1))} कि.मि. · ${np(s.pts)} ठाउँ · ${np(s.es)} पाना · ${np(s.photos)} तस्बिर</small></button>`; }).join("")}`;
    const s = $("#f3TripStart"); if (s) s.onclick = async () => { const n = await MeroAsk.text("यात्राको नाम:", "डडेल्धुरा यात्रा"); if (!n) return; trips().push({ id: uid(), name: n.trim(), start: Date.now() }); save(); renderTrips(); toast("यात्रा सुरु भयो। GPS रेकर्ड र पानाहरू यसमा जोडिन्छन्।"); };
    const e = $("#f3TripEnd"); if (e) e.onclick = () => { active().end = Date.now(); save(); renderTrips(); toast("यात्रा सकियो।"); };
    box.querySelectorAll("[data-trip]").forEach(b => b.onclick = () => { const t = trips().find(x => x.id === b.dataset.trip); const d = $("#rcDay"); if (d) { d.value = today(t.start); d.dispatchEvent(new Event("change")); } });
  }
  let lastGps = 0;
  function checkRevisit() {
    const gps = (st().locationHistory || []).filter(h => h.source === "gps" && Number.isFinite(h.latitude)).sort((a, b) => b.timestamp - a.timestamp);
    lastGps ||= +localStorage.getItem("mero.visit.at") || 0; if (!gps.length || gps[0].timestamp <= lastGps) return; const first = !lastGps; lastGps = gps[0].timestamp; localStorage.setItem("mero.visit.at", lastGps); if (first || Date.now() - lastGps > 6 * 36e5) return;
    const now = gps[0], d = today(now.timestamp);
    const near = gps.filter(h => today(h.timestamp) !== d && km(h, now) < .3), before = near[0];
    if (before) {
      const e = st().entries.find(x => x.date === today(before.timestamp) && !x.locked), week = Math.floor(now.timestamp / 6048e5), days = new Set(near.filter(h => now.timestamp - h.timestamp < 14 * 864e5).map(h => today(h.timestamp))).size;
      // once a day for a place; where one is nearly every day (home, work) once a week
      if (window.MeroTalk?.note) { const en = localStorage.getItem("mero.lang") === "en", bs = (() => { try { const b = window.KabijwePanchang.bsEstimate(before.timestamp, 12); return en ? new Date(before.timestamp + 207e5).toISOString().slice(0, 10) : `${np(b.day)} ${b.monthName} ${np(b.year)}`; } catch { return np(today(before.timestamp)); } })(), at = now.placeName || now.place || before.placeName || before.place || "", spot = now.latitude.toFixed(2) + "," + now.longitude.toFixed(2), many = new Set(near.map(h => today(h.timestamp))).size;
        return void window.MeroTalk.note({ id: `here-${spot}-${days >= 4 ? "w" + week : d}`, ic: "📍", day: today(before.timestamp), entry: e?.id || "", title: en ? `You have been here before${at ? ": " + at : ""}` : `तपाईं पहिले पनि यहाँ आउनुभएको थियो${at ? ": " + at : ""}`, body: en ? `Last on ${bs}${many > 1 ? `, ${many} days in all` : ""}.${e ? ` That day you wrote “${e.title || "a page"}”.` : ""}` : `पछिल्लो पटक ${bs}${many > 1 ? `, जम्मा ${np(many)} दिन` : ""}।${e ? ` त्यो दिन “${e.title || "पाना"}” लेख्नुभएको थियो।` : ""}` }); }
      toast(`तपाईँ यहाँ ${np(today(before.timestamp))} मा पनि आउनुभएको थियो${e ? ` — त्यो दिन “${e.title || "पाना"}” लेख्नुभएको थियो` : ""}।`);
    }
  }

  // what one wrote on this day of an earlier year: told once, on the first opening of the day
  function thisDay() {
    const d = today(Date.now()), l = (st().entries || []).filter(e => !e.locked && !e.tripNote && !(e.openOn > d) && String(e.date).slice(5) === d.slice(5) && String(e.date).slice(0, 4) < d.slice(0, 4)).sort((a, b) => String(b.date).localeCompare(String(a.date))); if (!l.length || !window.MeroTalk?.note) return; const e = l[0], n = d.slice(0, 4) - e.date.slice(0, 4), en = localStorage.getItem("mero.lang") === "en";
    window.MeroTalk.note({ id: "day-" + d, ic: "🕰", day: e.date, entry: e.id, title: en ? `On this day, ${n} year${n > 1 ? "s" : ""} ago` : `${np(n)} वर्षअघि यही दिन`, body: (e.title || String(e.content || "").slice(0, 80)) + (l.length > 1 ? (en ? `, and ${l.length - 1} more` : `, र अरू ${np(l.length - 1)} पाना`) : "") });
  }

  /* ───── पात्रो: 26 हप्ताको दृश्य, 70 राहुकाल, 69 नेपाल संवत्, छाप्ने ───── */
  const NS_MONTH = { "कार्तिक": "कछला", "मार्गशीर्ष": "थिंला", "पौष": "पोहेला", "माघ": "सिल्ला", "फाल्गुन": "चिल्ला", "चैत्र": "चौला", "वैशाख": "बछला", "ज्येष्ठ": "तछला", "आषाढ": "दिल्ला", "श्रावण": "गुंला", "भाद्रपद": "ञला", "आश्विन": "कौला" };
  function nepalSambat(info) {
    const m = NS_MONTH[info.lunar.amanta]; if (!m) return "";
    const ad = info.ad, y = ad.getUTCFullYear(), mo = ad.getUTCMonth() + 1, am = info.lunar.amanta;
    // नेपाल संवत् कार्तिक शुक्ल प्रतिपदा (म्हः पूजा) मा फेरिन्छ
    const nsYear = (am === "कार्तिक" || am === "मार्गशीर्ष" || (am === "पौष" && mo === 12)) ? y - 879 : y - 880;
    const half = info.tithiNo <= 15 ? "थ्व" : "गा", t = info.tithiNo <= 15 ? info.tithiNo : info.tithiNo - 15;
    return `ने.सं. ${np(nsYear)} ${m} ${half} ${np(t)}`;
  }
  function rahuNow() {
    try {
      const p = P().nptDateParts(Date.now()), f = (() => { try { const x = JSON.parse(localStorage.getItem("kabijwe.location.fix") || "null"); return x && isFinite(x.lat) ? [x.lat, x.lon] : [27.7172, 85.324]; } catch { return [27.7172, 85.324]; } })();
      const t = P().sunTimes(p.y, p.m, p.d, f[0], f[1]), seg = (t.sunsetMs - t.sunriseMs) / 8;
      const wd = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(), part = [8, 2, 7, 5, 6, 4, 3][wd];
      const s = t.sunriseMs + (part - 1) * seg, e = s + seg, now = Date.now();
      const hm = ms => { const q = P().nptDateParts(ms); return np(String(q.hh % 12 || 12)) + ":" + np(String(q.mm).padStart(2, "0")); };
      return now >= s && now < e ? `⚠ अहिले राहुकाल (${hm(e)} सम्म)` : now < s ? `राहुकाल ${hm(s)}–${hm(e)}` : "आजको राहुकाल सकियो";
    } catch { return ""; }
  }
  let weekMode = false;
  function decoratePatro() {
    const panel = $("#page-calendar .patro-panel"); if (!panel) return;
    const row = panel.querySelector(".patro-today-row");
    if (row && !row.querySelector(".f3-rahu")) { const s = document.createElement("span"); s.className = "f3-rahu"; row.insertBefore(s, row.lastElementChild); }
    const r = row?.querySelector(".f3-rahu"); if (r) { r.textContent = rahuNow(); r.classList.toggle("on", r.textContent.startsWith("⚠")); }
    if (!panel.querySelector(".f3-ptools")) {
      const t = document.createElement("div"); t.className = "f3-ptools";
      t.innerHTML = `<button type="button" id="f3Week">हप्ताको दृश्य</button><button type="button" id="f3Print">महिना छाप्नुहोस्</button>`;
      panel.querySelector(".patro-week")?.before(t);
      $("#f3Week").onclick = () => { weekMode = !weekMode; $("#f3Week").classList.toggle("on", weekMode); renderWeek(); };
      $("#f3Print").onclick = printMonth;
    }
    renderWeek();
  }
  function renderWeek() {
    const panel = $("#page-calendar .patro-panel"); if (!panel) return;
    let box = $("#f3WeekView"); const grid = $("#ptGrid"), wk = panel.querySelector(".patro-week");
    if (!weekMode) { box?.remove(); if (grid) grid.hidden = false; if (wk) wk.hidden = false; return; }
    if (grid) grid.hidden = true; if (wk) wk.hidden = true;
    if (!box) { box = document.createElement("div"); box.id = "f3WeekView"; box.className = "f3-week"; grid.after(box); }
    const M = window.MeroPatro, p = P().nptDateParts(Date.now()), t0 = Date.UTC(p.y, p.m - 1, p.d), start = t0 - new Date(t0).getUTCDay() * 864e5;
    const rems = st().reminders || [], evs = st().events || [];
    box.innerHTML = Array.from({ length: 7 }, (_, i) => {
      const u = start + i * 864e5, info = M.dayInfo(u), iso = new Date(u).toISOString().slice(0, 10);
      const rr = rems.filter(r => !r.done && today(new Date(r.dueAt).getTime()) === iso), ee = evs.filter(e => e.date === iso), wrote = st().entries.some(e => e.date === iso);
      return `<button type="button" class="f3-wd${u === t0 ? " today" : ""}${info.holiday ? " hol" : ""}" data-ptday="${u}"><span class="f3-wd-d"><b>${np(info.bs.day)}</b><small>${["आइत", "सोम", "मङ्गल", "बुध", "बिही", "शुक्र", "शनि"][i]}</small></span><span class="f3-wd-b"><small>${esc(info.tithi)} · ${info.ad.getUTCDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][info.ad.getUTCMonth()]}${wrote ? " · ✎" : ""}</small>${info.items.filter(x => x.kind !== "vrat").slice(0, 2).map(x => `<i class="${x.holiday ? "hol" : ""}">${esc(x.name)}</i>`).join("")}${ee.map(x => `<i class="mine">★ ${esc(x.title)}</i>`).join("")}${rr.map(x => `<i class="rem">⏰ ${esc(x.title)}</i>`).join("")}</span></button>`;
    }).join("");
    box.querySelectorAll("[data-ptday]").forEach(b => b.onclick = () => M.openDay(+b.dataset.ptday));
  }
  function printMonth() {
    const M = window.MeroPatro, title = $("#ptMonth")?.textContent || "", ad = $("#ptAd")?.textContent || "";
    const cells = [...$$("#ptGrid > *")].map(c => c.classList.contains("pt-blank") ? "<td></td>" : `<td class="${c.classList.contains("hol") ? "hol" : ""}"><small>${esc(c.querySelector(".pt-tithi")?.textContent || "")}</small><b>${esc(c.querySelector("b")?.textContent || "")}</b><em>${esc(c.querySelector(".pt-ad")?.textContent || "")}</em><span>${esc(c.querySelector(".pt-ev")?.textContent || "")}</span></td>`);
    const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push("<tr>" + cells.slice(i, i + 7).join("") + "</tr>");
    const w = window.open("", "_blank"); if (!w) return toast("पपअप अनुमति दिनुहोस्।");
    w.document.write(`<!doctype html><html lang="ne"><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:"Mukta",sans-serif;margin:0}h1{margin:0 0 4px;color:#C40014}p{margin:0 0 10px;color:#555}table{width:100%;border-collapse:collapse;table-layout:fixed}th{background:#111;color:#fff;padding:6px;font-size:13px}th:last-child{background:#C40014}td{border:1px solid #ccc;height:70px;vertical-align:top;padding:4px;position:relative}td b{display:block;font-size:24px;text-align:center}td small{font-size:9px;color:#666}td em{position:absolute;top:3px;right:4px;font-size:10px;color:#888;font-style:normal}td span{display:block;font-size:9px;text-align:center;color:#C40014}td.hol b{color:#C40014}button{margin:10px 0;padding:8px 16px;border-radius:16px;border:0;background:#C40014;color:#fff}@media print{button{display:none}}</style></head><body><button onclick="print()">छाप्नुहोस् / PDF</button><h1>${esc(title)}</h1><p>${esc(ad)} · Mero Diary</p><table><tr>${["आइतबार", "सोमबार", "मङ्गलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"].map(d => `<th>${d}</th>`).join("")}</tr>${rows.join("")}</table></body></html>`);
    w.document.close();
  }
  function bootPatroNS() {
    // add नेपाल संवत् line inside the date popover
    new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => {
      if (n.classList?.contains("pt-pop") && !n.querySelector(".f3-ns")) {
        try { const info = window.MeroPatro.dayInfo(+n.dataset.u); const s = nepalSambat(info); if (s) n.querySelector(".pt-pop-tithi")?.insertAdjacentHTML("afterend", `<p class="f3-ns">${s}</p>`); } catch {}
      }
    }))).observe(document.body, { childList: true });
  }

  /* ───── settings: गृहपृष्ठका कार्ड, साइट निर्यात, पाठ import ───── */
  function bootSettings3() {
    const host = $("#f2Settings") || $("#ftSettings"); if (!host || $("#f3Settings")) return;
    const w = document.createElement("div"); w.id = "f3Settings";
    w.innerHTML = `<h4 class="st-title">गृहपृष्ठमा के देखाउने</h4><div class="st-group" id="homeOwnSet"></div>
      <h4 class="st-title">काम र आयात</h4><div class="st-group">
        <button class="st-row" type="button" id="f3Sites"><span>FTTH साइट भ्रमण Excel (CSV) मा</span><i>↓</i></button>
        <label class="st-row import-btn"><span>पाठ फाइल (.txt) बाट पाना आयात</span><i>↑</i><input type="file" id="f3Txt" accept=".txt,text/plain"></label>
        <p class="st-note">.txt मा खाली लाइनले पाना छुट्याउनुहोस्; पानाको पहिलो लाइनमा 2026-12-07 जस्तो मिति भए त्यो मितिमा राखिन्छ।</p></div>`;
    host.appendChild(w);
    window.MeroHome?.settings();
    $("#f3Sites").onclick = exportSites;
    $("#f3Txt").onchange = async e => {
      const f = e.target.files?.[0]; if (!f) return; const text = await f.text(); e.target.value = "";
      const blocks = text.replace(/\r/g, "").split(/\n\s*\n/).map(b => b.trim()).filter(Boolean); if (!blocks.length) return toast("पाठ खाली छ।");
      const add = blocks.map(bk => { const lines = bk.split("\n"); let date = today(); const m = lines[0].match(/(\d{4})-(\d{2})-(\d{2})/); if (m) { date = m[0]; lines.shift(); } const title = (lines[0] || "").slice(0, 80); return { id: uid(), title, date, content: lines.slice(1).join("\n") || title, mood: "शान्त", type: "diary", visibility: "private", tags: "आयात", media: [], created: Date.parse(date + "T12:00:00+05:45") || Date.now(), updated: Date.now(), context: {} }; }), n = add.length;
      if (!await MeroAsk.yes(`${np(n)} पाना आयात गर्ने?`)) return; st().entries.push(...add);
      save(); app().renderAll(); toast(`${np(n)} पाना आयात भयो (ट्याग: आयात)।`);
    };
  }

  /* ───── backup जाँच ───── */
  function bootBackupCheck() {
    const b = window.MeroBackup; if (!b || b.__f3) return; b.__f3 = true;
    const orig = b.backupNow;
    b.backupNow = async quiet => {
      const ok = await orig(quiet); if (!ok) return ok;
      try {
        const k = JSON.parse(localStorage.getItem("mero.backup.key") || "null"), tok = localStorage.getItem("mero.server.token");
        const r = await fetch("/api/backup", { headers: { Authorization: "Bearer " + tok } }); const d = await r.json();
        const [, , iv, ct] = d.data.split("."); const key = await crypto.subtle.importKey("raw", unb64(k.key), "AES-GCM", false, ["decrypt"]);
        const pt = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, key, unb64(ct))));
        localStorage.setItem("mero.backup.verified", String(Date.now()));
        if (!quiet) setTimeout(() => toast(`ब्याकअप जाँचियो ✓ — ${np((pt.entries || []).length)} पाना फर्काउन मिल्ने अवस्थामा।`), 2600);
      } catch { toast("⚠ ब्याकअप पठाइयो तर जाँच्दा खोल्न सकिएन। फेरि ब्याकअप गर्नुहोस्।"); }
      return ok;
    };
    const btn = $("#bkNow"); if (btn) btn.onclick = () => b.backupNow(false);
  }

  function onPage(id, fn) { const p = $("#page-" + id); if (p) new MutationObserver(() => { if (p.classList.contains("active")) fn(); }).observe(p, { attributes: true, attributeFilter: ["class"] }); }
  function boot() {
    if (!app() || !window.MeroFeatures || !$("#f2Settings")) return setTimeout(boot, 300);
    bootLockUI(); bootBook(); bootComposer3(); bootSettings3(); bootPatroNS(); bootBackupCheck(); 
    onPage("records", () => setTimeout(renderTrips, 50));
    onPage("calendar", () => setTimeout(decoratePatro, 80));
    if (window.MeroPatro && !window.MeroPatro.__f3) { const r = window.MeroPatro.render; window.MeroPatro.render = function (...a) { const out = r.apply(this, a); try { decoratePatro(); } catch {} return out; }; window.MeroPatro.__f3 = true; }
    onPage("home", () => { renderExpense(); }); renderExpense();
    window.addEventListener("mero:entry-saved", () => setTimeout(renderExpense, 200));
    setInterval(() => { try { checkRevisit(); } catch {} }, 20000); setTimeout(() => { try { checkRevisit(); thisDay(); } catch {} }, 9000);
    setInterval(() => { const r = $(".f3-rahu"); if (r && $("#page-calendar")?.classList.contains("active")) { r.textContent = rahuNow(); r.classList.toggle("on", r.textContent.startsWith("⚠")); } }, 60000);
  }
  window.MeroF3 = { nepalSambat, exportSites, rahuNow };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

/* लेख्दा सूची जारी राख्ने: "- ", "• ", "☐ "/"☑ ", "१. "/"1. " भएको लाइनमा Enter थिच्दा अर्को लाइनमा उही चिह्न आउँछ।
   खाली वस्तुमा Enter थिच्दा चिह्न हट्छ (सूची सकिन्छ)। Android किबोर्डमा पनि चल्न beforeinput प्रयोग गरिएको छ। */
(function () {
  "use strict";
  const NE = "०१२३४५६७८९";
  const toNe = n => String(n).replace(/\d/g, d => NE[d]);
  const toEn = s => String(s).replace(/[०-९]/g, d => NE.indexOf(d));
  function marker(line) {
    let m = line.match(/^(\s*)([-•*])\s+/); if (m) return { full: m[0], next: m[1] + m[2] + " " };
    m = line.match(/^(\s*)[☐☑]\s*/); if (m) return { full: m[0], next: m[1] + "☐ " };
    m = line.match(/^(\s*)([0-9०-९]+)([.)])\s+/);
    if (m) { const n = +toEn(m[2]) + 1, ne = /[०-९]/.test(m[2]); return { full: m[0], next: m[1] + (ne ? toNe(n) : n) + m[3] + " " }; }
    return null;
  }
  function onBefore(e) {
    if (e.target?.id !== "entryContent" || !/insertLineBreak|insertParagraph/.test(e.inputType || "")) return;
    const el = e.target, s = el.selectionStart, end = el.selectionEnd; if (s !== end) return;
    const v = el.value, ls = v.lastIndexOf("\n", s - 1) + 1, le = v.indexOf("\n", s) === -1 ? v.length : v.indexOf("\n", s);
    const line = v.slice(ls, le), mk = marker(line); if (!mk || s < ls + mk.full.length) return;
    e.preventDefault();
    if (!line.slice(mk.full.length).trim()) {           // खाली वस्तु: चिह्न हटाएर सूची सकाउने
      el.value = v.slice(0, ls) + v.slice(le); el.selectionStart = el.selectionEnd = ls;
    } else {
      const ins = "\n" + mk.next; el.value = v.slice(0, s) + ins + v.slice(s); el.selectionStart = el.selectionEnd = s + ins.length;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  document.addEventListener("beforeinput", onBefore, true);
  window.MeroListContinue = { marker };
})();
