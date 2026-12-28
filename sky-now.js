/* Mero Diary · आकाश, अहिले: the whole sky on one screen. A round sky with the real places of the Sun, Moon, planets and stars over
   where one stands, in a compass ring that turns with the phone; under it the Moon, the Sun, one's rashi and what comes next,
   each leading to its own part of the page. The picture is drawn as seen on the ground: north up, east to the right, zenith in the middle. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), RAD = Math.PI / 180, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), L = s => en() ? window.MeroLang?.sky?.(s) || s : s;
  const NAME = { "सूर्य": ["घाम", "Sun"], "चन्द्र": ["जून", "Moon"], "बुध": ["बुध", "Mercury"], "शुक्र": ["शुक्र", "Venus"], "मङ्गल": ["मङ्गल", "Mars"], "बृहस्पति": ["बृहस्पति", "Jupiter"], "शनि": ["शनि", "Saturn"] }, DOT = { "बुध": [3, "#cdbfae"], "शुक्र": [4.6, "#fff6dc"], "मङ्गल": [3.8, "#ff9d72"], "बृहस्पति": [4.6, "#f3ddb8"], "शनि": [3.8, "#ecd795"] }, nm = n => T(...NAME[n]);
  const loc = () => { try { const f = JSON.parse(localStorage.getItem("kabijwe.location.fix") || "null"); if (f && isFinite(f.lat)) return [f.lat, f.lon]; } catch {} return [27.7172, 85.324]; };
  const hm = ms => { const p = window.KabijwePanchang.nptDateParts(ms), h = p.hh, m = String(p.mm).padStart(2, "0"); return en() ? `${h % 12 || 12}:${m} ${h < 12 ? "am" : "pm"}` : `${h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "बेलुका" : "राति"} ${np(h % 12 || 12)}:${np(m)}`; };
  let host = null, cv = null, data = null, head = null, stop = null, pick = null, raf = 0, timer = 0, deaf = false;

  /* ── the picture ── */
  const mix = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k)), css = c => `rgb(${c})`;
  function colours(alt) {   // middle and edge of the sky by the Sun's height
    const N = [[11, 16, 34], [26, 33, 58]], D = [[38, 48, 92], [196, 120, 86]], Y = [[78, 140, 205], [176, 208, 232]];
    if (alt <= -14) return N; if (alt < -2) { const k = (alt + 14) / 12; return [mix(N[0], D[0], k), mix(N[1], D[1], k)]; } if (alt < 8) { const k = (alt + 2) / 10; return [mix(D[0], Y[0], k), mix(D[1], Y[1], k)]; } return Y;
  }
  function moon(g, x, y, r, f, waxing) {   // the lit part, as it is tonight
    g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = "#3b404d"; g.fill(); if (!waxing) g.scale(-1, 1); g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); g.ellipse(0, 0, r * Math.abs(1 - 2 * f), r, 0, Math.PI / 2, -Math.PI / 2, f < .5); g.fillStyle = "#f4f1e6"; g.fill(); g.restore();
  }
  function paint() {
    raf = 0; if (!cv || !data || !cv.isConnected) return; const w = cv.clientWidth; if (!w) return; const k = Math.min(3, devicePixelRatio || 1); if (cv.width !== Math.round(w * k)) cv.width = cv.height = Math.round(w * k);
    const g = cv.getContext("2d"), c = w / 2, R = c - 31, cs = getComputedStyle(host), ink = cs.color, red = cs.getPropertyValue("--theme-accent").trim() || "#C40014", h = head ?? 0; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, w);
    const at = (az, alt) => { const d = R * (90 - alt) / 90, a = (az - h) * RAD; return [c + Math.sin(a) * d, c - Math.cos(a) * d]; }, sun = data.list[0], C = colours(sun.alt), dark = Math.max(0, Math.min(1, (-4 - sun.alt) / 10));
    const sky = g.createRadialGradient(c, c, R * .1, c, c, R); sky.addColorStop(0, css(C[0])); sky.addColorStop(.72, css(mix(C[0], C[1], .35))); sky.addColorStop(1, css(C[1])); g.save(); g.beginPath(); g.arc(c, c, R, 0, 7); g.fillStyle = sky; g.fill(); g.clip();
    if (dark && data.deep) for (const [v, m, col] of data.deep.stars) { if (v[2] <= .02 || m > 4.4) continue; const [x, y] = at(Math.atan2(v[0], v[1]) / RAD, Math.asin(v[2]) / RAD); g.globalAlpha = dark * Math.max(.18, Math.min(1, 1.1 - m * .2)); g.fillStyle = col; g.beginPath(); g.arc(x, y, Math.max(.5, 1.7 - m * .3), 0, 7); g.fill(); }
    if (dark) data.list.forEach(s => { if (s.kind !== "star" || s.alt < 2 || s.mag > 1.6) return; const [x, y] = at(s.az, s.alt); g.globalAlpha = dark; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill(); }); g.globalAlpha = 1;
    data.hit = []; const taken = [], disc = [["चन्द्र", 11], ["सूर्य", 12], ...(dark || sun.alt < 3 ? Object.keys(DOT).map(n => [n, DOT[n][0]]) : [])].map(([n, r]) => { const b = data.list.find(x => x.name === n); return b && b.alt > -1 ? [...at(b.az, Math.max(0, b.alt)), n, r] : [-99, -99, n, r]; }); g.font = `600 12px Mukta, "Noto Sans Devanagari", sans-serif`; g.textAlign = "center";
    const put = (n, r, draw) => { const b = data.list.find(x => x.name === n); if (!b || b.alt < -1) return; const [x, y] = at(b.az, Math.max(0, b.alt)); draw(x, y, b); data.hit.push([x, y, b]); const lx = Math.max(c - R + 26, Math.min(c + R - 26, x)), ly = y + (y > c + R - 30 ? -r - 7 : r + 14), lw = g.measureText(nm(n)).width / 2 + 3, free = !disc.some(q => q[2] !== n && Math.abs(q[0] - lx) < lw + q[3] && ly - 11 < q[1] + q[3] && ly + 3 > q[1] - q[3]) && !taken.some(t => Math.abs(t[0] - lx) < t[2] + lw && Math.abs(t[1] - ly) < 15); if (pick === n || free) { taken.push([lx, ly, lw]); g.fillStyle = sun.alt > 4 ? "#10243c" : "#fff"; g.shadowColor = sun.alt > 4 ? "#fff9" : "#000b"; g.shadowBlur = 4; g.fillText(nm(n), lx, ly); g.shadowBlur = 0; } if (pick === n) { g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.stroke(); } };
    put("चन्द्र", 11, (x, y, b) => moon(g, x, y, 11, b.phase, b.waxing)); put("सूर्य", 12, (x, y) => { const q = g.createRadialGradient(x, y, 4, x, y, 34); q.addColorStop(0, "#fffdf0"); q.addColorStop(.3, "#ffe9a6"); q.addColorStop(1, "#ffe9a600"); g.fillStyle = q; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); });
    if (dark || sun.alt < 3) Object.keys(DOT).forEach(n => put(n, DOT[n][0], (x, y) => { g.fillStyle = DOT[n][1]; g.beginPath(); g.arc(x, y, DOT[n][0], 0, 7); g.fill(); })); g.restore();
    // the ring: fine marks and four letters
    g.save(); g.translate(c, c); g.strokeStyle = ink; for (let a = 0; a < 360; a += 10) { const z = (a - h) * RAD, s = Math.sin(z), o = -Math.cos(z), l = a % 90 ? a % 30 ? 4 : 7 : 0; if (!l) continue; g.globalAlpha = a % 30 ? .3 : .6; g.lineWidth = 1; g.beginPath(); g.moveTo(s * (R + 6), o * (R + 6)); g.lineTo(s * (R + 6 + l), o * (R + 6 + l)); g.stroke(); }
    g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 16px Mukta, "Noto Sans Devanagari", sans-serif`; window.MeroCompass.CARD().forEach((t, i) => { const z = (i * 90 - h) * RAD; g.fillStyle = i ? ink : red; g.fillText(t, Math.sin(z) * (R + 14), -Math.cos(z) * (R + 14)); }); g.restore();
  }
  const soon = () => { raf ||= requestAnimationFrame(paint); };

  /* ── the words ── */
  function say() {
    const el = $("[data-say]", host); if (!el) return; const b = pick && data.list.find(x => x.name === pick), D = window.MeroCompass.dir;
    el.innerHTML = b ? `<b>${esc(nm(pick))}</b> ${D(b.az)}${T("तिर", "")}, ${b.alt < 0 ? T("क्षितिजमुनि", "below the horizon") : T(`${np(Math.round(b.alt))}° माथि`, `${Math.round(b.alt)}° up`)}` : head != null ? `<b>${np(Math.round(head) % 360)}° ${D(head)}</b> ${T("तिर फर्कनुभएको छ", "is where you face")}` : T("माथि उत्तर। ग्रह छोए नाम र दिशा देखिन्छ।", "North is up. Touch a planet for its name and place.");
  }
  function fill() {
    const now = Date.now(), [la, lo] = loc(), P = window.KabijwePanchang, d = P.nptDateParts(now), today = Date.UTC(d.y, d.m - 1, d.d), S = window.MeroSky; data = window.MeroSkyAR.sky(now, la, lo, window.MeroSolar, P);
    const m = data.list.find(x => x.name === "चन्द्र"), info = window.MeroPatro.dayInfo(today); let md = {}, st = {}; try { md = S.moonDay(now, la, lo); } catch {} try { st = P.sunTimes(d.y, d.m, d.d, la, lo); } catch {}
    const set = (k, b, s) => { const e = $(`[data-k="${k}"]`, host); $("b", e).textContent = b; $("small", e).textContent = s; };
    const lit = T(`${np(Math.round(m.phase * 100))}% उज्यालो`, `${Math.round(m.phase * 100)}% lit`), g = $("[data-moon]", host).getContext("2d"); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 34, 34); moon(g, 17, 17, 14, m.phase, m.waxing);
    set("moon", lit, md.rise || md.set ? [md.rise && T("उदाउने ", "Rises ") + hm(md.rise), md.set && T("अस्ताउने ", "sets ") + hm(md.set)].filter(Boolean).slice(0, 1)[0] : L(info.tithi || ""));
    if (st.sunriseMs) { const up = now > st.sunriseMs && now < st.sunsetMs, left = up ? st.sunsetMs - now : (now < st.sunriseMs ? st.sunriseMs : st.sunriseMs + 864e5) - now, H = Math.floor(left / 36e5), M = Math.floor(left % 36e5 / 6e4); set("sun", ((t, a, b) => en() ? b + " " + hm(t) : hm(t).split(" ")[1] + " मा " + a)(up ? st.sunsetMs : now < st.sunriseMs ? st.sunriseMs : st.sunriseMs + 864e5, up ? "अस्ताउने" : "उदाउने", up ? "Sets" : "Rises"), T(`${H ? np(H) + " घण्टा " : ""}${np(M)} मिनेट बाँकी`, `in ${H ? H + " h " : ""}${M} min`)); }
    const r = window.MeroGraha.myRashi?.(); if (r == null) set("rashi", T("मेरो राशि", "My rashi"), T("आफ्नो राशि राख्नुहोस्", "Set your rashi")); else { let t = ""; try { const a = window.MeroGraha.analyse(now, r), x = [...a.mine.help, ...a.mine.care][0]; t = x?.text || ""; } catch {} set("rashi", T(`${window.MeroRashi.RASHI[r]} राशि`, L(window.MeroRashi.RASHI[r])), en() ? "Your day by the stars" : t); }
    const vis = (() => { try { return S.visiblePlanets(now, la, lo); } catch { return []; } })(), eve = vis.filter(v => v.evening), mor = vis.filter(v => v.morning && !v.evening), names = l => l.map(v => nm(v.name)).join(", ");
    set("tonight", eve.length ? names(eve) : mor.length ? names(mor) : T("ग्रह देखिँदैनन्", "No planet in sight"), eve.length ? T("आज साँझ देखिने", "to see this evening") : mor.length ? T("बिहान उज्यालो हुनुअघि देखिने", "to see before sunrise") : T("तारा भने देखिन्छन्", "but the stars are out"));
    let ev = null; for (let i = 0; i < 32 && !ev; i++) { const x = window.MeroPatro.dayInfo(today + i * 864e5), n = x.tithiNo === 15 ? T("पूर्णिमा", "Full moon") : x.tithiNo === 30 ? T("औँसी", "New moon") : ""; if (n) ev = [n, i, x.bs]; } if (ev) set("next", ev[0], `${ev[1] === 0 ? T("आज", "today") : ev[1] === 1 ? T("भोलि", "tomorrow") : T(np(ev[1]) + " दिनपछि", `in ${ev[1]} days`)}${en() ? "" : ` · ${np(ev[2].day)} ${ev[2].monthName}`}`);
    say(); soon();
  }
  const SVG = { sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800"/>', rashi: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><path d="M12 3.500V8M12 16v4.500M3.500 12H8M16 12h4.500"/>', tonight: '<circle cx="12" cy="12" r="4.500"/><path d="M4 15.500c3.500 2 14-3 16-7"/>', next: '<path d="M5 6h14v14H5zM5 10h14M9 3.500V8M15 3.500V8"/>' };
  const ROW = [["moon", "night"], ["sun", "night"], ["rashi", "rashi"], ["tonight", "sky"], ["next", "night"]];
  function build(box) {
    host = box; box.innerHTML = `<div class="sn-sky"><canvas role="img" aria-label="${T("अहिलेको आकाश र कम्पास", "The sky now, in a compass")}"></canvas><i class="sn-top" aria-hidden="true"></i></div><p class="sn-say" data-say aria-live="off"></p>
      <div class="sn-l">${ROW.map(([k, to]) => `<button type="button" data-k="${k}" data-to="${to}">${k === "moon" ? '<canvas data-moon width="68" height="68" aria-hidden="true"></canvas>' : `<svg viewBox="0 0 24 24" aria-hidden="true">${SVG[k]}</svg>`}<span><b></b><small></small></span></button>`).join("")}<button type="button" data-ar><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8v18H8zM11 18h2M3 9v6M21 9v6"/></svg><span><b>${T("आकाशतिर हेर्ने", "Point at the sky")}</b><small>${T("फोन उठाएर ग्रह चिन्ने", "Names every planet")}</small></span></button></div>`;
    cv = $("canvas", box); cv.onclick = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.clientWidth / r.width, y = (e.clientY - r.top) * cv.clientWidth / r.width, b = (data?.hit || []).map(([a, b, o]) => [Math.hypot(a - x, b - y), o]).sort((a, b) => a[0] - b[0])[0]; pick = b && b[0] < 30 ? b[1].name === pick ? null : b[1].name : null; say(); soon(); };
    $(".sn-l", box).onclick = e => { const b = e.target.closest("button"); if (!b) return; if ("ar" in b.dataset) return document.getElementById("skyAROpen")?.click(); window.MeroSky2.menu(b.dataset.to); window.scrollTo(0, 0); };
  }
  // the whole of it stands between the menu and the bottom bar
  function size() { if (!host?.offsetParent) return; const nav = [...document.querySelectorAll(".mobile-nav")].find(x => x.offsetParent !== null || getComputedStyle(x).position === "fixed" && getComputedStyle(x).display !== "none"), z = host.getBoundingClientRect().top + scrollY, k = host.getBoundingClientRect().width / host.offsetWidth || 1, room = (innerHeight - z - (nav ? nav.getBoundingClientRect().height : 0)) / k - 10; host.style.setProperty("--room", Math.round(room) + "px"); host.style.marginBottom = ""; const more = (document.documentElement.scrollHeight - innerHeight) / k; if (room >= 430 && more > 0 && more < 160) host.style.marginBottom = -Math.ceil(more) + "px"; soon(); }
  function show(box) {
    if (host !== box || box.dataset.lang !== (en() ? "en" : "ne")) { build(box); box.dataset.lang = en() ? "en" : "ne"; } pick = null; fill(); requestAnimationFrame(size); clearInterval(timer); timer = setInterval(() => { if (!document.hidden && host.offsetParent) fill(); }, 30000); let was = null;
    stop?.(); stop = window.MeroCompass.watch(h => { if (h == null) { deaf = true; return; } if (was != null && Math.abs(window.MeroCompass.turnTo(was, h)) < .4) return; was = head = h; soon(); if (!pick) say(); });
  }
  function hide() { stop?.(); stop = null; clearInterval(timer); timer = 0; }
  addEventListener("resize", () => { if (timer) size(); });
  window.MeroSkyNow = { show, hide, get on() { return !!timer; } };
})();
