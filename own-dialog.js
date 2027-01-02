/* Mero Diary · the diary's own question box instead of the browser's: MeroAsk.yes(text) → true / false, MeroAsk.text(label, value) → words / null,
   MeroAsk.say(text). One at a time; the phone's back button and a tap outside mean "no". Taking something away shows a red button. */
(function () {
  "use strict";
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n; let line = Promise.resolve();
  const css = document.createElement("style"); css.textContent = `.ask{width:min(360px,calc(100vw / var(--font-scale,1) - 40px));max-width:none;box-sizing:border-box;margin:auto;padding:22px 20px 18px;border:1px solid color-mix(in srgb,var(--theme-accent,#2e7d32) 30%,var(--line,#ddd));border-top:6px solid var(--theme-accent,#2e7d32);border-radius:22px;background:var(--paper,#fff);color:var(--ink,#16181c);font:inherit;font-size:1.06rem;line-height:1.65;box-shadow:0 18px 50px #0005}body.dark .ask{background:color-mix(in srgb,var(--theme-accent,#2e7d32) 9%,var(--paper,#191a1d))}.ask::backdrop{background:#0009}.ask p{margin:0;white-space:pre-line;overflow-wrap:anywhere;font-weight:600}.ask small{display:block;margin-top:6px;opacity:.75;font-size:.92rem;line-height:1.6}
.ask input{width:100%;box-sizing:border-box;min-height:50px;margin-top:12px;padding:8px 14px;border:1px solid color-mix(in srgb,currentColor 28%,transparent);border-radius:14px;background:none;color:inherit;font:inherit}.ask div{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px;margin-top:20px}.ask button{min-height:50px;padding:6px 10px;border:1px solid color-mix(in srgb,currentColor 24%,transparent);border-radius:15px;background:none;color:inherit;font:inherit;font-weight:600;line-height:1.3;cursor:pointer}.ask .go{background:var(--theme-accent,#2e7d32);border-color:transparent;color:#fff}.ask.cut .go{background:#c40014;border-color:#c40014}.ask button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
@media(prefers-reduced-motion:no-preference){.ask[open]{animation:askIn .18s ease-out}@keyframes askIn{from{transform:translateY(10px) scale(.97);opacity:0}}}`; document.head.append(css);
  const CUT = /मेटाउ|हटाउ|बदल्ने|साइन आउट|लगआउट|remove|delete/i;
  function show(kind, text, o) {
    return new Promise(res => {
      const d = document.createElement("dialog"), f = document.createElement("form"), p = document.createElement("p"), row = document.createElement("div"); let out = kind === "text" ? null : false, input = null; const was = document.activeElement;
      d.className = "ask" + (kind === "yes" && (o.cut ?? CUT.test(text)) ? " cut" : ""); d.setAttribute("role", "alertdialog"); d.setAttribute("data-no-i18n", ""); p.id = "askText"; d.setAttribute("aria-labelledby", "askText");
      const [head, ...rest] = String(text).split(/(?<=[?？])\s+/), T0 = window.MeroLang?.t, tr = s => en() && T0 ? T0(s) || s : s; p.textContent = tr(head); f.append(p); if (rest.length) { const s = document.createElement("small"); s.textContent = tr(rest.join(" ")); f.append(s); }
      if (kind === "text") { input = document.createElement("input"); input.type = o.type || "text"; input.value = o.value ?? ""; input.maxLength = o.max || 2000; input.setAttribute("aria-labelledby", "askText"); f.append(input); }
      const b = (t, c, go) => { const x = document.createElement("button"); x.type = go ? "submit" : "button"; x.textContent = t; if (c) x.className = c; if (!go) x.onclick = () => d.close(); row.append(x); return x; };
      if (kind !== "say") b(o.no || T("पर्दैन", "Cancel"), "no", false); const go = b(o.ok || (d.classList.contains("cut") ? T("हो", "Yes") : T("हुन्छ", "Okay")), "go", true); f.append(row); d.append(f);
      f.onsubmit = e => { e.preventDefault(); out = input ? input.value : true; d.close(); }; d.addEventListener("click", e => { if (e.target === d) d.close(); }); d.addEventListener("close", () => { d.remove(); if (was?.isConnected) was.focus?.({ preventScroll: true }); res(out); });
      document.body.append(d); d.showModal(); if (input) { input.focus(); input.select?.(); } else (d.querySelector(".cut .no") || go).focus({ preventScroll: true });
    });
  }
  const ask = (k, t, o = {}) => { const p = line.then(() => show(k, t, o)); line = p.catch(() => {}); return p; };
  window.MeroAsk = { yes: (t, o) => ask("yes", t, o), text: (t, value, o) => ask("text", t, { ...o, value }), say: (t, o) => ask("say", t, o) };
})();
