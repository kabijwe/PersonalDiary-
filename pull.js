/* Mero Diary · pull the page down from its top to bring what is new: friends' pages, talks, the radio, the weather, a new version of the app. */
(() => {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, page = () => $(".page.active")?.id.replace("page-", "") || "home";
  const NEED = 76, FAR = 120, OUT = "input,textarea,select,canvas,video,audio,dialog,[contenteditable=true],.leaflet-container,.rd-dial,.lpg-stage,.mobile-nav,.sidebar"; let y0 = null, x0 = 0, at = 0, busy = false, box = null;
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  function ring() { if (box) return box; box = document.createElement("div"); box.id = "pull"; box.setAttribute("role", "status"); box.setAttribute("data-no-i18n", ""); box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.200-5.100M19 4v4.500h-4.500"/></svg><span></span>'; document.body.append(box); return box; }
  const move = (d, say = "") => { const b = ring(); b.style.transform = `translate(-50%, ${Math.round(d) - 64}px)`; b.style.opacity = d > 8 ? 1 : 0; $("#pull svg").style.rotate = busy ? "" : d * 3 + "deg"; b.classList.toggle("ready", d >= NEED); const s = $("#pull span"); if (s.textContent !== say) s.textContent = say; };
  // something inside the page that is itself scrolled down goes up first
  const inner = e => { for (let x = e.target; x && x !== document.body; x = x.parentElement) if (x.scrollTop > 0) return true; return false; };
  document.addEventListener("touchstart", e => { y0 = null; if (busy || e.touches.length !== 1 || scrollY > 1 || $("dialog[open]") || $(".auth-wrap") || document.body.classList.contains("trip-full") || e.target.closest?.(OUT) || inner(e)) return; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; at = 0; }, { passive: true });
  document.addEventListener("touchmove", e => {
    if (y0 === null || busy) return; const y = e.touches[0].clientY - y0, x = Math.abs(e.touches[0].clientX - x0); if (e.touches.length > 1 || scrollY > 1 || y < 0 || (!at && x > y)) { if (at) move(0); at = 0; if (y < 0 || x > y) y0 = null; return; } if (y < 10) return;
    if (e.cancelable) e.preventDefault(); const was = at; at = FAR * (1 - Math.exp(-(y - 10) / 130)); if (at >= NEED && was < NEED) navigator.vibrate?.(12); move(at, at >= NEED ? T("छोड्नुहोस्", "Let go") : T("तलतिर तान्नुहोस्", "Pull down"));
  }, { passive: false });
  const end = () => { if (y0 === null) return; y0 = null; if (at >= NEED) go(); else if (at) move(0); at = 0; };
  document.addEventListener("touchend", end); document.addEventListener("touchcancel", () => { y0 = null; if (at) move(0); at = 0; });
  async function go() {
    if (busy) return; busy = true; box?.classList.add("on"); move(NEED, T("ताजा गर्दै…", "Refreshing…")); ring().classList.add("on"); const p = page(), H = window.MeroHub, F = window.MeroFriends, v = $("#page-feed")?.dataset.view, t0 = Date.now(), jobs = []; if (navigator.onLine === false) await window.MeroOnline?.look();      // the phone's "no" is tried first
    const job = f => { try { jobs.push(Promise.resolve(f())); } catch {} };
    if (p === "feed" && v === "friends") job(() => window.MeroFeed.again()); else if (p === "feed") job(() => window.MeroFeed.show(v || "mine")); if (p === "friends") { job(() => F.reload()); job(() => H.chats()); } if (F?.token) { job(() => window.MeroNear?.look()); job(() => window.MeroRadio?.look()); job(() => window.MeroTalk?.look()); }
    if (!["feed", "friends"].includes(p)) job(() => app().refresh?.(p)); if (window.MeroUpdate) job(() => window.MeroUpdate.look()); dispatchEvent(new CustomEvent("mero:pull", { detail: p }));
    await Promise.race([Promise.allSettled(jobs), new Promise(r => setTimeout(r, 9000))]); const off = navigator.onLine === false; await new Promise(r => setTimeout(r, Math.max(0, 700 - (Date.now() - t0))));
    busy = false; box.classList.remove("on"); move(NEED - 10, off ? T("इन्टरनेट छैन", "No internet") : T("ताजा भयो", "Up to date")); setTimeout(() => { if (y0 === null && !busy) move(0); }, off ? 1500 : 650);
  }
  const css = document.createElement("style"); css.textContent = `html{overscroll-behavior-y:contain}#pull{position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top));z-index:70;display:flex;align-items:center;gap:10px;min-height:46px;padding:0 18px 0 12px;border-radius:23px;background:var(--paper);color:var(--ink);border:1px solid var(--line);box-shadow:0 4px 16px #0003;font:600 1rem/1.3 Mukta,sans-serif;white-space:nowrap;opacity:0;pointer-events:none;transform:translate(-50%,-64px)}#pull svg{width:26px;height:26px;fill:none;stroke:var(--theme-text,var(--theme-accent,#2e7d32));stroke-width:2.200;stroke-linecap:round;stroke-linejoin:round}@media(prefers-reduced-motion:no-preference){#pull:not(:active){transition:opacity .2s}#pull.on{transition:transform .2s}#pull.on svg{animation:pullturn .8s linear infinite}}@keyframes pullturn{to{transform:rotate(360deg)}}`; document.head.append(css);
  window.MeroPull = { go };
})();
