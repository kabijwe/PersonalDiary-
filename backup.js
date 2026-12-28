/* Mero Diary · encrypted server backup + daily writing reminder.
   The diary is encrypted on this phone (AES-GCM, key from your backup password via PBKDF2);
   the server only ever stores ciphertext and cannot read it. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const toast = msg => { const el = $("#toast"); if (!el) return; el.textContent = msg; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2800); };
  const KEY_LS = "mero.backup.key", LAST_LS = "mero.backup.last", AUTO_LS = "mero.backup.auto", REM_LS = "mero.reminder";
  const MEDIA_CAP = 25 * 1024 * 1024, ITER = 250000;
  const b64 = buf => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const token = () => localStorage.getItem("mero.server.token") || "";
  const npDate = ms => np(new Date(ms).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }));

  async function deriveRaw(password, salt) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" }, base, 256));
  }
  const aesKey = raw => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  function storedKey() { try { return JSON.parse(localStorage.getItem(KEY_LS) || "null"); } catch { return null; } }

  function idbAll(ids) {
    return new Promise(res => {
      const out = new Map();
      try {
        const r = indexedDB.open("mero-diary-media", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("files");
        r.onsuccess = () => {
          const st = r.result.transaction("files").objectStore("files"); let left = ids.length;
          if (!left) return res(out);
          ids.forEach(id => { const g = st.get(id); g.onsuccess = () => { if (g.result) out.set(id, g.result); if (!--left) res(out); }; g.onerror = () => { if (!--left) res(out); }; });
        };
        r.onerror = () => res(out);
      } catch { res(out); }
    });
  }
  const toDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });

  async function buildPlain(cap = MEDIA_CAP) {
    const state = JSON.parse(window.MeroStore.snapshot());
    const items = (state.entries || []).flatMap(e => (e.media || []).filter(m => m && m.id && !m.data));
    const blobs = await idbAll(items.map(m => m.id));
    let used = 0, skipped = 0, missing = 0, files = (state.entries || []).flatMap(e => e.media || []).filter(m => m && m.data).length;
    for (const m of items) {
      const b = blobs.get(m.id); if (!b) { missing++; continue; }
      if (used + b.size > cap) { skipped++; continue; }
      used += b.size; m.data = await toDataUrl(b); delete m.store; files++;
    }
    const more = await window.MeroDetail?.all(4e6); if (more) state.recordDetails = more;   // the whole details of the red dots, newest first
    return { text: JSON.stringify(state), entries: (state.entries || []).length, skipped, missing, files };
  }
  // lock and open with the saved key; the same text goes to the server and into the file of safe-copy.js
  async function seal(text) {
    const k = storedKey(), iv = crypto.getRandomValues(new Uint8Array(12));
    return `MDB1.${k.salt}.${b64(iv)}.${b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(unb64(k.key)), new TextEncoder().encode(text)))}`;
  }
  async function unseal(sealed) { const [, , iv, ct] = sealed.split("."); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await aesKey(unb64(storedKey().key)), unb64(ct))); }
  async function setPass(password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    localStorage.setItem(KEY_LS, JSON.stringify({ salt: b64(salt), key: b64(await deriveRaw(password, salt)) })); renderStatus();
  }

  /* The copy outside the phone holds every photo, however many: "MDB2" · salt(16) · parts of [length(4) · iv(12) · locked bytes].
     Part one is the diary, each next one a file: [head length(4) · {id,type} · bytes]. One part is in memory at a time. */
  const u32 = n => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; }, enc = new TextEncoder(), dec = new TextDecoder();
  async function sealAll(tell) {
    const k = storedKey(), key = await aesKey(unb64(k.key)), out = [enc.encode("MDB2"), unb64(k.salt)], full = JSON.parse(window.MeroStore.snapshot()), entries = (full.entries || []); full.recordDetails = await window.MeroDetail?.all(6e7); const text = JSON.stringify(full);
    const part = async bytes => { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes); out.push(new Blob([u32(ct.byteLength), iv, ct])); };
    await part(enc.encode(text)); const items = [...new Map(entries.flatMap(e => (e.media || []).filter(m => m && m.id && !m.data)).map(m => [m.id, m])).values()]; const inline = entries.flatMap(e => e.media || []).filter(m => m && m.data).length; let files = inline, missing = 0;
    for (let i = 0; i < items.length; i++) {
      const b = (await idbAll([items[i].id])).get(items[i].id); tell?.(i + 1, items.length); if (!b) { missing++; continue; }
      const head = enc.encode(JSON.stringify({ id: items[i].id, type: b.type || items[i].type || "" })); await part(await new Blob([u32(head.length), head, b]).arrayBuffer()); files++;
    }
    return { blob: new Blob(out, { type: "text/plain" }), entries: entries.length, files, inline, missing, skipped: 0 };
  }
  // walks through a file part by part; every part is checked by its own lock
  async function openAll(file, raw, each) {
    const key = await aesKey(raw); let at = 20, n = 0;
    while (at < file.size) {
      const h = new Uint8Array(await file.slice(at, at + 16).arrayBuffer()), len = new DataView(h.buffer).getUint32(0); if (h.length < 16 || at + 16 + len > file.size) throw new Error("फाइल अधुरो छ। फेरि डाउनलोड गर्नुहोस्।");
      let plain; try { plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: h.slice(4) }, key, await file.slice(at + 16, at + 16 + len).arrayBuffer()); } catch { throw new Error(n ? "फाइल बिग्रिएको छ।" : "ब्याकअप पासवर्ड मिलेन।"); }
      if (!n) await each(dec.decode(plain)); else { const v = new DataView(plain), l = v.getUint32(0); await each(null, JSON.parse(dec.decode(new Uint8Array(plain, 4, l))), new Uint8Array(plain, 4 + l)); } n++; at += 16 + len;
    }
    return n;
  }
  const checkAll = async file => { let entries = 0, files = 0; await openAll(file, unb64(storedKey().key), (t, h) => { if (t) entries = (JSON.parse(t).entries || []).length; else if (h.id) files++; }); return { entries, files }; };
  async function restoreAll(file, password, tell) {
    const salt = new Uint8Array(await file.slice(4, 20).arrayBuffer()), raw = await deriveRaw(password, salt); let text = "", n = 0;
    const db = await new Promise((ok, no) => { const r = indexedDB.open("mero-diary-media", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    try { await openAll(file, raw, async (t, h, bytes) => { if (t) { text = t; return; } await new Promise((ok, no) => { const x = db.transaction("files", "readwrite"); x.objectStore("files").put(new Blob([bytes], { type: h.type }), h.id); x.oncomplete = ok; x.onerror = x.onabort = () => no(new Error("फोनमा ठाउँ पुगेन।")); }); tell?.(++n); }); } finally { db.close(); }
    localStorage.setItem(KEY_LS, JSON.stringify({ salt: b64(salt), key: b64(raw) })); return handIn(text);
  }

  async function backupNow(quiet) {
    const k = storedKey();
    if (!token()) { if (!quiet) toast("पहिले “साथीहरू” पेजमा अनलाइन खातामा लगइन गर्नुहोस्।"); return false; }
    if (!k) { if (!quiet) toast("पहिले ब्याकअप पासवर्ड राख्नुहोस्।"); return false; }
    try {
      if (!quiet) setStatus("ब्याकअप तयार हुँदै छ…");
      const { text, entries, skipped } = await buildPlain();
      const body = await seal(text);
      const res = await fetch("/api/backup?entries=" + entries, { method: "POST", headers: { "Content-Type": "text/plain", Authorization: "Bearer " + token() }, body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "सर्भरमा पठाउन सकिएन।");
      localStorage.setItem(LAST_LS, String(Date.now()));
      if (!quiet) toast(`ब्याकअप भयो · ${np(entries)} पाना` + (skipped ? ` (${np(skipped)} ठुला मिडिया छुटे)` : ""));
      renderStatus();
      return true;
    } catch (e) { if (!quiet) toast(e.message); renderStatus(); return false; }
  }

  async function restore(password, versionId) {
    const res = await fetch("/api/backup" + (versionId ? "?id=" + versionId : ""), { headers: { Authorization: "Bearer " + token() } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "ब्याकअप ल्याउन सकिएन।");
    return restoreText(data.data, password);
  }
  async function restoreText(sealed, password) {
    const [tag, salt, iv, ct] = sealed.split(".");
    if (tag !== "MDB1" || !ct) throw new Error("ब्याकअप मिलेन।");
    const raw = await deriveRaw(password, unb64(salt));
    let plain;
    try { plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await aesKey(raw), unb64(ct)); }
    catch { throw new Error("ब्याकअप पासवर्ड मिलेन।"); }
    localStorage.setItem(KEY_LS, JSON.stringify({ salt, key: b64(raw) }));
    return handIn(new TextDecoder().decode(plain));
  }
  // hand the decrypted backup to the app's own Import, so media go back into IndexedDB the usual way
  function handIn(text) {   // → true once the diary is in place, false when the user said no
    const done = new Promise(r => addEventListener("mero-import", e => r(e.detail), { once: true }));
    const file = new File([text], "mero-diary-server-backup.json", { type: "application/json" });
    const input = $("#importData"), dt = new DataTransfer(); dt.items.add(file);
    input.files = dt.files; input.dispatchEvent(new Event("change", { bubbles: true })); return done;
  }

  function setStatus(t) { const el = $("#bkStatus"); if (el) el.textContent = t; }
  async function renderStatus() {
    const k = storedKey(), last = +localStorage.getItem(LAST_LS) || 0;
    const auto = $("#bkAuto"); if (auto) auto.checked = localStorage.getItem(AUTO_LS) === "1";
    const passBtn = $("#bkSetPass span"); if (passBtn) passBtn.textContent = k ? "ब्याकअप पासवर्ड बदल्नुहोस्" : "ब्याकअप पासवर्ड राख्नुहोस्";
    if (!token()) return setStatus("सर्भर ब्याकअपका लागि “साथीहरू” पेजमा अनलाइन खातामा लगइन गर्नुहोस्।");
    let info = null;
    try { const r = await fetch("/api/backup/info", { headers: { Authorization: "Bearer " + token() } }); if (r.ok) info = (await r.json()).backup; } catch {}
    setStatus((k ? "पासवर्ड राखिएको छ। " : "पहिले ब्याकअप पासवर्ड राख्नुहोस्। ") +
      (info ? `सर्भरमा अन्तिम ब्याकअप: ${npDate(Date.parse(info.updated_at.replace(" ", "T").replace(/\+(\d\d):(\d\d)$/, "+$1:$2")) || last)} · ${np(info.entries)} पाना · ${np((info.size / 1048576).toFixed(1))} MB` : "सर्भरमा अझै ब्याकअप छैन।"));
  }

  async function autoBackup() {
    if (localStorage.getItem(AUTO_LS) !== "1" || !token() || !storedKey()) return;
    const last = +localStorage.getItem(LAST_LS) || 0;
    if (Date.now() - last > 20 * 3600e3) backupNow(true);
  }

  /* ---------- daily reminder ---------- */
  function rem() { try { return Object.assign({ on: false, time: "21:00", last: "" }, JSON.parse(localStorage.getItem(REM_LS) || "{}")); } catch { return { on: false, time: "21:00", last: "" }; } }
  function nptNow() { const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()); const g = t => p.find(x => x.type === t).value; return { date: `${g("year")}-${g("month")}-${g("day")}`, hm: `${g("hour")}:${g("minute")}` }; }
  function wroteToday(date) { try { return (window.MeroApp.state.entries || []).some(e => e.date === date); } catch { return false; } }
  async function checkReminder() {
    const r = rem(); if (!r.on) return;
    const now = nptNow();
    if (now.hm < r.time || r.last === now.date || wroteToday(now.date)) return;
    r.last = now.date; localStorage.setItem(REM_LS, JSON.stringify(r));
    const body = "आज अझै डायरी लेख्नुभएको छैन। दुई लाइन भए पनि लेख्नुहोस् ✎";
    try {
      if ("Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) { await reg.showNotification("Mero Diary", { body, tag: "mero-remind", icon: "icons/icon.svg" }); return; }
      }
    } catch {}
    toast(body);
  }

  function boot() {
    const passBtn = $("#bkSetPass"), passForm = $("#bkPassForm");
    if (passBtn) passBtn.onclick = () => { passForm.hidden = !passForm.hidden; $("#bkRestoreForm").hidden = true; if (!passForm.hidden) $("#bkPass1").focus(); };
    if (passForm) passForm.onsubmit = async e => {
      e.preventDefault();
      const a = $("#bkPass1").value, b = $("#bkPass2").value;
      if (a.length < 8) return toast("ब्याकअप पासवर्ड कम्तीमा ८ अक्षरको।");
      if (a !== b) return toast("दुवै पासवर्ड मिलेनन्।");
      await setPass(a);
      passForm.reset(); passForm.hidden = true;
      toast("ब्याकअप पासवर्ड राखियो। यो पासवर्ड बिर्सिए ब्याकअप खोल्न सकिँदैन।");
    };
    const now = $("#bkNow"); if (now) now.onclick = () => backupNow(false);
    const auto = $("#bkAuto"); if (auto) auto.onchange = () => { localStorage.setItem(AUTO_LS, auto.checked ? "1" : "0"); if (auto.checked) autoBackup(); toast(auto.checked ? "हरेक दिन आफैँ ब्याकअप हुनेछ।" : "आफैँ ब्याकअप बन्द भयो।"); };
    const rBtn = $("#bkRestore"), rForm = $("#bkRestoreForm");
    if (rBtn) rBtn.onclick = async () => {
      if (!token()) return toast("पहिले “साथीहरू” पेजमा लगइन गर्नुहोस्।"); rForm.hidden = !rForm.hidden; passForm.hidden = true;
      if (rForm.hidden) return; $("#bkRestorePass").focus();
      try {
        const r = await fetch("/api/backup/versions", { headers: { Authorization: "Bearer " + token() } }); const v = r.ok ? (await r.json()).versions : [];
        let sel = $("#bkVersion"); if (!sel) { const l = document.createElement("label"); l.className = "st-field"; l.innerHTML = `<span>कुन ब्याकअप?</span><select id="bkVersion"></select>`; rForm.insertBefore(l, rForm.firstChild); sel = $("#bkVersion"); }
        sel.innerHTML = `<option value="">सबैभन्दा नयाँ</option>` + v.map(x => `<option value="${x.id}">${npDate(Date.parse(String(x.created).replace(" ", "T").replace(/\+(\d\d)$/, "+$1:00")))} · ${np(x.entries)} पाना</option>`).join("");
      } catch {}
    };
    if (rForm) rForm.onsubmit = async e => {
      e.preventDefault();
      const btn = rForm.querySelector("button[type=submit]"); btn.disabled = true;
      try { await restore($("#bkRestorePass").value, $("#bkVersion")?.value || ""); rForm.reset(); rForm.hidden = true; } catch (err) { toast(err.message); }
      btn.disabled = false;
    };
    // reminder controls
    const remOn = $("#remOn"), remTime = $("#remTime");
    if (remOn && remTime) {
      const r = rem(); remOn.checked = r.on; remTime.value = r.time;
      remOn.onchange = async () => {
        const x = rem(); x.on = remOn.checked;
        if (x.on && "Notification" in window && Notification.permission === "default") { try { await Notification.requestPermission(); } catch {} }
        localStorage.setItem(REM_LS, JSON.stringify(x));
        toast(x.on ? `हरेक दिन ${np(x.time)} पछि नलेखेको भए सम्झाउनेछु।` : "रिमाइन्डर बन्द भयो।");
        renderRemNote();
      };
      remTime.onchange = () => { const x = rem(); x.time = remTime.value || "21:00"; x.last = ""; localStorage.setItem(REM_LS, JSON.stringify(x)); renderRemNote(); };
      renderRemNote();
    }
    const page = $("#page-settings");
    if (page) new MutationObserver(() => { if (page.classList.contains("active")) renderStatus(); }).observe(page, { attributes: true, attributeFilter: ["class"] });
    renderStatus();
    setTimeout(autoBackup, 8000); setInterval(autoBackup, 3600e3);
    setTimeout(checkReminder, 4000); setInterval(checkReminder, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { checkReminder(); autoBackup(); } });
  }
  function renderRemNote() {
    const el = $("#remNote"); if (!el) return;
    const r = rem(), perm = "Notification" in window ? Notification.permission : "unsupported";
    el.textContent = !r.on ? "बन्द छ।" : perm === "granted" ? `सक्रिय · ${np(r.time)} पछि त्यस दिन नलेखेको भए सूचना आउँछ (एप वा ब्राउजर खुला/पृष्ठभूमिमा हुँदा)।` : `सक्रिय · सूचनाको अनुमति नभएकाले एप खोल्दा सन्देश देखिन्छ।`;
  }
  window.MeroBackup = { backupNow, restore, restoreText, checkReminder, buildPlain, sealAll, checkAll, restoreAll, seal, unseal, setPass, hasPass: () => !!storedKey()?.key };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
