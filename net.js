/* Mero Diary · the server behind the Android app and the page on GitHub.
   Pages opened from server.py have their server at hand and this file does nothing there. Elsewhere "/api/…" goes to the address
   written in server.json on the project page (one line there puts every app online or offline), or to one the person typed in the settings.
   Nothing is sent until the person makes an online account, and the card that offers one says what goes. */
(() => {
  "use strict";
  const app = !!window.MeroNative, away = app || /\.github\.io$/.test(location.hostname); if (!away) return;
  const BUILT = "https://kali-1.tail5b0b6a.ts.net:8443";   // the same as in server.json: known from the first moment, without asking anyone
  const OWN = "mero.net.own", AUTO = "mero.net.auto", LATER = "mero.net.later2", TIMES = "mero.net.times", PAGE = "https://kabijwe.github.io/PersonalDiary-/server.json";
  const get = k => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, put = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} };
  const clean = u => { try { const x = new URL(String(u).trim().replace(/^(?!https?:)/i, "https://")); return x.protocol === "https:" && x.hostname.includes(".") ? x.origin : ""; } catch { return ""; } };
  const T = (n, e) => get("mero.lang") === "en" ? e : n, esc = s => String(s ?? "").replace(/[&<>"]/g, c => "&#" + c.charCodeAt() + ";"), $ = (s, r = document) => r.querySelector(s);
  const own = () => clean(get(OWN)), auto = () => clean(get(AUTO) || BUILT), base = () => own() || auto(), ver = $('meta[name="mero-version"]')?.content || "0", KIND = (app ? "android " : "page ") + ver;
  const real = window.fetch.bind(window), HERE = /^\/api\/(phone|track|sms|ai|log|server|admin)\b/;   // these belong to the phone the server itself runs on
  window.fetch = (u, o = {}) => {
    if (typeof u !== "string" || !u.startsWith("/api/") || HERE.test(u) || !base()) return real(u, o);
    // a call with headers of its own costs a second trip to the server; once the server has said it can read them from the body, they go there
    const h = o.headers || {}, t = /^Bearer (.+)/.exec(h.Authorization || "")?.[1], m = (o.method || "GET").toUpperCase(), text = o.body == null || typeof o.body === "string";
    if (t && text && (m === "GET" || m === "POST") && !u.startsWith("/api/media/") && (o.body || "").length < 180000 && get("mero.net.plain") === base() && (!o.body || /json/.test(h["Content-Type"] || "")) && !Object.keys(h).some(k => !/^(authorization|content-type)$/i.test(k))) return real(base() + u, { ...o, method: "POST", credentials: "omit", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ _t: t, _a: KIND, _m: m, _b: o.body || "" }) });
    return real(base() + u, { ...o, credentials: "omit", headers: { ...(o.headers || {}), "X-Mero-App": KIND } });
  };
  const mark = () => document.documentElement.classList.toggle("alone", !base());
  async function learn() { try { const c = new AbortController(), k = setTimeout(() => c.abort(), 12000), r = await real(PAGE, { cache: "no-store", signal: c.signal }); clearTimeout(k); if (!r.ok) return; const was = base(); put(AUTO, clean((await r.json()).url) || "none"); if (base() !== was) { mark(); row(); offer(); } } catch {} }
  async function works(u) { const c = new AbortController(), k = setTimeout(() => c.abort(), 15000); try { const r = await real(u + "/api/notice", { cache: "no-store", credentials: "omit", signal: c.signal }); return r.ok && "text" in await r.json(); } catch { return false; } finally { clearTimeout(k); } }

  function box(html) { const d = document.createElement("dialog"); d.className = "sy net-box"; d.setAttribute("data-no-i18n", ""); d.innerHTML = html; document.body.append(d); d.addEventListener("close", () => d.remove()); d.showModal(); return d; }
  const css = document.createElement("style"); css.textContent = `.net-box{width:min(440px,calc(100vw / var(--font-scale,1) - 28px));padding:22px 20px;border:1px solid var(--line);border-radius:22px;background:var(--paper);color:var(--ink)}.net-box::backdrop{background:#000a}.net-box h2{margin:0 0 6px;font-size:1.3rem;line-height:1.35}.net-box p{margin:0 0 12px;line-height:1.6}.net-box ul{margin:0 0 14px;padding-left:1.2em;line-height:1.6}.net-box label{display:grid;gap:4px;margin-bottom:12px;font-weight:600}.net-box label{color:var(--ink);font-size:1rem}.net-box input{color:var(--ink);font-size:1rem;width:100%;min-height:46px;box-sizing:border-box}.net-box .er{color:var(--theme-text,#c40014);font-weight:600;min-height:1.4em;margin:0 0 8px}.net-box .ac{display:grid;grid-template-columns:1fr 1.4fr;gap:10px}.net-box .ac .btn{min-height:48px;margin:0;justify-content:center}`; document.head.append(css);

  /* ── the address, in the settings ── */
  // only the one who keeps the server sees this; one who once typed another address gets a way back, without the address
  function row() {
    const keeper = (() => { try { return !!get("mero.server.token") && (JSON.parse(get("mero.server.user") || "null")?.perms || []).includes("server"); } catch { return false; } })(); if (!keeper && !own()) return void $("#netRow")?.remove();
    let b = $("#netRow"); if (!b) { const at = $('#accountCard [data-page="friends"]'); if (!at) return; b = document.createElement("button"); b.type = "button"; b.id = "netRow"; b.className = "st-row"; b.setAttribute("data-no-i18n", ""); at.after(b); } b.onclick = keeper ? place : home;
    b.innerHTML = `<span>${keeper ? T("सर्भरको ठेगाना", "Server address") : T("एपकै सर्भरमा फर्कनुहोस्", "Go back to the app’s own server")}</span><i>›</i>`;
  }
  async function home() { if (!await window.MeroAsk.yes(T("एपकै सर्भरमा फर्कने? फेरि लगइन गर्नुपर्छ। यो फोनको डायरी रहन्छ।", "Go back to the app’s own server? You will sign in again. The diary on this phone stays."))) return; put(OWN, ""); put("mero.server.token", ""); put("mero.server.user", ""); location.reload(); }
  function place() {
    const d = box(`<form novalidate><h2>${T("सर्भरको ठेगाना", "Server address")}</h2><p>${base() ? `${T("अहिले", "Now")}: <b>${esc(new URL(base()).host)}</b><br>` : ""}${T("साथी, सिंक र अनलाइन ब्याकअप यही सर्भरबाट चल्छ। डायरी चलाउन यो नभए पनि हुन्छ।", "Friends, sync and online backup run through this server. The diary works without one.")}</p><label>${T("HTTPS ठेगाना", "HTTPS address")}<input name="u" type="url" inputmode="url" autocapitalize="none" autocomplete="off" placeholder="https://" value="${esc(own())}"></label>${auto() ? `<p>${T("खाली राखे एपकै सर्भर चल्छ।", "Leave empty to use the app’s own server.")}</p>` : ""}<p class="er" role="alert"></p><div class="ac"><button type="button" class="btn secondary" data-x>${T("रद्द", "Cancel")}</button><button class="btn primary">${T("जाँचेर राख्नुहोस्", "Check and keep")}</button></div></form>`), f = $("form", d), er = $(".er", d);
    $("[data-x]", d).onclick = () => d.close(); f.onsubmit = async e => {
      e.preventDefault(); const v = f.u.value.trim(), u = v && clean(v), b = $(".primary", d); if (v && !u) { er.textContent = T("ठेगाना https:// बाट सुरु हुनुपर्छ।", "The address must begin with https://."); return; }
      if (u) { b.disabled = true; er.textContent = T("जाँच्दै…", "Checking…"); if (!await works(u)) { b.disabled = false; er.textContent = T("यो ठेगानामा Mero Diary को सर्भर भेटिएन।", "No Mero Diary server was found there."); return; } }
      const was = base(); put(OWN, u); if (base() !== was) { put("mero.server.token", ""); put("mero.server.user", ""); } location.reload();   // a token of one server is never shown to another
    };
  }

  /* ── the offer of an online account ── */
  let secret = "";
  const free = () => window.MeroApp && window.MeroFriends && !$(".auth-wrap") && !$("dialog[open]") && !document.hidden && !document.body.classList.contains("trip-full");
  function offer(now) {
    if (!base() || get("mero.server.token") || +get(LATER) > Date.now()) return; let n = 0;
    const w = setInterval(async () => { if (++n > 90) return clearInterval(w); if (!free() || get("mero.server.token")) return; clearInterval(w); if (await works(base()) && free()) card(); }, now ? 1000 : 2500);
  }
  function card() {
    const a = window.MeroAuth?.account?.() || {}, d = box(`<form novalidate><h2>${T("इमेल राखेर अनलाइन खाता बनाउने?", "Add your email and make an online account?")}</h2><p>${T("पासवर्ड बिर्सिए इमेलमा कोड आउँछ, साथी जोड्न र फोन हराए डायरी फर्काउन सकिन्छ। सर्भर आफैँ जोडिएको छ।", "A code comes by email if you forget the password, you can add friends, and get your diary back if you lose the phone. The server is already connected.")}</p>
      <p><b>${T("सर्भरमा जाने कुरा", "What goes to the server")}:</b></p><ul><li>${T("अहिले: नाम, इमेल, पासवर्डको जाँच्ने चिह्न, प्रोफाइल फोटो, एपको संस्करण र फोनको मोडल", "Now: name, email, a check value of the password, profile photo, app version and phone model")}</li><li>${T("नाम र फोटो अरू सदस्यले साथी थप्न देख्छन्, पछि बन्द गर्न मिल्छ।", "Other members see your name and photo so they can add you; you can turn that off later.")}</li><li>${T("डायरी हरेक दिन, फोनमै लक भएर। तपाईंको पासवर्डले मात्र खुल्छ, सर्भर चलाउनेले पढ्न सक्दैन। सेटिङमा बन्द गर्न मिल्छ।", "Your diary every day, locked on the phone. Only your password opens it, the one who runs the server cannot read it. You can turn it off in the settings.")}</li><li>${T("तपाईंले साथीलाई देखाएका पाना, पठाएका सन्देश, र सिंक खोले डायरीका कुरा। सर्भर चलाउनेले यी हेर्न सक्छ।", "Pages you show to friends, messages you send and, if you turn on sync, your diary. The person who runs the server could see these.")}</li><li>${T("निजी पाना सिंक नखोलेसम्म फोनमै रहन्छ।", "Private pages stay on the phone unless you turn on sync.")}</li></ul>
      <label>${T("नाम", "Name")}<input name="n" maxlength="60" autocomplete="name" value="${esc(a.name)}"></label><label>${T("इमेल", "Email")}<input name="e" type="email" autocomplete="email" autocapitalize="none" value="${esc(a.email)}"></label><label ${secret ? "hidden" : ""}>${T("डायरीकै पासवर्ड", "Your diary password")}<input name="p" type="password" autocomplete="current-password" value=""></label>
      <p class="er" role="alert"></p><div class="ac"><button type="button" class="btn secondary" data-x>${T("पछि", "Later")}</button><button class="btn primary">${T("खाता बनाउनुहोस्", "Make account")}</button></div></form>`), f = $("form", d), er = $(".er", d), b = $(".primary", d);
    if (secret) $("label[hidden]", d).style.display = "none"; let done = false; d.addEventListener("close", () => { secret = ""; if (!done) { const k = +get(TIMES) + 1; put(TIMES, String(k)); put(LATER, String(Date.now() + (k < 3 ? 2 : 30) * 864e5)); } }); $("[data-x]", d).onclick = () => d.close();
    f.onsubmit = async e => {
      e.preventDefault(); const p = secret || f.p.value; if (!f.n.value.trim() || !/^\S+@\S+\.\S+$/.test(f.e.value.trim())) { er.textContent = T("नाम र सही इमेल लेख्नुहोस्।", "Enter a name and a valid email."); return; } if (p.length < 6) { er.textContent = T("पासवर्ड लेख्नुहोस्।", "Enter the password."); return; }
      b.disabled = true; er.textContent = T("बनाउँदै…", "Making it…");
      try { await window.MeroFriends.join({ name: f.n.value.trim(), email: f.e.value.trim().toLowerCase(), password: p, listed: true }); done = true; d.close(); window.MeroBackup?.begin(p).catch(() => {}); window.MeroApp.toast(T("अनलाइन खाता तयार भयो।", "Your online account is ready.")); } catch (x) { er.textContent = x.noServer || !x.status ? T("सर्भर भेटिएन। पछि फेरि प्रयास गर्नुहोस्।", "The server did not answer. Please try later.") : x.message; b.disabled = false; if (x.status === 401) { secret = ""; const l = f.p.closest("label"); l.hidden = false; l.style.display = ""; f.p.focus(); } }
    };
  }
  // someone who just started without an email is left alone for a day; one whose email did not reach the server is asked at once
  window.addEventListener("mero:auth-signup", e => { if (get("mero.server.token")) return; if (!window.MeroAuth?.account?.()?.email) return put(LATER, String(Date.now() + 864e5)); secret = e.detail?.password || ""; offer(true); }); window.addEventListener("mero:auth-login", e => { if (get("mero.server.token")) return; secret = e.detail?.password || ""; offer(); });

  // an account that kept its diary on the server before, now on this phone: bring it here only when asked to
  async function before() {
    const t = get("mero.server.token"); if (!t || !base() || get("mero.sync.on") || get("mero.net.asked")) return;
    try { const r = await window.fetch("/api/sync/info", { headers: { Authorization: "Bearer " + t } }); if (!r.ok) return; const n = Object.values((await r.json()).kinds || {}).reduce((a, b) => a + b, 0); if (!n) return;
      if (!free()) return void setTimeout(before, 15000); put("mero.net.asked", "1");
      if (await window.MeroAsk.yes(T("तपाईंको खाताको डायरी सर्भरमा भेटियो। यो फोनको डायरीसँग मिलाउने? केही हराउँदैन: सर्भरका पाना यहाँ आउँछन्, यहाँका सर्भरमा जान्छन्। दोहोरिएका पाना एउटै रहन्छन्।", "Your account's diary was found on the server. Merge it with the one on this phone? Nothing is lost: the pages on the server come here, those here go to the server."), { ok: T("दुवै मिलाउनुहोस्", "Merge both"), no: T("अहिले होइन", "Not now") })) { put("mero.sync.on", "1"); location.reload(); } } catch {}
  }
  mark(); window.MeroNet = { get base() { return base(); }, get on() { return !!base(); }, place, row, card, learn, plain: () => put("mero.net.plain", base()), url: p => base() + p };
  const start = () => { row(); learn(); offer(); setTimeout(before, 9000); }; document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : setTimeout(start, 0);
})();
