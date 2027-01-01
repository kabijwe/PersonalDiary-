/* Mero Diary · हिमाल चिन्ने: which mountain stands where. From the phone's place and height the direction and rise of each peak are
   reckoned (curve of the earth and bending of light included); compass and camera when there are, a finger otherwise. No internet.
   Every position was compared with the peak list of Nepal's Department of Tourism (publication 323) and Wikipedia's list of mountains in
   Nepal; a sixth field "1" marks those only one of the two gives exactly. A nearer hill can hide a peak, which is said on the page. */
(function () {
  "use strict";
  const app = () => window.MeroApp, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), RAD = Math.PI / 180;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), num = v => np(Math.round(v).toLocaleString("en-IN"));
  const PEAKS = `सगरमाथा|Everest|27.9885|86.9250|8849
कञ्चनजङ्घा|Kanchenjunga|27.7013|88.1479|8586
ल्होत्से|Lhotse|27.9621|86.9329|8516
यालुङ काङ|Yalung Kang|27.7053|88.1367|8505
मकालु|Makalu|27.8911|87.0888|8485
चोयु|Cho Oyu|28.0970|86.6600|8188
धौलागिरि|Dhaulagiri|28.6977|83.4894|8167
मनास्लु|Manaslu|28.5524|84.5575|8163
अन्नपूर्ण प्रथम|Annapurna I|28.5958|83.8197|8091
ग्याचुङ काङ|Gyachung Kang|28.0981|86.7422|7952
अन्नपूर्ण दोस्रो|Annapurna II|28.5346|84.1221|7937
हिमालचुली|Himalchuli|28.4359|84.6378|7893
ङादी चुली|Ngadi Chuli|28.5063|84.5657|7871
नुप्त्से|Nuptse|27.9654|86.8897|7861
धौलागिरि दोस्रो|Dhaulagiri II|28.7633|83.3883|7751
धौलागिरि तेस्रो|Dhaulagiri III|28.7539|83.3794|7715|1
जन्नु|Jannu|27.6876|88.0498|7711
धौलागिरि चौथो|Dhaulagiri IV|28.7358|83.3147|7661
वराह शिखर|Varaha Shikhar|28.5778|83.8014|7647
धौलागिरि पाँचौँ|Dhaulagiri V|28.7339|83.3619|7618
अन्नपूर्ण तेस्रो|Annapurna III|28.5853|83.9900|7555
अन्नपूर्ण चौथो|Annapurna IV|28.5367|84.0850|7525|1
जोङसोङ|Jongsong|27.8814|88.1358|7462
गङ्गापूर्ण|Gangapurna|28.6052|83.9639|7455
गणेश हिमाल|Ganesh I|28.3912|85.1291|7422
चुरेन हिमाल|Churen Himal|28.7317|83.2100|7371
किरात चुली|Kirat Chuli|27.7869|88.1944|7362
चाम्लाङ|Chamlang|27.7770|86.9806|7319
पुथा हिउँचुली|Putha Hiunchuli|28.7482|83.1461|7246
लाङटाङ लिरुङ|Langtang Lirung|28.2568|85.5167|7234
अन्नपूर्ण दक्षिण|Annapurna South|28.5183|83.8063|7219
लाङटाङ री|Langtang Ri|28.3822|85.6864|7205|1
गुर्जा हिमाल|Gurja Himal|28.6744|83.2758|7193
बरुन्त्से|Baruntse|27.8720|86.9796|7162|1
पुमोरी|Pumori|28.0158|86.8275|7161
चामर (शृङ्गी हिमाल)|Chamar|28.5553|84.9453|7161
गौरीशङ्कर|Gaurishankar|27.9673|86.3345|7134
तिलिचो|Tilicho Peak|28.6826|83.8118|7134
अपि|Api|30.0056|80.9289|7132
गणेश दोस्रो|Ganesh II|28.3792|85.0567|7118
पाबिल (गणेश चौथो)|Pabil|28.3458|85.0800|7104
नीलगिरि|Nilgiri North|28.6889|83.7441|7061
थुलागी|Thulagi|28.5275|84.5203|7059
सलासुङ्गो (गणेश तेस्रो)|Salasungo|28.3353|85.1247|7043|1
रत्न चुली|Ratna Chuli|28.8644|84.3772|7035
सैपाल|Saipal|29.8890|81.4940|7031
माछापुच्छ्रे|Machhapuchhre|28.4981|83.9457|6993
लमजुङ हिमाल|Lamjung Himal|28.4897|84.1877|6983
काङ गुरु|Kang Guru|28.6575|84.3014|6981
ल्योन्पो गाङ|Loenpo Gang|28.1958|85.7994|6979
दोर्जे लाक्पा|Dorje Lakpa|28.1748|85.7794|6966
नुम्बुर|Numbur|27.7544|86.5731|6958
तेङ्गी रागी ताउ|Tengi Ragi Tau|27.8578|86.5542|6938
टुकुचे|Tukuche|28.7456|83.5578|6920
गुरकार्पो री|Gurkarpo Ri|28.2094|85.7750|6889
कान्जिरोबा|Kanjiroba|29.3757|82.6373|6883
चुम्बु|Chumbu|28.0139|86.7883|6859
जेठी बहुरानी|Jethi Bahurani|29.8817|81.0425|6850|1
नीलगिरि दक्षिण|Nilgiri South|28.6547|83.7322|6839|1
अमा दब्लम|Ama Dablam|27.8617|86.8605|6812
बोबाये|Bobaye|29.9592|81.0225|6808|1
कान्तेगा|Kangtega|27.7916|86.8172|6782
नाम्पा|Nampa|30.0042|80.9969|6729|1
लिङत्रेन|Lingtren|28.0275|86.8572|6713
चो पोलु|Cho Polu|27.9192|86.9819|6700
फुर्बी छ्याचु|Phurbi Chyachu|28.1306|85.8719|6637|1
कान्दे हिउँचुली|Kande Hiunchuli|29.4119|82.5589|6627
थामसेर्कु|Thamserku|27.7900|86.7860|6623
चुलु पूर्व|Chulu East|28.7358|84.0367|6584|1
होङ्दे|Hongde|28.8431|83.4992|6556|1
कार्योलुङ|Karyolung|27.7333|86.6119|6530
सिङ्गु चुली|Singu Chuli|28.5872|83.8850|6501|1
ताबुचे|Taboche|27.8975|86.7792|6495
मेरा पिक|Mera|27.7086|86.8706|6470
पात्रासी|Patrasi|29.4211|82.5925|6450|1
हिउँचुली|Hiunchuli|28.5102|83.8492|6441
चोलात्से|Cholatse|27.9200|86.7661|6440|1
लाङशिसा री|Langshisa Ri|28.2169|85.7136|6412
गान्चेन्पो|Ganchenpo|28.1689|85.6783|6378
कुसुम काङ्गुरु|Kusum Kangguru|27.7306|86.7908|6360
कोङ्दे री|Kongde Ri|27.7931|86.6431|6187|1
इम्जा त्से (आइल्यान्ड पिक)|Imja Tse|27.9206|86.9378|6165|1
उर्किनमाङ|Urkinmang|28.1692|85.7150|6143|1
चेकिगो|Chekigo|27.9064|86.4136|6121|1
पिसाङ पिक|Pisang Peak|28.6461|84.1883|6091
लोबुचे पूर्व|Lobuche East|27.9594|86.7900|6090
थापा पिक (धम्पुस)|Thapa Peak|28.7978|83.6053|6012
सिस्ने हिमाल|Sisne|28.8278|82.6186|5911|1
पाल्दोर|Paldor|28.2778|85.1842|5903|1
राम्दुङ|Ramdung|27.8186|86.4336|5900|1
नया काङ्गा|Naya Kanga|28.1683|85.5486|5863
खुम्बिला|Khumbila|27.8506|86.7000|5761|1
मर्दी हिमाल|Mardi Himal|28.4731|83.9308|5553|1
काब्रु|Kabru|27.6350|88.1183|7412|1
नाङ्पाइ गोसुम|Nangpai Gosum|28.0722|86.6144|7350|1
नेम्जुङ|Nemjung|28.7350|84.4167|7140|1
खुम्बुत्से|Khumbutse|28.0203|86.8731|6640|1
याकावा काङ|Yakawa Kang|28.8078|83.9425|6482|1
क्याजो री|Kyazo Ri|27.9091|86.6713|6151|1
पोकाल्दे|Pokalde|27.9250|86.8333|5806|1`.split("\n").map(l => { const [n, e, a, o, h, one] = l.split("|"); return { n, e, la: +a, lo: +o, h: +h, one: !!one }; });
  const DIR = [["उत्तर", "north"], ["उत्तर-पूर्व", "north-east"], ["पूर्व", "east"], ["दक्षिण-पूर्व", "south-east"], ["दक्षिण", "south"], ["दक्षिण-पश्चिम", "south-west"], ["पश्चिम", "west"], ["उत्तर-पश्चिम", "north-west"]], dir = az => T(...DIR[Math.round(az / 45) % 8]);
  /* direction (° from north), distance (km) and rise above the level line (°) */
  function sight(p, at) {
    const f1 = at.la * RAD, f2 = p.la * RAD, dl = (p.lo - at.lo) * RAD, h = Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2, km = 2 * 6371 * Math.asin(Math.sqrt(h));
    const az = (Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) / RAD + 360) % 360, m = km * 1000; return { ...p, km, az, up: Math.atan2(p.h - at.h - m * m * .87 / (2 * 6371000), Math.max(1, m)) / RAD };
  }
  const list = at => { const l = PEAKS.map(p => sight(p, at)).filter(p => p.km < (p.h < 6500 ? 60 : 170) && p.km > .3 && p.up > -.3); return (l.length > 140 ? l.sort((a, b) => b.up - a.up).slice(0, 140) : l).sort((a, b) => a.km - b.km); };
  /* All other named peaks above 5,000 m in Nepal, from OpenStreetMap; asked once with internet and kept on this phone for two months. */
  const KEY = "mero.himal.all", BUILT = PEAKS.length, far = (a, b) => Math.hypot((a.la - b.la) * 111, (a.lo - b.lo) * 98), deva = s => /[\u0900-\u097f]/.test(s || ""); let asked = 0;
  /* Anyone can write into that map, so a name we know from two lists that stands in another place there is a mistake and is left out (a
     "Dhaulagiri" between Saipal and Api), and so is any mountain above 7,000 m that the lists do not have */
  const bare = s => String(s || "").toLowerCase().replace(/\b(himal|peak|mount|mt\.?|main|summit|[ivx]+|\d+|north|south|east|west|chuli|ri)\b|हिमाल|शिखर|चुली|प्रथम|[०-९]+/g, " ").replace(/\s+/g, " ").trim();
  const wrong = (n, e, la, lo, h) => { if (h > 7000) return true; const a = bare(e), b = bare(n), same = PEAKS.slice(0, BUILT).filter(q => a && a === bare(q.e) || b && b === bare(q.n)); return !!same.length && !same.some(q => far({ la, lo }, q) < 15); };
  function join(rows) { PEAKS.length = BUILT; const names = new Set(PEAKS.map(p => p.e)); for (const [n, e, la, lo, h] of rows) { if (wrong(n, e, la, lo, h)) continue; const p = { n: n || e, e, la, lo, h, o: 1 }; if (PEAKS.some((q, i) => (i < BUILT ? far(p, q) < 1.2 && Math.abs(q.h - h) < 220 || q.e.toLowerCase() === e.toLowerCase() && far(p, q) < 9 : far(p, q) < .15))) continue; if (names.has(p.e)) p.e += " " + h; names.add(p.e); PEAKS.push(p); } }
  try { join(JSON.parse(localStorage.getItem(KEY))?.l || []); } catch {}
  async function more() {
    let k = null; try { k = JSON.parse(localStorage.getItem(KEY)); } catch {} if (k?.l?.length && Date.now() - k.t < 5184e6 || navigator.onLine === false || Date.now() - asked < 6e4) return false; asked = Date.now();
    const q = '[out:json][timeout:60];area["ISO3166-1"="NP"]["admin_level"="2"]->.n;node(area.n)["natural"="peak"]["name"]["ele"];out body;', c = new AbortController(), w = setTimeout(() => c.abort(), 70000); try { const r = await fetch("https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(q), { signal: c.signal }); if (!r.ok) return false; const l = ((await r.json()).elements || []).map(x => { const g = x.tags || {}, h = Math.round(parseFloat(String(g.ele).replace(/,/g, ""))), e = String(g["name:en"] || (deva(g.name) ? "" : g.name) || g.name || "").slice(0, 50), n = g["name:ne"] || (deva(g.name) ? g.name : ""); return [String(n).slice(0, 50), e, +(+x.lat).toFixed(4), +(+x.lon).toFixed(4), h]; }).filter(x => x[1] && x[4] >= 5000 && x[4] < 8850 && Number.isFinite(x[2] + x[3])).sort((a, b) => b[4] - a[4]); if (!l.length) return false; join(l); try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), l })); } catch {} return true; } catch { return false; } finally { clearTimeout(w); }
  }

  async function open() {
    const S = window.MeroSkyAR; let at = null, L = [], yaw = 0, pitch = 4, fov = 58, basis = null, gyro = false, cam = null, on = true, raf = 0, seen = 0, mid = null, glide = null;
    const d = document.createElement("dialog"); d.className = "hm"; d.setAttribute("data-no-i18n", ""); d.setAttribute("aria-label", T("हिमाल चिन्ने", "Name the mountains"));
    d.innerHTML = `<video playsinline muted></video><canvas aria-hidden="true"></canvas><div class="hm-top"><button type="button" data-x aria-label="${T("बन्द", "Close")}">×</button><p data-at></p><button type="button" data-all>${T("सूची", "List")}</button><button type="button" data-cam>${T("क्यामेरा", "Camera")}</button></div><div class="hm-foot"><div data-mid aria-live="polite"></div><div class="hm-chips"></div><small>${T("नजिकको डाँडाले हिमाल छेकेको हुन सक्छ। दिशा नमिले फोनलाई ८ आकारमा घुमाउनुहोस्।", "A nearer hill may hide a peak. If the direction is off, move the phone in a figure 8.")}</small></div>`;
    d.insertAdjacentHTML("beforeend", `<div class="hm-list" hidden><div class="hm-lh"><button type="button" data-lx aria-label="${T("फर्कनुहोस्", "Back")}">‹</button><b data-n></b></div><input type="search" placeholder="${T("हिमालको नाम खोज्नुहोस्…", "Search a mountain…")}" aria-label="${T("हिमालको नाम", "Mountain name")}"><div class="hm-rows"></div></div>`);
    document.body.append(d); d.showModal(); const cv = d.querySelector("canvas"), g = cv.getContext("2d"), v = d.querySelector("video"), $ = s => d.querySelector(s);
    const close = () => { on = false; cancelAnimationFrame(raf); cam?.getTracks().forEach(t => t.stop()); removeEventListener("deviceorientationabsolute", turn); removeEventListener("deviceorientation", turn); d.remove(); }; d.addEventListener("close", close); $("[data-x]").onclick = () => d.close();
    function place(p, was) {
      at = p; L = list(at); $("[data-at]").textContent = was ? T("पछिल्लो रेकर्डको ठाउँबाट", "From the last recorded place") : T(`उचाइ ${num(at.h)} मि.`, `Height ${num(at.h)} m`); const top = L.slice().sort((a, b) => b.up - a.up)[0]; if (top && !gyro) { yaw = top.az; pitch = Math.max(0, top.up); }
      $(".hm-chips").innerHTML = L.slice().sort((a, b) => b.up - a.up).slice(0, 8).map(p => `<button type="button" data-p="${esc(p.e)}">${esc(en() ? p.e : p.n)}</button>`).join(""); if (!L.length) $("[data-mid]").innerHTML = `<b>${T("यहाँबाट १७० कि.मि. भित्र ठुलो हिमाल छैन", "No high peak within 170 km of here")}</b>`;
    }
    // every mountain, nearest first; one that can be seen from here is turned to
    const box = $(".hm-list"), find = $(".hm-list input"), rows = () => { const q = find.value.trim().toLowerCase(), l = PEAKS.map(p => at ? sight(p, at) : p).filter(p => !q || p.n.includes(q) || p.e.toLowerCase().includes(q)); if (at) l.sort((a, b) => a.km - b.km); $("[data-n]").textContent = T(`${np(PEAKS.length)} हिमाल`, `${PEAKS.length} mountains`); const cut = l.length; l.length = Math.min(cut, 150);
      $(".hm-rows").innerHTML = l.map(p => { const seen = L.some(x => x.e === p.e); return `<button type="button" data-p="${esc(p.e)}"${seen ? "" : " data-far"}><span><b>${esc(en() ? p.e : p.n)}</b><small>${at ? T(`${dir(p.az)}, ${np(Math.round(p.km))} कि.मि.`, `${Math.round(p.km)} km ${dir(p.az)}`) + (seen ? "" : T(" · यहाँबाट देखिँदैन", " · not in view from here")) : ""}${p.o ? " · OpenStreetMap" : p.one ? T(" · ठाउँ एउटै स्रोतबाट", " · position from one source") : ""}</small></span><em>${num(p.h)} ${T("मि.", "m")}</em></button>`; }).join("") || `<p>${T("भेटिएन", "Not found")}</p>`; if (cut > 150) $(".hm-rows").insertAdjacentHTML("beforeend", `<p>${T(`अरू ${np(cut - 150)} छन्, नाम लेखेर खोज्नुहोस्`, `${cut - 150} more; type a name to find them`)}</p>`); if (PEAKS.length === BUILT) $(".hm-rows").insertAdjacentHTML("beforeend", `<p>${T("इन्टरनेट आएपछि नेपालका अरू हिमाल पनि थपिन्छन्।", "With internet, the other mountains of Nepal are added.")}</p>`); };
    more().then(y => { if (!y || !on) return; if (at) L = list(at); if (!box.hidden) rows(); tell(T(`${np(PEAKS.length)} हिमाल तयार`, `${PEAKS.length} mountains ready`)); });
    $("[data-all]").onclick = () => { box.hidden = false; find.value = ""; rows(); }; $("[data-lx]").onclick = () => { box.hidden = true; }; find.oninput = rows;
    $(".hm-rows").onclick = e => { const b = e.target.closest("[data-p]"); if (!b) return; const p = PEAKS.find(x => x.e === b.dataset.p); box.hidden = true; if (L.some(x => x.e === p.e)) turnTo(p.e); else tell(T(`${p.n} यहाँबाट देखिँदैन`, `${p.e} is not in view from here`)); };
    const turnTo = name => { const p = L.find(x => x.e === name); if (!p) return; if (gyro) { const k = ((p.az - look().az + 540) % 360) - 180; tell(Math.abs(k) < 4 ? T("ठिक अगाडि", "Straight ahead") : k > 0 ? T(`${np(Math.round(k))}° दायाँ घुम्नुहोस्`, `Turn ${Math.round(k)}° right`) : T(`${np(Math.round(-k))}° बायाँ घुम्नुहोस्`, `Turn ${Math.round(-k)}° left`)); } else if (!cam) glide = { a: yaw, b: 0, x: ((p.az - yaw + 540) % 360) - 180, y: 0, t: performance.now() }; else glide = { a: yaw, b: pitch, x: ((p.az - yaw + 540) % 360) - 180, y: Math.max(0, p.up) - pitch, t: performance.now() }; };
    $(".hm-chips").onclick = e => { const b = e.target.closest("[data-p]"); if (b) turnTo(b.dataset.p); };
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
        const t = en() ? p.e : p.n; g.font = `${p === mid ? 700 : 600} ${p === mid ? 18 : 15}px "Mukta","Noto Sans Devanagari",sans-serif`; const w = g.measureText(t).width + 18, x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, s[0])); let y = Math.max(low, s[1] - 46), k = 0; while (k++ < 9 && used.some(u => Math.abs(u[0] - x) < (u[2] + w) / 2 + 4 && Math.abs(u[1] - y) < 43)) y -= 44; if (y < low - 12) { if (p !== mid) continue; y = low; } used.push([x, y, w]);
        g.strokeStyle = cam ? "#fff" : "#1b2a35"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y + 13); g.lineTo(...s); g.stroke(); g.fillStyle = p === mid ? "#15803d" : "#fff"; g.beginPath(); g.roundRect(x - w / 2, y - 15, w, 28, 9); g.fill(); g.fillStyle = p === mid ? "#fff" : "#111"; g.textAlign = "center"; g.fillText(t, x, y + 5); const q2 = T(`${np(Math.round(p.km))} कि.मि.`, `${Math.round(p.km)} km`); g.font = '600 11px "Mukta","Noto Sans Devanagari",sans-serif'; g.lineWidth = 3; g.strokeStyle = "#fffc"; g.fillStyle = "#1b2a35"; g.strokeText(q2, x, y + 25); g.fillText(q2, x, y + 25);
      }
      const h = now < until ? `<b>${esc(note)}</b>` : mid ? `<b>${esc(en() ? mid.e : mid.n)} <span>${num(mid.h)} ${T("मि.", "m")}</span></b><p>${T(`${dir(mid.az)}, ${np(Math.round(mid.km))} कि.मि. टाढा`, `${Math.round(mid.km)} km to the ${dir(mid.az)}`)} · ${np(mid.la.toFixed(3))}°, ${np(mid.lo.toFixed(3))}°</p>` : `<b>${dir(here.az)}</b><p>${!shown.length && L.length ? esc(lost(here)) : gyro ? T("फोन बिस्तारै घुमाउनुहोस्", "Turn the phone slowly") : T("औँलाले दायाँ–बायाँ सार्नुहोस्", "Drag left or right")}</p>`, m = $("[data-mid]"); if (L.length && m.dataset.h !== h) { m.dataset.h = h; m.innerHTML = h; }
    }
    const last = window.MeroTools.last(), high = r => Number.isFinite(r.altitudeM) ? r.altitudeM : (app().state.locationHistory || []).filter(x => x.source === "gps" && Number.isFinite(x.altitudeM) && window.MeroRecords.km(x, r) < 4).pop()?.altitudeM ?? at?.h ?? 1300; if (last) place({ la: last.latitude, lo: last.longitude, h: high(last) }, true); else tell(T("ठाउँ खोज्दै…", "Finding your place…"));
    raf = requestAnimationFrame(frame); window.MeroTools.here().then(p => { if (on && p && !p.old) place({ la: p.latitude, lo: p.longitude, h: high(p) }); else if (on && !at) $("[data-at]").textContent = T("ठाउँ थाहा भएन। लोकेसन खोल्नुहोस्।", "Place not known. Turn location on."); });
  }
  window.MeroHimal = { more, open, sight, list, PEAKS, dir };
})();
