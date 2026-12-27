/* Mero Diary · मेरो यात्रा, अझ जीवन्त: the way played back on its own line (no map or internet needed; a map that is open follows),
   the story of each day from what was noted, what is left to spend a day, what to pack (learnt from earlier trips)
   and a small book of one trip. trips.js draws the pages and calls in here. */
(function () {
  "use strict";
  const app = () => window.MeroApp, st = () => app().state, DAY = 864e5, ZONE = 207e5, W = 340, H = 190;
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), ymd = t => { const x = new Date((typeof t === "number" ? t : +new Date(t)) + ZONE); return Number.isNaN(+x) ? "" : x.toISOString().slice(0, 10); }, rs = v => T("रु ", "Rs ") + np(Math.round(+v || 0).toLocaleString("en-IN"));
  const bs = d => { const t = Date.parse(d + "T06:15:00Z"); if (en()) return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); const b = window.KabijwePanchang.bsEstimate(t, 12); return np(b.day) + " " + b.monthName; };
  const clock = t => { const d = new Date(t + ZONE), h = d.getUTCHours(), m = String(d.getUTCMinutes()).padStart(2, "0"); return en() ? (h % 12 || 12) + ":" + m + (h < 12 ? " am" : " pm") : (h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "साँझ" : "राति") + " " + np((h % 12 || 12) + ":" + m); };

  /* ── replay ── */
  function replayHTML(pts) {
    if (pts.length < 3) return ""; const lat = pts.map(p => p.latitude), k = Math.cos(lat[0] * Math.PI / 180), X = pts.map(p => p.longitude * k), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...lat), y1 = Math.max(...lat), sc = Math.min((W - 40) / (x1 - x0 || 1e-6), (H - 40) / (y1 - y0 || 1e-6));
    const P = X.map((x, i) => [(W - (x1 - x0) * sc) / 2 + (x - x0) * sc, H - (H - (y1 - y0) * sc) / 2 - (lat[i] - y0) * sc]), d = "M" + P.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L");
    return `<section class="yt-play" data-no-i18n><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${T("हिँडेको बाटो", "The way travelled")}"><path d="${d}" class="w"/><path d="${d}" class="g" pathLength="1"/>${P.map((p, i) => i % Math.ceil(P.length / 40) ? "" : `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.8" class="p"/>`).join("")}<circle r="13" class="h"/><circle r="6" class="d"/></svg>
      <p class="yt-now" aria-live="off"></p><div><button type="button" class="yt-go" aria-label="${T("बाटो चलाउनुहोस्", "Play the way")}">▶</button><input type="range" min="0" max="1000" value="0" aria-label="${T("बाटोमा सार्नुहोस्", "Move along the way")}"></div></section>`;
  }
  function replayBind(box, pts, mapOf) {
    const root = box.querySelector(".yt-play"); if (!root) return; const km = window.MeroRecords.km, len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + km(pts[i - 1], pts[i])); const all = len[len.length - 1] || 1;
    const line = root.querySelector(".g"), dot = root.querySelector(".d"), halo = root.querySelector(".h"), now = root.querySelector(".yt-now"), go = root.querySelector(".yt-go"), sl = root.querySelector("input"), L0 = line.getTotalLength(); let at = 0, on = false, last = 0, mark = null;
    const put = f => {
      at = Math.max(0, Math.min(1, f)); const p = line.getPointAtLength(L0 * at); [dot, halo].forEach(c => { c.setAttribute("cx", p.x); c.setAttribute("cy", p.y); }); line.style.strokeDashoffset = 1 - at; sl.value = Math.round(at * 1000);
      const g = at * all; let i = len.findIndex(x => x >= g - 1e-9); if (i < 0) i = len.length - 1; const a = pts[Math.max(0, i - 1)], b = pts[i], q = i ? Math.min(1, (g - len[i - 1]) / (len[i] - len[i - 1] || 1)) : 0, t = a.timestamp + (b.timestamp - a.timestamp) * q, alt = Number.isFinite(a.altitudeM) && Number.isFinite(b.altitudeM) ? a.altitudeM + (b.altitudeM - a.altitudeM) * q : null, near = q > .5 ? b : a;
      const nm = String(window.MeroRecords.nameOf(near)).split(",")[0]; now.innerHTML = `<b>${/^GPS/.test(nm) ? T("बाटोमा", "On the way") : esc(nm)}</b> ${bs(ymd(t))}, ${clock(t)}<br><small>${np(g.toFixed(1))} / ${np(all.toFixed(1))} ${T("कि.मि.", "km")}${alt == null ? "" : " · " + T("उचाइ ", "altitude ") + np(Math.round(alt)) + T(" मि.", " m")}</small>`;
      const m = mapOf?.(); if (m && window.L) { const ll = [a.latitude + (b.latitude - a.latitude) * q, a.longitude + (b.longitude - a.longitude) * q]; try { mark ? mark.setLatLng(ll) : mark = L.circleMarker(ll, { radius: 9, color: "#fff", weight: 3, fillColor: "#ff3024", fillOpacity: 1 }).addTo(m); } catch {} }
    };
    const stop = () => { on = false; go.textContent = "▶"; }, step = t => { if (!on || !root.isConnected) return; const dt = Math.min(60, t - last); last = t; put(at + dt / Math.min(24000, 7000 + pts.length * 60)); if (at >= 1) return stop(); requestAnimationFrame(step); };
    go.onclick = () => { if (on) return stop(); if (at >= 1) put(0); on = true; go.textContent = "❚❚"; last = performance.now(); requestAnimationFrame(step); }; sl.oninput = () => { stop(); put(sl.value / 1000); }; put(0);
  }

  /* ── the story, day by day: only what was noted ── */
  const KEEP = ["fest", "wx", "trip", "place", "spent", "mood", "work", "thanks"];
  function days(t) { const o = [], z = ymd(t.end || Date.now()); for (let d = ymd(t.start); d <= z && o.length < 60; d = window.MeroStory.add(d, 1)) o.push(d); return o; }
  function told(t) {
    return days(t).map((d, i) => { const l = window.MeroStory.facts(d, i).filter(r => KEEP.includes(r.k)), up = l.filter((r, j) => r.k !== "trip" || !/औँ? दिन थियो|दिन थियो।$|^It was day/.test(window.MeroStory.text(r.p))); return { d, i, text: up.map(r => window.MeroStory.text(r.p)).join(" ") }; }).filter(x => x.text);
  }
  function storyHTML(t) { const l = told(t); return l.length ? `<div class="yt-story" data-no-i18n>${l.map(x => `<p><b>${T(`दिन ${np(x.i + 1)}`, `Day ${x.i + 1}`)} · ${bs(x.d)}</b>${esc(x.text)}</p>`).join("")}<div class="yt-btns"><button type="button" class="btn secondary sm" data-yt-write>✎ ${T("डायरीमा राख्नुहोस्", "Put in the diary")}</button><button type="button" class="btn secondary sm" data-yt-book>${T("यात्राको किताब", "Trip book")}</button></div></div>` : ""; }
  function storyBind(box, t, close) {
    box.querySelector("[data-yt-write]")?.addEventListener("click", () => { const l = told(t), text = l.map(x => `${T("दिन", "Day")} ${np(x.i + 1)}: ${x.text}`).join("\n\n"); close(); app().openEditor(); const c = document.getElementById("entryContent"); document.getElementById("entryTitle").value = t.name; window.MeroDayLines?.told?.(text); c.value = text; c.dispatchEvent(new Event("input", { bubbles: true })); });
    box.querySelector("[data-yt-book]")?.addEventListener("click", () => { const a = t.start, z = t.end || Date.now(), own = (st().entries || []).filter(e => (e.created || 0) >= a && (e.created || 0) <= z || e.tripId === t.id), tell = told(t).map(x => ({ id: "yt" + x.d, title: T(`दिन ${np(x.i + 1)}`, `Day ${x.i + 1}`), content: x.text, date: x.d, type: "diary", visibility: "private", created: Date.parse(x.d + "T00:00:00Z") - ZONE, media: (t.updates || []).filter(u => u.day === x.d).flatMap(u => u.photos || []), context: {} })); window.MeroBook.open({ list: [...tell, ...own], title: t.name }); });
  }

  /* ── money left for each day ── */
  function budget(t, spent) {
    if (!t.budget || t.end) return ""; const left = t.budget - spent, n = Math.floor((Date.parse(ymd(Date.now())) - Date.parse(ymd(t.start))) / DAY) + 1, rest = t.plannedDays ? Math.max(1, t.plannedDays - n + 1) : 0, today = (st().expenses || []).filter(x => x.type !== "income" && x.date === ymd(Date.now()) && (x.tripId === t.id || !x.tripId)).reduce((s, x) => s + (+x.amount || 0), 0);
    if (left <= 0 || !rest) return today ? `<p class="yt-bud" data-no-i18n>${T("आज", "Today")} ${rs(today)}</p>` : ""; const a = (left + today) / rest;
    return `<p class="yt-bud" data-no-i18n>${T(`आजलाई <b>${rs(a)}</b> सम्म मिल्छ`, `Up to <b>${rs(a)}</b> for today`)}${today ? ` · ${T("आज खर्च", "spent today")} ${rs(today)}${today > a ? T(", अलि बढी भयो", ", a little over") : ""}` : ""}</p>`;
  }

  /* ── what to pack ── */
  const BASE = { hike: ["पानीको बोतल", "ज्याकेट", "औषधि", "पावर बैंक", "टर्चलाइट"], trek: ["ज्याकेट", "रेनकोट", "औषधि", "टर्चलाइट", "पावर बैंक", "पानीको बोतल", "मोजा"], road: ["चार्जर", "औषधि", "पानीको बोतल", "परिचयपत्र"], moto: ["रेनकोट", "पन्जा", "लाइसेन्स", "औषधि"], cycle: ["पम्प", "पानीको बोतल", "रेनकोट"], intl: ["राहदानी", "टिकट", "चार्जर", "औषधि"], camp: ["पाल", "स्लिपिङ ब्याग", "टर्चलाइट", "सलाई"], pilgrim: ["पूजाका सामान", "सल", "औषधि"], "": ["चार्जर", "औषधि", "पानीको बोतल", "परिचयपत्र"] };
  function pack(type) {
    const n = new Map(); (st().trips || []).forEach(t => (t.pack || []).forEach(p => { const k = p.text; n.set(k, (n.get(k) || 0) + (t.type === type ? 2 : 1)); })); const mine = [...n].sort((a, b) => b[1] - a[1]).map(x => x[0]); return { mine: mine.slice(0, 14), all: [...new Set([...mine, ...(BASE[type] || BASE[""])])].slice(0, 16) };
  }
  let chosen = null, extra = [];
  const chosenOf = type => { if (!chosen) chosen = new Set(pack(type).mine); return chosen; };
  function packForm(type) { const p = pack(type), c = chosenOf(type); return `<div class="tr-fl" data-no-i18n><span>${p.mine.length ? T("झोलामा के राख्ने (अघिल्ला यात्राबाट)", "What to pack (from earlier trips)") : T("झोलामा के राख्ने", "What to pack")}</span><div class="yt-pack">${[...new Set([...p.all, ...extra])].map(x => `<button type="button" data-yt-pk="${esc(x)}" aria-pressed="${c.has(x)}">${esc(x)}</button>`).join("")}</div><div class="tr-plan-add"><input id="ytPackIn" maxlength="40" placeholder="${T("अरू सामान", "Something else")}"><button type="button" class="btn secondary sm" data-yt-padd>＋ ${T("थप्नुहोस्", "Add")}</button></div></div>`; }
  function packBind(host, again) {
    host.querySelectorAll("[data-yt-pk]").forEach(b => b.onclick = () => { const k = b.dataset.ytPk; chosen.has(k) ? chosen.delete(k) : chosen.add(k); b.setAttribute("aria-pressed", chosen.has(k)); });
    const add = () => { const v = host.querySelector("#ytPackIn").value.trim(); if (!v) return; extra.push(v); chosen.add(v); host.querySelector("#ytPackIn").value = ""; again(); }; host.querySelector("[data-yt-padd]")?.addEventListener("click", add); host.querySelector("#ytPackIn")?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); add(); } });
    host.querySelectorAll("[data-yt-in]").forEach(c => c.onchange = () => { const t = st().trips.find(x => !x.end), p = t?.pack?.find(x => x.id === c.dataset.ytIn); if (p) { p.done = c.checked; app().persist(); again(); } });
  }
  const packTake = () => { const l = [...(chosen || [])].map((x, i) => ({ id: "k" + i + Date.now().toString(36), text: x, done: false })); chosen = null; extra = []; return l; };
  function packLive(t) { const l = t.pack || []; if (!l.length) return ""; const n = l.filter(p => p.done).length; return `<details class="yt-bag" data-no-i18n${n < l.length ? " open" : ""}><summary>${T("झोला", "Bag")} ${np(n)}/${np(l.length)}</summary><div class="tr-plan tr-plan-live">${l.map(p => `<label class="tr-check"><input type="checkbox" data-yt-in="${p.id}"${p.done ? " checked" : ""}><span${p.done ? ' class="done"' : ""}>${esc(p.text)}</span></label>`).join("")}</div></details>`; }
  window.MeroYatra = { replayHTML, replayBind, told, storyHTML, storyBind, budget, pack, packForm, packBind, packTake, packLive };
})();
