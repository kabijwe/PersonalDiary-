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
  let d = null, stop = null, lock = null;
  const face = (html, cls = "") => { d.className = "br " + cls; d.innerHTML = html; d.scrollTop = 0; }, top = (t, back) => `<div class="brth-top">${back ? `<button type="button" data-back aria-label="${T("फर्कनुहोस्", "Back")}">‹</button>` : ""}<b>${t}</b><button type="button" data-x aria-label="${T("बन्द", "Close")}">×</button></div>`;

  function open(k) {
    if (d) return; d = document.createElement("dialog"); d.setAttribute("data-no-i18n", ""); d.setAttribute("aria-label", T("सास", "Breathing")); document.body.append(d); d.showModal(); d.addEventListener("close", () => { stop?.(); d.remove(); d = null; });
    d.onclick = e => { const b = e.target.closest("button"), n = b?.dataset; if (!n) return; if ("x" in n) d.close(); else if ("back" in n) { stop?.(); home(); } else if (n.way) about(n.way); else if (n.go) run(n.go, +n.min); else if (n.mood != null) { d.close(); window.MeroMind?.ask?.(); } else if ("write" in n) { d.close(); document.querySelector("#homeDiaryFab")?.click(); } };
    WAYS[k] ? about(k) : home();
  }
  function home() {
    const m = mood(), first = m ? fit(m) : night() ? ["sleep", "calm"] : ["calm", "focus"], all = [...first, ...Object.keys(WAYS).filter(k => !first.includes(k))], l = app()?.state?.breath || [], days = new Set(l.map(x => new Date(x.t + 207e5).toISOString().slice(0, 10))).size;
    face(top(T("कस्तो मन बनाउने?", "How do you want to feel?")) + `<p class="brth-p">${m ? T(`आजको मन: <b>${m}</b>। माथिका दुई यसका लागि।`, `Today's mood: <b>${window.MeroMind?.tr?.(m) || m}</b>. The first two are for it.`) : T("एउटा छान्नुहोस्, १ मिनेट पुग्छ।", "Choose one; a minute is enough.")}</p>
      <div class="brth-l">${all.map((k, i) => { const w = WAYS[k]; return `<button type="button" data-way="${k}" class="${i < 2 ? "hot" : ""}" style="--c:${w.c}"><i aria-hidden="true"></i><span><b>${T(...w.n)}</b><small>${T(...w.w)}</small></span></button>`; }).join("")}</div>${l.length ? `<p class="brth-s">${T(`अहिलेसम्म ${np(l.length)} पटक, ${np(days)} दिन`, `${l.length} times on ${days} day${days > 1 ? "s" : ""} so far`)}</p>` : ""}`);
  }
  function about(k) {
    const w = WAYS[k], min = w.brisk ? [1] : [1, 3, 5];
    face(top(T(...w.n), true) + `${w.stop ? `<p class="brth-w" role="note">${T(...w.stop)}</p>` : ""}<ol class="brth-o">${w.how.map(x => `<li>${T(...x)}</li>`).join("")}</ol><div class="brth-g">${min.map(x => `<button type="button" data-go="${k}" data-min="${x}" class="${x === 1 ? "main" : ""}" style="--c:${w.c}">${np(x)} ${T("मिनेट", x > 1 ? "minutes" : "minute")}</button>`).join("")}</div>${w.brisk ? `<button type="button" class="brth-alt" data-way="lift">${T("यसको सट्टा बिस्तारै गर्ने", "Do a gentle one instead")}</button>` : ""}
      <h3>${T("सकेपछि", "Afterwards")}</h3><ul class="brth-o">${w.after.map(x => `<li>${T(...x)}</li>`).join("")}</ul><small class="brth-n">${T("यो आराम दिने अभ्यास हो, उपचार होइन। असजिलो लागे रोकेर सामान्य सास फेर्नुहोस्।", "This is practice for ease, not treatment. If it feels wrong, stop and breathe normally.")}</small>`);
  }
  async function run(k, min) {
    stop?.(); const w = WAYS[k], R = rounds(w, min), total = R * secs(w), still = matchMedia("(prefers-reduced-motion:reduce)").matches; let on = true, raf = 0, step = -1; const t0 = performance.now() + 900;
    face(`<div class="brth-top"><b>${T(...w.n)}</b><button type="button" data-back aria-label="${T("रोक्नुहोस्", "Stop")}">×</button></div><div class="brth-c" style="--c:${w.c}"><i class="r"></i><i class="b" data-b></i><span data-n></span></div><p class="brth-say" data-say aria-live="polite">${T("तयार हुनुहोस्", "Get ready")}</p><div class="brth-bar"><i data-bar style="background:${w.c}"></i></div><p class="brth-s" data-left></p>`, "run" + (w.dim ? " dim" : ""));
    const $ = s => d.querySelector(s), ball = $("[data-b]"), flat = []; let at = 0; for (let r = 0; r < R; r++) for (const q of w.p) { flat.push({ t: at, q }); at += q[1]; }
    try { lock = await navigator.wakeLock?.request?.("screen"); } catch {}
    stop = () => { on = false; cancelAnimationFrame(raf); lock?.release?.().catch(() => {}); lock = stop = null; }; if (!d || !d.contains(ball)) return stop?.();
    const tick = now => {
      if (!on || !d) return; raf = requestAnimationFrame(tick); const s = (now - t0) / 1000; if (s < 0) return; if (s >= total) { stop(); return done(k, min); }
      let i = Math.max(0, step); while (i + 1 < flat.length && flat[i + 1].t <= s) i++; const f = flat[i], q = f.q;
      if (i !== step) { step = i; $("[data-say]").textContent = T(...q[0]); ball.style.transition = still ? "none" : `transform ${q[1]}s ${q[1] < 1 ? "ease-out" : "cubic-bezier(.4,0,.6,1)"}`; ball.style.transform = `scale(${still ? 1 : q[2]})`; if (q[1] >= 1) buzz(12); }
      const left = Math.ceil(f.t + q[1] - s); $("[data-n]").textContent = q[1] >= 2 ? np(left) : ""; $("[data-bar]").style.width = (s / total * 100).toFixed(1) + "%"; const rest = Math.ceil(total - s); $("[data-left]").textContent = rest >= 60 ? T(`${np(Math.ceil(rest / 60))} मिनेट बाँकी`, `${Math.ceil(rest / 60)} min left`) : T(`${np(rest)} सेकेन्ड बाँकी`, `${rest} s left`);
    }; raf = requestAnimationFrame(tick);
  }
  function done(k, min) {
    const w = WAYS[k], s = app().state; (s.breath ||= []).push({ t: Date.now(), k, m: min }); if (s.breath.length > 400) s.breath.splice(0, s.breath.length - 400); app().persist(); buzz([14, 60, 24]);
    face(top(T("राम्रो भयो", "Well done")) + `<p class="brth-p">${T("एकछिन त्यसै बस्नुहोस्। अनि यी मध्ये एउटा:", "Stay a moment. Then one of these:")}</p><ul class="brth-o big">${w.after.map(x => `<li>${T(...x)}</li>`).join("")}</ul><div class="brth-g"><button type="button" class="main" data-mood style="--c:${w.c}">${T("अहिलेको मन राख्ने", "Note how I feel now")}</button><button type="button" data-write>${T("डायरी लेख्ने", "Write")}</button></div>${w.brisk ? "" : `<button type="button" class="brth-alt" data-go="${k}" data-min="1">${T("अझै १ मिनेट", "One more minute")}</button>`}`);
  }
  window.MeroBreath = { open, fit, WAYS };
})();
