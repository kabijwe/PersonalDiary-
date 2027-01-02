/* Mero Diary · पुरानो डाटा थप्ने: a backup file can be added to what is here instead of taking its place, what was here before is kept for a while
   in any case, and a calendar file (.ics) becomes days to remember and reminders. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), app = () => window.MeroApp, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), esc = (s = "") => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  /* ── two diaries into one ── */
  const obj = v => v && typeof v === "object" && !Array.isArray(v), stamp = x => +x.updated || Date.parse(x.updatedAt || x.timestamp || x.createdAt || "") || +x.created || 0, flat = s => String(s || "").replace(/\s+/g, " ").trim();
  const same = e => obj(e) && ("content" in e || "title" in e) && "date" in e ? "e|" + e.date + "|" + (e.type || "") + "|" + flat(e.title) + "|" + flat(e.content) : null;
  function lists(a, b, gone) {
    const out = [...a], at = new Map(), seen = new Set(), key = x => obj(x) ? x.id != null ? "i" + x.id : "j" + JSON.stringify(x) : "v" + JSON.stringify(x); a.forEach((x, i) => { at.set(key(x), i); const s = same(x); if (s) seen.add(s); });
    for (const x of b) { const k = key(x); if (at.has(k)) { const i = at.get(k), y = out[i]; if (obj(x) && obj(y) && stamp(x) > stamp(y)) out[i] = { ...y, ...x }; continue; } if (obj(x) && gone.has(x.id)) continue; const s = same(x); if (s && seen.has(s)) continue; at.set(k, out.length); if (s) seen.add(s); out.push(x); } return out;
  }
  /** Everything of a, and whatever b has that a has not. Of the same page in both, the one written later stays. What was thrown away here does not come back. */
  function join(a, b) {
    const gone = new Set((a.trash || []).map(t => t.entry?.id).filter(Boolean)), walk = (x, y, top) => { if (x == null || x === "") return y; if (y == null) return x; if (Array.isArray(x) && Array.isArray(y)) return lists(x, y, gone); if (obj(x) && obj(y)) { const o = { ...x }; for (const k of Object.keys(y)) { if (k === "__proto__") continue; o[k] = top && k === "settings" ? { ...y.settings, ...x.settings } : k in x ? walk(x[k], y[k]) : y[k]; } return o; } return x; }; return walk(a, b, true);
  }
  const size = s => (s.entries || []).length + (s.reminders || []).length + (s.locationHistory || []).length + (s.events || []).length + Object.keys(s.mind?.days || {}).length;
  function choose(have, get, fresh_) {
    return new Promise(res => {
      const d = document.createElement("dialog"); let out = null; d.className = "ask mg"; d.dataset.noI18n = ""; d.innerHTML = `<form method="dialog"><p>${T("कसरी ल्याउने?", "How should it come in?")}</p><small>${T(`फाइलमा ${np(get)} पाना, यहाँ ${np(have)} पाना। फाइलबाट ${np(fresh_)} पाना नयाँ वा फेरिएका छन्।`, `${get} pages in the file, ${have} here. ${fresh_} from the file are new or changed.`)}</small><div><button type="button" class="go" data-v="add"><b>${T("दुवै मिलाउनुहोस्", "Merge both")}</b><i>${T("केही हराउँदैन, दोहोरिएका पाना एउटै रहन्छन्", "Nothing is lost; a page found in both stays one")}</i></button><button type="button" data-v="replace"><b>${T("फाइलकै मात्र राख्नुहोस्", "Keep only the file")}</b><i>${T("यहाँका पाना हट्छन्", "The pages here are removed")}</i></button><button type="button" data-v="">${T("अहिले होइन", "Not now")}</button></div></form>`; document.body.append(d);
      d.onclick = e => { const b = e.target.closest("button"); if (b) { out = b.dataset.v || null; d.close(); } else if (e.target === d) d.close(); }; d.addEventListener("close", async () => { d.remove(); if (out === "replace" && !await window.MeroAsk.yes(T("साँच्चै यहाँका सबै पाना हटाउने? एक महिनासम्म सेटिङबाट फर्काउन मिल्छ।", "Really remove every page here? For a month they can be brought back in Settings."), { cut: true })) out = null; res(out); }); d.showModal();
    });
  }
  /* what was here before the last import, for a month */
  const box = (mode, f) => new Promise((ok, no) => { const o = indexedDB.open("mero-before", 1); o.onupgradeneeded = () => o.result.createObjectStore("s"); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction("s", mode), r = f(t.objectStore("s")); t.oncomplete = () => { ok(r.result); o.result.close(); }; t.onerror = t.onabort = () => { no(t.error); o.result.close(); }; }; }), MONTH = 30 * 864e5;
  const remember = () => box("readwrite", s => s.put({ at: Date.now(), state: JSON.stringify(app().state) }, "last")), before = async () => { try { const v = await box("readonly", s => s.get("last")); if (v && Date.now() - v.at > MONTH) { await box("readwrite", s => s.delete("last")); return null; } return v || null; } catch { return null; } };
  function put(next) { const s = app().state; for (const k of Object.keys(s)) if (!(k in next)) delete s[k]; Object.assign(s, next); }
  /** Called by the import in app.js with the file already read: true when something was brought. */
  const news = (s, d) => { const here = new Map((s.entries || []).map(e => [e.id, e])), words = new Set((s.entries || []).map(same)), gone = new Set((s.trash || []).map(t => t.entry?.id)); return d.entries.filter(e => here.has(e.id) ? stamp(e) > stamp(here.get(e.id)) : !gone.has(e.id) && !words.has(same(e))).length; };
  async function take(d, media) {
    const s = app().state, have = (s.entries || []).length, n = size(s) ? await choose(have, d.entries.length, news(s, d)) : "fresh"; if (!n) return null;
    try { if (n !== "fresh") await remember(); } catch { if (n === "replace" && !await window.MeroAsk.yes(T("पुरानोको प्रति राख्न सकिएन। तैपनि हटाउने?", "What is here could not be kept aside. Remove it all the same?"), { cut: true })) return null; }
    if (n === "add") { const here = new Map((s.entries || []).map(e => [e.id, e])), words = new Set((s.entries || []).map(same)), gone = new Set((s.trash || []).map(t => t.entry?.id)); d.entries = d.entries.filter(e => here.has(e.id) ? stamp(e) > stamp(here.get(e.id)) : !gone.has(e.id) && !words.has(same(e))); }      // photos only of what really comes
    await media?.(d); const old = new Set((s.entries || []).map(e => e.id)), next = n === "add" ? join(s, d) : n === "fresh" ? join(d, s) : { ...s, ...d }; put(next); row(); return { how: n, more: (s.entries || []).filter(e => !old.has(e.id)).length };
  }
  async function back() {
    const v = await before(); if (!v) return; const d = JSON.parse(v.state); if (!await window.MeroAsk.yes(T(`आयातअघिका ${np((d.entries || []).length)} पाना फर्काउने? अहिलेका पनि रहन्छन्।`, `Bring back the ${(d.entries || []).length} pages from before the import? The present ones stay too.`))) return; const have = app().state.entries.length; put(join(app().state, d)); app().persist(); app().toast(T(`${np(app().state.entries.length - have)} पाना फर्किए।`, `${app().state.entries.length - have} pages are back.`)); setTimeout(() => location.reload(), 900);
  }
  async function row() { const b = $("#biBack"); if (!b) return; const v = await before(); b.hidden = !v; if (v) $("small", b).textContent = T("आयात गरेको ", "Import of ") + np(new Date(v.at + 207e5).toISOString().slice(0, 10)); }

  /* ── a calendar file ── */
  const un = s => s.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim();
  function zoned(y, mo, d, h, mi, s, tz) { const u = Date.UTC(y, mo - 1, d, h, mi, s); if (!tz) return u - 207e5; try { const off = t => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(t)).map(x => [x.type, x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t; }; return u - off(u - off(u)); } catch { return u - 207e5; } }
  function readICS(src) {
    if (!/BEGIN:VCALENDAR/i.test(src)) throw new Error("ics"); const out = []; let e = null, deep = 0;
    for (const line of src.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
      if (/^BEGIN:VEVENT/i.test(line)) { e = {}; deep = 0; continue; } if (!e) continue; if (/^BEGIN:/i.test(line)) { deep++; continue; } if (/^END:VEVENT/i.test(line)) { if (e.at && e.title && e.status !== "CANCELLED") out.push(e); e = null; continue; } if (/^END:/i.test(line)) { deep--; continue; } if (deep) continue;
      const m = line.match(/^([A-Z-]+)((?:;(?:"[^"]*"|[^:"])*)?):(.*)$/i); if (!m) continue; const k = m[1].toUpperCase(), v = m[3]; if (k === "SUMMARY") e.title = un(v).slice(0, 120); else if (k === "DESCRIPTION") e.note = un(v.replace(/<[^>]+>/g, " ")).slice(0, 200); else if (k === "UID") e.uid = v.slice(0, 160); else if (k === "STATUS") e.status = v.trim().toUpperCase(); else if (k === "RECURRENCE-ID") e.part = v; else if (k === "RRULE") { e.rule = Object.fromEntries(v.toUpperCase().split(";").map(x => x.split("="))); }
      else if (k === "DTSTART") { const t = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/); if (!t) continue; const [, y, mo, d, h, mi, s, z] = t; if (h == null) { e.day = `${y}-${mo}-${d}`; e.at = Date.parse(e.day) - 207e5; } else e.at = z ? Date.UTC(y, mo - 1, d, h, mi, s || 0) : zoned(+y, +mo, +d, +h, +mi, +(s || 0), (m[2].match(/TZID="?([^;":]+)/i) || [])[1]); }
    } return out;
  }
  const REP = { DAILY: "daily", WEEKLY: "weekly", MONTHLY: "monthly", YEARLY: "yearly" };
  function until(r) { const m = (r.UNTIL || "").match(/^(\d{4})(\d\d)(\d\d)/); return m ? Date.UTC(m[1], m[2] - 1, +m[3] + 1) : Infinity; }
  const next = (t, rep, n = 1) => { const d = new Date(t + 207e5); rep === "daily" ? d.setUTCDate(d.getUTCDate() + n) : rep === "weekly" ? d.setUTCDate(d.getUTCDate() + 7 * n) : rep === "monthly" ? d.setUTCMonth(d.getUTCMonth() + n) : d.setUTCFullYear(d.getUTCFullYear() + n); return +d - 207e5; };
  /** What is repeated, or has an hour still to come, becomes a reminder (told quietly, not rung); the rest are days to remember. */
  function sort(list, now = Date.now()) {
    const days = [], rems = []; for (const e of list) {
      const id = "ics-" + (e.uid || e.title + e.at).replace(/[^\w.@-]/g, "").slice(0, 120) + (e.part ? "-" + e.part.slice(0, 8) : ""), rep = e.rule && REP[e.rule.FREQ], n = Math.max(1, +e.rule?.INTERVAL || 1); let t = e.day ? e.at + 8 * 36e5 : e.at;
      if (rep && n === 1 && !e.part) { const end = until(e.rule), count = +e.rule.COUNT || Infinity; let i = 0; const t0 = t; if (rep === "daily" && t < now) { i = Math.floor((now - t) / 864e5); } while (t <= now && i < 4000) t = next(t0, rep, ++i); if (t > now && t <= end && i < count) { rems.push({ id, title: e.title, dueAt: new Date(t).toISOString(), repeat: rep, note: e.note || "" }); continue; } }
      if (!e.day && e.at > now) rems.push({ id, title: e.title, dueAt: new Date(e.at).toISOString(), repeat: "none", note: e.note || "" }); else days.push({ id, title: e.title, date: e.day || new Date(e.at + 207e5).toISOString().slice(0, 10), note: e.note || "" });
    } return { days, rems };
  }
  async function calendar(f) {
    let r; try { r = sort(readICS(await f.text())); } catch { app().toast(T("यो क्यालेन्डर फाइल (.ics) होइन।", "This is not a calendar file (.ics).")); return; }
    const s = app().state; s.events ||= []; s.reminders ||= []; const ours = new Set([...s.events, ...s.reminders].map(x => x.id)), mine = id => ours.has(id) || ours.has(id.replace(/^ics-/, "").replace(/@merodiary.*$/, "")) || /@merodiary-tithi/.test(id), have = new Set(s.events.map(x => x.date + "|" + flat(x.title))); r.days = r.days.filter(x => !mine(x.id) && !have.has(x.date + "|" + flat(x.title))); r.rems = r.rems.filter(x => !mine(x.id));
    if (!r.days.length && !r.rems.length) { app().toast(T("नयाँ केही छैन, सबै पहिल्यै छन्।", "Nothing new, it is all here.")); return; }
    if (!await window.MeroAsk.yes(T(`क्यालेन्डरबाट ${np(r.days.length)} दिनका कुरा र ${np(r.rems.length)} रिमाइन्डर थप्ने?`, `Add ${r.days.length} days and ${r.rems.length} reminders from the calendar?`))) return;
    s.events.push(...r.days); s.reminders.push(...r.rems.map(x => ({ ...x, category: "other", ring: false, createdAt: new Date().toISOString(), fired: false, dismissed: false, done: false }))); app().persist(); window.MeroPatro?.render(s.events); app().renderReminders?.(); app().toast(T("क्यालेन्डर थपियो।", "The calendar is added."));
  }
  function boot() {
    const at = $("#f2Ics"), imp = $("#importData"); if (!app()?.state || !at || !imp) return setTimeout(boot, 400);
    at.insertAdjacentHTML("afterend", `<label class="st-row import-btn"><span>क्यालेन्डर ल्याउनुहोस् (.ics)</span><i>↑</i><input type="file" id="icsIn" accept=".ics,text/calendar"></label><p class="st-note">Google Calendar: कम्प्युटरमा Settings → Import &amp; export → Export। आएको zip खोलेर भित्रको .ics फाइल यहाँ राख्नुहोस्।</p>`); $("#icsIn").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) calendar(f); }; at.closest(".st-group").previousElementSibling.textContent = "क्यालेन्डर निर्यात";
    imp.closest("label").insertAdjacentHTML("afterend", `<button class="st-row" type="button" id="biBack" hidden><span>आयातअघिको डायरी फर्काउनुहोस्<small></small></span><i>↺</i></button>`); $("#biBack").onclick = back; row();
  }
  window.MeroBring = { join, take, back, before, readICS, sort, calendar }; boot();
})();
