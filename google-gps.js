/* Mero Diary · places kept by Google (Timeline) brought into the footsteps.
   Google keeps them on the phone now; the person exports one file and picks it here. It is read on this phone. Known files:
   Timeline.json (Android), location-history.json (iPhone), Records.json and the monthly files of the old Takeout, GPX and KML.
   Every record made here carries imported:"google" and the id "gg-<time>", so the same file twice adds nothing and all of it can be taken out again. */
(() => {
  "use strict";
  const app = () => window.MeroApp, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), ok = Number.isFinite, DAY = 864e5, num = v => np((+v).toLocaleString("en-IN"));
  const good = (la, lo) => ok(la) && ok(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && (la || lo);
  const at = v => {   // "27.7°, 85.3°" · "geo:27.7,85.3" · { latLng } · { latitudeE7 }
    if (!v) return null; if (typeof v === "object") { if (ok(v.latitudeE7)) return good(v.latitudeE7 / 1e7, v.longitudeE7 / 1e7) ? [v.latitudeE7 / 1e7, v.longitudeE7 / 1e7] : null; if (ok(v.latE7)) return good(v.latE7 / 1e7, v.lngE7 / 1e7) ? [v.latE7 / 1e7, v.lngE7 / 1e7] : null; return at(v.latLng || v.LatLng || v.placeLocation); }
    const m = String(v).match(/(-?\d+(?:\.\d+)?)[^\d.-]+(-?\d+(?:\.\d+)?)/); return m && good(+m[1], +m[2]) ? [+m[1], +m[2]] : null;
  };
  const when = v => v == null ? NaN : /^\d{12,}$/.test(v) ? +v : Date.parse(v), M = (a, b) => { const r = Math.PI / 180, x = (b.lo - a.lo) * r * Math.cos((a.la + b.la) / 2 * r), y = (b.la - a.la) * r; return Math.hypot(x, y) * 6371000; };

  /* any known file → [{ t, la, lo, stay, end, name, alt, acc }] */
  function read(text) {
    const out = [], add = (t, p, more) => { if (ok(t) && t > 9e11 && t < Date.now() + DAY && p) out.push({ t, la: p[0], lo: p[1], ...more }); };
    if (/^\s*</.test(text)) {
      const x = new DOMParser().parseFromString(text, "text/xml"), all = (e, n) => [...e.getElementsByTagNameNS("*", n)], one = (e, n) => all(e, n)[0]?.textContent?.trim(), c = s => { const q = String(s || "").trim().split(/[,\s]+/).map(Number); return good(q[1], q[0]) ? [q[1], q[0]] : null; };
      for (const n of ["trkpt", "wpt", "rtept"]) all(x, n).forEach(e => { const la = +e.getAttribute("lat"), lo = +e.getAttribute("lon"), h = parseFloat(one(e, "ele")); add(when(one(e, "time")), good(la, lo) ? [la, lo] : null, { alt: ok(h) ? h : null, stay: n === "wpt", name: n === "wpt" ? one(e, "name") || "" : "" }); });
      all(x, "Track").forEach(e => { const w = all(e, "when"), k = all(e, "coord"); w.forEach((q, i) => add(when(q.textContent.trim()), c(k[i]?.textContent))); });
      all(x, "Placemark").forEach(e => { const b = when(one(e, "begin")), f = when(one(e, "end")), pt = all(e, "Point")[0]; if (pt && ok(b)) add(b, c(one(pt, "coordinates")), { stay: true, end: f, name: one(e, "name") || "" }); });
      return out;
    }
    const d = JSON.parse(text), segs = Array.isArray(d) ? d : d.semanticSegments;
    for (const s of segs || []) {
      const a = when(s.startTime), b = when(s.endTime);
      if (s.visit) add(a, at(s.visit.topCandidate?.placeLocation), { stay: true, end: b });
      if (s.activity) { add(a, at(s.activity.start)); add(b, at(s.activity.end)); }
      for (const p of s.timelinePath || []) add(p.time ? when(p.time) : a + (+p.durationMinutesOffsetFromStartTime || 0) * 6e4, at(p.point));
    }
    for (const s of d.rawSignals || []) { const p = s.position; if (p) add(when(p.timestamp), at(p.LatLng || p.latLng), { alt: ok(p.altitudeMeters) ? p.altitudeMeters : null, acc: ok(p.accuracyMeters) ? p.accuracyMeters : null }); }
    for (const p of d.locations || []) add(when(p.timestamp ?? p.timestampMs), at(p), { alt: ok(p.altitude) ? p.altitude : null, acc: ok(p.accuracy) ? p.accuracy : null });
    for (const o of d.timelineObjects || []) {
      const v = o.placeVisit, g = o.activitySegment, dur = (v || g)?.duration || {}, a = when(dur.startTimestamp ?? dur.startTimestampMs), b = when(dur.endTimestamp ?? dur.endTimestampMs);
      if (v) add(a, at(v.location), { stay: true, end: b, name: v.location?.name || "" });
      if (g) { add(a, at(g.startLocation)); (g.simplifiedRawPath?.points || []).forEach(p => add(when(p.timestamp ?? p.timestampMs), at(p))); add(b, at(g.endLocation)); }
    }
    return out;
  }
  /* what is worth a red dot: every stay (coming and leaving), and the way as points at least 300 m and 4 minutes apart */
  function thin(list) {
    const L = list.filter(p => !(p.acc > 500)).sort((a, b) => a.t - b.t || !!b.stay - !!a.stay), out = []; let k = null, till = 0;
    for (const p of L) {
      if (p.stay) { const r = { ...p }; out.push(r); k = r; if (p.end - p.t > 20 * 6e4) { k = { ...p, t: p.end, leave: true }; out.push(k); } till = Math.max(till, p.end || p.t); continue; }
      if (p.t < till) continue; if (k && (M(k, p) < 300 || Math.abs(p.t - k.t) < 4 * 6e4)) continue; out.push(p); k = p;
    }
    return out.sort((a, b) => a.t - b.t);
  }
  const own = () => (app().state.locationHistory ||= []), brought = () => own().filter(r => r.imported === "google");
  /* what the diary does not have yet */
  function fresh(list, from, to, way) {
    const H = own().filter(r => r.source === "gps" && ok(r.latitude)).map(r => ({ t: r.timestamp, la: r.latitude, lo: r.longitude, g: r.imported === "google" })).sort((a, b) => a.t - b.t), ids = new Set(own().map(r => r.id)); let i = 0;
    return list.filter(p => { if (p.t < from || p.t >= to || (!way && !p.stay) || ids.has("gg-" + p.t)) return false; while (i < H.length && H[i].t < p.t - 6e5) i++; for (let j = i; j < H.length && H[j].t <= p.t + 6e5; j++) if (!H[j].g && M(H[j], p) < 300) return false; return true; });
  }
  async function keep(list) {
    let N = window.MeroNepal; try { await N?.load(); } catch { N = null; }
    const nm = o => o ? (en() ? o.e : o.n) || "" : "", bs = t => { try { const b = window.KabijwePanchang.bsEstimate(t, 12); return `${np(b.day)} ${b.monthName} ${np(b.year)}`; } catch { return ""; } };
    list.forEach((p, i) => {
      let d = null, m = null; try { d = N?.district?.(p.la, p.lo); m = N?.palika?.(p.la, p.lo); } catch {}
      const area = [...new Set([p.name && !/^\s*$/.test(p.name) ? p.name : "", nm(m), nm(d)].filter(Boolean))].join(", ");   // names of Nepal come from the map inside the app
      own().push({ id: "gg-" + p.t, source: "gps", status: "updated", imported: "google", latitude: +p.la.toFixed(6), longitude: +p.lo.toFixed(6), altitudeM: p.alt ?? null, accuracyM: p.acc ?? null, timestamp: p.t, place: area, context: { capturedAt: p.t, bsDate: bs(p.t), locationMode: "Google Timeline", ...(d || m ? { address: { district: d?.n || "", municipality: m?.n || "" } } : {}) } });
    });
    own().sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0)); app().persist(); redraw();
  }
  const redraw = () => { try { window.MeroRecords?.render(); window.MeroTrips?.render?.(); } catch (e) { console.warn(e); } };
  const iso = t => new Date(t + 207e5).toISOString().slice(0, 10), dayStart = s => Date.parse(s + "T00:00:00Z") - 207e5;

  function open() {
    const have = brought().length, B = window.MeroTools.sheet(T("Google को GPS ल्याउनुहोस्", "Bring GPS from Google"), `
      <p class="gg-p">${T("Google ले तपाईं पुगेका ठाउँ फोनमै राख्छ। त्यो फाइल निकालेर यहाँ हाल्नुहोस्।", "Google keeps the places you went on your phone. Export that file and pick it here.")}</p>
      <b class="gg-h">Android</b><ol class="gg-o"><li>${T("फोनको Settings → Location → Location services → Timeline", "Phone Settings → Location → Location services → Timeline")}</li><li>${T("Export Timeline data थिचेर फाइल सेभ गर्नुहोस्", "Press Export Timeline data and save the file")}</li><li>${T("तलको बटनबाट त्यही फाइल छान्नुहोस्", "Pick that file with the button below")}</li></ol>
      <details class="km"><summary>iPhone</summary><p class="gg-p">${T("Google Maps → आफ्नो फोटो → Settings → Personal content → Export Timeline data", "Google Maps → your picture → Settings → Personal content → Export Timeline data")}</p></details>
      <label class="gg-f">${T("फाइल छान्नुहोस्", "Choose the file")}<input type="file" accept=".json,.gpx,.kml,application/json,application/gpx+xml,application/vnd.google-earth.kml+xml,application/octet-stream,text/xml"></label>
      <p class="mt-mu">${T("फाइल यही फोनमा पढिन्छ। Timeline.json, पुरानो Takeout, GPX र KML चल्छ।", "The file is read on this phone. Timeline.json, old Takeout files, GPX and KML work.")}</p>
      <div data-out role="status"></div>${have ? `<button type="button" class="mt-b gg-x" data-undo>${T(`पहिले ल्याएका ${num(have)} रेकर्ड हटाउनुहोस्`, `Remove the ${num(have)} records brought before`)}</button>` : ""}`), out = B.querySelector("[data-out]"); B.classList.add("theme");
    B.querySelector("[data-undo]")?.addEventListener("click", async () => { if (!await window.MeroAsk.yes(T(`Google बाट ल्याएका ${num(have)} रेकर्ड हटाउने? आफैँ राखेका रेकर्ड रहन्छन्।`, `Remove the ${num(have)} records from Google? Your own records stay.`))) return; app().state.locationHistory = own().filter(r => r.imported !== "google"); app().persist(); redraw(); B.closest("dialog").close(); app().toast(T("हटाइयो।", "Removed.")); });
    B.querySelector("input[type=file]").addEventListener("change", async e => {
      const f = e.target.files[0]; if (!f) return; out.innerHTML = `<p class="gg-p">${T("फाइल पढ्दै…", "Reading the file…")}</p>`; await new Promise(r => setTimeout(r, 30)); let L = [];
      const bad = m => { out.innerHTML = `<p class="gg-bad">${m}</p>`; };
      try { const t = await f.text(); if (t.startsWith("PK")) return bad(T("यो zip फाइल हो। पहिले खोलेर भित्रको .json छान्नुहोस्।", "This is a zip file. Open it first and pick the .json inside.")); L = thin(read(t)); } catch (x) { console.warn(x); return bad(T("यो फाइल पढ्न सकिएन। Timeline.json नै छान्नुभएको हो हेर्नुहोस्।", "This file could not be read. Please check that it is Timeline.json.")); }
      if (!L.length) return bad(T("यो फाइलमा मिति भएको कुनै ठाउँ भेटिएन।", "No places with a date were found in this file."));
      const a = L[0].t, z = L[L.length - 1].t; let span = z - a > 370 * DAY ? "y" : "all";
      out.innerHTML = `<div class="gg-r"><b>${T("कति पुरानो ल्याउने?", "How far back?")}</b><div class="gg-s" role="group">${[["m", "३० दिन", "30 days"], ["y", "१ वर्ष", "1 year"], ["all", "सबै", "All"]].map(x => `<button type="button" data-s="${x[0]}">${T(x[1], x[2])}</button>`).join("")}</div><div class="gg-d"><label>${T("देखि", "From")}<input type="date" name="a" min="${iso(a)}" max="${iso(z)}"></label><label>${T("सम्म", "To")}<input type="date" name="z" min="${iso(a)}" max="${iso(z)}"></label></div><label class="gg-c"><input type="checkbox" name="w" checked><span>${T("हिँडेको बाटो पनि", "The way between places too")}</span></label><p class="gg-n" data-n></p><button type="button" class="mt-b mt-main" data-add></button></div>`;
      const q = s => out.querySelector(s), F = q("[name=a]"), Z = q("[name=z]"), W = q("[name=w]"); let now = [];
      const count = () => { now = fresh(L, dayStart(F.value || iso(a)), dayStart(Z.value || iso(z)) + DAY, W.checked); const s = now.filter(p => p.stay && !p.leave).length, days = new Set(now.map(p => iso(p.t))).size; q("[data-n]").textContent = now.length ? T(`${num(days)} दिन · ${num(s)} पटक ठाउँमा बसेको · जम्मा ${num(now.length)} रातो थोप्लो`, `${num(days)} days · ${num(s)} stays · ${num(now.length)} red dots in all`) + (now.length > 15000 ? " · " + T("धेरै भए, फोन ढिलो हुन सक्छ", "that is a lot, the phone may get slow") : "") : T("यो समयको सबै पहिल्यै डायरीमा छ।", "Everything of this time is already in the diary."); const g = q("[data-add]"); g.disabled = !now.length; g.textContent = T(`${num(now.length)} रेकर्ड थप्नुहोस्`, `Add ${num(now.length)} records`); out.querySelectorAll("[data-s]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.s === span))); };
      const set = k => { span = k; Z.value = iso(z); F.value = iso(k === "all" ? a : Math.max(a, z - (k === "m" ? 30 : 365) * DAY)); count(); };
      out.addEventListener("click", async ev => { const b = ev.target.closest("button"); if (!b) return; if (b.dataset.s) set(b.dataset.s); else if ("add" in b.dataset) { b.disabled = true; b.textContent = T("थप्दै…", "Adding…"); await new Promise(r => setTimeout(r, 30)); const n = now.length; await keep(now); B.closest("dialog").close(); app().toast(T(`${num(n)} रेकर्ड थपियो।`, `${num(n)} records added.`)); } });
      out.addEventListener("change", ev => { if (ev.target.type === "date") span = ""; count(); }); set(span); q(".gg-r").scrollIntoView({ block: "nearest" });
    });
  }
  window.MeroGoogle = { open, read, thin, fresh, keep };
})();
