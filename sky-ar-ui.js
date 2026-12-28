/* Mero Diary · आकाश दृश्य (3D) — full-screen sky view: GPS + gyroscope/compass + optional camera. Opened from the आकाश page. */
(function () {
  "use strict";
  const BODY = "<video id=\"cam\" playsinline muted></video>\n<canvas id=\"sky\"></canvas>\n<div class=\"top\">\n  <button class=\"ib\" id=\"back\" aria-label=\"बन्द गर्नुहोस्\"><svg viewBox=\"0 0 24 24\"><path d=\"M15 18l-6-6 6-6\"/></svg></button>\n  <div class=\"ttl\"><b>आकाश दृश्य</b><small id=\"loc\">📍 स्थान खोज्दै…</small></div>\n  <button class=\"ib\" id=\"bCam\" aria-label=\"क्यामेरा\"><svg viewBox=\"0 0 24 24\"><path d=\"M4 8h3l2-3h6l2 3h3v11H4z\"/><circle cx=\"12\" cy=\"13\" r=\"3.5\"/></svg></button>\n  <button class=\"ib\" id=\"bGyro\" aria-label=\"गाइरोस्कोप\"><svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 3v4M12 17v4M3 12h4M17 12h4\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/></svg></button>\n</div>\n<div class=\"point\" id=\"point\"></div>\n<div class=\"hint\" id=\"hint\"></div>\n<div class=\"sheet\">\n  <div class=\"card\" id=\"card\"></div>\n  <div class=\"chips\" id=\"chips\"></div>\n  <div class=\"time\"><div class=\"clk\" id=\"clk\"></div><input type=\"range\" id=\"tR\" min=\"-720\" max=\"720\" step=\"10\" value=\"0\" aria-label=\"समय\"><button id=\"tNow\">अहिले</button></div>\n</div>\n<div class=\"start\" id=\"start\"><div class=\"box\">\n  <div class=\"orb\"></div>\n  <h1>आकाश दृश्य</h1>\n  <p>फोन आकाशतिर फर्काउनुहोस् — जताततै घुमाउँदा त्यही दिशामा अहिले रहेका ग्रह, चन्द्रमा, तारा र राशि देखिन्छन्।</p>\n  <ul><li>📍 GPS — तपाईँको ठाउँबाट ठ्याक्कै आकाश</li><li>🧭 गाइरो/कम्पास — फोन घुमाउँदा आकाश घुम्छ</li><li>📷 क्यामेरा (ऐच्छिक) — वास्तविक दृश्यमाथि ग्रह</li></ul>\n  <button class=\"go\" id=\"go\">सुरु गर्नुहोस्</button>\n  <button class=\"go alt\" id=\"goDrag\">सेन्सर बिना (औँलाले घुमाउने)</button>\n</div></div>";

  const P = window.KabijwePanchang, S = window.MeroSolar, A = window.MeroSkyAR;
  let root = null, raf = 0, view = null;
  const $ = s => root.querySelector(s);
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const DIR = ["उत्तर", "उत्तर-पूर्व", "पूर्व", "दक्षिण-पूर्व", "दक्षिण", "दक्षिण-पश्चिम", "पश्चिम", "उत्तर-पश्चिम"];
  const dirOf = az => DIR[Math.round(az / 45) % 8];
  const dms = d => { const a = Math.floor(d), m = Math.floor((d - a) * 60); return np(a) + "° " + np(String(m).padStart(2, "0")) + "′"; };
  let lat = 29.30, lon = 80.58, locSrc = "", offsetMin = 0, data = null, gyro = false, camOn = false, lastData = 0, picked = null, autoPicked = false;
  try { const f = JSON.parse(localStorage.getItem("kabijwe.location.fix") || "null"); if (f && isFinite(f.lat)) { lat = f.lat; lon = f.lon; locSrc = "सुरक्षित स्थान"; } } catch {}
  function showLoc() { $("#loc").textContent = `📍 ${np(Math.abs(lat).toFixed(2))}°${lat >= 0 ? "उ" : "द"}, ${np(Math.abs(lon).toFixed(2))}°${lon >= 0 ? "पू" : "प"} · ${locSrc || "अनुमानित (डडेल्धुरा)"}`; }
  function gps() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(p => { lat = p.coords.latitude; lon = p.coords.longitude; locSrc = "GPS ±" + np(Math.round(p.coords.accuracy)) + " मि."; showLoc(); compute(); }, () => {}, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }
  const simMs = () => Date.now() + offsetMin * 60000;
  function compute() { data = A.sky(simMs(), lat, lon, S, P); view.setData(data); lastData = performance.now(); chips(); }

  // chips: find an object
  function chips() {
    const bodies = data.list.filter(b => b.kind === "body");
    const html = bodies.map(b => `<button data-n="${b.name}" class="${picked === b.name ? "on" : ""} ${b.alt < 0 ? "below" : ""}"><i style="background:${A.BODY[b.name][1]}"></i>${b.name}${b.alt < 0 ? " ↓" : ""}</button>`).join("");
    if ($("#chips").dataset.h !== html) { $("#chips").innerHTML = html; $("#chips").dataset.h = html; $("#chips").querySelectorAll("button").forEach(b => b.onclick = () => { picked = picked === b.dataset.n ? null : b.dataset.n; view.target = picked; chips(); if (!gyro && picked) aimAt(picked); }); }
  }
  function aimAt(name) { const b = data.list.find(x => x.name === name); if (!b) return; glideTo(b.az, Math.max(-20, b.alt)); }
  let glide = null;
  function glideTo(az, alt) { glide = { y0: view.yaw, p0: view.pitch, dy: ((az - view.yaw + 540) % 360) - 180, dp: alt - view.pitch, t0: performance.now() }; }

  // today's rising and setting, read off the same road that is drawn
  let rs = { k: "", t: "" };
  function riseSet(o) {
    const k = o.name + Math.floor(simMs() / 6e5); if (rs.k === k) return rs.t; const l = view.road(o), hm = m => { const d = P.nptDateParts(simMs() + m * 6e4), h = d.hh; return (h < 4 ? "राति " : h < 12 ? "बिहान " : h < 16 ? "दिउँसो " : h < 19 ? "साँझ " : "राति ") + np(h % 12 || 12) + ":" + np(String(d.mm).padStart(2, "0")); }, near = up => { const c = []; for (let i = 1; i < l.length; i++) if (l[i - 1].alt < 0 !== l[i].alt < 0 && (l[i].alt >= 0) === up) c.push(l[i - 1].m + 15 * l[i - 1].alt / (l[i - 1].alt - l[i].alt)); return c.sort((a, b) => Math.abs(a) - Math.abs(b))[0]; };
    const r = near(true), s = near(false); rs = { k, t: [r != null && "उदाउने " + hm(r), s != null && "अस्ताउने " + hm(s)].filter(Boolean).join(" · ") }; return rs.t;
  }
  let shown = ""; const put = (h, n) => { const c = $("#card"); if (n) c.dataset.graha = n; else delete c.dataset.graha; if (h !== shown) { shown = h; c.innerHTML = h; } };
  function card(o) {
    if (!o) { put(`<div class="m"><b>बीचको घेरामा कुनै ग्रह/तारा ल्याउनुहोस्</b><small>${gyro ? "फोन घुमाउनुहोस्" : "औँलाले तानेर घुमाउनुहोस्, दुई औँलाले ठुलो/सानो"} · तल ग्रह छानेर खोज्नुहोस्</small></div>`); return; }
    const isBody = o.kind === "body", col = isBody ? A.BODY[o.name][1] : "#fff";
    const k = Math.floor(o.sid / (360 / 27)), pada = Math.floor((o.sid % (360 / 27)) / (360 / 108)) + 1;
    const extra = o.name === "चन्द्र" ? ` · कला ${np(Math.round(o.phase * 100))}% ${o.waxing ? "शुक्ल" : "कृष्ण"}` : isBody && o.dist ? ` · ${np(o.dist.toFixed(2))} AU` : "";
    put(`<span class="dot" style="background:radial-gradient(circle at 35% 30%,#fff,${col} 45%,#111)"></span>
      <div class="m"><b>${o.name}</b> ${o.alt < 0 ? "<em>क्षितिजमुनि</em>" : ""}<small>${dirOf(o.az)} ${np(Math.round(o.az))}° · उचाइ ${np(o.alt.toFixed(1))}°${extra}</small>${isBody ? `<small>${riseSet(o)}</small><small class="more">ज्योतिष हेर्न यहाँ थिच्नुहोस् ›</small>` : ""}</div>
      <div class="deg">${A.RASHI[Math.floor(o.sid / 30)]} ${dms(o.sid % 30)}<small>${A.NAK[k]} (${np(pada)})</small></div>`, isBody && o.name);
  }

  // sensors
  let lastOri = 0;
  function onOri(e) {
    if (!gyro) return;
    let alpha = e.alpha;
    if (typeof e.webkitCompassHeading === "number") alpha = 360 - e.webkitCompassHeading;     // iOS: true compass heading
    else if (e.type === "deviceorientation" && e.absolute !== true && "ondeviceorientationabsolute" in window) return;   // wait for the absolute event
    if (alpha == null || e.beta == null) return;
    lastOri = performance.now();
    view.setCamera(A.basisFromDevice(alpha, e.beta, e.gamma, (screen.orientation && screen.orientation.angle) || window.orientation || 0), 0.22);
  }
  async function enableGyro() {
    try { if (typeof DeviceOrientationEvent !== "undefined" && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== "granted") throw 0; } } catch { hint("सेन्सर अनुमति भएन — औँलाले घुमाउनुहोस्"); return false; }
    window.addEventListener("deviceorientationabsolute", onOri); window.addEventListener("deviceorientation", onOri);
    gyro = true; $("#bGyro").classList.add("on"); lastOri = 0;
    setTimeout(() => { if (gyro && !lastOri) { gyro = false; $("#bGyro").classList.remove("on"); hint("यो उपकरणमा गाइरो/कम्पास भेटिएन — औँलाले घुमाउनुहोस्"); } else if (gyro) hint("कम्पास नमिले फोनलाई ∞ आकारमा २–३ पटक घुमाउनुहोस्"); }, 1500);
    return true;
  }
  function disableGyro() { gyro = false; $("#bGyro").classList.remove("on"); const p = view.pointing(); view.look(p.az, p.alt); }
  async function enableCam() {
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      const v = $("#cam"); v.srcObject = st; await v.play(); v.style.display = "block"; camOn = true; view.camOn = true; view.fov = 62; $("#bCam").classList.add("on");
    } catch { hint("क्यामेरा खुलेन (HTTPS वा localhost चाहिन्छ)"); }
  }
  function disableCam() { const v = $("#cam"); (v.srcObject?.getTracks() || []).forEach(t => t.stop()); v.srcObject = null; v.style.display = "none"; camOn = false; view.camOn = false; $("#bCam").classList.remove("on"); }
  let hintT = 0; function hint(t) { const h = $("#hint"); h.textContent = t; h.style.opacity = 1; clearTimeout(hintT); hintT = setTimeout(() => h.style.opacity = 0, 3200); }

  // loop
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!data) return;
    if (now - lastData > 1000) compute();
    if (glide) { const k = Math.min(1, (now - glide.t0) / 700), e = 1 - Math.pow(1 - k, 3); view.look(glide.y0 + glide.dy * e, glide.p0 + glide.dp * e); if (k >= 1) glide = null; }
    const c = view.centreObject(); view.selected = c || (picked && data.list.find(x => x.name === picked)); view.draw();
    card(c || (picked && data.list.find(x => x.name === picked)));
    const p = view.pointing(); $("#point").textContent = `${dirOf(p.az)} ${np(Math.round(p.az))}° · उचाइ ${np(Math.round(p.alt))}° · ${np(Math.round(view.fov))}° दृश्य`;
    const t = simMs(), d = P.nptDateParts(t), h = d.hh, bs = P.bsEstimate(t, 12);
    $("#clk").innerHTML = `${np((h % 12) || 12)}:${np(String(d.mm).padStart(2, "0"))} ${h < 4 ? "राति" : h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "बेलुका" : "राति"}<small>${np(bs.day)} ${bs.monthName}${offsetMin ? " · " + (offsetMin > 0 ? "+" : "−") + np(Math.abs(Math.round(offsetMin / 60 * 10) / 10)) + " घण्टा" : " · अहिले"}</small>`;
    $("#tNow").classList.toggle("off", !offsetMin);
  }
  function build() {
    root = document.createElement("div"); root.id = "skyAR"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "आकाश दृश्य");
    root.innerHTML = BODY; document.body.appendChild(root);
    root.addEventListener("click", e => { if (e.target.closest("[data-graha]")) { const n = e.target.closest("[data-graha]").dataset.graha; $("#back").click(); window.MeroSky2?.pick(n); window.MeroSky2?.menu("graha"); setTimeout(() => document.getElementById("grahaCard")?.scrollIntoView({ behavior: "smooth", block: "start" }), 250); } });
    view = A.createView($("#sky"), { accent: getComputedStyle(document.documentElement).getPropertyValue("--theme-accent").trim() || "#C40014", still: matchMedia("(prefers-reduced-motion: reduce)").matches, hour: m => { const h = P.nptDateParts(simMs() + m * 6e4).hh; return np(h % 12 || 12) + (h < 4 ? " राति" : h < 12 ? " बिहान" : h < 16 ? " दिउँसो" : h < 19 ? " साँझ" : " राति"); } });
    // touch: drag to look (when gyro off), pinch to zoom, tap to pick
    const pts = new Map(); let pinch0 = 0, fov0 = 70, moved = false, down = null;
    const cv = $("#sky");
    cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = false; down = [e.clientX, e.clientY]; glide = null; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); fov0 = view.fov; } });
    cv.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) view.fov = fov0 * pinch0 / d; moved = true; return; }
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) moved = true;
      if (!gyro) { const k = view.fov / cv.clientHeight; view.look(view.yaw - dx * k, view.pitch + dy * k); }
    });
    const up = e => {
      pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0;
      if (!moved && down) {   // tap → nearest object
        let best = null, bd = 40;
        for (const o of data.list) { if (o.kind === "star" && !o.name) continue; const p = view.project(o.az, o.alt); if (!p) continue; const d = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (d < bd) { bd = d; best = o; } }
        if (best && best.kind === "body") { picked = best.name; view.target = picked; chips(); }
        if (best && !gyro) glideTo(best.az, best.alt);
      }
      down = null;
    };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", e => { view.fov *= e.deltaY > 0 ? 1.08 : 0.93; e.preventDefault(); }, { passive: false });

    // controls
    $("#bGyro").onclick = () => gyro ? disableGyro() : enableGyro();
    $("#bCam").onclick = () => camOn ? disableCam() : enableCam();
    $("#back").onclick = () => history.state && history.state.skyAR ? history.back() : close();
    $("#tR").oninput = e => { offsetMin = +e.target.value; compute(); };
    $("#tNow").onclick = () => { offsetMin = 0; $("#tR").value = 0; compute(); };
    function begin(useSensors) {
      $("#start").style.display = "none"; gps(); compute();
      const up1 = data.list.filter(b => b.kind === "body" && b.alt > 5).sort((a, b) => (a.name === "चन्द्र" ? -1 : 0) - (b.name === "चन्द्र" ? -1 : 0) || b.alt - a.alt)[0];
      view.look(up1 ? up1.az : 180, up1 ? Math.min(60, up1.alt) : 30);
      if (useSensors) { enableGyro(); } else hint("औँलाले तानेर आकाश घुमाउनुहोस्");
    }
    $("#go").onclick = () => begin(true);
    $("#goDrag").onclick = () => begin(false);


  }
  function open() {
    if (!root) build();
    root.hidden = false; document.documentElement.style.overflow = "hidden";
    try { const f = JSON.parse(localStorage.getItem("kabijwe.location.fix") || "null"); if (f && isFinite(f.lat)) { lat = f.lat; lon = f.lon; if (!/GPS/.test(locSrc)) locSrc = "सुरक्षित स्थान"; } } catch {}
    $("#start").style.display = ""; view.resize(); showLoc();
    try { history.pushState({ skyAR: 1 }, ""); } catch {}
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function close() {
    if (!root || root.hidden) return;
    disableCam(); if (gyro) { gyro = false; $("#bGyro").classList.remove("on"); }
    window.removeEventListener("deviceorientationabsolute", onOri); window.removeEventListener("deviceorientation", onOri);
    cancelAnimationFrame(raf); raf = 0; root.hidden = true; document.documentElement.style.overflow = "";
  }
  window.addEventListener("popstate", () => close());
  window.MeroSkyARView = { open, close, get _view() { return view; }, begin: m => begin(m), setTime: m => { offsetMin = m; compute(); } };
})();
