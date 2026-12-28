/* A microphone wherever something is written: it appears inside the box while the box is being written in.
   Not for passwords, dates, phone numbers or boxes that already have their own. In a number box the spoken amount is kept. */
(() => {
  "use strict";
  const T = (n, e) => localStorage.getItem("mero.lang") === "en" ? e : n; if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) return;
  const b = document.createElement("button"); b.type = "button"; b.id = "micAll"; b.className = "tn-mic"; b.hidden = true; b.tabIndex = -1; b.dataset.noI18n = ""; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  let box = null, frame = 0;
  const KIND = /^(text|search|number|)$/, NO = "[type=password],[data-no-mic],#shAmt,[autocomplete=one-time-code],[autocomplete=username],[autocomplete=email],[inputmode=email],[inputmode=tel],[inputmode=url]";
  function fits(x) {
    if (!x || x.readOnly || x.disabled || x.isContentEditable || !(x.tagName === "TEXTAREA" || x.tagName === "INPUT" && KIND.test(x.getAttribute("type") || "")) || x.matches(NO) || x.closest(".auth-wrap")) return false;
    if ([...x.parentElement?.children || []].some(c => c !== b && c.matches(".tn-mic")) || x.id && document.querySelector(`.tn-mic[data-tn-for="#${CSS.escape(x.id)}"]`)) return false; return x.getBoundingClientRect().width >= 110;
  }
  function place() {
    if (!box?.isConnected || document.activeElement !== box) return hide(); const host = box.closest("dialog") || document.body; if (b.parentNode !== host) host.append(b); b.hidden = false; const r = box.getBoundingClientRect();
    b.style.left = b.style.top = "0px"; const o = b.getBoundingClientRect(), z = o.width / b.offsetWidth || 1, tall = r.height > 70; b.style.left = (r.right - o.left - o.width - 2 * z) / z + "px"; b.style.top = ((tall ? r.bottom - o.height - 2 * z : r.top + (r.height - o.height) / 2) - o.top) / z + "px";
    b.classList.toggle("off", r.bottom < 0 || r.top > innerHeight);
  }
  const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(place); };
  function hide() { if (box) box.style.removeProperty("padding-right"); box = null; b.hidden = true; }
  document.addEventListener("focusin", e => { if (e.target === b) return; if (box && box !== e.target) hide(); if (!fits(e.target)) return; box = e.target; b.ariaLabel = T("बोलेर लेख्नुहोस्", "Speak"); box.style.setProperty("padding-right", "46px", "important"); soon(); });
  document.addEventListener("focusout", () => setTimeout(() => { if (box && document.activeElement !== box && !b.classList.contains("on")) hide(); }, 150));
  ["scroll", "resize", "input"].forEach(n => addEventListener(n, () => box && soon(), true)); window.visualViewport?.addEventListener("resize", () => box && soon());
  b.addEventListener("pointerdown", e => e.preventDefault());   // the box keeps the keyboard
  b.addEventListener("click", e => {
    e.preventDefault(); e.stopPropagation(); const x = box; if (!x) return; if (x.type !== "number") return window.MeroTripNow?.listen(() => x.isConnected ? x : null, b);
    const say = { value: "", dispatchEvent() {} }; window.MeroTripNow?.listen(() => say, b, w => { const v = window.MeroTripNow.cost(w, "spent") || +(String(w).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).match(/\d+(\.\d+)?/) || [0])[0]; if (v && x.isConnected) { x.value = v; x.dispatchEvent(new Event("input", { bubbles: true })); x.dispatchEvent(new Event("change", { bubbles: true })); } });
  });
  window.MeroMic = { fits, get box() { return box; } };
})();
