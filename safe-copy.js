/* Mero Diary · a copy of the diary outside this phone (Google Drive, a computer).
   The server backup sits in PostgreSQL on this same phone, so a lost phone would take both. The file made here is locked with the
   backup password (backup.js, the same MDB1 format) and leaves through the phone's own share sheet or as a download.
   Once a week a small note on the home page asks for a new one. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, B = () => window.MeroBackup;
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]), WEEK = 7 * 864e5;
  const LAST = "mero.out.last", LATER = "mero.out.later", REMIND = "mero.out.remind";
  const num = k => +localStorage.getItem(k) || 0;
  let box, run = 0, ready = null, note;

  const head = t => `<div class="sc-head"><b>${t}</b><button type="button" class="icon-btn" data-x aria-label="बन्द गर्नुहोस्">×</button></div>`;
  const draw = (title, body) => { box.innerHTML = head(title) + body; };
  function sheet() {
    if (!box) {
      box = document.createElement("dialog"); box.id = "safeCopy"; box.className = "sc"; box.setAttribute("aria-label", "फोनबाहिरको प्रति"); document.body.appendChild(box);
      box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-x]")) box.close(); });
      box.addEventListener("close", () => { if (box.open) return; run++; ready = null; box.innerHTML = ""; });
    }
    hideNote(); if (!box.open) box.showModal(); return box;
  }

  function askPass(changing) {
    draw(changing ? "नयाँ ब्याकअप पासवर्ड" : "पहिले एउटा पासवर्ड", `<p>यही पासवर्डले फाइल लक हुन्छ, त्यसैले Drive मा राखे पनि अरूले पढ्न सक्दैन। <b>बिर्सिए फाइल कहिल्यै खुल्दैन</b>, कागजमा टिपेर राख्नुहोस्।</p>${changing ? "<p>पहिलेका फाइल भने पुरानै पासवर्डले खुल्छन्।</p>" : ""}
      <form><label>पासवर्ड (कम्तीमा ८ अक्षर)<input type="password" name="a" autocomplete="new-password" minlength="8" required></label><label>फेरि लेख्नुहोस्<input type="password" name="b" autocomplete="new-password" required></label><p class="sc-err" role="alert"></p><button class="btn primary">राख्नुहोस्</button></form>`);
    const f = box.querySelector("form"); f.a.focus();
    f.onsubmit = async e => {
      e.preventDefault(); const err = f.querySelector(".sc-err");
      if (f.a.value.length < 8) return err.textContent = "पासवर्ड कम्तीमा ८ अक्षरको चाहिन्छ।"; if (f.a.value !== f.b.value) return err.textContent = "दुवै पासवर्ड मिलेनन्।";
      f.querySelector("button").disabled = true; await B().setPass(f.a.value); make();
    };
  }

  // the file is made first, because the share sheet only opens directly after a tap
  async function make() {
    const me = ++run; draw("फाइल तयार हुँदै छ…", '<p role="status">पाना र फोटो जम्मा गरेर लक गर्दै छु। केही बेर लाग्न सक्छ।</p><div class="sc-wait"></div>');
    try {
      const say = (a, n) => { const e = box.querySelector("[role=status]"); if (e && me === run) e.textContent = `फोटो र मिडिया ${np(a)} / ${np(n)} लक गर्दै छु…`; }, p = await B().sealAll(say);
      const back = await B().checkAll(p.blob); if (back.entries !== p.entries || back.files < p.files - p.inline) throw new Error("check");   // opened again before it is trusted
      if (me !== run) return;
      const day = new Date(Date.now() + 20700000).toISOString().slice(0, 10); ready = new File([p.blob], `mero-diary-${day}.txt`, { type: "text/plain" });
      const share = (() => { try { return !!navigator.canShare?.({ files: [ready] }); } catch { return false; } })(), lost = p.skipped + p.missing;
      draw("फाइल तयार भयो", `<p class="sc-sum"><b>${np(p.entries)}</b> पाना · <b>${np(p.files)}</b> फोटो/मिडिया · <b>${np(Math.max(.1, ready.size / 1048576).toFixed(1))}</b> MB<br><small>फाइल खोलेर जाँचियो ✓</small></p>
        ${lost ? `<p class="sc-warn"><b>${np(lost)}</b> <span>मिडिया यसमा छैनन् (फोनमै नभेटिएका)।</span></p>` : ""}
        ${share ? '<button type="button" class="btn primary" data-send>Drive वा अरू एपमा पठाउनुहोस्</button>' : ""}<button type="button" class="btn ${share ? "secondary" : "primary"}" data-down>फाइल डाउनलोड गर्नुहोस्</button>
        <p class="sc-small">खोल्न तपाईँको ब्याकअप पासवर्ड चाहिन्छ। <button type="button" data-forgot>पासवर्ड बिर्सेँ</button></p>`);
      const on = (s, f) => { const b = box.querySelector(s); if (b) b.onclick = f; };
      on("[data-send]", async () => {
        try { await navigator.share({ files: [ready], title: ready.name }); } catch (e) { if (e.name !== "AbortError") app().toast("पठाउन सकिएन। फाइल डाउनलोड गर्नुहोस्।"); return; }
        done(); draw("पठाइयो", '<p>Drive मा फाइल पुग्यो कि पुगेन, एक चोटि खोलेर हेर्नुहोस्। अर्को हप्ता फेरि सम्झाउनेछु।</p><button type="button" class="btn primary" data-x>हुन्छ</button>');
      });
      on("[data-down]", () => {
        const u = URL.createObjectURL(ready), a = document.createElement("a"); a.href = u; a.download = ready.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
        draw("अब एउटा काम बाँकी", '<p>फाइल Downloads मा गयो, तर त्यो <b>अझै यही फोनमा</b> छ। Drive, PC वा pendrive मा सारेपछि मात्र सुरक्षित हुन्छ।</p><button type="button" class="btn primary" data-moved>सारिसकेँ</button><button type="button" class="btn secondary" data-x>पछि सार्छु</button>');
        on("[data-moved]", () => { done(); box.close(); app().toast("राम्रो! डायरी अब दुई ठाउँमा सुरक्षित छ।"); });
      });
      on("[data-forgot]", () => askPass(true));
    } catch (e) {
      console.warn("safe copy", e); if (me !== run) return;
      draw("फाइल बनेन", '<p>फोनमा खाली ठाउँ कम भएको हुन सक्छ। अरू एप बन्द गरेर फेरि प्रयास गर्नुहोस्।</p><button type="button" class="btn primary" data-again>फेरि प्रयास</button>'); box.querySelector("[data-again]").onclick = make;
    }
  }
  function open() { sheet(); if (B().hasPass()) make(); else askPass(); }
  function done() {
    localStorage.setItem(LAST, String(Date.now())); localStorage.removeItem(LATER);
    const s = app().state; (s.settings ||= {}).lastExport = Date.now(); app().persist(); document.querySelectorAll(".ins-backup").forEach(x => x.remove()); status();
  }

  function restore(file) {
    sheet(); draw("फाइलबाट फर्काउनुहोस्", '<form><label>यो फाइलको ब्याकअप पासवर्ड<input type="password" name="a" autocomplete="current-password" required></label><p class="sc-err" role="alert"></p><button class="btn primary">फर्काउनुहोस्</button></form><p class="sc-small">अहिले यो फोनमा भएको डायरीको ठाउँमा फाइलको डायरी आउँछ। त्यसअघि एक चोटि सोधिन्छ।</p>');
    const f = box.querySelector("form"); f.a.focus();
    f.onsubmit = async e => {
      e.preventDefault(); const b = f.querySelector("button"), err = f.querySelector(".sc-err"); b.disabled = true; err.textContent = "";
      try { if (await file.slice(0, 4).text() === "MDB2") { await B().restoreAll(file, f.a.value, n => { b.textContent = "फोटो " + np(n) + " फर्कियो…"; }); return box.close(); } const text = (await file.text()).trim(); if (!text.startsWith("MDB1.")) throw new Error("यो Mero Diary को ब्याकअप फाइल होइन।"); await B().restoreText(text, f.a.value); box.close(); }
      catch (x) { err.textContent = x.message; b.disabled = false; }
    };
  }

  /* ── weekly note on the home page ── */
  const ago = t => { const d = Math.floor((Date.now() - t) / 864e5); return d < 1 ? "आज" : np(d) + " दिनअघि"; };
  function hideNote() { note?.remove(); note = null; }
  function due() {
    if (localStorage.getItem(REMIND) === "0" || Date.now() < num(LATER) || Date.now() - num(LAST) < WEEK) return false;
    const n = app().state.entries.length; return num(LAST) ? n > 0 : n >= 3;
  }
  function check() {
    const free = app() && !$(".auth-wrap") && $("#page-home")?.classList.contains("active") && !document.querySelector("dialog[open]");
    if (!free || !due()) return hideNote(); if (note) return;
    note = document.createElement("aside"); note.className = "sc-note"; note.setAttribute("aria-label", "फोनबाहिरको प्रति");
    note.innerHTML = `<p><b>डायरीको प्रति फोनबाहिर राखौँ?</b><span>${num(LAST) ? "अन्तिम: " + ago(num(LAST)) : "फोन हराए पनि डायरी जोगिन्छ"}</span></p><button type="button" class="btn secondary" data-later>भोलि</button><button type="button" class="btn primary" data-now>राख्नुहोस्</button>`;
    note.querySelector("[data-later]").onclick = () => { localStorage.setItem(LATER, String(Date.now() + 20 * 36e5)); hideNote(); }; note.querySelector("[data-now]").onclick = open;
    document.body.appendChild(note);
  }
  function status() { const el = $("#scStatus"); if (el) el.textContent = num(LAST) ? "फोनबाहिर पठाएको अन्तिम प्रति: " + ago(num(LAST)) : "अहिलेसम्म फोनबाहिर प्रति छैन। फोन हराए वा बिग्रिए डायरी पनि जान्छ।"; }

  function boot() {
    const mk = $("#scMake"); if (!mk) return; mk.onclick = open;
    $("#scFile").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) restore(f); };
    const r = $("#scRemind"); r.checked = localStorage.getItem(REMIND) !== "0"; r.onchange = () => { localStorage.setItem(REMIND, r.checked ? "1" : "0"); check(); };
    new MutationObserver(status).observe($("#page-settings"), { attributes: true, attributeFilter: ["class"] }); status();
    new MutationObserver(() => { if (note) check(); }).observe($("#page-home"), { attributes: true, attributeFilter: ["class"] });
    setTimeout(check, 7000); setInterval(check, 60000);
  }
  window.MeroSafe = { open, check, due };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
