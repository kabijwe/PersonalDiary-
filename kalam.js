/* Mero Diary · कलम साथी: a few words in, a page out, looked at before it goes anywhere. Written on the phone from one's own words and what the diary
   knows of the day; nothing is made up. Who was given the right (user.perms "ai", and a key on the server) may also let the AI service write it.
   The words of the page are never replaced unseen: the draft is shown, and "फिर्ता" brings the old page back. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), app = () => window.MeroApp, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LABEL = { wx: ["मौसम", "Weather"], fest: ["पात्रो", "Calendar"], walk: ["ठाउँ", "Places"], trip: ["यात्रा", "Trip"], work: ["काम", "Work"], habit: ["बानी", "Habits"], mind: ["मन", "Mood"], thanks: ["कृतज्ञता", "Gratitude"], spent: ["खर्च", "Spent"], earned: ["आम्दानी", "Earned"] }, SECRET = ["mind", "thanks", "spent", "earned"];
  const WAY = [["tale", "सादा", "Plain"], ["short", "छोटो", "Short"], ["points", "बुँदा", "Points"], ["letter", "चिठी", "Letter"]];
  let d = null, S = null, back = null;
  const shared = () => $("#entryVisibility").value !== "private", day = () => $("#entryDate").value, tell = (ks, s, n) => { try { return window.MeroStory.compose(day(), new Set(ks), s, n) || ""; } catch (e) { console.warn("kalam", e); return ""; } };
  // which subjects have something to say today
  const has = () => Object.keys(LABEL).filter(k => !(shared() && SECRET.includes(k)) && tell([k], "points", 0));
  // whole sentences stay as they were written; loose words become sentences
  const own = raw => { raw = raw.trim(); if (!raw) return []; if (/[।!?]|\.(\s|$)/.test(raw) || raw.split(/\s+/).length > 60) return [raw]; return window.MeroKinds.sentences(raw); };
  function made() {
    if (S.ai) return S.ai; const w = own(S.raw), ks = S.has.filter(k => S.on.has(k)), s = S.way;
    if (s === "points") return [...w.map(x => "• " + x.replace(/^• /, "")), tell(ks, "points", S.n)].filter(Boolean).join("\n");
    if (s === "letter") { const b = [...w, tell(ks, "tale", S.n)].filter(Boolean).join("\n\n"), nm = window.MeroLetter?.nickname?.(app().state.settings) || "", a = [T("प्रिय डायरी,", "Dear diary,"), T("मेरो साथी डायरी,", "My friend the diary,")], z = [T("बाँकी कुरा भोलि।", "The rest tomorrow."), T("सुनिदिएकोमा धन्यवाद।", "Thank you for listening."), T("फेरि भेटौँला।", "Until we meet again.")]; return b && [a[S.n % 2], b, z[S.n % 3] + "\n" + T("तिम्रै ", "Yours, ") + nm].join("\n\n"); }
    if (!w.length) return tell(ks, s, S.n); if (w.length === 1 && S.raw.trim() === w[0]) return [w[0], tell(ks, s, S.n)].filter(Boolean).join("\n\n"); try { return window.MeroStory.weave(w, day(), new Set(ks), s, S.n); } catch { return [w.join(" "), tell(ks, s, S.n)].filter(Boolean).join("\n\n"); }
  }
  function show() {
    const t = made(), o = $(".kl-out", d); o.textContent = t || T("माथि दुई–चार शब्द लेख्नुहोस्। जस्तै: साथीसँग चिया, बारीमा काम।", "Write two to four words above. For example: tea with a friend, work in the garden."); o.classList.toggle("no", !t); $("[data-keep]", d).disabled = !t || S.busy; $("[data-next]", d).disabled = !t || S.busy;
    d.querySelectorAll("[data-way]").forEach(b => b.setAttribute("aria-pressed", b.dataset.way === S.way)); d.querySelectorAll("[data-sub]").forEach(b => b.setAttribute("aria-pressed", S.on.has(b.dataset.sub)));
  }
  async function ask(b) {
    if (S.busy) return; const s = S; s.busy = true; b.disabled = true; b.textContent = T("लेख्दै छ…", "Writing…"); $(".kl-say", d).textContent = ""; show();
    try { const r = await fetch("/api/keeper/write", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("mero.server.token") }, body: JSON.stringify({ draft: s.raw, facts: tell(s.has.filter(k => s.on.has(k)), "points", 0), style: WAY.find(w => w[0] === s.way)[1] }), signal: AbortSignal.timeout?.(100000) }), j = await r.json().catch(() => ({})); if (!r.ok || !j.text) throw new Error(j.error || ""); if (s !== S) return; s.ai = j.text.trim(); $(".kl-say", d).textContent = T("AI ले लेखेको हो। पढेर मात्र राख्नुहोस्।", "Written by AI. Read it before keeping it."); }
    catch (e) { if (s === S) $(".kl-say", d).textContent = e.name === "TimeoutError" ? T("धेरै समय लाग्यो। तलको लेख फोनले नै बनाएको हो।", "It took too long. The text shown was made on this phone.") : /[ऀ-ॿ]/.test(e.message) ? e.message : T("सर्भर भेटिएन। देखिएको लेख फोनले नै बनाएको हो।", "The server was not reached. The text shown was made on this phone."); }
    finally { s.busy = false; if (s === S && d?.open) { b.disabled = false; b.textContent = T("AI बाट लेखाउनुहोस्", "Let AI write it"); show(); } }
  }
  function keep() {
    const t = made(); if (!t) return; const c = $("#entryContent"); back = { was: c.value, now: t }; c.value = t; c.dispatchEvent(new Event("input", { bubbles: true })); window.MeroDayLines?.told?.(t); d.close();
    const bar = $("#klBack") || document.createElement("div"); bar.id = "klBack"; bar.dataset.noI18n = ""; bar.innerHTML = `<span>${T("पानामा राखियो।", "Put in the page.")}</span><button type="button">${T("फिर्ता", "Undo")}</button>`; $("#editorDialog").append(bar); clearTimeout(bar.t); bar.t = setTimeout(() => bar.remove(), 9000);
    bar.onclick = e => { if (!e.target.closest("button")) return; if (c.value === back.now) { c.value = back.was; c.dispatchEvent(new Event("input", { bubbles: true })); } else app().toast(T("पाना फेरिसकेको छ, त्यसैले जस्ताको तस्तै छोडियो।", "The page has changed since, so it was left as it is.")); bar.remove(); };
  }
  function open() {
    if (!$("#editorDialog")?.open) return; const l = (S = { raw: $("#entryContent").value.trim(), way: "tale", n: 0, ai: "", busy: false }, S.has = has()); S.on = new Set(l.filter(k => ["wx", "walk", "work", "trip", "fest"].includes(k)));
    if (!d) {
      d = document.createElement("dialog"); d.className = "sheet1 kl"; d.dataset.noI18n = ""; document.body.append(d); d.addEventListener("input", e => { if (e.target.matches("textarea")) { S.raw = e.target.value; S.ai = ""; show(); } });
      d.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const q = b.dataset; if ("x" in q) d.close(); else if (q.way) { S.way = q.way; S.ai = ""; show(); } else if (q.sub) { S.on.has(q.sub) ? S.on.delete(q.sub) : S.on.add(q.sub); S.ai = ""; show(); } else if ("next" in q) { S.ai = ""; const was = made(); for (let i = 0; i < 6 && made() === was; i++) S.n++; show(); } else if ("keep" in q) keep(); else if ("ask" in q) ask(b); });
    }
    const ai = window.MeroKeeper?.can("ai"); d.innerHTML = `<header><button type="button" data-x aria-label="${T("बन्द", "Close")}">×</button><h2>${T("कलम साथी", "Pen friend")}</h2></header><div class="sheet1-in"><label class="kl-in"><span>${T("के के भयो?", "What happened?")}</span><textarea rows="3" placeholder="${T("साथीसँग चिया, बारीमा काम…", "tea with a friend, work in the garden…")}">${esc(S.raw)}</textarea></label>
      <div class="kl-row" role="group" aria-label="${T("ढाँचा", "Kind")}">${WAY.map(w => `<button type="button" data-way="${w[0]}">${T(w[1], w[2])}</button>`).join("")}</div>${l.length ? `<p class="kl-h">${T("आजका यी कुरा मिलाउने", "Add these of today")}</p><div class="kl-row sub">${l.map(k => `<button type="button" data-sub="${k}">${T(...LABEL[k])}</button>`).join("")}</div>` : ""}
      <div class="kl-page"><p class="kl-out" aria-live="polite"></p></div><p class="kl-say" role="status"></p>${ai ? `<button type="button" class="kl-ai" data-ask>${T("AI बाट लेखाउनुहोस्", "Let AI write it")}</button><p class="kl-n">${T("थिच्दा माथि लेखेका शब्द र छानेका कुरा AI सेवा (Anthropic) मा पठाइन्छ। नथिचेसम्म सबै यही फोनमा बन्छ।", "Pressing it sends the words above and the chosen facts to the AI service (Anthropic). Until then all is made on this phone.")}</p>` : ""}</div>
      <footer class="kl-f"><button type="button" data-next>${T("अर्को तरिका", "Another way")}</button><button type="button" class="m" data-keep>${T("पानामा राख्नुहोस्", "Put in the page")}</button></footer>`;
    show(); if (!d.open) d.showModal(); document.activeElement?.blur?.();
  }
  window.MeroKalam = { open };
})();
