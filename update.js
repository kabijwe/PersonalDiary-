/* Mero Diary · नयाँ संस्करण (GitHub बाट दिइने Android app): looks whenever the app is opened (at most every half hour), shows a strip above the page until it is taken, brings it when asked. Google Play's edition has its own way and shows nothing here. */
(() => {
  "use strict";
  const N = window.MeroNative; if (!N?.call) return;
  const $ = (s, r = document) => r.querySelector(s), T = (n, e) => localStorage.getItem("mero.lang") === "en" ? e : n, np = v => T(String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]), String(v)), mine = +$('meta[name="mero-version"]')?.content || 0;
  const LAST = "mero.up.last", LATER = "mero.up.later"; let newest = 0, can = false, box = null;
  const free = () => window.MeroApp && !$(".auth-wrap") && !$("dialog[open]") && !document.hidden && !document.body.classList.contains("trip-full");
  async function look() { const r = await N.call("update.look"); can = !!r?.can; newest = +r?.newest || 0; try { localStorage.setItem(LAST, String(Date.now())); } catch {} row(); return newest > mine; }
  // a strip under the top bar of every page: one touch and the new version comes
  function strip() {
    const top = $(".topbar"), on = can && newest > mine; let b = $("#upStrip"); if (!on) return void b?.remove(); if (!top || b) return;
    b = document.createElement("button"); b.type = "button"; b.id = "upStrip"; b.setAttribute("data-no-i18n", ""); b.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;width:calc(100% - 24px);min-height:52px;margin:10px 12px 0;padding:6px 8px 6px 18px;border:0;border-radius:26px;background:var(--theme-accent,#c40014);color:#fff;font:600 1rem/1.35 Mukta,sans-serif;text-align:left;box-sizing:border-box";
    b.innerHTML = `<span>${T("नयाँ संस्करण ", "New version ")}${np(newest)}${T(" आयो", " is here")}</span><span style="flex:none;padding:8px 16px;border-radius:20px;background:#fff;color:#1a1a1a">${T("अपडेट गर्नुहोस्", "Update")}</span>`; b.onclick = () => card(true); top.after(b);
  }
  function row() {
    strip();
    const at = $("#netRow") || $('#accountCard [data-page="friends"]'); let b = $("#upRow"); if (!can) return void b?.remove(); if (!at) return;
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "upRow"; b.className = "st-row"; b.setAttribute("data-no-i18n", ""); at.after(b); b.onclick = async () => { if (newest > mine) return card(); try { const y = await look(); y ? card() : window.MeroApp.toast(T("यही सबैभन्दा नयाँ संस्करण हो।", "This is the newest version.")); } catch { window.MeroApp.toast(T("जाँच्न सकिएन। इन्टरनेट हेर्नुहोस्।", "Could not check. Look at the internet connection.")); } }; }
    b.innerHTML = `<span>${newest > mine ? T("नयाँ संस्करण आएको छ: ", "New version: ") + np(newest) : T("एपको संस्करण: ", "App version: ") + np(mine)}</span><i>›</i>`;
  }
  function card(go) {
    if (box?.isConnected) return; const d = box = document.createElement("dialog"); d.className = "sy net-box"; d.setAttribute("data-no-i18n", "");
    d.innerHTML = `<h2>${T("नयाँ संस्करण आयो", "A new version is here")}</h2><p>${T(`संस्करण ${np(newest)} (अहिले ${np(mine)})। करिब १८ MB। तपाईंका पाना र फोटो जस्ताको तस्तै रहन्छन्।`, `Version ${newest} (now ${mine}). About 18 MB. Your pages and photos stay as they are.`)}</p><p class="er" role="status"></p><progress max="100" value="0" hidden style="width:100%;margin-bottom:12px"></progress><div class="ac"><button type="button" class="btn secondary" data-x>${T("पछि", "Later")}</button><button type="button" class="btn primary" data-y>${T("अपडेट गर्नुहोस्", "Update")}</button></div>`;
    document.body.append(d); d.showModal(); const er = $(".er", d), bar = $("progress", d), y = $("[data-y]", d), far = e => { bar.value = e.detail; er.textContent = T(`ल्याउँदै… ${np(e.detail)}%`, `Downloading… ${e.detail}%`); };
    d.addEventListener("close", () => { window.removeEventListener("mero:update", far); try { localStorage.setItem(LATER, newest + ":" + (Date.now() + 2 * 864e5)); } catch {} d.remove(); }); $("[data-x]", d).onclick = () => d.close();
    let tried = false; y.onclick = async () => {
      y.disabled = true; bar.hidden = false; er.textContent = T("ल्याउँदै…", "Downloading…"); window.addEventListener("mero:update", far);
      try { await window.MeroStore?.flush?.(); const r = await N.call("update.get"); if (r === "ask") { const back = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", back); if (d.isConnected && !tried) { tried = true; setTimeout(() => y.click(), 500); } }; document.addEventListener("visibilitychange", back); } er.textContent = r === "ready" ? T("फोनले सोधेपछि “Update” थिच्नुहोस्।", "Tap “Update” when the phone asks.") : r === "ask" ? T("यो एपलाई “Allow from this source” दिएर फर्कनुहोस्, अपडेट आफैँ अघि बढ्छ।", "Turn on “Allow from this source” for this app, then come back: it goes on by itself.") : T("यही सबैभन्दा नयाँ संस्करण हो।", "This is the newest version."); }
      catch { er.textContent = T("ल्याउन सकिएन। इन्टरनेट हेरेर फेरि थिच्नुहोस्।", "Could not download. Check the internet and tap again."); }
      bar.hidden = true; y.disabled = false; window.removeEventListener("mero:update", far);
    };
    if (go) y.click();
  }
  async function now() {
    if (navigator.onLine === false) return; let l = 0; try { l = +localStorage.getItem(LAST) || 0; } catch {} if (Date.now() - l < 18e5 && l <= Date.now() && can) return;
    try { if (!await look()) return; } catch { return; } const [v, t] = (localStorage.getItem(LATER) || "").split(":"); if (+v === newest && +t > Date.now()) return;
    let n = 0; const w = setInterval(() => { if (++n > 60) clearInterval(w); else if (free()) { clearInterval(w); card(); } }, 3000);
  }
  setTimeout(now, 4000); setInterval(() => { if (!document.hidden) now(); }, 18e5); document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(now, 2500); });
  window.MeroUpdate = { look, card };
})();
