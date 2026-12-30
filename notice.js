/* Mero Diary · a word from the keeper of the server: shown once to those with an online account, never without one. */
(() => {
  "use strict";
  const KEY = "mero.notice.seen";
  async function look() {
    try {
      if (window.MeroNative || !localStorage.getItem("mero.server.token") || document.hidden) return; if (document.querySelector(".auth-wrap, dialog[open]")) return setTimeout(look, 20000);
      const r = await fetch("/api/notice"); if (!r.ok) return; const d = await r.json(); if (!d.id || localStorage.getItem(KEY) === d.id) return; localStorage.setItem(KEY, d.id); await window.MeroAsk.say(d.text, { title: "Mero Diary" });
    } catch {}
  }
  setTimeout(look, 6000);
  window.MeroNotice = { look };
})();
