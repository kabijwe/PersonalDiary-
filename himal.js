/* Mero Diary · हिमाल चिन्ने: which mountain stands where. From the phone's place and height the direction and rise of each peak are
   reckoned (curve of the earth and bending of light included); compass and camera when there are, a finger otherwise. No internet.
   Peak positions were checked against open elevation data; a nearer hill can hide a peak, which is said on the page. */
(function () {
  "use strict";
  const app = () => window.MeroApp, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), RAD = Math.PI / 180;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), num = v => np(Math.round(v).toLocaleString("en-IN"));
  const PEAKS = `सगरमाथा|Everest|27.9885|86.9250|8849
कञ्चनजङ्घा|Kanchenjunga|27.7013|88.1479|8586
ल्होत्से|Lhotse|27.9621|86.9329|8516
मकालु|Makalu|27.8911|87.0888|8485
चोयु|Cho Oyu|28.0970|86.6600|8188
धौलागिरि|Dhaulagiri|28.6977|83.4894|8167
मनास्लु|Manaslu|28.5524|84.5575|8163
अन्नपूर्ण प्रथम|Annapurna I|28.5958|83.8197|8091
अन्नपूर्ण दोस्रो|Annapurna II|28.5346|84.1221|7937
हिमालचुली|Himalchuli|28.4359|84.6378|7893
ङादी चुली|Ngadi Chuli|28.5063|84.5657|7871
नुप्त्से|Nuptse|27.9654|86.8897|7861
जन्नु|Jannu|27.6876|88.0498|7711
गङ्गापूर्ण|Gangapurna|28.6052|83.9639|7455
गणेश हिमाल|Ganesh I|28.3912|85.1291|7422
चाम्लाङ|Chamlang|27.7770|86.9806|7319
पुथा हिउँचुली|Putha Hiunchuli|28.7482|83.1461|7246
लाङटाङ लिरुङ|Langtang Lirung|28.2568|85.5167|7234
अन्नपूर्ण दक्षिण|Annapurna South|28.5183|83.8063|7219
बरुन्त्से|Baruntse|27.8720|86.9796|7162
पुमोरी|Pumori|28.0158|86.8275|7161
गौरीशङ्कर|Gaurishankar|27.9673|86.3345|7134
तिलिचो|Tilicho Peak|28.6826|83.8118|7134
अपि|Api|30.0056|80.9289|7132
नीलगिरि|Nilgiri North|28.6889|83.7441|7061
सैपाल|Saipal|29.8890|81.4940|7031
माछापुच्छ्रे|Machhapuchhre|28.4981|83.9457|6993
लमजुङ हिमाल|Lamjung Himal|28.4897|84.1877|6983
दोर्जे लाक्पा|Dorje Lakpa|28.1748|85.7794|6966
कान्जिरोबा|Kanjiroba|29.3757|82.6373|6883
अमा दब्लम|Ama Dablam|27.8617|86.8605|6812
कान्तेगा|Kangtega|27.7916|86.8172|6782
थामसेर्कु|Thamserku|27.7900|86.7860|6623
हिउँचुली|Hiunchuli|28.5102|83.8492|6441`.split("\n").map(l => { const [n, e, a, o, h] = l.split("|"); return { n, e, la: +a, lo: +o, h: +h }; });
  const DIR = [["उत्तर", "north"], ["उत्तर-पूर्व", "north-east"], ["पूर्व", "east"], ["दक्षिण-पूर्व", "south-east"], ["दक्षिण", "south"], ["दक्षिण-पश्चिम", "south-west"], ["पश्चिम", "west"], ["उत्तर-पश्चिम", "north-west"]], dir = az => T(...DIR[Math.round(az / 45) % 8]);
  /* direction (° from north), distance (km) and rise above the level line (°) */
  function sight(p, at) {
    const f1 = at.la * RAD, f2 = p.la * RAD, dl = (p.lo - at.lo) * RAD, h = Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2, km = 2 * 6371 * Math.asin(Math.sqrt(h));
    const az = (Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) / RAD + 360) % 360, m = km * 1000; return { ...p, km, az, up: Math.atan2(p.h - at.h - m * m * .87 / (2 * 6371000), Math.max(1, m)) / RAD };
  }
  const list = at => PEAKS.map(p => sight(p, at)).filter(p => p.km < 170 && p.km > .3 && p.up > -.3).sort((a, b) => a.km - b.km);

  async function open() {
    const S = window.MeroSkyAR; let at = null, L = [], yaw = 0, pitch = 4, fov = 58, basis = null, gyro = false, cam = null, on = true, raf = 0, seen = 0, mid = null, glide = null;
    const d = document.createElement("dialog"); d.className = "hm"; d.setAttribute("data-no-i18n", ""); d.setAttribute("aria-label", T("हिमाल चिन्ने", "Name the mountains"));
    d.innerHTML = `<video playsinline muted></video><canvas aria-hidden="true"></canvas><div class="hm-top"><button type="button" data-x aria-label="${T("बन्द", "Close")}">×</button><p data-at></p><button type="button" data-cam>${T("क्यामेरा", "Camera")}</button></div><div class="hm-foot"><div data-mid aria-live="polite"></div><div class="hm-chips"></div><small>${T("नजिकको डाँडाले हिमाल छेकेको हुन सक्छ। दिशा नमिले फोनलाई ८ आकारमा घुमाउनुहोस्।", "A nearer hill may hide a peak. If the direction is off, move the phone in a figure 8.")}</small></div>`;
    document.body.append(d); d.showModal(); const cv = d.querySelector("canvas"), g = cv.getContext("2d"), v = d.querySelector("video"), $ = s => d.querySelector(s);
    const close = () => { on = false; cancelAnimationFrame(raf); cam?.getTracks().forEach(t => t.stop()); removeEventListener("deviceorientationabsolute", turn); removeEventListener("deviceorientation", turn); d.remove(); }; d.addEventListener("close", close); $("[data-x]").onclick = () => d.close();
    function place(p, was) {
      at = p; L = list(at); $("[data-at]").textContent = was ? T("पछिल्लो रेकर्डको ठाउँबाट", "From the last recorded place") : T(`उचाइ ${num(at.h)} मि.`, `Height ${num(at.h)} m`); const top = L.slice().sort((a, b) => b.up - a.up)[0]; if (top && !gyro) { yaw = top.az; pitch = Math.max(0, top.up); }
      $(".hm-chips").innerHTML = L.slice().sort((a, b) => b.up - a.up).slice(0, 8).map(p => `<button type="button" data-p="${esc(p.e)}">${esc(en() ? p.e : p.n)}</button>`).join(""); if (!L.length) $("[data-mid]").innerHTML = `<b>${T("यहाँबाट १७० कि.मि. भित्र ठुलो हिमाल छैन", "No high peak within 170 km of here")}</b>`;
    }
    $(".hm-chips").onclick = e => { const b = e.target.closest("[data-p]"), p = b && L.find(x => x.e === b.dataset.p); if (!p) return; if (gyro) { const k = ((p.az - look().az + 540) % 360) - 180; tell(Math.abs(k) < 4 ? T("ठिक अगाडि", "Straight ahead") : k > 0 ? T(`${np(Math.round(k))}° दायाँ घुम्नुहोस्`, `Turn ${Math.round(k)}° right`) : T(`${np(Math.round(-k))}° बायाँ घुम्नुहोस्`, `Turn ${Math.round(-k)}° left`)); } else if (!cam) glide = { a: yaw, b: 0, x: ((p.az - yaw + 540) % 360) - 180, y: 0, t: performance.now() }; else glide = { a: yaw, b: pitch, x: ((p.az - yaw + 540) % 360) - 180, y: Math.max(0, p.up) - pitch, t: performance.now() }; };
    let note = "", until = 0; const tell = t => { note = t; until = performance.now() + 2500; };
    const look = () => { let f = basis.f; if (gyro && Math.abs(f[2]) > .85) { const u = basis.u, z = f[2] < 0 ? 1 : -1; f = [f[0] + u[0] * z, f[1] + u[1] * z, f[2]]; } return { az: (Math.atan2(f[0], f[1]) / RAD + 360) % 360, up: Math.asin(Math.max(-1, Math.min(1, f[2]))) / RAD }; };
    function turn(e) { let a = e.alpha; if (typeof e.webkitCompassHeading === "number") a = 360 - e.webkitCompassHeading; else if (e.type === "deviceorientation" && e.absolute !== true) return; if (a == null || e.beta == null) return; const n = S.basisFromDevice(a, e.beta, e.gamma, screen.orientation?.angle || 0); seen = performance.now(); if (!gyro) { gyro = true; basis = n; } else for (const k of ["r", "u", "f"]) basis[k] = basis[k].map((x, i) => x + (n[k][i] - x) * .2); }
    addEventListener("deviceorientationabsolute", turn); addEventListener("deviceorientation", turn); try { DeviceOrientationEvent.requestPermission?.().catch(() => {}); } catch {}
    let px = 0, py = 0, down = false; cv.onpointerdown = e => { down = true; px = e.clientX; py = e.clientY; glide = null; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (!down || gyro) return; const k = fov / cv.clientHeight; yaw = (yaw - (e.clientX - px) * k + 360) % 360; pitch = Math.max(-15, Math.min(60, pitch + (e.clientY - py) * k)); px = e.clientX; py = e.clientY; }; cv.onpointerup = cv.onpointercancel = () => { down = false; };
    d.addEventListener("keydown", e => { const k = { ArrowLeft: -3, ArrowRight: 3 }[e.key]; if (k && !gyro) yaw = (yaw + k + 360) % 360; });
    $("[data-cam]").onclick = async () => { if (cam) { cam.getTracks().forEach(t => t.stop()); cam = null; v.srcObject = null; d.classList.remove("cam"); return; } try { cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }); if (!on) return cam.getTracks().forEach(t => t.stop()); v.srcObject = cam; await v.play(); d.classList.add("cam"); } catch { cam = null; tell(T("क्यामेरा खुलेन, अनुमति हेर्नुहोस्", "The camera did not open; check the permission")); } };
    // nothing in sight: say which way the nearest one in the round is
    const lost = here => { const p = L.map(p => ({ p, k: ((p.az - here.az + 540) % 360) - 180 })).sort((a, b) => Math.abs(a.k) - Math.abs(b.k))[0], n = en() ? p.p.e : p.p.n, k = Math.round(p.k / 5) * 5; if (cam && Math.abs(k) < 20) return here.up < p.p.up ? T("फोन अलि माथि उठाउनुहोस्", "Raise the phone a little") : T("फोन अलि तल झार्नुहोस्", "Lower the phone a little"); return k > 0 ? T(`${n}: ${np(k)}° दायाँ घुम्नुहोस् →`, `${n}: turn ${k}° right →`) : T(`← ${n}: ${np(-k)}° बायाँ घुम्नुहोस्`, `← ${n}: turn ${-k}° left`); };
    function frame(now) {
      if (!on) return; raf = requestAnimationFrame(frame); const W = cv.clientWidth, H = cv.clientHeight, q = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * q) || cv.height !== Math.round(H * q)) { cv.width = Math.round(W * q); cv.height = Math.round(H * q); } if (!at) return;
      if (glide) { const k = Math.min(1, (now - glide.t) / 600), z = 1 - (1 - k) ** 3; yaw = (glide.a + glide.x * z + 360) % 360; pitch = glide.b + glide.y * z; if (k >= 1) glide = null; } if (!gyro) { const c = Math.cos(pitch * RAD), a = yaw * RAD, s = Math.sin(pitch * RAD); basis = { f: [Math.sin(a) * c, Math.cos(a) * c, s], r: [Math.cos(a), -Math.sin(a), 0], u: [-Math.sin(a) * s, -Math.cos(a) * s, c] }; }
      // drawn view: the land stays level above the lower strip and every peak fits, however the phone is tilted. Camera view: exactly as the phone points
      const here = look(), light = !cam, foot = H - $(".hm-foot").offsetHeight, F0 = H / 2 / Math.tan(fov / 2 * RAD), cy = light ? foot - Math.min(90, foot * .2) : H * .46, room = Math.max(40, cy - Math.min(170, foot * .55)), F = light ? Math.max(F0 * .35, Math.min(F0 * 1.3, room / Math.tan(Math.max(3, ...L.map(p => p.up)) * RAD))) : F0;
      const a0 = here.az * RAD, see = light ? { f: [Math.sin(a0), Math.cos(a0), 0], r: [Math.cos(a0), -Math.sin(a0), 0], u: [0, 0, 1] } : basis, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], put = (az, up) => { const c = Math.cos(up * RAD), w = [Math.sin(az * RAD) * c, Math.cos(az * RAD) * c, Math.sin(up * RAD)], z = dot(w, see.f); return z < .15 ? null : [W / 2 + F * dot(w, see.r) / z, cy - F * dot(w, see.u) / z]; };
      g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H);
      if (light) { g.fillStyle = "#dfe9f2"; g.fillRect(0, 0, W, H); }
      const vis = L.map(p => ({ p, s: put(p.az, p.up) })).filter(x => x.s && x.s[0] > -60 && x.s[0] < W + 60 && x.s[1] > -200 && x.s[1] < H + 100).sort((a, b) => b.p.km - a.p.km);
      if (light) {   // drawn mountains, far ones first and paler
        for (const { p, s } of vis) { const wide = Math.max(1.6, Math.atan(3.2 / p.km) / RAD), a = put(p.az - wide, -.8), b = put(p.az + wide, -.8), l = put(p.az - wide * .3, p.up * .62), m = put(p.az + wide * .34, p.up * .56); if (!a || !b || !l || !m) continue; const t = Math.min(1, p.km / 150); g.fillStyle = `rgb(${70 + t * 100 | 0},${92 + t * 95 | 0},${112 + t * 95 | 0})`; g.beginPath(); g.moveTo(...a); g.lineTo(...l); g.lineTo(...s); g.lineTo(...m); g.lineTo(...b); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(...s); g.lineTo(s[0] + (l[0] - s[0]) * .5, s[1] + (l[1] - s[1]) * .5); g.lineTo(s[0], s[1] + (l[1] - s[1]) * .36); g.lineTo(s[0] + (m[0] - s[0]) * .5, s[1] + (m[1] - s[1]) * .5); g.fill(); }
        const a = put(here.az - 40, -.6), b = put(here.az + 40, -.6), y = put(here.az, -.6); g.fillStyle = "#3d5a45"; g.beginPath(); if (a && b && y) { g.moveTo(Math.min(0, a[0]), a[1]); g.quadraticCurveTo(y[0], y[1] * 2 - (a[1] + b[1]) / 2, Math.max(W, b[0]), b[1]); g.lineTo(W, H); g.lineTo(0, H); g.fill(); }
      }
      for (let i = 0; i < 8; i++) { const s = put(i * 45, -3.2); if (s && s[0] > 0 && s[0] < W) { g.font = '600 13px "Mukta","Noto Sans Devanagari",sans-serif'; g.textAlign = "center"; g.fillStyle = "#fff"; g.strokeStyle = "#0008"; g.lineWidth = 3; g.strokeText(T(...DIR[i]), ...s); g.fillText(T(...DIR[i]), ...s); } }
      // names: the higher in the sky the earlier it takes its row; each gets a free one
      mid = vis.filter(x => x.s[1] > 40 && x.s[1] < foot && Math.abs(x.s[0] - W / 2) < 46).sort((a, b) => Math.abs(a.s[0] - W / 2) - Math.abs(b.s[0] - W / 2))[0]?.p || null; const used = [];
      const shown = vis.filter(x => x.s[0] > 6 && x.s[0] < W - 6 && x.s[1] > 70 && x.s[1] < foot - 8), low = Math.min(96, foot * .5);
      for (const { p, s } of shown.slice().sort((a, b) => (b.p === mid) - (a.p === mid) || b.p.up - a.p.up).slice(0, 9)) {
        const t = en() ? p.e : p.n; g.font = `${p === mid ? 700 : 600} ${p === mid ? 18 : 15}px "Mukta","Noto Sans Devanagari",sans-serif`; const w = g.measureText(t).width + 18, x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, s[0])); let y = Math.max(low, s[1] - 46), k = 0; while (k++ < 9 && used.some(u => Math.abs(u[0] - x) < (u[2] + w) / 2 + 4 && Math.abs(u[1] - y) < 31)) y -= 32; if (y < low - 12) { if (p !== mid) continue; y = low; } used.push([x, y, w]);
        g.strokeStyle = cam ? "#fff" : "#1b2a35"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y + 13); g.lineTo(...s); g.stroke(); g.fillStyle = p === mid ? "#15803d" : "#fff"; g.beginPath(); g.roundRect(x - w / 2, y - 15, w, 28, 9); g.fill(); g.fillStyle = p === mid ? "#fff" : "#111"; g.textAlign = "center"; g.fillText(t, x, y + 5);
      }
      const h = now < until ? `<b>${esc(note)}</b>` : mid ? `<b>${esc(en() ? mid.e : mid.n)} <span>${num(mid.h)} ${T("मि.", "m")}</span></b><p>${T(`${dir(mid.az)}, ${np(Math.round(mid.km))} कि.मि. टाढा`, `${Math.round(mid.km)} km to the ${dir(mid.az)}`)}</p>` : `<b>${dir(here.az)}</b><p>${!shown.length && L.length ? esc(lost(here)) : gyro ? T("फोन बिस्तारै घुमाउनुहोस्", "Turn the phone slowly") : T("औँलाले दायाँ–बायाँ सार्नुहोस्", "Drag left or right")}</p>`, m = $("[data-mid]"); if (L.length && m.dataset.h !== h) { m.dataset.h = h; m.innerHTML = h; }
    }
    const last = window.MeroTools.last(), high = r => Number.isFinite(r.altitudeM) ? r.altitudeM : (app().state.locationHistory || []).filter(x => x.source === "gps" && Number.isFinite(x.altitudeM) && window.MeroRecords.km(x, r) < 4).pop()?.altitudeM ?? at?.h ?? 1300; if (last) place({ la: last.latitude, lo: last.longitude, h: high(last) }, true); else tell(T("ठाउँ खोज्दै…", "Finding your place…"));
    raf = requestAnimationFrame(frame); window.MeroTools.here().then(p => { if (on && p && !p.old) place({ la: p.latitude, lo: p.longitude, h: high(p) }); else if (on && !at) $("[data-at]").textContent = T("ठाउँ थाहा भएन। लोकेसन खोल्नुहोस्।", "Place not known. Turn location on."); });
  }
  window.MeroHimal = { open, sight, list, PEAKS };
})();
