/* Mero Diary · the letter of one's name for the pen that writes while the app opens (index.html, and PenCover.java on the phone).
   The same letter as the logo and the app's icon: प्र for Pramod, न for Narendra. Its outline and the ways of the hand lie ready in img/akshar (android/pens.py);
   the one that is needed is fetched once and stays on the phone. A diary without a name keeps "मेरो". */
(() => {
  "use strict";
  const KEY = "mero.pen", read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, $ = () => document.getElementById("brandMark"); let busy = "", told = null;
  const code = t => [...t].map(c => (c.codePointAt(0) - 0x900).toString(16).padStart(2, "0")).join("");
  const tries = t => { const bare = t.replace(/[\u093e-\u094c]$/, ""), sign = t.slice(bare.length), one = [...t][0]; return [...new Set([t, bare, one + sign, one])].filter(x => /^[\u0900-\u097f]+$/.test(x)); };      // प्ली → प्ल → पी → प
  async function fit() {
    const m = $()?.textContent.trim() || ""; if (!m || m === "मेरो") { localStorage.removeItem(KEY); return; } if (read()?.m === m || busy === m) return; busy = m;
    try { for (const t of tries(m)) { const r = await fetch("img/akshar/" + code(t) + ".json"); if (r.status === 404) continue; if (!r.ok) break; const p = await r.json(); if (!p.w || !p.s?.length || $()?.textContent.trim() !== m) break; try { localStorage.setItem(KEY, JSON.stringify({ m, ...p })); } catch {} told?.(); return; } localStorage.removeItem(KEY); } catch {} finally { busy = ""; }
  }
  const boot = () => { const m = $(); if (!m) return setTimeout(boot, 400); let t = 0; const soon = () => { clearTimeout(t); t = setTimeout(fit, 900); }; new MutationObserver(soon).observe(m, { childList: true, characterData: true, subtree: true }); addEventListener("online", soon); soon(); };
  window.MeroPen = { get: read, fit, tries, code, set onnew(f) { told = f; } }; boot();
})();
