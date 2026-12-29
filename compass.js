/* Mero Diary · कम्पास: which way is north, with the eight Nepali directions, the sun and the nearest mountains on the rim.
   Works without internet. The phone's own magnetic sensor gives the direction; in Nepal magnetic and true north differ by less than a degree. */
(function () {
  "use strict";
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), RAD = Math.PI / 180;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const DIR = [["उत्तर", "North", ""], ["ईशान", "North-east", "उत्तर-पूर्व"], ["पूर्व", "East", ""], ["आग्नेय", "South-east", "दक्षिण-पूर्व"], ["दक्षिण", "South", ""], ["नैऋत्य", "South-west", "दक्षिण-पश्चिम"], ["पश्चिम", "West", ""], ["वायव्य", "North-west", "उत्तर-पश्चिम"]];
  const at8 = az => DIR[Math.round(az / 45) % 8], turnBy = (a, b) => ((a - b + 540) % 360) - 180;
  /* where the sun stands: { az from north, up above the level line }, good to about half a degree */
  function sun(t, la, lo) {
    const d = t / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, q = 280.459 + .98564736 * d, l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = (23.439 - 3.6e-7 * d) * RAD;
    const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), de = Math.asin(Math.sin(e) * Math.sin(l)), h = ((18.697374558 + 24.06570982441908 * d) * 15 + lo) * RAD - ra, f = la * RAD;
    return { az: (Math.atan2(-Math.sin(h) * Math.cos(de), Math.sin(de) * Math.cos(f) - Math.cos(de) * Math.cos(h) * Math.sin(f)) / RAD + 360) % 360, up: Math.asin(Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(h)) / RAD };
  }
  // lying flat the top edge of the phone points; held upright its back does
  function heading(b) { let f = b.f; if (Math.abs(f[2]) > .7) { const z = f[2] < 0 ? 1 : -1; f = [f[0] + b.u[0] * z, f[1] + b.u[1] * z]; } return (Math.atan2(f[0], f[1]) / RAD + 360) % 360; }

  const P = (az, r) => [150 + r * Math.sin(az * RAD), 150 - r * Math.cos(az * RAD)].map(v => v.toFixed(1)).join(" ");
  function dial() {
    let s = '<circle class="cp-rim" cx="150" cy="150" r="146"/><circle class="cp-in" cx="150" cy="150" r="96"/>';
    for (let a = 0; a < 360; a += 5) s += `<path class="${a % 45 ? a % 15 ? "s" : "m" : "l"}" d="M${P(a, 142)}L${P(a, a % 45 ? a % 15 ? 137 : 133 : 128)}"/>`;
    DIR.forEach((d, i) => { const a = i * 45; s += `<g transform="rotate(${a} 150 150)"><text class="${i % 2 ? "half" : i ? "main" : "main n"}" x="150" y="${i % 2 ? 44 : 46}">${T(d[0], ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][i])}</text></g>`; });
    return s + '<path class="cp-n" d="M150 62L163 150H137Z"/><path class="cp-s" d="M150 238L163 150H137Z"/><circle class="cp-hub" cx="150" cy="150" r="8"/><g data-marks></g>';
  }

  function open() {
    const S = window.MeroSkyAR, H = window.MeroHimal, d = document.createElement("dialog"); let basis = null, on = true, raf = 0, shown = null, drawn = "", at = null, hills = [], got = false, first = true, hold = null;
    d.className = "cp"; d.setAttribute("data-no-i18n", ""); d.setAttribute("aria-label", T("कम्पास", "Compass"));
    d.innerHTML = `<div class="cp-top"><button type="button" data-x aria-label="${T("बन्द", "Close")}">×</button><b>${T("कम्पास", "Compass")}</b><button type="button" data-h>${T("हिमाल चिन्ने", "Name peaks")}</button></div>
      <div class="cp-now"><p class="cp-deg" data-deg>–</p><p data-dir></p></div>
      <div class="cp-face"><i class="cp-mark" aria-hidden="true"></i><svg viewBox="0 0 300 300" role="img" aria-label="${T("कम्पासको घेरा", "Compass dial")}"><g data-dial>${dial()}</g></svg></div>
      <div class="cp-foot"><p data-say aria-live="polite"></p><div class="cp-list" data-list></div><button type="button" class="cp-hold" data-hold hidden></button><small>${T("फलाम, चुम्बक वा गाडी नजिक दिशा बिग्रन्छ। नमिले फोनलाई ८ आकारमा घुमाउनुहोस्।", "Iron, magnets or a vehicle nearby disturb it. If it is off, move the phone in a figure 8.")}</small></div>`;
    document.body.append(d); d.showModal(); const $ = s => d.querySelector(s), face = $("[data-dial]"), say = t => { if ($("[data-say]").textContent !== t) $("[data-say]").textContent = t; };
    const turn = e => { let a = e.alpha; if (typeof e.webkitCompassHeading === "number") a = 360 - e.webkitCompassHeading; else if (e.type === "deviceorientation" && e.absolute !== true) return; if (a == null || e.beta == null) return; const n = S.basisFromDevice(a, e.beta, e.gamma, screen.orientation?.angle || 0); got = true; if (!basis) basis = n; else for (const k of ["r", "u", "f"]) basis[k] = basis[k].map((x, i) => x + (n[k][i] - x) * .2); };
    addEventListener("deviceorientationabsolute", turn); addEventListener("deviceorientation", turn); try { DeviceOrientationEvent.requestPermission?.().catch(() => {}); } catch {}
    const wait = setTimeout(() => { if (on && !got) { say(T("यो फोनले दिशा दिएन। फोनमा कम्पास सेन्सर छ कि र ब्राउजरमा “motion sensors” खुला छ कि हेर्नुहोस्।", "This phone gave no direction. Check that it has a compass sensor and that motion sensors are allowed in the browser.")); } }, 2500);
    d.addEventListener("close", () => { on = false; cancelAnimationFrame(raf); clearTimeout(wait); removeEventListener("deviceorientationabsolute", turn); removeEventListener("deviceorientation", turn); d.remove(); });
    $("[data-x]").onclick = () => d.close(); $("[data-h]").onclick = () => { d.close(); H.open(); };
    $("[data-hold]").onclick = () => { hold = hold == null ? shown : null; button(); }; const button = () => { $("[data-hold]").textContent = hold == null ? T("यो दिशा समात्ने", "Hold this direction") : T(`${np(Math.round(hold) % 360)}° समातेको · छोड्ने`, `Holding ${Math.round(hold) % 360}° · release`); };
    function place(p) {
      at = p; hills = H.list(p).sort((a, b) => b.up - a.up).slice(0, 4).sort((a, b) => a.az - b.az); const s = sun(Date.now(), p.la, p.lo), day = s.up > -1;
      $("[data-marks]").innerHTML = hills.map(h => `<path class="cp-hill" d="M${P(h.az - 5, 80)}L${P(h.az, 94)}L${P(h.az + 5, 80)}Z"/>`).join("") + (day ? `<circle class="cp-sun" cx="${P(s.az, 82).split(" ")[0]}" cy="${P(s.az, 82).split(" ")[1]}" r="9"/>` : "");
      $("[data-list]").innerHTML = (day ? `<p><i class="sun"></i><b>${T("घाम", "Sun")}</b><span>${np(Math.round(s.az))}° ${T(...at8(s.az))}</span></p>` : "") + hills.map(h => `<p><i class="hill"></i><b>${esc(en() ? h.e : h.n)}</b><span>${np(Math.round(h.az))}° · ${np(Math.round(h.km))} ${T("कि.मि.", "km")}</span></p>`).join("");
    }
    function frame() {
      if (!on) return; raf = requestAnimationFrame(frame); if (!basis) return; const h = heading(basis); shown = h; if (first) { first = false; $("[data-hold]").hidden = false; button(); say(""); }
      const deg = Math.round(h) % 360, key = h.toFixed(1) + "|" + hold; if (key === drawn) return; drawn = key; face.setAttribute("transform", `rotate(${(-h).toFixed(1)} 150 150)`);
      const w = at8(h); $("[data-deg]").textContent = np(deg) + "°"; $("[data-dir]").textContent = en() ? w[1] : w[2] ? `${w[0]} (${w[2]})` : w[0];
      if (hold != null) { const k = Math.round(turnBy(hold, h)); d.classList.toggle("ok", Math.abs(k) < 4); say(Math.abs(k) < 4 ? T("ठिक दिशामा हुनुहुन्छ", "You are on the line") : k > 0 ? T(`${np(k)}° दायाँ घुम्नुहोस्`, `Turn ${k}° right`) : T(`${np(-k)}° बायाँ घुम्नुहोस्`, `Turn ${-k}° left`)); } else if (d.classList.contains("ok") || /°/.test($("[data-say]").textContent)) { d.classList.remove("ok"); say(""); }
    }
    raf = requestAnimationFrame(frame); const last = window.MeroTools?.last?.(), hm = r => Number.isFinite(r.altitudeM) ? r.altitudeM : 1300; if (last) place({ la: last.latitude, lo: last.longitude, h: hm(last) });
    window.MeroTools?.here?.(true).then(p => { if (on && p && !p.old) place({ la: p.latitude, lo: p.longitude, h: hm(p) }); });
  }
  window.MeroCompass = { open, sun, heading };
})();
