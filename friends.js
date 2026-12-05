/* Mero Diary · साथीहरू — talks to server.py (PostgreSQL). Works only when the app is served by server.py. */
(function () {
  "use strict";
  const TOKEN_KEY = "mero.server.token", USER_KEY = "mero.server.user", PENDING_ADD = "mero.server.pendingAdd";
  const $ = s => document.querySelector(s);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toast = msg => { const el = $("#toast"); if (!el) return alert(msg); el.textContent = msg; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2600); };
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);

  let token = localStorage.getItem(TOKEN_KEY) || "";
  let me = null; try { me = JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { me = null; }
  let serverOk = null, authTab = "login", resetEmail = "", searchTimer = 0;

  async function api(method, path, body) {
    const res = await fetch(path, {
      method, cache: "no-store",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    let data = null;
    try { data = await res.json(); } catch { throw Object.assign(new Error("server.py चलेको छैन।"), { noServer: true }); }
    if (res.status === 401 && token && !path.includes("/login") && !path.includes("/reset")) setSession("", null);
    if (!res.ok) throw Object.assign(new Error(data.error || "समस्या आयो।"), { status: res.status });
    return data;
  }
  function setSession(t, u) {
    token = t || ""; me = u || null;
    if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY);
    if (me) localStorage.setItem(USER_KEY, JSON.stringify(me)); else localStorage.removeItem(USER_KEY);
  }

  /* ---------- rendering ---------- */
  const root = () => $("#friendsRoot");

  async function render() {
    const box = root(); if (!box) return;
    if (!token) { serverOk = await checkServer(); return renderAuth(); }
    try {
      const r = await api("GET", "/api/me"); me = r.user; localStorage.setItem(USER_KEY, JSON.stringify(me)); serverOk = true;
    } catch (e) {
      if (e.noServer || e.status === 503) { serverOk = false; return renderNoServer(e.status === 503); }
      if (!token) return renderAuth();
    }
    renderHome();
    flushPendingAdd();
  }
  async function checkServer() {
    try { await api("GET", "/api/me"); return true; } catch (e) { return !e.noServer && e.status !== 503; }
  }

  function renderNoServer(dbDown) {
    root().innerHTML = `<div class="fr-card fr-warn">
      <h3>${dbDown ? "PostgreSQL चलेको छैन" : "सर्भर चलेको छैन"}</h3>
      <p>साथी खोज्न, थप्न र इमेलबाट पासवर्ड रिसेट गर्न एप <b>server.py</b> बाट खोल्नुपर्छ।</p>
      <pre>${dbDown ? "pg_ctl -D $PREFIX/var/lib/postgresql start" : "cd ~/kabijwe\npython server.py"}</pre>
      <p class="tiny muted">पहिलो पटक भए README को “साथीहरू र PostgreSQL” खण्ड हेर्नुहोस्।</p>
      <button class="btn secondary" type="button" id="frRetry">फेरि जाँच्नुहोस्</button></div>`;
    $("#frRetry").onclick = render;
  }

  function renderAuth() {
    if (serverOk === false) return renderNoServer(false);
    const tabs = [["login", "लगइन"], ["signup", "नयाँ खाता"], ["forgot", "पासवर्ड बिर्सनुभयो?"]];
    let form = "";
    if (authTab === "login") form = `
      <label>इमेल<input type="email" id="frEmail" autocomplete="email" required></label>
      <label>पासवर्ड<input type="password" id="frPass" autocomplete="current-password" required></label>
      <button class="btn primary" type="submit">लगइन गर्नुहोस्</button>`;
    else if (authTab === "signup") form = `
      <label>नाम (साथीहरूले देख्ने)<input id="frName" maxlength="60" required></label>
      <label>इमेल<input type="email" id="frEmail" autocomplete="email" required></label>
      <label>पासवर्ड (कम्तीमा ६ अक्षर)<input type="password" id="frPass" autocomplete="new-password" minlength="6" required></label>
      <button class="btn primary" type="submit">खाता बनाउनुहोस्</button>`;
    else if (!resetEmail) form = `
      <p class="muted small">खाता बनाउँदा राखेको इमेल लेख्नुहोस्। त्यहाँ ६ अङ्कको कोड आउँछ।</p>
      <label>इमेल<input type="email" id="frEmail" autocomplete="email" required></label>
      <button class="btn primary" type="submit">कोड पठाउनुहोस्</button>`;
    else form = `
      <p class="muted small"><b>${esc(resetEmail)}</b> मा पठाइएको कोड र नयाँ पासवर्ड लेख्नुहोस्।</p>
      <label>६ अङ्कको कोड<input id="frCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code" required></label>
      <label>नयाँ पासवर्ड<input type="password" id="frPass" autocomplete="new-password" minlength="6" required></label>
      <button class="btn primary" type="submit">पासवर्ड बदल्नुहोस्</button>
      <button class="btn secondary" type="button" id="frResend">कोड फेरि पठाउनुहोस्</button>`;
    root().innerHTML = `<div class="fr-card">
      <div class="fr-tabs">${tabs.map(([k, l]) => `<button type="button" data-frtab="${k}" class="${k === authTab ? "on" : ""}">${l}</button>`).join("")}</div>
      <form id="frAuthForm" class="fr-form">${form}<p class="fr-msg" id="frMsg" role="status"></p></form>
      <p class="tiny muted">यो खाता साथीहरूसँग जोडिनका लागि हो। डायरी पहिलेजस्तै यही फोनमा निजी रहन्छ; “साथीहरू” वा “सार्वजनिक” छानेका पोस्ट मात्र सर्भरमा जान्छन्।</p></div>`;
    root().querySelectorAll("[data-frtab]").forEach(b => b.onclick = () => { authTab = b.dataset.frtab; resetEmail = ""; renderAuth(); });
    $("#frAuthForm").onsubmit = onAuthSubmit;
    const resend = $("#frResend"); if (resend) resend.onclick = () => sendReset(resetEmail);
  }

  async function onAuthSubmit(e) {
    e.preventDefault();
    const msg = $("#frMsg"), btn = e.target.querySelector("button[type=submit]");
    msg.textContent = ""; btn.disabled = true;
    try {
      if (authTab === "login") {
        const r = await api("POST", "/api/login", { email: $("#frEmail").value, password: $("#frPass").value });
        setSession(r.token, r.user); toast(`स्वागत छ, ${r.user.name}!`); render(); syncAll(true);
      } else if (authTab === "signup") {
        const r = await api("POST", "/api/signup", { name: $("#frName").value, email: $("#frEmail").value, password: $("#frPass").value });
        setSession(r.token, r.user); toast("खाता बन्यो · तपाईंको साथी कोड " + r.user.code); render(); syncAll(true);
      } else if (!resetEmail) {
        await sendReset($("#frEmail").value.trim());
      } else {
        const r = await api("POST", "/api/reset/confirm", { email: resetEmail, code: $("#frCode").value, password: $("#frPass").value });
        setSession(r.token, r.user); resetEmail = ""; authTab = "login"; toast("पासवर्ड बदलियो।"); render();
      }
    } catch (err) {
      if (err.noServer) { serverOk = false; return renderNoServer(false); }
      msg.textContent = err.message;
    } finally { btn.disabled = false; }
  }
  async function sendReset(email) {
    const msg = $("#frMsg");
    try {
      const r = await api("POST", "/api/reset/request", { email });
      resetEmail = email; renderAuth(); $("#frMsg").textContent = r.message;
    } catch (err) { if (msg) msg.textContent = err.message; }
  }

  function renderHome() {
    const link = `${location.origin}${location.pathname}?add=${encodeURIComponent(me.code)}`;
    root().innerHTML = `
      <div class="fr-card fr-me">
        <div class="fr-avatar">${esc((me.name || "?").trim().charAt(0))}</div>
        <div class="fr-me-main"><b>${esc(me.name)}</b><small>${esc(me.email || "")}</small></div>
        <button class="small-btn" type="button" id="frLogout">लगआउट</button>
        <div class="fr-code-box">
          <span class="eyebrow">मेरो साथी कोड</span>
          <strong id="frMyCode">${esc(me.code)}</strong>
          <div class="button-row"><button class="btn secondary" type="button" id="frCopy">कोड कपी</button><button class="btn secondary" type="button" id="frShare">लिङ्क सेयर</button></div>
        </div>
      </div>
      <div class="fr-card">
        <h3>साथी खोज्नुहोस्</h3>
        <input type="search" id="frSearch" placeholder="नाम, इमेल वा साथी कोड (KBJ-…)" autocomplete="off">
        <div id="frResults" class="fr-list"></div>
      </div>
      <div class="fr-card" id="frIncomingCard" hidden><h3>साथी अनुरोधहरू</h3><div id="frIncoming" class="fr-list"></div></div>
      <div class="fr-card"><h3>मेरा साथीहरू <span class="fr-count" id="frCount"></span></h3><div id="frFriends" class="fr-list"></div>
        <div id="frOutgoingWrap" hidden><p class="eyebrow fr-sub">पठाइएका अनुरोध</p><div id="frOutgoing" class="fr-list"></div></div></div>
      <div class="fr-card"><div class="fr-feed-head"><h3>साथीहरूका पानाहरू</h3><button class="small-btn" type="button" id="frSync">⟳ सिंक</button></div>
        <div id="frFeed" class="fr-feed"><p class="muted small">लोड हुँदैछ…</p></div></div>`;
    $("#frLogout").onclick = async () => { try { await api("POST", "/api/logout"); } catch {} setSession("", null); authTab = "login"; render(); };
    $("#frCopy").onclick = () => copy(me.code, "साथी कोड कपी भयो।");
    $("#frShare").onclick = async () => {
      const text = `Mero Diary मा मलाई साथी बनाउनुहोस् · कोड ${me.code}`;
      if (navigator.share) { try { await navigator.share({ title: "Mero Diary", text, url: link }); return; } catch {} }
      copy(`${text}\n${link}`, "लिङ्क कपी भयो।");
    };
    $("#frSearch").oninput = e => { clearTimeout(searchTimer); const v = e.target.value.trim(); searchTimer = setTimeout(() => search(v), 300); };
    $("#frSync").onclick = () => syncAll(false).then(loadFeed);
    loadFriends(); loadFeed();
  }

  function copy(text, done) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast(done)).catch(() => prompt("कपी गर्नुहोस्:", text));
  }

  function personRow(p, actions) {
    return `<div class="fr-row"><div class="fr-avatar sm">${esc((p.name || "?").trim().charAt(0))}</div>
      <div class="fr-row-main"><b>${esc(p.name)}</b><small>${esc(p.code)}${p.bio ? " · " + esc(p.bio) : ""}</small></div>
      <div class="fr-actions">${actions}</div></div>`;
  }
  function relationButton(p) {
    if (p.relation === "friends") return `<span class="fr-tag">✓ साथी</span>`;
    if (p.relation === "outgoing") return `<span class="fr-tag">अनुरोध पठाइयो</span>`;
    if (p.relation === "incoming") return `<button class="btn primary sm" data-fr-accept="${p.friendship_id}">स्वीकार</button>`;
    return `<button class="btn primary sm" data-fr-add="${p.id}">＋ साथी</button>`;
  }

  async function search(term) {
    const out = $("#frResults"); if (!out) return;
    if (term.length < 2) { out.innerHTML = ""; return; }
    out.innerHTML = `<p class="muted small">खोज्दै…</p>`;
    try {
      const r = await api("GET", "/api/users/search?q=" + encodeURIComponent(term));
      out.innerHTML = r.results.length ? r.results.map(p => personRow(p, relationButton(p))).join("") : `<p class="muted small">कोही भेटिएन। साथीसँग उसको कोड माग्नुहोस्।</p>`;
      bindActions(out, () => search(term));
    } catch (e) { out.innerHTML = `<p class="fr-msg">${esc(e.message)}</p>`; }
  }

  async function loadFriends() {
    try {
      const r = await api("GET", "/api/friends");
      $("#frIncomingCard").hidden = !r.incoming.length;
      $("#frIncoming").innerHTML = r.incoming.map(p => personRow(p, `<button class="btn primary sm" data-fr-accept="${p.friendship_id}">स्वीकार</button><button class="small-btn" data-fr-reject="${p.friendship_id}">अस्वीकार</button>`)).join("");
      $("#frCount").textContent = r.friends.length ? np(r.friends.length) : "";
      $("#frFriends").innerHTML = r.friends.length ? r.friends.map(p => personRow(p, `<button class="small-btn" data-fr-remove="${p.friendship_id}" data-name="${esc(p.name)}">हटाउनुहोस्</button>`)).join("")
        : `<p class="muted small">अझै साथी छैनन्। माथि खोज्नुहोस् वा आफ्नो कोड सेयर गर्नुहोस्।</p>`;
      $("#frOutgoingWrap").hidden = !r.outgoing.length;
      $("#frOutgoing").innerHTML = r.outgoing.map(p => personRow(p, `<button class="small-btn" data-fr-remove="${p.friendship_id}" data-cancel="1">रद्द</button>`)).join("");
      [$("#frIncoming"), $("#frFriends"), $("#frOutgoing")].forEach(el => bindActions(el, loadFriends));
      const badge = document.querySelectorAll("[data-fr-badge]");
      badge.forEach(b => { b.textContent = r.incoming.length ? np(r.incoming.length) : ""; b.hidden = !r.incoming.length; });
    } catch (e) { toast(e.message); }
  }

  function bindActions(el, after) {
    el.querySelectorAll("[data-fr-add]").forEach(b => b.onclick = () => act(() => api("POST", "/api/friends/request", { user_id: +b.dataset.frAdd }), after));
    el.querySelectorAll("[data-fr-accept]").forEach(b => b.onclick = () => act(() => api("POST", "/api/friends/respond", { id: +b.dataset.frAccept, accept: true }), after, "साथी थपियो।"));
    el.querySelectorAll("[data-fr-reject]").forEach(b => b.onclick = () => act(() => api("POST", "/api/friends/respond", { id: +b.dataset.frReject, accept: false }), after));
    el.querySelectorAll("[data-fr-remove]").forEach(b => b.onclick = () => {
      if (!b.dataset.cancel && !confirm(`${b.dataset.name} लाई साथीबाट हटाउने?`)) return;
      act(() => api("POST", "/api/friends/remove", { id: +b.dataset.frRemove }), after);
    });
  }
  async function act(fn, after, done) {
    try { const r = await fn(); toast(done || r.message || "भयो।"); } catch (e) { toast(e.message); }
    after && after(); if (after !== loadFriends) loadFriends(); loadFeed();
  }

  async function loadFeed() {
    const box = $("#frFeed"); if (!box) return;
    try {
      const r = await api("GET", "/api/feed");
      box.innerHTML = r.posts.length ? r.posts.map(p => `<article class="fr-post">
          <header><div class="fr-avatar sm">${esc(p.author.charAt(0))}</div><div><b>${esc(p.author)}</b><small>${esc(p.date || "")}${p.place ? " · " + esc(p.place) : ""} · ${p.visibility === "public" ? "◎ सार्वजनिक" : "♧ साथीहरू"}</small></div><span class="fr-mood">${esc(p.mood || "")}</span></header>
          ${p.title ? `<h4>${esc(p.title)}</h4>` : ""}<p>${esc(p.content).replace(/\n/g, "<br>")}</p></article>`).join("")
        : `<p class="muted small">साथीहरूले “साथीहरू” वा “सार्वजनिक” गरी लेखेका पानाहरू यहाँ देखिन्छन्।</p>`;
    } catch (e) { box.innerHTML = `<p class="fr-msg">${esc(e.message)}</p>`; }
  }

  /* ---------- add-by-link (?add=KBJ-XXXXXX) ---------- */
  function readAddParam() {
    const code = new URLSearchParams(location.search).get("add");
    if (!code) return false;
    localStorage.setItem(PENDING_ADD, code);
    history.replaceState(null, "", location.pathname + location.hash);
    return true;
  }
  async function flushPendingAdd() {
    const code = localStorage.getItem(PENDING_ADD);
    if (!code || !token) return;
    localStorage.removeItem(PENDING_ADD);
    if (me && code.toUpperCase().replace(/[^A-Z0-9]/g, "") === me.code.replace("-", "")) return;
    if (!confirm(`साथी कोड ${code} भएका व्यक्तिलाई साथी अनुरोध पठाउने?`)) return;
    try { const r = await api("POST", "/api/friends/request", { code }); toast(r.message); } catch (e) { toast(e.message); }
    loadFriends();
  }

  /* ---------- sharing diary pages ---------- */
  function postPayload(entry) {
    const place = entry.context?.place || entry.context?.address?.short || "";
    return { local_id: entry.id, title: entry.title || "", content: entry.content || "", mood: entry.mood || "", visibility: entry.visibility, date: entry.date || "", place: typeof place === "string" ? place : "" };
  }
  async function syncEntry(entry) {
    if (!token || !entry?.id) return;
    try { await api("POST", "/api/posts/sync", postPayload(entry)); } catch {}
  }
  async function syncAll(quiet) {
    if (!token) return;
    let entries = [];
    try { entries = (JSON.parse(localStorage.getItem("kabijwe.v1") || localStorage.getItem(findStateKey()) || "{}").entries) || []; } catch {}
    const shared = entries.filter(e => ["friends", "public", "selected"].includes(e.visibility));
    for (const e of shared) await syncEntry(e);
    if (!quiet) toast(shared.length ? `${np(shared.length)} साझा पाना सिंक भयो।` : "साझा गर्न मिल्ने पाना छैन।");
  }
  function findStateKey() {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/state|diary/i.test(k) && !k.startsWith("mero.")) { try { const v = JSON.parse(localStorage.getItem(k)); if (v && Array.isArray(v.entries)) return k; } catch {} } }
    return "";
  }
  window.addEventListener("mero:entry-saved", e => syncEntry(e.detail));
  window.addEventListener("mero:entry-deleted", e => { if (token) api("POST", "/api/posts/delete", { local_id: e.detail }).catch(() => {}); });

  /* ---------- boot ---------- */
  function boot() {
    const page = $("#page-friends"); if (!page) return;
    const wantsAdd = readAddParam();
    new MutationObserver(() => { if (page.classList.contains("active")) render(); }).observe(page, { attributes: true, attributeFilter: ["class"] });
    if (wantsAdd) setTimeout(() => document.querySelector('[data-page="friends"]')?.click(), 400);
    if (token) api("GET", "/api/friends").then(r => document.querySelectorAll("[data-fr-badge]").forEach(b => { b.textContent = r.incoming.length ? np(r.incoming.length) : ""; b.hidden = !r.incoming.length; })).catch(() => {});
  }
  window.MeroFriends = { render, syncAll, get user() { return me; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
