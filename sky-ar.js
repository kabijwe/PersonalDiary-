/* Mero Diary · आकाश दृश्य (3D) — point the phone at the sky and see the Sun, Moon, planets, bright stars,
   सप्तर्षि/मृग and the 12 rashis along the रविमार्ग (ecliptic), from your GPS location.
   Engine: MeroSolar (planets, precessed to date) + KabijwePanchang (Sun, Moon, ayanamsa). Topocentric Moon, refraction.
   Renderer: canvas; camera from DeviceOrientation (absolute compass) or touch-drag; optional rear-camera background. */
(function (root) {
  "use strict";
  const RAD = Math.PI / 180, DEG = 180 / Math.PI, norm = x => ((x % 360) + 360) % 360;
  const jdOf = ms => ms / 864e5 + 2440587.5;
  const RASHI = ["मेष","वृष","मिथुन","कर्कट","सिंह","कन्या","तुला","वृश्चिक","धनु","मकर","कुम्भ","मीन"];
  const NAK = ["अश्विनी","भरणी","कृत्तिका","रोहिणी","मृगशिरा","आर्द्रा","पुनर्वसु","पुष्य","आश्लेषा","मघा","पूर्वाफाल्गुनी","उत्तराफाल्गुनी","हस्त","चित्रा","स्वाती","विशाखा","अनुराधा","ज्येष्ठा","मूल","पूर्वाषाढा","उत्तराषाढा","श्रवण","धनिष्ठा","शतभिषा","पूर्वभाद्रपद","उत्तरभाद्रपद","रेवती"];
  // bright stars, J2000 RA/Dec (deg), visual magnitude, Nepali/Sanskrit name
  const STARS = {
    sirius: [101.287, -16.716, -1.46, "व्याध (सिरियस)"], canopus: [95.988, -52.696, -0.74, "अगस्त्य"], arcturus: [213.915, 19.182, -0.05, "स्वाती"],
    vega: [279.235, 38.784, 0.03, "अभिजित्"], capella: [79.172, 45.998, 0.08, "ब्रह्महृदय"], rigel: [78.634, -8.202, 0.13, "राजन्य (रिगेल)"],
    procyon: [114.825, 5.225, 0.34, "प्रश्वा"], betelgeuse: [88.793, 7.407, 0.42, "आर्द्रा"], altair: [297.696, 8.868, 0.76, "श्रवण"],
    aldebaran: [68.980, 16.509, 0.86, "रोहिणी"], antares: [247.352, -26.432, 0.96, "ज्येष्ठा"], spica: [201.298, -11.161, 0.97, "चित्रा"],
    pollux: [116.329, 28.026, 1.14, "पुनर्वसु"], fomalhaut: [344.413, -29.622, 1.16, ""], deneb: [310.358, 45.280, 1.25, ""],
    regulus: [152.093, 11.967, 1.35, "मघा"], castor: [113.650, 31.888, 1.58, ""], bellatrix: [81.283, 6.350, 1.64, ""],
    polaris: [37.954, 89.264, 1.98, "ध्रुव तारा"], alcyone: [56.871, 24.105, 2.87, "कृत्तिका"],
    alnitak: [85.190, -1.943, 1.77, ""], alnilam: [84.053, -1.202, 1.69, ""], mintaka: [83.002, -0.299, 2.23, ""], saiph: [86.939, -9.670, 2.09, ""],
    dubhe: [165.932, 61.751, 1.79, "क्रतु"], merak: [165.460, 56.383, 2.37, "पुलह"], phecda: [178.458, 53.695, 2.44, "पुलस्त्य"], megrez: [183.857, 57.033, 3.31, "अत्रि"],
    alioth: [193.507, 55.960, 1.77, "अङ्गिरा"], mizar: [200.981, 54.925, 2.27, "वसिष्ठ"], alkaid: [206.885, 49.313, 1.86, "मरीचि"]
  };
  const FIGURES = [
    { name: "सप्तर्षि", lines: [["dubhe", "merak"], ["merak", "phecda"], ["phecda", "megrez"], ["megrez", "dubhe"], ["megrez", "alioth"], ["alioth", "mizar"], ["mizar", "alkaid"]] },
    { name: "मृग (ओरायन)", lines: [["betelgeuse", "bellatrix"], ["betelgeuse", "alnitak"], ["bellatrix", "mintaka"], ["alnitak", "alnilam"], ["alnilam", "mintaka"], ["alnitak", "saiph"], ["mintaka", "rigel"]] }
  ];
  const BODY = {   // key, colour, base pixel radius
    "सूर्य": ["su", "#ffc107", 13], "चन्द्र": ["mo", "#e3e7ec", 12], "बुध": ["me", "#b3aea8", 4.5], "शुक्र": ["ve", "#fff1cc", 7], "मङ्गल": ["ma", "#ef5a3a", 6],
    "बृहस्पति": ["ju", "#e0b27c", 9], "शनि": ["sa", "#ead08a", 8], "अरुण": ["ur", "#80deea", 5], "वरुण": ["ne", "#7986f0", 5], "प्लुटो": ["pl", "#c4a88f", 3.5]
  };

  /* ---------- astronomy ---------- */
  function eclToEq(lon, lat, T) {
    const e = (23.4392911 - 0.0130042 * T) * RAD, l = lon * RAD, b = lat * RAD;
    const x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l), z = Math.sin(b);
    const ye = y * Math.cos(e) - z * Math.sin(e), ze = y * Math.sin(e) + z * Math.cos(e);
    return { ra: norm(Math.atan2(ye, x) * DEG), dec: Math.asin(ze) * DEG };
  }
  function eqToEcl(ra, dec, T) {
    const e = (23.4392911 - 0.0130042 * T) * RAD, a = ra * RAD, d = dec * RAD;
    const x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d);
    const ye = y * Math.cos(e) + z * Math.sin(e), ze = -y * Math.sin(e) + z * Math.cos(e);
    return { lon: norm(Math.atan2(ye, x) * DEG), lat: Math.asin(ze) * DEG };
  }
  function altAz(ra, dec, lst, lat) {
    const H = (lst - ra) * RAD, f = lat * RAD, d = dec * RAD;
    const alt = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H));
    const az = Math.atan2(-Math.sin(H) * Math.cos(d), Math.cos(f) * Math.sin(d) - Math.sin(f) * Math.cos(d) * Math.cos(H));
    return { alt: alt * DEG, az: norm(az * DEG) };
  }
  const refract = h => h < -1.5 ? h : h + 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD) / 60;   // Bennett, degrees
  // Moon ecliptic lon/lat/distance (Schlyter series, a few arc-minutes)
  function moonEcl(ms) {
    const d = jdOf(ms) - 2451543.5, s = x => Math.sin(x * RAD), c = x => Math.cos(x * RAD);
    const N = 125.1228 - 0.0529538083 * d, i = 5.1454, w = 318.0634 + 0.1643573223 * d, a = 60.2666, e = 0.0549, M = norm(115.3654 + 13.0649929509 * d);
    const Ms = norm(356.0470 + 0.9856002585 * d), Ls = norm(282.9404 + 4.70935e-5 * d + Ms);
    let E = M + e * DEG * s(M) * (1 + e * c(M));
    for (let k = 0; k < 5; k++) E = E - (E - e * DEG * s(E) - M) / (1 - e * c(E));
    const xv = a * (c(E) - e), yv = a * Math.sqrt(1 - e * e) * s(E), v = Math.atan2(yv, xv) * DEG; let r = Math.hypot(xv, yv);
    const xh = r * (c(N) * c(v + w) - s(N) * s(v + w) * c(i)), yh = r * (s(N) * c(v + w) + c(N) * s(v + w) * c(i)), zh = r * s(v + w) * s(i);
    let lon = norm(Math.atan2(yh, xh) * DEG), lat = Math.atan2(zh, Math.hypot(xh, yh)) * DEG;
    const Lm = norm(N + w + M), D = norm(Lm - Ls), F = norm(Lm - N);
    lon += -1.274 * s(M - 2 * D) + 0.658 * s(2 * D) - 0.186 * s(Ms) - 0.059 * s(2 * M - 2 * D) - 0.057 * s(M - 2 * D + Ms) + 0.053 * s(M + 2 * D) + 0.046 * s(2 * D - Ms) + 0.041 * s(M - Ms) - 0.035 * s(D) - 0.031 * s(M + Ms) - 0.015 * s(2 * F - 2 * D) + 0.011 * s(M - 4 * D);
    lat += -0.173 * s(F - 2 * D) - 0.055 * s(M - F - 2 * D) - 0.046 * s(M + F - 2 * D) + 0.033 * s(F + 2 * D) + 0.017 * s(2 * M + F);
    r += -0.58 * c(M - 2 * D) - 0.46 * c(2 * D);
    return { lon: norm(lon), lat, rEarth: r };
  }

  /* Everything visible from (lat, lon) at ms: alt/az (topocentric, refracted), sidereal rashi longitude, etc. */
  function sky(ms, lat, lon, S, P) {
    const jd = jdOf(ms), T = (jd - 2451545) / 36525, ay = P._internals.lahiriAyanamsa(jd + 69 / 86400);
    const lst = norm(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T + lon);
    const ss = S.solarSystem(ms), E = ss["पृथ्वी"], out = [];
    const put = (name, eLon, eLat, extra) => {
      const eq = eclToEq(eLon, eLat, T), h = altAz(eq.ra, eq.dec, lst, lat);
      out.push(Object.assign({ name, kind: "body", eLon, eLat, sid: norm(eLon - ay), ra: eq.ra, dec: eq.dec, alt: refract(h.alt), az: h.az }, extra));
    };
    const sun = P.planetaryPositions(ms).find(p => p.name === "सूर्य");
    const sunLon = norm(sun.longitude + ay);
    put("सूर्य", sunLon, 0, { dist: E.r });
    const m = moonEcl(ms); put("चन्द्र", m.lon, m.lat, { dist: m.rEarth * 6378.14 / 1.496e8 });
    const mo = out[1], par = Math.asin(1 / m.rEarth) * DEG;           // topocentric parallax (~1°)
    mo.alt = refract(altAz(mo.ra, mo.dec, lst, lat).alt - par * Math.cos(altAz(mo.ra, mo.dec, lst, lat).alt * RAD));
    mo.phase = (1 - Math.cos(((m.lon - sunLon + 360) % 360) * RAD)) / 2;   // illuminated fraction
    mo.waxing = ((m.lon - sunLon + 360) % 360) < 180;
    for (const n of ["बुध", "शुक्र", "मङ्गल", "बृहस्पति", "शनि", "अरुण", "वरुण", "प्लुटो"]) {
      const p = ss[n], dx = p.x - E.x, dy = p.y - E.y, dz = p.z - E.z;
      put(n, norm(Math.atan2(dy, dx) * DEG), Math.atan2(dz, Math.hypot(dx, dy)) * DEG, { dist: Math.hypot(dx, dy, dz) });
    }
    // the whole catalogue (sky-stars.js): stars to magnitude 5, constellation lines, the Milky Way
    let deep = null; const G = root.MeroStars && root.MeroStars.get();
    if (G) {
      const pr = 5029.0966 / 3600 * T, h2 = (ra, dec) => { const ec = eqToEcl(ra, dec, 0), eq = eclToEq(ec.lon + pr, ec.lat, T), h = altAz(eq.ra, eq.dec, lst, lat); return v3(h.az, refract(h.alt)); };
      deep = { stars: G.stars.filter(s => s[2] > 1.6).map(s => [h2(s[0], s[1]), s[2], root.MeroStars.colour(s[3])]), lines: G.lines.map(c => ({ id: c.id, l: c.lines.map(l => l.map(p => h2(p[0], p[1]))) })), milky: G.milky.map(m => [h2(m[0], m[1]), m[2]]) };
    }
    const prec = 5029.0966 / 3600 * T;   // J2000 star → of date (via ecliptic longitude)
    for (const [id, [ra0, dec0, mag, nm]] of Object.entries(STARS)) {
      const ec = eqToEcl(ra0, dec0, 0), eq = eclToEq(ec.lon + prec, ec.lat, T), h = altAz(eq.ra, eq.dec, lst, lat);
      out.push({ name: nm, id, kind: "star", mag, alt: refract(h.alt), az: h.az, sid: norm(ec.lon + prec - ay) });
    }
    // ecliptic (रविमार्ग) every 3° of sidereal longitude
    const ecl = [];
    for (let s = 0; s <= 360; s += 3) { const eq = eclToEq(norm(s + ay), 0, T), h = altAz(eq.ra, eq.dec, lst, lat); ecl.push({ s, alt: refract(h.alt), az: h.az }); }
    return { list: out, ecl, lst, ay, deep, lat };
  }

  /* ---------- camera / projection ---------- */
  const v3 = (az, alt) => { const a = az * RAD, h = alt * RAD; return [Math.cos(h) * Math.sin(a), Math.cos(h) * Math.cos(a), Math.sin(h)]; };   // ENU
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function basisFromYawPitch(yaw, pitch, roll = 0) {
    const f = v3(yaw, pitch); let r = unit(cross(f, [0, 0, 1])); if (!isFinite(r[0]) || Math.hypot(...cross(f, [0, 0, 1])) < 1e-6) r = [Math.cos(yaw * RAD), -Math.sin(yaw * RAD), 0];
    let u = cross(r, f);
    if (roll) { const c = Math.cos(roll * RAD), s = Math.sin(roll * RAD); const r2 = r.map((x, i) => x * c + u[i] * s), u2 = u.map((x, i) => u[i] * c - r[i] * s); r = r2; u = u2; }
    return { r, u, f };
  }
  // W3C DeviceOrientation (alpha=compass, beta, gamma) → camera basis (rear camera looks along −z of the device)
  function basisFromDevice(alpha, beta, gamma, screenAngle) {
    const a = alpha * RAD, b = beta * RAD, g = gamma * RAD, cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g);
    const R = [[cA * cG - sA * sB * sG, -cB * sA, cG * sA * sB + cA * sG], [cG * sA + cA * sB * sG, cA * cB, sA * sG - cA * cG * sB], [-cB * sG, sB, cB * cG]];
    let r = [R[0][0], R[1][0], R[2][0]], u = [R[0][1], R[1][1], R[2][1]]; const f = [-R[0][2], -R[1][2], -R[2][2]];
    if (screenAngle) { const c = Math.cos(screenAngle * RAD), s = Math.sin(screenAngle * RAD); const r2 = r.map((x, i) => x * c - u[i] * s), u2 = u.map((x, i) => u[i] * c + r[i] * s); r = r2; u = u2; }
    return { r, u, f };
  }
  function blend(A, B, k) {   // smooth sensor jitter, keep orthonormal
    const f = unit(A.f.map((x, i) => x + (B.f[i] - x) * k)), u0 = A.u.map((x, i) => x + (B.u[i] - x) * k);
    const r = unit(cross(f, u0)), u = cross(r, f); return { r, u, f };
  }

  /* ---------- renderer ---------- */
  function createView(canvas, opts) {
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, DPR = 1, fov = 70, cam = basisFromYawPitch(180, 30), target = null, data = null, sel = null, camOn = false;
    const st = { yaw: 180, pitch: 30 };
    function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * DPR; canvas.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    resize(); window.addEventListener("resize", resize);
    const focal = () => (H / 2) / Math.tan(fov / 2 * RAD);
    function project(az, alt) {
      const v = v3(az, alt), z = dot(v, cam.f); if (z <= 0.02) return null;
      const F = focal(); return { x: W / 2 + F * dot(v, cam.r) / z, y: H / 2 - F * dot(v, cam.u) / z, z };
    }
    function proj3(v) { const z = dot(v, cam.f); if (z <= .05) return null; const F = focal(); return { x: W / 2 + F * dot(v, cam.r) / z, y: H / 2 - F * dot(v, cam.u) / z, z }; }
    // soft dot, drawn once and stamped: the Milky Way
    const puff = document.createElement("canvas"); puff.width = puff.height = 64; { const x = puff.getContext("2d"), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, "rgba(205,216,255,1)"); q.addColorStop(1, "rgba(205,216,255,0)"); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }
    // today's road of a body across the sky: where it is each quarter hour, with rising, highest and setting
    function road(b) { const o = []; for (let m = -720; m <= 720; m += 15) { const h = altAz(b.ra, b.dec, data.lst + m / 1440 * 360.9856, data.lat); o.push({ m, alt: refract(h.alt), az: h.az }); } return o; }
    function rayAlt(x, y) { const F = focal(), a = (x - W / 2) / F, b = -(y - H / 2) / F; return cam.f[2] + a * cam.r[2] + b * cam.u[2]; }   // sign of altitude

    function skyColour(sunAlt) {
      if (camOn) return null;
      if (sunAlt > 6) return ["#2f6fb8", "#7fb2e5"]; if (sunAlt > -6) return ["#1c2f5e", "#c46a4a"]; if (sunAlt > -12) return ["#0b1330", "#273b6e"];
      return ["#03040a", "#0a1024"];
    }
    function line(points, style, width, dash) {
      ctx.save(); ctx.strokeStyle = style; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.beginPath(); let pen = false;
      for (const p of points) { if (!p) { pen = false; continue; } pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); pen = true; }
      ctx.stroke(); ctx.restore();
    }
    function text(t, x, y, font, col, align = "center") {
      ctx.font = font; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y);
    }
    function drawBody(b, p, k) {
      const [key, col, r0] = BODY[b.name], r = r0 * Math.max(.8, Math.min(2.2, 70 / fov)) * (b.alt < 0 ? .85 : 1);
      ctx.save(); ctx.globalAlpha = b.alt < 0 ? .45 : 1;
      if (key === "su") {
        let g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2); g.addColorStop(0, "rgba(255,214,79,.75)"); g.addColorStop(.4, "rgba(255,152,0,.2)"); g.addColorStop(1, "rgba(255,111,0,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, 7); ctx.fill();
        g = ctx.createRadialGradient(p.x - r * .2, p.y - r * .2, 0, p.x, p.y, r); g.addColorStop(0, "#fffbe6"); g.addColorStop(.5, "#ffd54f"); g.addColorStop(1, "#ff8f00");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      } else if (key === "mo") {
        // phase: lit limb toward the Sun on screen
        const sun = data.list[0], sp = project(sun.az, sun.alt) || (() => { const v = v3(sun.az, sun.alt); return { x: p.x + dot(v, cam.r) * 1000, y: p.y - dot(v, cam.u) * 1000 }; })();
        const ang = Math.atan2(sp.y - p.y, sp.x - p.x);
        const glow = ctx.createRadialGradient(p.x, p.y, r * .6, p.x, p.y, r * 2.4); glow.addColorStop(0, `rgba(230,236,245,${.25 * b.phase + .05})`); glow.addColorStop(1, "rgba(230,236,245,0)");
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, 7); ctx.fill();
        ctx.translate(p.x, p.y); ctx.rotate(ang);
        ctx.fillStyle = "#2a2e35"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
        const g = ctx.createRadialGradient(r * .3, -r * .2, 0, 0, 0, r); g.addColorStop(0, "#ffffff"); g.addColorStop(.6, "#dfe3e8"); g.addColorStop(1, "#9ba1a8");
        ctx.fillStyle = g; ctx.beginPath();
        const kx = Math.cos(b.phase * Math.PI) * r;   // terminator ellipse half-width (+: crescent, −: gibbous)
        ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false); ctx.ellipse(0, 0, Math.abs(kx), r, 0, Math.PI / 2, -Math.PI / 2, kx > 0);
        ctx.fill();
        ctx.fillStyle = "rgba(120,126,134,.35)"; [[-.3, -.35, .18], [.25, .3, .14], [.05, -.05, .1]].forEach(([x, y, s]) => { ctx.beginPath(); ctx.arc(x * r, y * r, s * r, 0, 7); ctx.fill(); });
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      } else {
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.6); glow.addColorStop(0, col + "99"); glow.addColorStop(1, col + "00");
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 7); ctx.fill();
        const g = ctx.createRadialGradient(p.x - r * .35, p.y - r * .35, 0, p.x, p.y, r); g.addColorStop(0, "#ffffff"); g.addColorStop(.35, col); g.addColorStop(1, "#1a1a1a");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
        if (key === "sa") { ctx.strokeStyle = "#ead08a"; ctx.lineWidth = Math.max(1.2, r * .28); ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 2, r * .6, -.35, 0, 7); ctx.stroke(); }
        if (key === "ju") { ctx.strokeStyle = "rgba(150,95,50,.7)"; ctx.lineWidth = r * .18; [-.35, .25].forEach(o => { ctx.beginPath(); ctx.moveTo(p.x - r * .9, p.y + o * r); ctx.lineTo(p.x + r * .9, p.y + o * r); ctx.stroke(); }); }
      }
      ctx.restore();
      text(b.name, p.x, p.y + r + 13, "600 13px 'Noto Sans Devanagari',sans-serif", b.alt < 0 ? "rgba(255,255,255,.55)" : "#fff");
      if (k) { ctx.save(); ctx.strokeStyle = opts.accent || "#2e7d32"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(p.x, p.y, r + 9, 0, 7); ctx.stroke(); ctx.restore(); }
    }

    function draw() {
      if (!data) return;
      ctx.clearRect(0, 0, W, H);
      const sun = data.list[0], col = skyColour(sun.alt);
      if (col) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      const night = camOn || sun.alt < -6;
      // alt/az grid
      for (let az = 0; az < 360; az += 30) line(Array.from({ length: 31 }, (_, i) => project(az, -60 + i * 5)), "rgba(150,180,255,.10)", 1);
      for (const alt of [30, 60]) line(Array.from({ length: 73 }, (_, i) => project(i * 5, alt)), "rgba(150,180,255,.10)", 1);
      // Milky Way, faint stars and all constellation lines
      if (data.deep && night) {
        const cell = focal() * .052 * 3.2; ctx.globalCompositeOperation = "lighter";
        if (!camOn && sun.alt < -10) for (const [v, l] of data.deep.milky) { const p = proj3(v); if (!p || p.x < -cell || p.x > W + cell || p.y < -cell || p.y > H + cell) continue; ctx.globalAlpha = .022 + l * .013; ctx.drawImage(puff, p.x - cell / 2, p.y - cell / 2, cell, cell); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.lineWidth = 1; ctx.strokeStyle = "rgba(140,175,255,.28)"; ctx.beginPath();
        for (const c of data.deep.lines) for (const l of c.l) { let pen = false; for (const v of l) { const p = proj3(v); if (!p) { pen = false; continue; } pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); pen = true; } } ctx.stroke();
        const tw = performance.now() / 900; data.deep.stars.forEach(([v, mag, col], i) => { const p = proj3(v); if (!p || p.x < 0 || p.x > W || p.y < 0 || p.y > H) return; const r = Math.max(.75, 3 - mag * .45) * Math.min(1.5, Math.sqrt(70 / fov)); ctx.globalAlpha = Math.min(1, 1.25 - mag * .16) * (v[2] < 0 ? .4 : opts.still ? 1 : .86 + .14 * Math.sin(tw * (1 + i % 5 * .3) + i)); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
      }
      // stars + figures
      const P = {}; for (const s of data.list) if (s.kind === "star") P[s.id] = s;
      for (const f of FIGURES) for (const [a, b] of f.lines) { const pa = project(P[a].az, P[a].alt), pb = project(P[b].az, P[b].alt); if (pa && pb) line([pa, pb], night ? "rgba(140,190,255,.45)" : "rgba(255,255,255,.25)", 1.2); }
      for (const f of FIGURES) { const ids = [...new Set(f.lines.flat())], pts = ids.map(i => project(P[i].az, P[i].alt)).filter(Boolean); if (pts.length === ids.length) { const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length; text(f.name, cx, cy - 18, "600 12px 'Noto Sans Devanagari',sans-serif", "rgba(170,205,255,.85)"); } }
      for (const s of data.list) {
        if (s.kind !== "star") continue; const p = project(s.az, s.alt); if (!p) continue;
        const r = Math.max(.8, 3.2 - s.mag * .75), a = (s.alt < 0 ? .35 : 1) * (night ? 1 : .5);
        ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
        if (s.mag < 1.5 && s.name) text(s.name, p.x + r + 5, p.y, "11px 'Noto Sans Devanagari',sans-serif", `rgba(220,230,255,${a * .8})`, "left");
      }
      // रविमार्ग + rashi names
      line(data.ecl.map(e => project(e.az, e.alt)), "rgba(255,200,90,.65)", 1.6, [6, 5]);
      for (let i = 0; i < 12; i++) {
        const e0 = data.ecl[i * 10], em = data.ecl[i * 10 + 5], p0 = project(e0.az, e0.alt), pm = project(em.az, em.alt);
        if (p0) { ctx.fillStyle = "rgba(255,200,90,.9)"; ctx.beginPath(); ctx.arc(p0.x, p0.y, 3, 0, 7); ctx.fill(); }
        if (pm) text(RASHI[i], pm.x, pm.y - 14, "700 14px 'Noto Sans Devanagari',sans-serif", em.alt < 0 ? "rgba(255,215,140,.5)" : "#ffd98c");
      }
      // ground (the horizon is a straight line on screen; fill the half-plane below it)
      const cs = [[0, 0], [W, 0], [W, H], [0, H]], poly = [];
      for (let i = 0; i < 4; i++) {
        const a = cs[i], b = cs[(i + 1) % 4], va = rayAlt(...a), vb = rayAlt(...b);
        if (va < 0) poly.push(a);
        if ((va < 0) !== (vb < 0)) { const t = va / (va - vb); poly.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      }
      if (poly.length > 2) {
        ctx.fillStyle = camOn ? "rgba(20,30,20,.28)" : "rgba(18,26,16,.82)"; ctx.beginPath(); poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
      }
      line(Array.from({ length: 145 }, (_, i) => project(i * 2.5, 0)), "rgba(140,220,140,.85)", 1.8);
      ["उत्तर", "उ.पू.", "पूर्व", "द.पू.", "दक्षिण", "द.प.", "पश्चिम", "उ.प."].forEach((t, i) => { const p = project(i * 45, 0); if (p) text(t, p.x, p.y + 16, i % 2 ? "600 12px 'Noto Sans Devanagari',sans-serif" : "800 16px 'Noto Sans Devanagari',sans-serif", i === 0 ? "#ff6b6b" : "#bff2bf"); });
      const way = data.list.find(b => b.kind === "body" && b.name === (target || (sel && sel.name)));
      if (way) {
        const l = road(way), c = BODY[way.name][1], up = l.map(q => q.alt > 0 ? project(q.az, q.alt) : null); line(up, c + "cc", 2, [2, 6]); let last = null;
        for (const q of l) if (q.m && q.m % 60 === 0 && q.alt > 0) { const p = project(q.az, q.alt); if (!p) continue; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 7); ctx.fill(); if (q.m % 120 === 0 && opts.hour && (!last || Math.hypot(p.x - last.x, p.y - last.y) > 46)) { text(opts.hour(q.m), p.x, p.y - 13, "600 11px 'Noto Sans Devanagari',sans-serif", "rgba(255,255,255,.85)"); last = p; } }
      }
      // bodies (far → near so the Moon/Sun sit on top)
      const bodies = data.list.filter(b => b.kind === "body").sort((a, b) => b.dist - a.dist);
      for (const b of bodies) { const p = project(b.az, b.alt); if (p) drawBody(b, p, sel && sel.name === b.name); }
      // off-screen guide arrow to the chosen target
      if (target) {
        const b = data.list.find(x => x.name === target), p = b && project(b.az, b.alt);
        if (b && (!p || p.x < 10 || p.x > W - 10 || p.y < 10 || p.y > H - 10)) {
          const v = v3(b.az, b.alt), dx = dot(v, cam.r), dy = -dot(v, cam.u), ang = Math.atan2(dy, dx), R = Math.min(W, H) * .36;
          const x = W / 2 + Math.cos(ang) * R, y = H / 2 + Math.sin(ang) * R;
          ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = opts.accent || "#2e7d32"; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-8, -14); ctx.lineTo(-2, 0); ctx.lineTo(-8, 14); ctx.closePath(); ctx.fill(); ctx.restore();
          text(target, x - Math.cos(ang) * 30, y - Math.sin(ang) * 30, "700 13px 'Noto Sans Devanagari',sans-serif", "#fff");
        }
      }
      // centre reticle
      ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(W / 2, H / 2, 16, 0, 7); ctx.stroke();
      [[0, -24, 0, -19], [0, 19, 0, 24], [-24, 0, -19, 0], [19, 0, 24, 0]].forEach(([a, b, c, d]) => { ctx.beginPath(); ctx.moveTo(W / 2 + a, H / 2 + b); ctx.lineTo(W / 2 + c, H / 2 + d); ctx.stroke(); });
    }
    function centreObject() {   // whatever sits in the reticle (bodies first, then named stars)
      if (!data) return null; let best = null, bd = 1e9;
      for (const b of data.list) {
        if (b.kind === "star" && !b.name) continue; const p = project(b.az, b.alt); if (!p) continue;
        const d = Math.hypot(p.x - W / 2, p.y - H / 2) - (b.kind === "body" ? 14 : 0); if (d < 46 && d < bd) { bd = d; best = b; }
      }
      return best;
    }
    const pointing = () => { const f = cam.f; return { az: norm(Math.atan2(f[0], f[1]) * DEG), alt: Math.asin(Math.max(-1, Math.min(1, f[2]))) * DEG }; };
    return {
      setData(d) { data = d; }, draw, road, centreObject, pointing, project,
      setCamera(c, smooth) { cam = smooth ? blend(cam, c, smooth) : c; },
      look(yaw, pitch) { st.yaw = norm(yaw); st.pitch = Math.max(-89, Math.min(89, pitch)); cam = basisFromYawPitch(st.yaw, st.pitch); },
      get yaw() { return st.yaw; }, get pitch() { return st.pitch; },
      get fov() { return fov; }, set fov(v) { fov = Math.max(12, Math.min(110, v)); },
      set target(t) { target = t; }, get target() { return target; },
      set selected(s) { sel = s; }, set camOn(v) { camOn = v; }, resize
    };
  }

  root.MeroSkyAR = { sky, createView, basisFromDevice, basisFromYawPitch, RASHI, NAK, BODY, _t: { eclToEq, altAz, moonEcl, refract } };
  if (typeof module !== "undefined") module.exports = root.MeroSkyAR;
})(typeof window !== "undefined" ? window : globalThis);
