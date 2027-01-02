/* Mero Diary · every size of screen: a wide phone, a folding one and a tablet show the phone's page, only larger (--scr, beside the chosen letter size),
   and a screen that lies on its side has the calendar on the left and the buttons on the right (wide.css part in theme.css). An ordinary phone, up to 440 wide, is not touched. */
(() => {
  "use strict";
  const root = document.documentElement, tall = {}, touch = matchMedia("(pointer:coarse)"); let was = "";
  const scale = (w, h) => w < 440 ? 1 : Math.round(Math.min(1.5, Math.max(1, w > h ? Math.min(w / 940, h / 560) : Math.min(w / 420, h / 820))) * 50) / 50;
  // the keyboard takes from the height: the tallest the window has been at this width counts
  function fit() { const w = innerWidth, h = tall[w] = Math.max(tall[w] || 0, innerHeight), v = touch.matches ? String(scale(w, h)) : "1"; if (v === was) return; was = v; v === "1" ? root.style.removeProperty("--scr") : root.style.setProperty("--scr", v); }
  fit(); addEventListener("resize", fit); touch.addEventListener?.("change", fit);
  // the first time, the letters are as large as the phone's own: someone who reads large letters everywhere needs them here too
  async function first() {
    if (!window.MeroNative || localStorage.getItem("mero.font.phone")) return; const S = window.MeroApp?.state?.settings; if (!S) return setTimeout(first, 1500); let f = 0; try { f = +await window.MeroNative.call("phone.font"); } catch { return; } if (!f) return; try { localStorage.setItem("mero.font.phone", String(f)); } catch {}
    if (f < 1.1 || (S.fontScale && S.fontScale !== "normal")) return; S.fontScale = f >= 1.25 ? "xlarge" : "large"; root.dataset.fontScale = S.fontScale; const e = document.querySelector("#settingFontScale"); if (e) e.value = S.fontScale; window.MeroApp.persist?.(); window.MeroApp.toast?.(localStorage.getItem("mero.lang") === "en" ? "Letters are as large as on your phone. Settings can change them." : "अक्षर फोनजस्तै ठूलो राखियो। सेटिङबाट फेर्न मिल्छ।");
  }
  setTimeout(first, 2500); window.MeroWide = { scale, fit, first };
})();
