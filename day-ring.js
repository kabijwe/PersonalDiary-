/* Mero Diary · दिनको टिपोट: the ring of मेरो मन asks for the whole day in one go: mood, sleep, stress, thanks, habits, work and
   reminders. One question at a time, choices under the ring, every step may be skipped; what is chosen is kept at once.
   MeroDay.open(step) → the window; MeroDay.rows() → what is kept today, for मेरो मन. */
(function () {
  "use strict";
  const app = () => window.MeroApp, st = () => app().state, X = () => window.MeroMind._, R = () => window.MeroRing, D = () => window.MeroDin, en = () => window.MeroLang?.get() === "en", T = (ne, e) => en() ? e : ne;
  const np = v => en() ? String(v) : String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]), esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), buzz = n => { try { navigator.vibrate?.(n); } catch {} };
  const day = () => D().ymd(), rec = () => st().mind?.days?.[day()] || {}, habits = () => D().habits().list || [], due = () => D().due();
  const STRESS = [["छैन", "None"], ["थोरै", "A little"], ["मध्यम", "Some"], ["धेरै", "A lot"], ["अत्यधिक", "Too much"]], WAVE = ["शान्त", "कृतज्ञ", "उत्साहित", "चिन्तित", "रिसाएको"];
  const hrs = h => np(h % 1 ? Math.floor(h) + (en() ? ".5" : "½") : h);
  const STEP = {
    mood: { n: ["मन", "Mood"], has: () => window.MeroMind.records(day()).length > 0, say: () => { const l = window.MeroMind.records(day()).at(-1); return l ? window.MeroMind.tr(l.mood) : ""; } },
    sleep: { n: ["निद्रा", "Sleep"], has: () => rec().sleep != null, say: () => rec().sleep != null ? T(hrs(rec().sleep) + " घण्टा", hrs(rec().sleep) + " hours") : "" },
    stress: { n: ["तनाव", "Stress"], has: () => rec().stress != null, say: () => rec().stress ? T(...STRESS[rec().stress - 1]) : "" },
    grat: { n: ["कृतज्ञता", "Thanks"], has: () => (rec().grat || []).length > 0, say: () => (rec().grat || []).join(", ") },
    habit: { n: ["बानी", "Habits"], has: () => habits().length > 0 && habits().every(h => R().count(h, day()) >= R().goal(h)), say: () => !habits().length ? "" : T(`${np(habits().length)} मध्ये ${np(habits().filter(h => R().count(h, day()) >= R().goal(h)).length)}`, `${habits().filter(h => R().count(h, day()) >= R().goal(h)).length} of ${habits().length}`) },
    work: { n: ["काम र रिमाइन्डर", "Work and reminders"], has: () => due().length > 0 && due().every(x => x.on), say: () => { const l = due(); return l.length ? T(`${np(l.length)} मध्ये ${np(l.filter(x => x.on).length)} सकियो`, `${l.filter(x => x.on).length} of ${l.length} done`) : T("आज छैन", "None today"); } }
  };
  const steps = () => Object.keys(STEP).filter(k => STEP[k].on?.() !== false);
  const hello = () => { const h = new Date(Date.now() + 207e5).getUTCHours(), n = esc((window.MeroAuth?.account?.()?.name || "").split(" ")[0]); return (h < 12 ? T("शुभ प्रभात", "Good morning") : h < 17 ? T("नमस्ते", "Hello") : T("शुभ सन्ध्या", "Good evening")) + (n ? ", " + n : ""); };
  const dateSay = () => { const d = new Date(Date.now() + 207e5).getUTCDay(), b = window.MeroNepal?.bsOf?.(Date.now()); return [T(["आइतबार", "सोमबार", "मङ्गलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"][d], ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]), b?.text].filter(Boolean).join(", "); };
  const READY = [["पानी पिउने", "Drink water"], ["हिँड्ने", "Walk"], ["योग", "Yoga"], ["पढ्ने", "Read"], ["ध्यान", "Meditate"], ["चाँडै सुत्ने", "Sleep early"]];
  let win = null;
  function open(from, first) {
    if (win) return win; const L = steps(), d = win = document.createElement("dialog"); let i = Math.max(0, from ? L.indexOf(from) : L.findIndex(k => !STEP[k].has())), rg = null, timer = 0, kept = false;
    d.className = "mr-pop dr" + (first ? " quick" : ""); d.setAttribute("data-no-i18n", ""); d.setAttribute("aria-label", T("आजको टिपोट", "Today's record"));
    d.innerHTML = `<div class="mind"><button type="button" class="mr-x" data-x aria-label="${T("बन्द", "Close")}">×</button><div class="dr-bar"></div>${first ? `<p class="dr-hi"><b>${hello()}</b><span>${dateSay()}</span></p>` : ""}<div class="dr-in" tabindex="-1" autofocus></div></div>`; document.body.append(d); d.showModal();
    const box = d.querySelector(".dr-in"), bar = d.querySelector(".dr-bar"), $ = s => box.querySelector(s), chip = (a, on, t) => `<button type="button" ${a} aria-pressed="${on}">${t}</button>`;
    const paint = () => { bar.innerHTML = L.map((k, n) => `<button type="button" data-to="${n}" class="${STEP[k].has() ? "ok" : ""}" aria-current="${n === i}" aria-label="${T(...STEP[k].n)}"><i></i></button>`).join(""); };
    const next = () => { clearTimeout(timer); i++; go(); }, soon = ms => { clearTimeout(timer); timer = setTimeout(() => d.isConnected && next(), ms); };
    // the ring in the middle, the question and its choices below
    function face(o, word, sub, ask, html, small) {
      rg?.stop(); clearTimeout(timer); box.innerHTML = `<div class="mr-ring${small ? " sm" : ""}" tabindex="0" role="slider" aria-valuemin="0" aria-valuenow="0" aria-label="${esc(ask)}"><div class="mr-mid" aria-live="polite"><b></b><span></span></div></div><div class="mr-foot"><p class="mr-ask">${ask}</p>${html}</div>`;
      tell(word, sub); rg = R().make($(".mr-ring"), o); paint();
    }
    const tell = (w, s) => { const b = $(".mr-mid b"); b.textContent = w; $(".mr-mid span").textContent = s || ""; $(".mr-ring").setAttribute("aria-valuetext", w); };
    const foot = (main, skip = true) => `<div class="dr-ft">${skip ? `<button type="button" class="mr-less" data-next>${T("छोड्नुहोस्", "Skip")}</button>` : ""}${main ? `<button type="button" class="mr-keep" data-ok>${main}</button>` : ""}</div>`;
    const keys = (get, set, n) => { $(".mr-ring").onkeydown = e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (k) { e.preventDefault(); set((get() + k + n) % n); } }; };
    const S = {
      mood() {
        const M = X(); let mood = null, turn = null, few = true; const why = new Set(), O = R().ORDER, show = m => tell(m ? M.tr(m) : T("मन", "Mood"), m ? "" : T("घुमाउनुहोस्", "turn the ring"));
        const draw = () => { $(".mr-foot").innerHTML = mood && first ? `<p class="mr-ask">${T("राखियो ✓", "Saved ✓")}</p><div class="dr-ft"><button type="button" class="mr-less" data-morenow>${T("कारण, निद्रा, बानी पनि राख्ने ›", "Add why, sleep, habits ›")}</button></div>` : mood ? `<p class="mr-ask">${T(...M.ASK[mood])}</p><div class="mr-ch">${M.WHY.map(x => chip(`data-w="${x}"`, why.has(x), esc(M.tr(x)))).join("")}</div>${foot(T("राख्नुहोस्", "Keep"), false)}` : `<p class="mr-ask">${T("आज मन कस्तो छ?", "How do you feel today?")}</p><div class="mr-ch">${(few ? M.MAIN : O).map(m => chip(`data-m="${m}"`, false, esc(M.tr(m)))).join("")}${few ? chip("data-more", false, T("अरू", "More")) : ""}</div>${foot("", false).replace("</div>", `<button type="button" class="mr-less" ${STEP.mood.has() ? "data-next" : "data-later"}>${STEP.mood.has() ? T("छोड्नुहोस्", "Skip") : T("पछि", "Later")}</button></div>`)}`; };
        let saved = null; const choose = m => { mood = m; turn = null; buzz(14); show(m); draw();
          if (first) { if (saved) window.MeroMind.undo?.(saved); saved = window.MeroMind.record(m, { why }); kept = true; d.classList.add("ok"); rg.beat(420); clearTimeout(timer); timer = setTimeout(() => d.isConnected && first && d.close(), 2200); } /* in the morning one touch is enough */ rg.pluck(R().centre(O.indexOf(m)), 620); };
        face({ mood: () => turn || mood, turn: a => { const m = R().moodAt(a); if (m !== turn) { if (turn) buzz(6); turn = m; show(m); } }, tap: a => choose(R().moodAt(a)), up: a => choose(R().moodAt(a)), cancel: () => { turn = null; show(mood); } }, "", "", T("आज मन कस्तो छ?", "How do you feel today?"), ""); show(null); draw();
        $(".mr-ring").onkeydown = e => { const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (k) { e.preventDefault(); const n = O.indexOf(turn || mood); turn = O[(n < 0 ? (k > 0 ? 0 : 8) : n + k + 9) % 9]; show(turn); rg.pluck(R().centre(O.indexOf(turn)), 300); } else if ((e.key === "Enter" || e.key === " ") && (turn || mood)) { e.preventDefault(); choose(turn || mood); } };
        return q => { if ("morenow" in q) { clearTimeout(timer); first = false; d.classList.remove("quick", "ok"); draw(); paint(); } else if (q.m) choose(q.m); else if ("more" in q) { few = false; draw(); } else if (q.w) { why.has(q.w) ? why.delete(q.w) : why.add(q.w); box.querySelector(`[data-w="${q.w}"]`).setAttribute("aria-pressed", why.has(q.w)); buzz(8); rg.pluck((M.WHY.indexOf(q.w) + .5) / M.WHY.length, 380); } else if ("ok" in q) { if (saved) window.MeroMind.undo?.(saved); saved = null; window.MeroMind.record(mood, { why }); kept = true; buzz([14, 50, 24]); rg.beat(420); soon(320); } };
      },
      sleep() {
        let h = rec().sleep ?? null; const of = a => Math.max(.5, Math.round(a * 24) / 2) % 12 || 12;
        const show = () => { tell(h == null ? "?" : hrs(h), T("घण्टा", "hours")); box.querySelectorAll("[data-h]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.h === h)); };
        const set = (v, end) => { if (v !== h) buzz(6); h = v; show(); if (end) { X().save({ sleep: h }); kept = true; rg.pluck(h / 12, 520); paint(); soon(1100); } };
        face({ mood: () => h == null ? null : h >= 7 ? "शान्त" : h >= 5 ? "थकित" : "चिन्तित", mark: () => h == null ? null : [0, h / 12], turn: a => { clearTimeout(timer); set(of(a)); }, tap: a => set(of(a), 1), up: a => set(of(a), 1) }, "", "", T("हिजो राति कति सुत्नुभयो?", "How long did you sleep last night?"), `<div class="mr-ch dr-n">${[4, 5, 6, 7, 8, 9].map(v => chip(`data-h="${v}"`, false, np(v))).join("")}</div>${foot("")}`); show();
        keys(() => (h ?? 7) * 2 - 1, v => set((v + 1) / 2, 1), 24); return q => { if (q.h) set(+q.h, 1); };
      },
      stress() {
        let s = rec().stress ?? null; const of = a => Math.floor(a * 5) % 5 + 1, show = () => { tell(s ? T(...STRESS[s - 1]) : T("तनाव", "Stress"), s ? "" : T("घुमाउनुहोस्", "turn the ring")); box.querySelectorAll("[data-s]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.s === s)); };
        const set = (v, end) => { if (v !== s) buzz(4 + v * 3); s = v; show(); if (end) { X().save({ stress: s }); kept = true; rg.pluck((s - .5) / 5, 260 + s * 90); paint(); soon(1100); } };
        face({ mood: () => s ? WAVE[s - 1] : null, mark: () => s ? [0, s / 5] : null, turn: a => { clearTimeout(timer); set(of(a)); }, tap: a => set(of(a), 1), up: a => set(of(a), 1) }, "", "", T("आज तनाव कति छ?", "How much stress today?"), `<div class="mr-ch">${STRESS.map((x, n) => chip(`data-s="${n + 1}"`, false, T(...x))).join("")}</div>${foot("")}`); show();
        keys(() => (s ?? 1) - 1, v => set(v + 1, 1), 5); return q => { if (q.s) set(+q.s, 1); };
      },
      grat() {
        const old = rec().grat || []; face({ mood: () => "कृतज्ञ", mark: () => null }, "", "", T("आज केका लागि कृतज्ञ हुनुहुन्छ?", "What are you thankful for today?"), `<div class="dr-say"><textarea id="drGrat" rows="2" maxlength="200" placeholder="${T("जस्तै: आमाको हातको खाना", "e.g. a warm meal at home")}" aria-label="${T("कृतज्ञता", "Thanks")}">${esc(old.join("\n"))}</textarea>${window.MeroTripNow?.mic("#drGrat") || ""}</div>${foot(T("राख्नुहोस्", "Keep"))}`, 1); tell(T("धन्यवाद", "Thanks"), "");
        return q => { if ("ok" in q) { const l = $("#drGrat").value.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 5); if (!l.length) return next(); X().save({ grat: l }); kept = true; rg.beat(300); soon(350); } };
      },
      habit() {
        if (!habits().length) {   // no habit yet: choose the first ones here, they are asked every day from now on
          const pick = new Set(), show = () => box.querySelectorAll("[data-rh]").forEach(b => b.setAttribute("aria-pressed", pick.has(+b.dataset.rh)));
          face({ mood: () => "शान्त", mark: () => null }, "", "", T("हरेक दिन कुन बानी राख्ने?", "Which habits do you want every day?"), `<div class="mr-ch">${READY.map((h, n) => chip(`data-rh="${n}"`, false, T(...h))).join("")}</div>${foot(T("राख्नुहोस्", "Keep"))}`, 1); tell(T("बानी", "Habits"), "");
          return q => { if (q.rh) { pick.has(+q.rh) ? pick.delete(+q.rh) : pick.add(+q.rh); buzz(8); show(); } else if ("ok" in q) { if (!pick.size) return next(); const H = st().habits ||= {}; H.log ||= {}; (H.list ||= []).push(...[...pick].map((n, i) => ({ id: "h" + Date.now().toString(36) + i, name: T(...READY[n]), cue: "" }))); app().persist(); kept = true; go(); } };
        }
        const val = () => habits().map(h => R().count(h, day()) / R().goal(h)), which = a => Math.min(habits().length - 1, Math.floor(a * habits().length)), hit = n => { const h = habits()[n]; if (!h) return; const g = R().goal(h), c = R().count(h, day()); D().setHabit(h, c >= g ? 0 : c + 1); kept = true; rg.pluck((n + .5) / habits().length, 480); show(); paint(); if (habits().every(x => R().count(x, day()) >= R().goal(x))) { rg.sweep?.(); soon(1300); } };
        const show = () => { const l = habits(), n = l.filter(h => R().count(h, day()) >= R().goal(h)).length; tell(`${np(n)}/${np(l.length)}`, T("बानी", "habits")); $(".mr-ch").innerHTML = l.map((h, k) => { const g = R().goal(h), c = R().count(h, day()); return chip(`data-hb="${k}"`, c >= g, `${esc(h.name)}${g > 1 ? ` <small>${np(c)}/${np(g)}</small>` : ""}`); }).join(""); };
        face({ parts: val, active: () => -1, tap: a => hit(which(a)), up: a => hit(which(a)), turn() {} }, "", "", T("आज कुन कुन बानी भयो?", "Which habits did you do?"), `<div class="mr-ch"></div>${foot(T("अर्को", "Next"), false)}`, 1); rg.prime(val()); show();
        return q => { if (q.hb) hit(+q.hb); else if ("ok" in q) next(); };
      },
      work() {
        const show = () => { const l = due(), n = l.filter(x => x.on).length; tell(l.length ? `${np(n)}/${np(l.length)}` : "✓", l.length ? T("सकियो", "done") : T("आज खाली", "free today")); $(".dr-wk").innerHTML = l.slice(0, 12).map(x => `<button type="button" data-wk="${esc(x.k + x.id)}" aria-pressed="${x.on}"><i>${x.on ? "✓" : ""}</i><span>${esc(x.t)}</span>${x.h != null ? `<small>${en() ? new Date(Math.round(x.h * 60) * 6e4).toISOString().slice(11, 16) : D().clock(x.h)}</small>` : ""}</button>`).join(""); };
        face({ parts: () => due().length ? due().map(x => x.on ? 1 : 0) : [1], active: () => -1 }, "", "", T("आजको काम र रिमाइन्डर", "Today's work and reminders"), `<div class="dr-wk"></div><form class="dr-say"><input id="drWork" maxlength="120" autocomplete="off" placeholder="${T("थप्नुहोस्: भोलि ५ बजे औषधि", "Add: tomorrow 5 pm medicine")}" aria-label="${T("नयाँ काम वा रिमाइन्डर", "New task or reminder")}">${window.MeroTripNow?.mic("#drWork") || ""}<button type="submit" aria-label="${T("थप्नुहोस्", "Add")}">+</button></form>${foot(T("सकियो", "Finish"), false)}`, 1); show();
        $("form").onsubmit = e => { e.preventDefault(); const v = $("#drWork").value.trim(); if (!v) return; const p = D().parse(v); D().addItem({ ...p, d: p.d || day() }); $("#drWork").value = ""; kept = true; buzz(12); app().toast(p.h != null ? T("समयमा सम्झाउनेछु।", "You will be reminded.") : T("थपियो।", "Added.")); show(); rg.wake?.(); paint(); };
        return q => { if (q.wk) { D().tick(q.wk); kept = true; const l = due(); rg.pluck((l.findIndex(x => x.k + x.id === q.wk) + .5) / l.length, 480); show(); paint(); } else if ("ok" in q) next(); };
      }
    };
    let act = null;
    function go() {
      if (i < L.length) { act = S[L[i]](); d.scrollTop = 0; return; }
      act = null; rg?.stop(); clearTimeout(timer); const l = rows().filter(x => x.v); box.innerHTML = `<div class="dr-end"><h3>${T("आजको टिपोट", "Today's record")}</h3><dl>${l.map(x => `<div><dt>${x.n}</dt><dd>${esc(x.v)}</dd></div>`).join("")}</dl><button type="button" class="mr-keep" data-x>${T("भयो", "Done")}</button><button type="button" class="mr-less" data-write>${T("डायरीमा पनि लेख्नुहोस्", "Write in the diary too")}</button></div>`; paint();
    }
    d.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return void (e.target === d && d.close()); const q = b.dataset; if ("x" in q || "later" in q) return d.close(); if (q.to) { i = +q.to; return go(); } if ("next" in q) return next(); if ("write" in q) { d.close(); return app().openEditor(); } act?.(q); });
    d.addEventListener("close", () => { clearTimeout(timer); rg?.stop(); d.remove(); win = null; window.dispatchEvent(new CustomEvent("mero:day", { detail: { kept } })); }); go(); return d;
  }
  const rows = () => steps().map(k => ({ k, n: T(...STEP[k].n), v: STEP[k].say(), ok: STEP[k].has() }));
  window.MeroDay = { open, rows, get on() { return !!win; } };
})();
