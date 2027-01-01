/* Mero Diary · सास: one minute (or three, or five) of guided breathing, chosen by how one feels or wants to feel.
   Rests on: Balban et al. 2023 (long out-breaths, box breathing), Zaccaro et al. 2018 (slow breathing), Sharma et al. 2014 (fast and slow
   pranayama). Seconds are kept easy; no long holds. The brisk one says first who must leave it. Finished turns: state.breath = [{ t, k, m }]. */
(() => {
  "use strict";
  const app = () => window.MeroApp, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const IN = ["नाकबाट सास लिनुहोस्", "Breathe in by the nose"], OUT = ["बिस्तारै छोड्नुहोस्", "Breathe out slowly"], HOLD = ["रोक्नुहोस्", "Hold"];
  // p = one round: [words, seconds, size of the circle at its end]
  const WAYS = {
    calm: { n: ["चिन्ता घटाउने", "Ease worry"], w: ["दुई पटक लिने, लामो छोड्ने", "Two in, one long out"], c: "#5b9bd5", p: [[IN, 3, 1.35], [["अझै अलिकति लिनुहोस्", "A little more in"], 1, 1.6], [["मुखबाट बिस्तारै छोड्नुहोस्", "Out slowly by the mouth"], 6, .7]],
      how: [["सजिलो गरी बस्नुहोस्, काँध खुकुलो छोड्नुहोस्।", "Sit easily and let the shoulders drop."], ["नाकबाट लिनुहोस्, अन्त्यमा अलिकति थप्नुहोस्।", "Breathe in by the nose, then add a little more."], ["मुखबाट लामो गरी सबै छोड्नुहोस्।", "Let it all out by the mouth, long and slow."]],
      after: [["मनमा घुमिरहेको एउटा कुरा डायरीमा लेख्नुहोस्।", "Write down the one thing going round in your mind."], ["अहिले गर्न सकिने सानो काम एउटा मात्र छान्नुहोस्।", "Choose one small thing you can do now."]] },
    focus: { n: ["ध्यान जमाउने", "Focus"], w: ["चार–चार–चार–चार", "Four, four, four, four"], c: "#3f9d8a", p: [[IN, 4, 1.6], [HOLD, 4, 1.6], [OUT, 4, .7], [HOLD, 4, .7]],
      how: [["ढाड सिधा, दुवै खुट्टा भुइँमा।", "Back straight, both feet on the floor."], ["लिने, रोक्ने, छोड्ने, रोक्ने: सबै बराबर ४ सेकेन्ड।", "In, hold, out, hold: four seconds each."], ["रोक्न गाह्रो भए नरोकी छोड्नुहोस्।", "If a hold is hard, skip it."]],
      after: [["फोन टाढा राखेर एउटा काम २५ मिनेट गर्नुहोस्।", "Put the phone away and do one task for 25 minutes."], ["सुरु गर्नुअघि के सक्ने हो, एक वाक्यमा भन्नुहोस्।", "Say in one sentence what you will finish."]] },
    energy: { n: ["फुर्ती ल्याउने", "Wake up"], w: ["छिटो सास, अनि आराम", "Brisk breaths, then rest"], c: "#e08a2e", brisk: true, p: [...Array(12)].flatMap(() => [[["नाकबाट छिटो छोड्नुहोस्", "Quick out by the nose"], .5, .85], [["आफैँ भित्र आउन दिनुहोस्", "Let it come in by itself"], .75, 1.25]]).concat([[["अब सामान्य सास फेर्नुहोस्", "Now breathe normally"], 15, 1]]),
      stop: ["गर्भवती, उच्च रक्तचाप, मुटु वा फोक्सोको रोग, छारेरोग, हर्निया, भर्खरको अपरेसन वा धेरै आत्तिने बानी भए यो नगर्नुहोस्। बसेर मात्र गर्नुहोस्; गाडी चलाउँदा वा पानीमा कहिल्यै होइन। रिँगटा लागे तुरुन्त रोक्नुहोस्।", "Leave this one if you are pregnant or have high blood pressure, heart or lung disease, epilepsy, a hernia, recent surgery or panic attacks. Only sitting; never while driving or in water. Stop at once if you feel dizzy."],
      how: [["ढाड सिधा गरेर बस्नुहोस्।", "Sit with a straight back."], ["पेट भित्र तानेर नाकबाट छोटो, छिटो छोड्नुहोस्।", "Pull the belly in and breathe out short and quick by the nose."], ["१२ पटकपछि १५ सेकेन्ड सामान्य सास।", "After 12, breathe normally for 15 seconds."]],
      after: [["उठेर एक गिलास पानी पिउनुहोस्।", "Get up and drink a glass of water."], ["५ मिनेट हिँड्नुहोस्, सकिए घाममा।", "Walk for 5 minutes, in the sun if you can."]] },
    anger: { n: ["रिस थाम्ने", "Cool anger"], w: ["छोड्दा लिनेभन्दा दोब्बर", "Out twice as long as in"], c: "#c65a5a", p: [[IN, 4, 1.6], [OUT, 8, .7]],
      how: [["बोल्नुअघि रोकिनुहोस्, मुठी खोल्नुहोस्।", "Pause before speaking and open your fists."], ["४ सम्म गन्दै लिनुहोस्।", "Breathe in to a count of 4."], ["८ सम्म गन्दै छोड्नुहोस्।", "Breathe out to a count of 8."]],
      after: [["जवाफ दिनुअघि १० मिनेट पर्खनुहोस्।", "Wait 10 minutes before you answer."], ["के कुराले दुख्यो, त्यो मात्र भन्नुहोस्।", "Say only what hurt you."]] },
    lift: { n: ["उदासी हल्का पार्ने", "Lift a low mood"], w: ["बराबर लिने, बराबर छोड्ने", "Even in, even out"], c: "#d3a22a", p: [[IN, 5, 1.6], [OUT, 5, .7]],
      how: [["उज्यालोतिर फर्केर बस्नुहोस्।", "Sit facing the light."], ["५ सम्म गन्दै लिनुहोस्, छाती खुल्न दिनुहोस्।", "In to a count of 5; let the chest open."], ["५ सम्म गन्दै छोड्नुहोस्।", "Out to a count of 5."]],
      after: [["मन पर्ने एक जनालाई फोन वा सन्देश गर्नुहोस्।", "Call or message one person you like."], ["बाहिर निस्केर थोरै हिँड्नुहोस्।", "Go outside for a short walk."], ["धेरै दिनदेखि मन भारी भए एक्लै नबस्नुहोस्, स्वास्थ्यकर्मीसँग कुरा गर्नुहोस्।", "If it has been heavy for many days, do not stay alone with it; talk to a health worker."]] },
    joy: { n: ["खुसी टिकाउने", "Keep the joy"], w: ["बिस्तारै, एउटा राम्रो कुरा सम्झेर", "Slow, with one good thing in mind"], c: "#6aa84f", p: [[IN, 4, 1.6], [["त्यो राम्रो कुरा सम्झँदै छोड्नुहोस्", "Out, thinking of that good thing"], 6, .7]],
      how: [["आजको एउटा राम्रो कुरा सम्झनुहोस्।", "Think of one good thing of today."], ["४ सम्म गन्दै लिनुहोस्।", "In to a count of 4."], ["६ सम्म गन्दै छोड्नुहोस्।", "Out to a count of 6."]],
      after: [["त्यो कुरा कृतज्ञतामा लेख्नुहोस्।", "Write it down under thanks."], ["जसले खुसी दियो, उसलाई भन्नुहोस्।", "Tell the one who made you happy."]] },
    sleep: { n: ["निद्रा बोलाउने", "Before sleep"], w: ["धेरै बिस्तारै, नरोकी", "Very slow, no holding"], c: "#6b6fb5", dim: true, p: [[IN, 4, 1.45], [OUT, 6, .75], [["आराम", "Rest"], 2, .7]],
      how: [["बत्ती निभाएर पल्टिनुहोस्।", "Lights off, lie down."], ["एक हात पेटमा, पेट उठेको महसुस गर्नुहोस्।", "One hand on the belly; feel it rise."], ["बिस्तारै छोडेर एकछिन आराम गर्नुहोस्।", "Breathe out slowly and rest a moment."]],
      after: [["फोन उल्टो पारेर टाढा राख्नुहोस्।", "Turn the phone over and put it away."], ["भोलिको काम सम्झिए कागजमा लेखेर छोड्नुहोस्।", "If tomorrow's work comes to mind, note it and leave it."]] }
  };
  // what a mood may need first, then what else fits
  const FOR = { "चिन्तित": ["calm", "anger"], "रिसाएको": ["anger", "calm"], "उदास": ["lift", "calm"], "थकित": ["energy", "sleep"], "सोचमग्न": ["focus", "calm"], "शान्त": ["focus", "joy"], "खुसी": ["joy", "focus"], "उत्साहित": ["focus", "joy"], "कृतज्ञ": ["joy", "sleep"] }, fit = m => FOR[m] || ["calm", "focus"];
  const mood = () => { const d = app()?.state?.mind?.days, k = new Date(Date.now() + 207e5).toISOString().slice(0, 10); return d?.[k]?.mood || ""; }, night = () => { const h = new Date(Date.now() + 207e5).getUTCHours(); return h >= 21 || h < 4; };
  const secs = w => w.p.reduce((a, q) => a + q[1], 0), rounds = (w, min) => Math.max(1, Math.round(min * 60 / secs(w))), buzz = n => { try { navigator.vibrate?.(n); } catch {} };
  /* The hand feels the breath, so the eyes may be closed, and the two halves must never be taken for each other:
     breathing in  = one unbroken hum that swells with the flower, as the chest fills, and a short knock when it is full;
     breathing out = single soft drops, each weaker than the last and further from it, as air that leaves;
     holding = still. A browser cannot lead the strength, only switch the motor: there "in" is long beats almost without a gap, "out" short taps. */
  const CAN = typeof navigator.vibrate === "function", VIB = { wave: ["लहर", "Wave"], tick: ["सुरुमा मात्र", "At each turn"], off: ["बन्द", "Off"] }, vib = () => VIB[app()?.state?.settings?.breathVib] ? app().state.settings.breathVib : "wave";
  const kinds = w => { let z = w.p[w.p.length - 1][2]; return w.p.map(q => { const a = q[2] - z; z = q[2]; return q[0] === HOLD || q[1] >= 10 || Math.abs(a) < .12 ? "hold" : a > 0 ? "in" : "out"; }); };
  const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
  function beats(kind, sec, mode) {
    if (mode === "off" || kind === "hold") return 0; if (sec < 1) return kind === "out" ? 35 : 0; if (mode === "tick") return kind === "in" ? 130 : [45, 110, 45];
    const out = [], end = sec * 1000 - 140; let t = 0;
    while (t < end && out.length < 97) { const x = Math.min(1, t / end), on = Math.round(kind === "in" ? Math.min(90 + 230 * ease(x), sec * 1000 - t) : 70 - 50 * x), gap = Math.round(kind === "in" ? 60 - 38 * ease(x) : 190 + 330 * x); out.push(on, gap); t += on + gap; }
    out.pop(); return out;
  }
  // on the app the strength itself is led, on the same slow curve as the flower
  const DROP = [.45, 1, .55, .2];      // one drop: 4 × 30 ms, soft at both edges
  function hum(kind, sec) {
    const t = [], a = [], ms = sec * 1000, put = (d, v) => { t.push(Math.round(d)); a.push(Math.round(v)); };
    if (kind === "in") { const n = Math.max(4, Math.round((ms - 130) / 60)); for (let i = 0; i < n; i++) put(60, 14 + 166 * ease((i + .5) / n)); put(40, 0); put(50, 255); return [t, a]; }
    let at = 0; while (at + 260 < ms && t.length < 700) { const x = at / ms, v = 210 - 180 * x; DROP.forEach(d => put(30, Math.max(6, v * d))); const gap = 170 + 380 * x; put(gap, 0); at += 120 + gap; }
    while (at > ms && t.length > 5) { at -= t.splice(-5).reduce((p, q) => p + q, 0); a.splice(-5); } return [t, a];
  }
  let strong = null; const native = () => window.MeroNative?.call;
  function shake(kind, sec, mode) { if (mode === "wave" && kind !== "hold" && sec >= 1 && native() && strong !== false) { const [t, a] = hum(kind, sec); native()("buzz.wave", { t, a }).then(ok => { strong = !!ok; if (!ok) { const v = beats(kind, sec, mode); if (v) buzz(v); } }).catch(() => { strong = false; }); return; } const v = beats(kind, sec, mode); if (v) buzz(v); else if (kind === "hold") { buzz(0); if (strong) native()("buzz.stop").catch(() => {}); } }
  const quiet = () => { buzz(0); if (strong) native()("buzz.stop").catch(() => {}); };
  let d = null, stop = null, lock = null;
  const face = (html, cls = "") => { d.className = "br " + cls; d.innerHTML = html; d.scrollTop = 0; }, top = (t, back) => `<div class="brth-top">${back ? `<button type="button" data-back aria-label="${T("फर्कनुहोस्", "Back")}">‹</button>` : ""}<b>${t}</b><button type="button" data-x aria-label="${T("बन्द", "Close")}">×</button></div>`;

  function open(k) {
    if (d) return; d = document.createElement("dialog"); d.setAttribute("data-no-i18n", ""); d.setAttribute("aria-label", T("सास", "Breathing")); document.body.append(d); d.showModal(); pick = ""; mins = 1; d.addEventListener("close", () => { clearTimeout(idle); stop?.(); d.remove(); d = null; });
    d.onclick = e => { const b = e.target.closest("button"), n = b?.dataset; if (!n) return; if ("x" in n) d.close(); else if ("back" in n) { stop?.(); home(pick); } else if (n.way) about(n.way); else if (n.go) run(n.go, +n.min); else if (n.m) { mins = +n.m; d.querySelectorAll("[data-m]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); d.querySelector("[data-go]").dataset.min = n.m; } else if (n.vib) { setVib(n.vib); taste(); } else if (n.mood != null) { d.close(); window.MeroMind?.ask?.(); } else if ("write" in n) { d.close(); document.querySelector("#homeDiaryFab")?.click(); } };
    home(WAYS[k] ? k : "");
  }
  const KW = { in: ["लिनुहोस्", "In"], out: ["छोड्नुहोस्", "Out"], hold: ["रोक्नुहोस्", "Hold"] };
  // the parts of a round, each as wide as it is long; "a little more in" belongs to the breath before it
  function parts(w) {
    if (w.brisk) return `<div class="brth-r"><span class="in" style="flex:3"><b>${np(12)}×</b>${T("छिटो", "brisk")}</span><span class="hold" style="flex:3"><b>${np(15)}</b>${T("आराम", "rest")}</span></div>`;
    const K = kinds(w), L = []; w.p.forEach((q, i) => { const z = L[L.length - 1]; if (z && z.k === K[i]) { z.s += q[1]; z.t += "+" + q[1]; } else L.push({ k: K[i], s: q[1], t: String(q[1]), rest: q[0] !== HOLD && K[i] === "hold" }); });
    return `<div class="brth-r">${L.map(z => `<span class="${z.k}" style="flex:${Math.max(z.s, 2.6)}"><b>${np(z.t)}</b>${z.rest ? T("आराम", "Rest") : T(...KW[z.k])}</span>`).join("")}</div>`;
  }
  const vibBox = () => `<div class="brth-vib"><b>${T("कम्पन", "Vibration")}</b>${CAN ? `<div class="brth-seg" role="group" aria-label="${T("कम्पन", "Vibration")}">${Object.keys(VIB).map(k => `<button type="button" data-vib="${k}" aria-pressed="${vib() === k}">${T(...VIB[k])}</button>`).join("")}</div><small data-vs>${vibSay()}</small>` : `<small>${T("यो फोनको browser ले कम्पन दिँदैन।", "The browser of this phone gives no vibration.")}</small>`}</div>`;
  const vibSay = () => ({ wave: T("लिँदा: नटुट्ने, बढ्दै जाने कम्पन, भरिएपछि एक ठक्। छोड्दा: अलग अलग, हल्का हुँदै जाने थोपा। रोक्दा: शान्त।", "In: one unbroken hum that grows, and a knock when full. Out: single drops, softer and further apart. Hold: still."), tick: T("लिने बेला एउटा लामो, छोड्ने बेला दुई छोटो।", "One long to breathe in, two short to breathe out."), off: T("कम्पन हुँदैन।", "No vibration.") })[vib()];
  function setVib(k) { app().state.settings.breathVib = k; app().persist(); d.querySelectorAll("[data-vib]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.vib === k))); const s = d.querySelector("[data-vs]"); if (s) s.textContent = vibSay(); }
  // a short taste of it: in, then out
  function taste() { const m = vib(); if (m === "off") return quiet(); if (m === "wave" && native()) { shake("in", 2, m); setTimeout(() => shake("out", 2, m), 2100); return; } const a = beats("in", 2, m), b = beats("out", 2, m); buzz([].concat(a, m === "wave" ? 420 : 900, b)); }

  /* One page: a flower that already breathes in the chosen way, what each part takes, the seven ways under it, and one button. */
  const FLOWER = `<svg class="brth-fl" viewBox="-100 -100 200 200" aria-hidden="true">${[0, 60, 120, 180, 240, 300].map(a => `<circle class="p" r="46" transform="rotate(${a}) translate(0 -38)"/>`).join("")}<circle class="m" r="30"/></svg>`;
  let pick = "", mins = 1, idle = 0;
  function breathing(w) { clearTimeout(idle); if (matchMedia("(prefers-reduced-motion:reduce)").matches) return; let i = 0; const p = w.brisk ? [[0, 3, 1.35], [0, 4, .85]] : w.p, go = () => { const f = d?.querySelector(".brth-st .brth-fl"); if (!f) return; const q = p[i++ % p.length]; f.style.transition = `transform ${q[1]}s cubic-bezier(.4,0,.6,1)`; f.style.transform = `scale(${(.52 + q[2] * .3).toFixed(3)}) rotate(${Math.round((q[2] - .7) * 50)}deg)`; idle = setTimeout(go, q[1] * 1000); }; idle = setTimeout(go, 60); }
  const said = w => w.brisk ? T("१२ पटक छिटो, अनि १५ सेकेन्ड आराम", "12 brisk, then 15 seconds of rest") : "";
  function home(k) {
    const m = mood(), first = m ? fit(m) : night() ? ["sleep", "calm"] : ["calm", "focus"], all = [...first, ...Object.keys(WAYS).filter(x => !first.includes(x))], l = app()?.state?.breath || [], days = new Set(l.map(x => new Date(x.t + 207e5).toISOString().slice(0, 10))).size; pick = k || pick || first[0];
    face(top(T("सास", "Breathing")) + `<div class="brth-st">${FLOWER}</div><div class="brth-in"></div><div class="brth-ways" role="group" aria-label="${T("कस्तो मन बनाउने?", "How do you want to feel?")}">${all.map(x => `<button type="button" data-way="${x}">${T(...WAYS[x].n)}</button>`).join("")}</div><div class="brth-ab"></div><p class="brth-s">${l.length ? T(`अहिलेसम्म ${np(l.length)} पटक, ${np(days)} दिन`, `${l.length} times on ${days} day${days > 1 ? "s" : ""} so far`) : ""}</p><div class="brth-go"></div>`, "home"); about(pick, m);
  }
  function about(k, m = mood()) {
    pick = k; const w = WAYS[k]; if (w.brisk) mins = 1; d.querySelectorAll("[data-way]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.way === k))); d.classList.toggle("dim", !!w.dim && night());
    d.querySelector(".brth-in").innerHTML = `<h2>${T(...w.n)}</h2><p>${m && fit(m)[0] === k ? T(`आजको मन “${m}” का लागि। `, `For today's mood, ${window.MeroMind?.tr?.(m) || m}. `) : ""}${said(w) || T(...w.w)}</p>${parts(w)}${w.stop ? `<p class="brth-w" role="note">${T(...w.stop)} <button type="button" data-way="lift">${T("यसको सट्टा बिस्तारै गर्नुहोस्", "Do a gentle one instead")}</button></p>` : ""}`; d.classList.toggle("brisk", !!w.brisk);
    d.querySelector(".brth-ab").innerHTML = `<details class="brth-more"><summary>${T("कसरी गर्ने, कम्पन", "How to, vibration")}</summary><ol class="brth-o">${w.how.map((x, i) => `<li><i>${np(i + 1)}</i><span>${T(...x)}</span></li>`).join("")}</ol>${vibBox()}<small class="brth-n">${T("यो आराम दिने अभ्यास हो, उपचार होइन। असजिलो लागे रोकेर सामान्य सास फेर्नुहोस्।", "This is practice for ease, not treatment. If it feels wrong, stop and breathe normally.")}</small></details>`; { const x = d.querySelector(".brth-more"); x.ontoggle = () => { if (x.open) d.scrollTo({ top: x.offsetTop - 20, behavior: "smooth" }); }; }
    d.querySelector(".brth-go").innerHTML = `${w.brisk ? "" : `<div class="brth-seg" role="group" aria-label="${T("कति बेर", "How long")}">${[1, 3, 5].map(x => `<button type="button" data-m="${x}" aria-pressed="${x === mins}">${np(x)} ${T("मिनेट", "min")}</button>`).join("")}</div>`}<button type="button" class="main" data-go="${k}" data-min="${mins}">${T("सुरु गर्नुहोस्", "Start")}</button>`; breathing(w);
  }
  async function run(k, min) {
    clearTimeout(idle); stop?.(); const w = WAYS[k], K = kinds(w), R = rounds(w, min), total = R * secs(w), still = matchMedia("(prefers-reduced-motion:reduce)").matches, C = 2 * Math.PI * 95; let on = true, raf = 0, step = -1; const t0 = performance.now() + 1200;
    face(`<div class="brth-top"><b>${T(...w.n)}</b><button type="button" data-back aria-label="${T("रोक्नुहोस्", "Stop")}">×</button></div>
      <div class="brth-c"><div class="b" data-b>${FLOWER}</div><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="95"/><circle cx="100" cy="100" r="95" class="p" data-ring stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}"/></svg><span data-n></span></div>
      <p class="brth-say" data-say aria-live="polite">${T("तयार हुनुहोस्", "Get ready")}</p>${parts(w)}
      <div class="brth-foot"><div class="brth-bar"><i data-bar></i></div><p class="brth-s" data-left>${np(min)} ${T("मिनेट", "min")}</p>${CAN ? `<button type="button" class="brth-vb" data-vibnext><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.500h8v15H8zM4.500 9v6M2 10.500v3M19.500 9v6M22 10.500v3"/></svg><span data-vl></span></button>` : ""}</div>`, "run" + (w.dim ? " dim" : "")); 
    const $ = s => d.querySelector(s), ball = $("[data-b]"), ring = $("[data-ring]"), flat = [], bits = [...d.querySelectorAll(".brth-r span")], label = () => { const v = $("[data-vl]"); if (v) v.textContent = `${T("कम्पन", "Vibration")}: ${T(...VIB[vib()])}`; }; label(); let at = 0; for (let r = 0; r < R; r++) { let g = -1, last = ""; w.p.forEach((q, i) => { if (w.brisk) g = i < 24 ? 0 : 1; else if (K[i] !== last) g++; last = K[i]; flat.push({ t: at, q, k: K[i], g }); at += q[1]; }); }
    stop = () => { on = false; cancelAnimationFrame(raf); quiet(); document.removeEventListener("visibilitychange", hush); lock?.release?.().catch(() => {}); lock = stop = null; };
    const hush = () => { if (document.hidden) quiet(); }; document.addEventListener("visibilitychange", hush); $("[data-vibnext]")?.addEventListener("click", () => { const L = Object.keys(VIB); setVib(L[(L.indexOf(vib()) + 1) % L.length]); label(); buzz(0); if (vib() !== "off") buzz(vib() === "tick" ? 130 : [20, 90, 45, 70, 80]); });
    try { lock = await navigator.wakeLock?.request?.("screen"); } catch {} if (!on) { lock?.release?.().catch(() => {}); lock = null; return; }
    const tick = now => {
      if (!on || !d) return; raf = requestAnimationFrame(tick); const s = (now - t0) / 1000; if (s < 0) return; if (s >= total) { stop(); return done(k, min); }
      let i = Math.max(0, step); while (i + 1 < flat.length && flat[i + 1].t <= s) i++; const f = flat[i], q = f.q;
      if (i !== step) { step = i; $("[data-say]").textContent = T(...q[0]); ball.style.transition = still ? "none" : `transform ${q[1]}s ${q[1] < 1 ? "ease-out" : "cubic-bezier(.4,0,.6,1)"}`; ball.style.transform = `scale(${still ? 1 : (.4 + q[2] * .36).toFixed(3)}) rotate(${still ? 0 : Math.round((q[2] - .7) * 60)}deg)`; bits.forEach((b, n) => b.classList.toggle("on", n === f.g)); if (!document.hidden) shake(f.k, q[1], vib()); }
      const left = Math.ceil(f.t + q[1] - s); $("[data-n]").textContent = q[1] >= 2 ? np(left) : ""; ring.style.strokeDashoffset = q[1] >= 2 ? (C * (1 - Math.min(1, (s - f.t) / q[1]))).toFixed(1) : C; $("[data-bar]").style.width = (s / total * 100).toFixed(1) + "%"; const rest = Math.ceil(total - s); $("[data-left]").textContent = rest > 60 ? T(`${np(Math.ceil(rest / 60))} मिनेट बाँकी`, `${Math.ceil(rest / 60)} min left`) : T(`${np(rest)} सेकेन्ड बाँकी`, `${rest} s left`);
    }; raf = requestAnimationFrame(tick);
  }
  function done(k, min) {
    const w = WAYS[k], s = app().state; (s.breath ||= []).push({ t: Date.now(), k, m: min }); if (s.breath.length > 400) s.breath.splice(0, s.breath.length - 400); app().persist(); if (vib() !== "off") buzz([60, 120, 160]);
    face(top(T("राम्रो भयो", "Well done")) + `<div class="brth-ok" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M13 25l8 8 15-17"/></svg></div><p class="brth-p mid">${T("एकछिन त्यसै बस्नुहोस्। अनि यी मध्ये एउटा:", "Stay a moment. Then one of these:")}</p><ul class="brth-o">${w.after.map(x => `<li><i>•</i><span>${T(...x)}</span></li>`).join("")}</ul><div class="brth-go"><button type="button" class="main" data-mood>${T("अहिलेको मन राख्नुहोस्", "Note how I feel now")}</button><div class="brth-two"><button type="button" data-write>${T("डायरी लेख्नुहोस्", "Write")}</button>${w.brisk ? "" : `<button type="button" data-go="${k}" data-min="1">${T("अझै १ मिनेट", "One more minute")}</button>`}</div></div>`); 
  }
  window.MeroBreath = { open, fit, WAYS, beats, hum, kinds };
})();
