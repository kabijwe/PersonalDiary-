/* Mero Diary · साथीहरू — talks to server.py (PostgreSQL). Works only when the app is served by server.py. */
(function () {
  "use strict";
  const TOKEN_KEY = "mero.server.token", USER_KEY = "mero.server.user", PENDING_ADD = "mero.server.pendingAdd";
  const $ = s => document.querySelector(s);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toast = msg => { const el = $("#toast"); if (!el) return void MeroAsk.say(msg); el.textContent = msg; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2600); };
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const safeImg = v => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v || "") ? v : "";
  const avatar = (p, cls = "sm") => { const src = safeImg(p?.avatar); return `<div class="fr-avatar ${cls}${src ? " has-photo" : ""}">${src ? `<img src="${src}" alt="">` : esc((String(p?.name || "").trim().match(/^[\u0905-\u0939][\u093c\u093e-\u094c]*|^./u) || ["?"])[0])}</div>`; };

  let token = localStorage.getItem(TOKEN_KEY) || "";
  let me = null; try { me = JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { me = null; }
  let serverOk = null, authTab = localStorage.getItem("mero.server.email") ? "login" : "signup", resetEmail = "", searchTimer = 0;

  async function api(method, path, body) {
    const res = await fetch(path, {
      method, cache: "no-store",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    let data = null;
    try { data = await res.json(); } catch { throw Object.assign(new Error("सर्भर भेटिएन। केही बेरपछि फेरि प्रयास गर्नुहोस्।"), { noServer: true }); }
    if (res.status === 401 && token && !path.includes("/login") && !path.includes("/reset")) setSession("", null);
    if (!res.ok) throw Object.assign(new Error(data.error || "समस्या आयो।"), { status: res.status });
    return data;
  }
  const localUser = () => window.MeroAuth?.account?.()?.user || "";
  // the online session belongs to whoever is signed in to this phone's diary; another local user never inherits it
  if (token && localStorage.getItem("mero.server.linked") && localStorage.getItem("mero.server.linked") !== localUser() && localUser()) {
    token = ""; me = null; localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY);
  }
  function setSession(t, u) {
    if (t) localStorage.setItem("mero.server.linked", localUser()); else localStorage.removeItem("mero.server.linked");
    token = t || ""; me = u || null;
    if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY);
    if (me) localStorage.setItem(USER_KEY, JSON.stringify(me)); else localStorage.removeItem(USER_KEY);
    if (me?.email) localStorage.setItem("mero.server.email", me.email); dispatchEvent(new Event("mero:user"));
  }
  const acct = () => window.MeroAuth?.account?.() || {};
  // after joining, copy the photo and cover from this phone if the online account has none yet
  function afterConnect(r) {
    setSession(r.token, r.user);
    const m = window.MeroProfile?.media?.() || {};
    if ((m.avatar && !r.user.avatar) || (m.cover && !r.user.cover)) window.MeroProfile?.syncOnline?.();
    syncAll(true);
  }
  // one password for both: the diary's sign-up / login also signs in to the online account when an e-mail is saved
  async function autoConnect(password, create) {
    const a = acct(); if (token || !a.email || !password || window.MeroNet) return;   // in the app nothing goes before the person has said yes (net.js)
    try {
      if (create) {
        try { return afterConnect(await api("POST", "/api/signup", { name: a.name, email: a.email, password, phone: a.phone, birthday: a.dob ? a.dob.slice(5) : "" })); }
        catch (e) { if (e.status !== 409) return; }
      }
      afterConnect(await api("POST", "/api/login", { email: a.email, password }));
      if ($("#page-friends")?.classList.contains("active")) render();
    } catch {}
  }
  async function join(o) {
    let r; try { r = await api("POST", "/api/signup", o); } catch (e) { if (e.status !== 409) throw e; r = await api("POST", "/api/login", { email: o.email, password: o.password }); }
    afterConnect(r); if ($("#page-friends")?.classList.contains("active")) render(); window.dispatchEvent(new CustomEvent("mero:online"));
  }
  window.addEventListener("mero:auth-signup", e => setTimeout(() => autoConnect(e.detail?.password, true), 600));
  window.addEventListener("mero:auth-login", e => autoConnect(e.detail?.password, false));

  /* ---------- rendering ---------- */
  const root = () => $("#friendsRoot");

  let built = "", last = 0; const mem = { f: null, u: {}, p: null };      // the last answers of the server, shown at once while newer ones are on the way
  function fresh(all) { const t = Date.now(); if (!all && t - last < 700) return; const old = all || t - last > 60000; last = t; loadFriends(); if (old && !(($("#frPeople")?.children.length || 0) > 52)) loadPeople(); if (old) loadBlocked(); }
  const put = (el, h) => { if (!el || el.__h === h) return false; el.__h = h; el.innerHTML = h; return true; };
  // fetched quietly soon after the app opens, so the first visit is not a wait
  async function warm() { if (!token || document.hidden || window.MeroTripMode?.data) return; try { const [a, b] = await Promise.all([api("GET", "/api/friends"), api("GET", "/api/users?offset=0")]); mem.f ||= a; friendsCache ||= a.friends; mem.p ||= b; } catch {} }
  setTimeout(warm, 4000);
  async function render() {
    const box = root(); if (!box) return;
    if (!token) { built = ""; serverOk = await checkServer(); return renderAuth(); }
    // what was here stays and is brought up to date in place; the page is not made anew at every visit
    if (built === token && $("#frFriends")) { goTab(ftab); fresh(); return; }
    const known = me?.code; if (known) { renderHome(); fresh(true); }
    try {
      const r = await api("GET", "/api/me"), was = JSON.stringify(me); me = r.user; localStorage.setItem(USER_KEY, JSON.stringify(me)); dispatchEvent(new Event("mero:user")); serverOk = true; if (known && JSON.stringify(me) !== was && !$("#page-friends input:focus")) { renderHome(); fresh(true); }
    } catch (e) {
      if (!token) { built = ""; return renderAuth(); }
      if (known && mem.f) return; if (e.noServer || e.status === 503 || !e.status) { serverOk = false; built = ""; return renderNoServer(e.status === 503); }
    }
    if (!known) { renderHome(); fresh(true); }
    flushPendingAdd();
  }
  async function checkServer() {
    try { await api("GET", "/api/me"); return true; } catch (e) { return !e.noServer && e.status !== 503; }
  }

  function renderNoServer(dbDown) {
    if (window.MeroNet || !/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) {      // what to start is told only on the machine that runs it
      root().innerHTML = `<div class="fx-card fr-warn"><h3>सर्भर अहिले भेटिएन</h3><p>इन्टरनेट हेर्नुहोस्, वा केही बेरपछि फेरि प्रयास गर्नुहोस्। तपाईंको डायरी फोनमै सुरक्षित छ।</p><button class="btn secondary" type="button" id="frRetry">फेरि जाँच्नुहोस्</button></div>`; $("#frRetry").onclick = render; return;
    }
    root().innerHTML = `<div class="fx-card fr-warn">
      <h3>${dbDown ? "PostgreSQL चलेको छैन" : "सर्भर चलेको छैन"}</h3>
      <p>साथी खोज्न, थप्न र इमेलबाट पासवर्ड रिसेट गर्न एप <b>सर्भर</b> बाट खोल्नुपर्छ।</p>
      <pre>${dbDown ? "pg_ctl -D $PREFIX/var/lib/postgresql start" : "sh naya.sh"}</pre>
      <p class="tiny muted">पहिलो पटक भए README को “साथीहरू र PostgreSQL” खण्ड हेर्नुहोस्।</p>
      <button class="btn secondary" type="button" id="frRetry">फेरि जाँच्नुहोस्</button></div>`;
    $("#frRetry").onclick = render;
  }

  function renderAuth() {
    if (serverOk === false) return renderNoServer(false);
    const A = acct();
    const tabs = [["signup", "नयाँ खाता"], ["login", "खाता छ, लगइन"], ["forgot", "पासवर्ड बिर्सेँ"]];
    const star = `<em class="fr-req">*</em>`, optl = `<span class="fr-opt">ऐच्छिक</span>`;
    let form = "";
    if (authTab === "login") form = `
      <label><span>इमेल ${star}</span><input type="email" id="frEmail" autocomplete="email" autocapitalize="none" required value="${esc(localStorage.getItem("mero.server.email") || A.email || "")}"></label>
      <label><span>पासवर्ड ${star}</span><input type="password" id="frPass" autocomplete="current-password" required></label>
      <button class="btn primary" type="submit">लगइन गर्नुहोस्</button>`;
    else if (authTab === "signup") form = `
      <label><span>नाम (साथीहरूले देख्ने) ${star}</span><input id="frName" maxlength="60" required value="${esc(A.name || "")}"></label>
      <label><span>इमेल ${star}</span><input type="email" id="frEmail" autocomplete="email" autocapitalize="none" required value="${esc(A.email || "")}"><small>पासवर्ड बिर्सिएमा कोड यहीँ आउँछ।</small></label>
      <label><span>पासवर्ड ${star}</span><input type="password" id="frPass" autocomplete="new-password" minlength="6" required><small>डायरीकै पासवर्ड राखे अर्को पटकदेखि आफैँ लगइन हुन्छ।</small></label>
      <label><span>फोन नम्बर ${optl}</span><input type="tel" id="frPhone" inputmode="tel" autocomplete="tel" value="${esc(A.phone || "")}"><small>साथीहरूले फोन नम्बरले पनि खोज्न सक्छन्।</small></label>
      <p class="fr-share-note">नाम र प्रोफाइल फोटो “मान्छे भेट्ने” सूचीमा अरू सदस्यले देख्छन्, पछि बन्द गर्न मिल्छ। ${A.dob ? "जन्मदिन (महिना र गते मात्र) साथीहरूलाई सम्झाउन जान्छ। " : ""}जन्म समय, स्थान, उचाइ, तौल र रक्त समूह यही फोनमा मात्र रहन्छन्।</p>
      <button class="btn primary" type="submit">खाता बनाउनुहोस्</button>`;
    else if (!resetEmail) form = `
      <p class="muted small">खाता बनाउँदा राखेको इमेल लेख्नुहोस्। त्यहाँ ६ अङ्कको कोड आउँछ।</p>
      <label><span>इमेल ${star}</span><input type="email" id="frEmail" autocomplete="email" required value="${esc(localStorage.getItem("mero.server.email") || A.email || "")}"></label>
      <button class="btn primary" type="submit">कोड पठाउनुहोस्</button>`;
    else form = `
      <p class="muted small"><b>${esc(resetEmail)}</b> मा पठाइएको कोड र नयाँ पासवर्ड लेख्नुहोस्।</p>
      <label>६ अङ्कको कोड<input id="frCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code" required></label>
      <label>नयाँ पासवर्ड<input type="password" id="frPass" autocomplete="new-password" minlength="6" required></label>
      <button class="btn primary" type="submit">पासवर्ड बदल्नुहोस्</button>
      <button class="btn secondary" type="button" id="frResend">कोड फेरि पठाउनुहोस्</button>`;
    root().innerHTML = `
      <div class="fx-card fr-search-card">
        <h3>साथी खोज्नुहोस्</h3>
        <div class="fr-searchbox"><span aria-hidden="true">⌕</span><input type="search" id="frSearch" placeholder="नाम वा साथी कोड (KBJ-…)" autocomplete="off"></div>
        <div id="frResults" class="fr-list"></div>
      </div>
      <div class="fx-card fr-connect" id="frConnect">
        <div class="fr-connect-head"><h3>अनलाइन खाता जोड्नुहोस्</h3>
          <details class="fr-why"><summary>किन चाहिन्छ?</summary><p>खोज्न खाता चाहिँदैन। तर साथी थप्न, अनुरोध स्वीकार्न, सन्देश पठाउन र पाना साझा गर्न सर्भरले तपाईँ को हो भनेर चिन्नुपर्छ, त्यसैले एक पटक खाता जोड्नुपर्छ। डायरी पहिलेजस्तै यही फोनमा निजी रहन्छ; “साथीहरू”, “छानिएका साथी” वा “सार्वजनिक” छानेका पाना मात्र सर्भरमा जान्छन्।${localUser() ? ` एक पटक जोडेपछि ६० दिनसम्म फेरि माग्दैन, र डायरीमा इमेल राखेको छ भने डायरी खोल्दा आफैँ जोडिन्छ।` : ""}</p></details></div>
        <div class="fx-tabs">${tabs.map(([k, l]) => `<button type="button" data-frtab="${k}" class="${k === authTab ? "on" : ""}">${l}</button>`).join("")}</div>
        <form id="frAuthForm" class="fr-form" novalidate>${form}<p class="fr-msg" id="frMsg" role="status"></p></form>
      </div>`;
    root().querySelectorAll("[data-frtab]").forEach(b => b.onclick = () => { authTab = b.dataset.frtab; resetEmail = ""; const v = $("#frSearch").value; renderAuth(); $("#frSearch").value = v; });
    $("#frAuthForm").onsubmit = onAuthSubmit;
    $("#frSearch").oninput = e => { clearTimeout(searchTimer); const v = e.target.value.trim(); searchTimer = setTimeout(() => search(v), 300); };
    const resend = $("#frResend"); if (resend) resend.onclick = () => sendReset(resetEmail);
  }

  async function onAuthSubmit(e) {
    e.preventDefault();
    const msg = $("#frMsg"), btn = e.target.querySelector("button[type=submit]");
    msg.textContent = ""; btn.disabled = true;
    try {
      if (authTab === "login") {
        const pw = $("#frPass").value, r = await api("POST", "/api/login", { email: $("#frEmail").value, password: pw });
        afterConnect(r); window.MeroBackup?.after(pw)?.catch(() => {}); toast(`स्वागत छ, ${r.user.name}!`); render();
      } else if (authTab === "signup") {
        const A = acct(), pw = $("#frPass").value;
        const r = await api("POST", "/api/signup", { name: $("#frName").value, email: $("#frEmail").value, password: $("#frPass").value, listed: true, phone: $("#frPhone").value, birthday: A.dob ? A.dob.slice(5) : "" });
        afterConnect(r); window.MeroBackup?.after(pw)?.catch(() => {}); toast("खाता बन्यो · तपाईँको साथी कोड " + r.user.code); render();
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
    const link = `${window.MeroNet ? "https://kabijwe.github.io/PersonalDiary-/" : location.origin + location.pathname}?add=${encodeURIComponent(me.code)}`;
    root().innerHTML = `
      <section data-fp="chat"><div data-radio-box="see"></div><div data-live-box="see"></div><div id="frChats"><p class="fr-note">लोड हुँदै छ…</p></div></section>
      <section data-fp="pals"><div class="hb-me">${avatar(me, "")}<div><b data-no-i18n>${esc(me.name)}</b><small>कोड: <button type="button" id="frCopy"><strong id="frMyCode">${esc(me.code)}</strong></button></small></div><button class="btn primary" type="button" id="frShare">बोलाउनुहोस्</button></div>
        <div data-radio-box="all"></div><div data-live-box="all"></div>
        <div id="frIncomingCard" hidden><h3 class="hb-h">साथी अनुरोध</h3><div id="frIncoming" class="fr-list2"></div></div>
        <div class="fx-card fr-bdays" id="frBdays" hidden></div>
        <h3 class="hb-h"><span>साथीहरू</span> <i id="frCount"></i></h3><div id="frFriends" class="fr-list2"></div>
        <div id="frOutgoingWrap" hidden><h3 class="hb-h">तपाईंले पठाएका अनुरोध</h3><div id="frOutgoing" class="fr-list2"></div></div>
        <details class="fx-card" id="frPrivacy"><summary>खाता र को-कोले देख्ने</summary><label class="fr-sw"><span>“मान्छे” सूचीमा मेरो नाम देखाउने</span><input type="checkbox" role="switch" id="frListedSw" ${me.listed ? "checked" : ""}></label><label class="fr-bday"><span>मेरो जन्मदिन (साथीहरूलाई सम्झाउन)</span><input type="date" id="frBday" value="${me.birthday ? "2000-" + esc(me.birthday) : ""}"></label><p class="fr-note" data-no-i18n>${esc(me.email || "")}</p>
        <button type="button" class="btn secondary" id="frNewPass">अनलाइन खाताको पासवर्ड फेर्नुहोस्</button><a class="btn secondary" href="${window.MeroNet?.base || ""}/u/${encodeURIComponent(me.code)}" target="_blank" rel="noopener">मेरो सार्वजनिक प्रोफाइल हेर्नुहोस्</a><button class="btn secondary" type="button" id="frSync">साझा पाना फेरि पठाउनुहोस्</button><button class="btn secondary" type="button" id="frLogout">लगआउट</button><button type="button" class="st-linkbtn" id="frBye">अनलाइन खाता मेटाउनुहोस्</button><div id="frBlocked"></div></details></section>
      <section data-fp="meet"><div class="fr-searchbox"><span aria-hidden="true">⌕</span><input type="search" id="frSearch" placeholder="नाम, फोन, इमेल वा साथी कोड" aria-label="मान्छे खोज्नुहोस्" autocomplete="off"></div>
        <div class="fx-card fr-list-me" id="frListed" hidden><h3>अरूले तपाईंलाई भेट्टाऊन्?</h3><p>हुन्छ भने तपाईंको नाम, प्रोफाइल फोटो र साथी कोड यो सूचीमा अरू सदस्यले देख्छन्। इमेल, फोन र पाना देखिँदैन। पछि बन्द गर्न मिल्छ।</p><button class="btn primary" type="button" data-listed="1">हुन्छ, देखाउनुहोस्</button></div>
        <div id="frResults" class="fr-list2"></div>
        <div id="frAllPeople"><div id="frSuggest" hidden></div><h3 class="hb-h"><span id="frAllHead">सबै मान्छे</span> <i id="frAllCount"></i></h3><p class="fr-note" id="frAllNote" hidden></p><div id="frPeople" class="fr-list2"><p class="fr-note">लोड हुँदै छ…</p></div></div></section>
`;
    const tabs = v => { ftab = v = v === "ask" ? "pals" : v; root().querySelectorAll("[data-fp]").forEach(x => { x.hidden = x.dataset.fp !== v; }); if (v === "chat") window.MeroHub?.chats(); window.MeroNear?.boxes(); window.MeroRadio?.boxes(); window.MeroHub?.strip(); }; goTab = tabs; tabs(ftab);
    $("#frLogout").onclick = async () => { try { await api("POST", "/api/logout"); } catch {} setSession("", null); authTab = "login"; render(); };
    $("#frBye").onclick = async () => {
      if (!await MeroAsk.yes("अनलाइन खाता, साथीलाई देखाएका पाना, सन्देश, सिंक र सर्भरको ब्याकअप सर्भरबाट मेटिन्छ। यो फोनको डायरी रहन्छ। मेटाउने?")) return;
      const d = document.createElement("dialog"); d.className = "sy net-bye"; d.style.cssText = "width:min(400px,calc(100vw - 28px));padding:20px;border:1px solid var(--line);border-radius:20px;background:var(--paper);color:var(--ink)";
      d.innerHTML = `<form style="display:grid;gap:12px" novalidate><h2 style="margin:0;font-size:1.2rem">अनलाइन खाताको पासवर्ड</h2><input type="password" name="p" autocomplete="current-password" aria-label="पासवर्ड" style="min-height:46px;width:100%;box-sizing:border-box"><p role="alert" style="margin:0;min-height:1.4em"></p><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><button type="button" class="btn secondary" data-x>रद्द</button><button class="btn primary">मेटाउनुहोस्</button></div></form>`;
      document.body.append(d); d.addEventListener("close", () => d.remove()); d.showModal(); d.querySelector("[data-x]").onclick = () => d.close();
      d.querySelector("form").onsubmit = async e => { e.preventDefault(); const f = e.target, b = f.querySelector(".primary"); b.disabled = true; try { await api("POST", "/api/account/delete", { password: f.p.value }); d.close(); setSession("", null); localStorage.removeItem("mero.server.email"); localStorage.removeItem("mero.sync.on"); authTab = "signup"; toast("अनलाइन खाता मेटियो।"); render(); } catch (x) { f.querySelector("p").textContent = x.message; b.disabled = false; } };
    };
    $("#frCopy").onclick = () => copy(me.code, "साथी कोड कपी भयो।");
    $("#frShare").onclick = async () => {
      const text = `Mero Diary मा म ${me.name}। यो लिङ्क खोलेर मलाई साथी बनाउनुहोस्। एप छ भने साथीहरू मा यो कोड लेख्नुहोस्: ${me.code}`;
      if (navigator.share) { try { await navigator.share({ title: "Mero Diary", text, url: link }); return; } catch {} }
      copy(`${text}\n${link}`, "लिङ्क कपी भयो।");
    };
    $("#frSearch").oninput = e => { clearTimeout(searchTimer); const v = e.target.value.trim(); searchTimer = setTimeout(() => search(v), 300); };
    $("#frSync").onclick = () => syncAll(false);
    $("#frBday").onchange = async e => {
      const v = e.target.value ? e.target.value.slice(5) : "";
      try { const r = await api("POST", "/api/profile", { name: me.name, birthday: v }); setSession(token, r.user); toast(v ? "जन्मदिन सुरक्षित भयो।" : "जन्मदिन हटाइयो।"); } catch (err) { toast(err.message); }
    };
    $("#frListed").hidden = me.listed !== false; const listed = async on => { try { const r = await api("POST", "/api/listed", { on }); me.listed = r.listed; localStorage.setItem(USER_KEY, JSON.stringify(me)); $("#frListed").hidden = true; $("#frListedSw").checked = r.listed; toast(r.listed ? "अब अरूले तपाईंलाई भेट्टाउन सक्छन्।" : "सूचीबाट हट्यो।"); loadPeople(); } catch (e) { toast(e.message); } };
    $("[data-listed]").onclick = () => listed(true); $("#frListedSw").onchange = e => listed(e.target.checked);
    $("#frNewPass").onclick = () => {
      const d = document.createElement("dialog"); d.className = "sf"; d.innerHTML = `<form novalidate><h2>अनलाइन खाताको पासवर्ड</h2><p>अर्को फोनमा लगइन गर्दा यही चाहिन्छ। यो फोनको डायरी खोल्ने पासवर्ड फेरिँदैन।</p><label>अहिलेको<input type="password" name="o" autocomplete="current-password" style="width:100%;min-height:46px;box-sizing:border-box"></label><label>नयाँ (कम्तीमा ८ अक्षर)<input type="password" name="n" autocomplete="new-password" style="width:100%;min-height:46px;box-sizing:border-box"></label><p role="alert"></p><button class="btn primary">फेर्नुहोस्</button><button type="button" class="btn secondary" data-x>रद्द</button></form>`;
      document.body.append(d); d.addEventListener("close", () => d.remove()); d.showModal(); d.querySelector("[data-x]").onclick = () => d.close();
      d.querySelector("form").onsubmit = async e => { e.preventDefault(); const x = e.target, er = x.querySelector("[role=alert]"); if (x.n.value.length < 8) { er.textContent = "नयाँ पासवर्ड कम्तीमा ८ अक्षरको हुनुपर्छ।"; return; } try { await api("POST", "/api/password", { old: x.o.value, new: x.n.value }); d.close(); toast("अनलाइन पासवर्ड फेरियो।"); if (window.MeroBackup?.auto) window.MeroBackup.begin(x.n.value).catch(() => {}); } catch (y) { er.textContent = y.message; } };
    };
    built = token;
  }
  let ftab = "pals", goTab = () => {};
  async function loadBlocked() {
    const box = $("#frBlocked"); if (!box) return; let l = []; try { l = (await api("GET", "/api/blocked")).users || []; } catch {}
    box.innerHTML = l.length ? `<p class="eyebrow fr-sub">ब्लक गरेका</p>` + l.map(u => `<div class="fr-row"><div class="fr-row-main"><b data-no-i18n>${esc(u.name)}</b></div><button type="button" class="small-btn" data-un="${u.id}">खुलाउनुहोस्</button></div>`).join("") : "";
    box.querySelectorAll("[data-un]").forEach(b => b.onclick = async () => { try { await api("POST", "/api/unblock", { id: +b.dataset.un }); loadBlocked(); loadPeople(); } catch (e) { toast(e.message); } });
  }
  window.addEventListener("mero:people-changed", () => { if ($("#frFriends")) { loadFriends(); loadPeople(); loadBlocked(); } });

  function copy(text, done) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast(done)).catch(() => MeroAsk.text("कपी गर्नुहोस्:", text));
  }

  const en = () => localStorage.getItem("mero.lang") === "en", why = p => p.relation === "friends" ? "" : p.why === "mutual" ? (en() ? `${p.mutual} friend${p.mutual > 1 ? "s" : ""} in common` : `${np(p.mutual)} जना साझा साथी`) : p.why === "met" ? (en() ? "Answered the same pages as you" : "तपाईंले हेरेकै पानामा प्रतिक्रिया दिनुभएको") : p.why === "writes" ? (en() ? "Writes public pages" : "सार्वजनिक पाना लेख्नुहुन्छ") : p.why === "new" ? (en() ? "New here" : "नयाँ सदस्य") : "";
  /* a few who might be known, on cards; the order comes from the server */
  function suggest(l) {
    const box = $("#frSuggest"); if (!box) return; let no = []; try { no = JSON.parse(localStorage.getItem("mero.sg.no") || "[]"); } catch {} const s = l.filter(p => p.relation === "none" && p.code !== "KBJ-DEMOSA" && !no.includes(p.id)).slice(0, 10); box.hidden = s.length < 2; if (box.hidden) return void put(box, "");
    if (!put(box, `<h3 class="hb-h">तपाईंले चिन्न सक्ने</h3><div class="hb-sg">${s.map(p => `<div data-sg="${p.id}"><span data-person="${p.id}" data-pn="${esc(p.name)}">${window.MeroTalk.face(p.name, p.avatar)}</span><b data-no-i18n data-person="${p.id}" data-pn="${esc(p.name)}">${esc(p.name)}</b><small data-no-i18n>${esc(why(p) || p.bio || (en() ? "Mero Diary member" : "Mero Diary सदस्य"))}</small><button type="button" class="btn primary" data-fr-add="${p.id}">＋ साथी</button><button type="button" class="hb-no" aria-label="यो सुझाव हटाउनुहोस्">×</button></div>`).join("")}</div>`)) return;
    box.querySelectorAll(".hb-no").forEach(b => { b.onclick = () => { const c = b.closest("[data-sg]"); localStorage.setItem("mero.sg.no", JSON.stringify([...no, +c.dataset.sg].slice(-300))); no.push(+c.dataset.sg); c.remove(); if (!box.querySelector("[data-sg]")) box.hidden = true; }; }); bindActions(box, () => {});
  }
  function personRow(p, actions, more = "") {
    return `<div class="fr-p"><button type="button" class="fr-p-m" data-person="${p.id}" data-pn="${esc(p.name)}" ${more}>${avatar(p)}<span><b data-no-i18n>${esc(p.name)}</b><small data-no-i18n data-here="${p.id}" data-else="${esc(why(p) || p.bio || p.code)}">${esc(why(p) || p.bio || p.code)}</small></span></button>
      <div class="fr-p-a">${actions}${token && p.code !== "KBJ-DEMOSA" && window.MeroSafety ? `<span data-who="${p.id}" data-name="${esc(p.name)}"${p.relation === "friends" || more ? ` data-fid="${p.friendship_id || ""}"` : ""}>${window.MeroSafety.dot(p.name)}</span>` : ""}</div></div>`;
  }
  function relationButton(p) {
    if (p.relation === "friends") return `<span class="fr-tag">✓ साथी</span>`;
    if (p.relation === "outgoing") return `<span class="fr-tag">अनुरोध पठाइयो</span>`;
    if (p.relation === "incoming") return `<button class="btn primary sm" data-fr-accept="${p.friendship_id}">स्वीकार</button>`;
    return `<button class="btn primary sm" data-fr-add="${p.id}">＋ साथी</button>`;
  }

  async function search(term) {
    const out = $("#frResults"); if (!out) return;
    const people = $("#frAllPeople"); if (people) people.hidden = term.length >= 2;
    if (term.length < 2) { out.innerHTML = ""; return; }
    out.innerHTML = `<p class="muted small">खोज्दै…</p>`;
    try {
      const r = await api("GET", "/api/users/search?q=" + encodeURIComponent(term));
      if (!token) {
        out.innerHTML = r.results.length ? r.results.map(p => personRow(p, `<button class="btn primary sm" data-fr-anon="${esc(p.code)}" data-name="${esc(p.name)}">＋ साथी</button>`)).join("") : `<p class="muted small">कोही भेटिएन। साथीसँग उसको कोड (KBJ-…) माग्नुहोस्।</p>`;
        out.querySelectorAll("[data-fr-anon]").forEach(b => b.onclick = () => {
          localStorage.setItem(PENDING_ADD, b.dataset.frAnon);
          toast(`${b.dataset.name} लाई अनुरोध पठाउन पहिले खाता जोड्नुहोस्; जोडेपछि आफैँ सोधिन्छ।`);
          $("#frConnect")?.scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(() => $("#frAuthForm input:not([value]), #frAuthForm input")?.focus(), 400);
        });
        return;
      }
      out.innerHTML = r.results.length ? r.results.map(p => personRow(p, relationButton(p))).join("") : `<p class="muted small">कोही भेटिएन। साथीसँग उसको कोड माग्नुहोस्।</p>`;
      bindActions(out, () => search(term));
    } catch (e) { out.innerHTML = `<p class="fr-msg">${esc(e.message)}</p>`; }
  }

  /* everyone who has an account, so nobody has to be searched for */
  const SK = `<div class="sk" aria-hidden="true">${"<i></i>".repeat(5)}</div>`;
  async function loadPeople(offset = 0) {
    const box = $("#frPeople"); if (!box) return; if (!offset && mem.p) paintPeople(mem.p, 0); else if (!offset && !box.querySelector(".fr-p")) put(box, SK);
    try { const r = await api("GET", "/api/users?offset=" + offset); if (!offset) mem.p = r; if ($("#frPeople")) paintPeople(r, offset); }
    catch (e) { if (!box.querySelector(".fr-p")) put(box, `<p class="fr-msg">${esc(e.message)}</p>`); }
  }
  function paintPeople(r, offset) {
    const box = $("#frPeople"); if (!box) return;
    if (r.closed) { $("#frAllNote").hidden = false; $("#frAllNote").textContent = "साथीको कोड, इमेल वा फोन नम्बर पूरै लेख्नुहोस्।"; $("#frSearch").placeholder = "साथी कोड, इमेल वा फोन"; put(box, ""); return; }
    if (!offset) { suggest(r.users); $("#frAllCount").textContent = r.all ? np(r.all) : ""; }
    const rows = r.users.map(p => personRow(p, relationButton(p))).join(""), more = r.more ? `<button type="button" class="btn secondary" data-fr-more>अरू देखाउनुहोस्</button>` : "";
    if (offset) { box.querySelector("[data-fr-more]")?.remove(); box.insertAdjacentHTML("beforeend", rows + more); box.__h = ""; } else if (!put(box, rows + more || `<p class="muted small">अहिलेसम्म अरू कसैले खाता बनाएको छैन। आफ्नो लिङ्क सेयर गर्नुहोस्।</p>`)) return;
    const m = box.querySelector("[data-fr-more]"); if (m) m.onclick = () => { m.disabled = true; loadPeople(offset + r.users.length); }; bindActions(box, () => {});
  }

  async function addDemo() {
    try { const r = await api("POST", "/api/friends/request", { code: "KBJ-DEMOSA" }); toast(r.message); loadFriends(); loadPeople(); }
    catch (e) { toast(e.status === 404 ? "यो सर्भरमा डेमो साथी छैन (MERO_DEMO=0)।" : e.message); }
  }
  document.addEventListener("click", e => { if (e.target.closest("#frDemoAdd")) addDemo(); });
  async function loadFriends() {
    if (mem.f) paintFriends(mem.f, mem.u); else if ($("#frFriends") && !$("#frFriends").firstChild) put($("#frFriends"), SK);
    try {
      const [r, u] = await Promise.all([api("GET", "/api/friends"), api("GET", "/api/messages/unread").catch(() => ({}))]); mem.f = r; mem.u = u.unread || {};
      friendsCache = r.friends; try { localStorage.setItem("mero.friends.count", r.friends.length); } catch {}
      paintFriends(r, mem.u); window.MeroTalk?.look();
    } catch (e) { if (!mem.f) toast(e.message); }
  }
  function paintFriends(r, unread) {
    if (!$("#frIncomingCard")) return;      // the account was left meanwhile
    const seen = [put($("#frIncoming"), r.incoming.map(p => personRow(p, `<button class="btn primary sm" data-fr-accept="${p.friendship_id}">स्वीकार</button><button class="btn secondary sm" data-fr-reject="${p.friendship_id}">अस्वीकार</button>`)).join("").replaceAll('class="fr-p"', 'class="fr-p wants"')) && "#frIncoming",
      put($("#frFriends"), r.friends.map(p => personRow(p, `<button class="btn secondary sm" data-fr-chat="${p.id}" data-name="${esc(p.name)}">सन्देश${unread[p.id] ? ` <i class="fr-badge">${np(unread[p.id])}</i>` : ""}</button>`, `data-fr-see="${p.id}" data-name="${esc(p.name)}" aria-label="${esc(p.name)} का पाना हेर्नुहोस्"`)).join("")
        || `<div class="fr-empty"><b>अझै साथी छैनन्</b><p>“बोलाउनुहोस्” थिचेर लिङ्क पठाउनुहोस्, वा यहीँका मान्छे हेर्नुहोस्।</p><button type="button" class="btn primary" data-meet>मान्छे खोज्नुहोस्</button></div>`) && "#frFriends",
      put($("#frOutgoing"), r.outgoing.map(p => personRow(p, `<button class="btn secondary sm" data-fr-remove="${p.friendship_id}" data-cancel="1">रद्द</button>`)).join("")) && "#frOutgoing"].filter(Boolean);
    $("#frIncomingCard").hidden = !r.incoming.length; $("#frOutgoingWrap").hidden = !r.outgoing.length; $("#frCount").textContent = r.friends.length ? np(r.friends.length) : "";
    if (!seen.length) return; renderBirthdays(r.friends); $("#frFriends [data-meet]")?.addEventListener("click", () => window.MeroHub.go("meet")); seen.forEach(x => bindActions($(x), loadFriends));
  }

  /* ---------- जन्मदिन ---------- */
  function renderBirthdays(friends) {
    const box = $("#frBdays"); if (!box) return;
    const today = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kathmandu" })), y = today.getFullYear();
    const list = friends.filter(f => f.birthday).map(f => {
      let d = new Date(`${y}-${f.birthday}T00:00:00`); if (d < new Date(today.getFullYear(), today.getMonth(), today.getDate())) d = new Date(`${y + 1}-${f.birthday}T00:00:00`);
      return { f, days: Math.round((d - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5) };
    }).filter(x => x.days <= 30).sort((a, b) => a.days - b.days);
    box.hidden = !list.length;
    box.innerHTML = `<h3>नजिकै जन्मदिन</h3>` + list.map(x => `<div class="fr-row">${avatar(x.f)}<div class="fr-row-main"><b>${esc(x.f.name)}</b><small>${x.days === 0 ? "🎂 आज जन्मदिन!" : x.days === 1 ? "भोलि" : np(x.days) + " दिनपछि"}</small></div><div class="fr-actions"><button class="small-btn" data-fr-chat="${x.f.id}" data-name="${esc(x.f.name)}">शुभकामना</button></div></div>`).join("");
    box.querySelectorAll("[data-fr-chat]").forEach(b => b.onclick = () => openChat(+b.dataset.frChat, b.dataset.name, b.textContent === "शुभकामना" ? "जन्मदिनको धेरै धेरै शुभकामना! 🎂" : ""));
    const t = list.find(x => x.days === 0);
    const key = "mero.bday.notified." + new Date().toISOString().slice(0, 10);
    if (t && !localStorage.getItem(key)) { localStorage.setItem(key, "1"); toast(`आज ${t.f.name} को जन्मदिन! 🎂`); }
  }

  /* ---------- सन्देश (च्याट) ---------- */
  const openChat = (id, name, preset = "") => window.MeroHub.chat(id, name, preset, friendsCache?.find(x => x.id === id)?.avatar);

  function bindActions(el, after) {
    el.querySelectorAll("[data-who] [data-sf]").forEach(b => b.onclick = () => { const w = b.closest("[data-who]"); window.MeroSafety.menu({ kind: "user", id: +w.dataset.who, name: w.dataset.name, extra: w.dataset.fid ? ["साथीबाट हटाउनुहोस्", async () => { if (await MeroAsk.yes(`${w.dataset.name} लाई साथीबाट हटाउने?`)) act(() => api("POST", "/api/friends/remove", { id: +w.dataset.fid }), after); }] : null }); });
    el.querySelectorAll("[data-fr-chat]").forEach(b => b.onclick = () => openChat(+b.dataset.frChat, b.dataset.name));
    el.querySelectorAll("[data-fr-add]").forEach(b => b.onclick = async () => {
      const id = +b.dataset.frAdd, all = [...document.querySelectorAll(`[data-fr-add="${id}"]`)], was = all.map(x => x.textContent); all.forEach(x => { x.disabled = true; x.textContent = "✓ पठाइयो"; }); navigator.vibrate?.(12);
      try { const r = await api("POST", "/api/friends/request", { user_id: id }); mem.p?.users?.forEach(p => { if (p.id === id) p.relation = r.status === "friends" ? "friends" : "outgoing"; }); toast(r.message); loadFriends(); } catch (e) { all.forEach((x, i) => { x.disabled = false; x.textContent = was[i]; }); toast(e.message); }
    });
    const gone = b => { const r = b.closest(".fr-p"); r?.classList.add("bye"); b.disabled = true; };
    el.querySelectorAll("[data-fr-accept]").forEach(b => b.onclick = () => { gone(b); act(() => api("POST", "/api/friends/respond", { id: +b.dataset.frAccept, accept: true }), after, "साथी थपियो।"); });
    el.querySelectorAll("[data-fr-reject]").forEach(b => b.onclick = () => { gone(b); act(() => api("POST", "/api/friends/respond", { id: +b.dataset.frReject, accept: false }), after); });
    el.querySelectorAll("[data-fr-remove]").forEach(b => b.onclick = async () => {
      if (!b.dataset.cancel && !await MeroAsk.yes(`${b.dataset.name} लाई साथीबाट हटाउने?`)) return;
      act(() => api("POST", "/api/friends/remove", { id: +b.dataset.frRemove }), after);
    });
  }
  async function act(fn, after, done) {
    try { const r = await fn(); toast(done || r.message || "भयो।"); } catch (e) { toast(e.message); ["#frIncoming", "#frFriends", "#frOutgoing"].forEach(x => { if ($(x)) $(x).__h = ""; }); }
    after && after(); if (after !== loadFriends) loadFriends(); if (!(($("#frPeople")?.children.length || 0) > 52)) loadPeople();
  }

  function openFull(src) {
    const d = document.createElement("div"); d.className = "fr-lightbox"; d.innerHTML = `<img src="${src}" alt=""><button type="button" aria-label="बन्द">×</button>`;
    d.onclick = () => d.remove(); document.body.appendChild(d);
  }
  /* ---------- छानिएका साथी (composer audience picker) ---------- */
  let friendsCache = null;
  async function friendsList() {
    if (friendsCache) return friendsCache;
    try { const r = await api("GET", "/api/friends"); friendsCache = r.friends; localStorage.setItem("mero.server.friends", JSON.stringify(r.friends)); }
    catch { try { friendsCache = JSON.parse(localStorage.getItem("mero.server.friends") || "[]"); } catch { friendsCache = []; } }
    return friendsCache;
  }
  function audienceValue() { try { return JSON.parse($("#entrySharedWith")?.value || "[]"); } catch { return []; } }
  async function renderAudience() {
    const wrap = $("#cmpAudience"), vis = $("#entryVisibility"); if (!wrap || !vis) return;
    wrap.hidden = vis.value !== "selected";
    if (wrap.hidden) return;
    const list = $("#cmpAudList");
    if (!token) { list.innerHTML = `<p class="cmp-aud-empty">साथी छान्न पहिले “साथीहरू” पेजमा लगइन गर्नुहोस्।</p>`; $("#cmpAudCount").textContent = ""; return; }
    const friends = await friendsList(), chosen = new Set(audienceValue().map(f => f.id));
    if (!friends.length) { list.innerHTML = `<p class="cmp-aud-empty">अझै साथी छैनन्। “साथीहरू” पेजबाट थप्नुहोस्।</p>`; return; }
    list.innerHTML = friends.map(f => `<button type="button" class="cmp-aud-chip${chosen.has(f.id) ? " on" : ""}" data-aud="${f.id}" data-name="${esc(f.name)}" aria-pressed="${chosen.has(f.id)}"><span>${esc(f.name.charAt(0))}</span>${esc(f.name)}</button>`).join("");
    const count = () => { const n = audienceValue().length; $("#cmpAudCount").textContent = n ? np(n) + " जना छानिए" : "कोही छानिएको छैन"; };
    count();
    list.querySelectorAll("[data-aud]").forEach(b => b.onclick = () => {
      const cur = audienceValue(), id = +b.dataset.aud, has = cur.some(f => f.id === id);
      const next = has ? cur.filter(f => f.id !== id) : cur.concat({ id, name: b.dataset.name });
      $("#entrySharedWith").value = JSON.stringify(next);
      b.classList.toggle("on", !has); b.setAttribute("aria-pressed", String(!has)); count();
    });
  }
  function bootAudience() {
    const vis = $("#entryVisibility"), dlg = $("#editorDialog");
    if (vis) vis.addEventListener("change", renderAudience);
    if (dlg) new MutationObserver(() => { if (dlg.open) { friendsCache = null; renderAudience(); } }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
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
    let nm = ""; try { nm = (await api("GET", "/api/users/search?q=" + encodeURIComponent(code))).results[0]?.name || ""; } catch {}
    if (!await MeroAsk.yes(nm ? `${nm} लाई साथी अनुरोध पठाउने?` : `साथी कोड ${code} भएका व्यक्तिलाई साथी अनुरोध पठाउने?`)) return;
    try { const r = await api("POST", "/api/friends/request", { code }); toast(r.message); } catch (e) { toast(e.message); }
    loadFriends();
  }

  /* ---------- sharing diary pages ---------- */
  // Money stays with its owner: whatever names an amount (written by the app or by hand) is taken out of what friends get, sentence by sentence.
  const MONEY = /(?<![\u0900-\u097Fa-z])(?:रु|रू|rs|npr|₨)\.?\s*[:-]?\s*[\d०-९]|[\d०-९]\s*(?:रुपैयाँ|रुपैया|रुपिया|रुपियाँ|rupees?|rupaiya|rs\b|\/-)|(?:खर्च|आम्दानी|kharcha|kharch|expense|income)[^।]*[\d०-९](?![\d०-९,.]*\s*(?:दिन|घण्टा|मिनेट|din|ghanta|days?|hours?|min))|[\d०-९]\s*(?:खर्च|आम्दानी|kharcha|kharch)|^\s*(?:अरू दिनभन्दा (?:बढी|कम)|(?:More|Less) than usual)/i;
  const LEDGER = /^\s*(?:#+\s*(?:आजको हिसाब|Money today)|(?:खर्च|आम्दानी|Spent|Income|Earned)[^:।]*:)/i, ITEM = /^\s*[-•]|^\s*(?:(?:खर्च|आम्दानी|Spent|Income|Earned)[^:।]*|बाँकी|Left):\s*-?[\d०-९,.]*\s*$/i;
  function noMoney(text) {
    let book = false;
    return String(text || "").split("\n").map(l => {
      if (LEDGER.test(l) && !/।/.test(l)) { book = true; return null; } if (book && ITEM.test(l)) return null; book = false; if (!l.trim()) return l;
      const s = l.split(/(?<=[।!?])\s*|(?<=[^\s.]{3}\.)\s+/), k = s.filter(x => !MONEY.test(x)); return k.length === s.length ? l : k.join(" ").replace(/^\s*[-•☐☑]\s*$/, "").trim() || null;
    }).filter(l => l !== null).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  // public only when it was chosen in this editor: old "public" labels were never sent anywhere and stay at home
  const seenBy = e => e.locked ? "private" : e.visibility === "friends" ? "friends" : e.visibility === "public" && e.pub ? "public" : "private";
  const looks = e => { try { return window.MeroLetter.wrap(window.MeroApp.state.settings, e); } catch { return null; } };
  // pages shared before the papers went along get theirs once; after that, whenever the paper of the diary was changed
  async function sendLooks() {
    if (!token || !window.MeroLetter?.wrap) return; const l = {}; (window.MeroApp.state.entries || []).filter(e => seenBy(e) !== "private").slice(0, 300).forEach(e => { l[e.id] = looks(e); }); const sig = hashStr(JSON.stringify(l)); if (!Object.keys(l).length || localStorage.getItem("mero.looks.sent") === sig) return;
    try { await api("POST", "/api/posts/looks", { looks: l }); localStorage.setItem("mero.looks.sent", sig); } catch {}
  }
  setTimeout(sendLooks, 9000); document.addEventListener("mero:enter", e => { if (e.detail === "feed") setTimeout(sendLooks, 1500); });
  function postPayload(entry) {
    const place = seenBy(entry) === "public" ? "" : entry.context?.place || entry.context?.address?.short || "";
    return {
      local_id: entry.id, title: noMoney(entry.title), content: noMoney(entry.content), mood: entry.mood || "", visibility: seenBy(entry),
      date: entry.date || "", time: entry.created > 1e12 ? new Date(entry.created + 20700000).toISOString().slice(11, 16) : "", place: typeof place === "string" ? place : "",
      look: looks(entry), audience: (entry.sharedWith || []).map(f => f.id).filter(Boolean),
      media_keys: (entry.media || []).map(mediaKey).filter(Boolean).slice(0, 12)
    };
  }
  function mediaKey(m, i) { return m?.id || (m?.data ? "d" + hashStr(m.data.slice(0, 2000) + m.data.length) : ""); }
  function hashStr(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function idbGet(id) {
    return new Promise(res => {
      try {
        const r = indexedDB.open("mero-diary-media", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("files");
        r.onsuccess = () => { try { const g = r.result.transaction("files").objectStore("files").get(id); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); } catch { res(null); } };
        r.onerror = () => res(null);
      } catch { res(null); }
    });
  }
  async function mediaBlob(m) {
    if (m.data) { try { return await (await fetch(m.data)).blob(); } catch { return null; } }
    return m.id ? idbGet(m.id) : null;
  }
  const MAX_UPLOAD = 40 * 1024 * 1024;
  // a shared photo goes at a size fit for a phone's line, and without what the camera wrote into it (place, model)
  async function lean(blob) {
    if (!/^image\/(jpeg|png|webp|heic)/.test(blob.type || "")) return blob;
    try { const b = await createImageBitmap(blob), k = Math.min(1, 1800 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close?.(); return await new Promise(r => c.toBlob(r, "image/jpeg", .82)) || blob; } catch { return blob; }
  }
  // what the line lost on the way is sent again: at the next start, when the internet comes back, and every few minutes
  const todo = () => { try { return JSON.parse(localStorage.getItem("mero.share.todo") || "[]"); } catch { return []; } }, owe = (id, on) => { const l = todo().filter(x => x !== id); if (on) l.push(id); localStorage.setItem("mero.share.todo", JSON.stringify(l.slice(-200))); };
  let paying = false; async function pay() { if (paying || !token || document.hidden || navigator.onLine === false) return; paying = true; try { for (const id of todo()) { const e = (window.MeroApp?.state?.entries || []).find(x => x.id === id); if (!e || seenBy(e) === "private") owe(id, false); else if (!await syncEntry(e, true)) break; } } finally { paying = false; } }
  addEventListener("online", () => setTimeout(pay, 2000)); setInterval(pay, 240000); setTimeout(pay, 15000);
  const known = new Map(); let soon = 0;      // a page just shared, changed or taken back shows so in the feed
  async function syncEntry(entry, quiet = true) {
    if (!token || !entry?.id) return false;
    try {
      const payload = postPayload(entry);
      const r = await api("POST", "/api/posts/sync", payload);
      if (r.have === undefined || !r.have.length || entry.updated > (known.get(entry.id) || 0)) { known.set(entry.id, entry.updated || Date.now()); clearTimeout(soon); soon = setTimeout(() => window.MeroFeed?.again(), 1500); }
      if (!r.shared) { owe(entry.id, false); return true; }
      const media = (entry.media || []).slice(0, 12);
      let skipped = 0, lost = false;
      for (let i = 0; i < media.length; i++) {
        const key = mediaKey(media[i], i);
        if (!key || r.have.includes(key)) continue;
        let blob = await mediaBlob(media[i]);
        if (!blob) continue; blob = await lean(blob);
        if (blob.size > MAX_UPLOAD) { skipped++; continue; }
        const type = (blob.type || media[i].type || "").split(";")[0] || "application/octet-stream";
        let res = null; for (let n = 0; n < 3 && !res?.ok && ![403, 404, 413, 415].includes(res?.status); n++) { if (n) await new Promise(r => setTimeout(r, 1500 * n)); try { res = await fetch(`/api/posts/media?local_id=${encodeURIComponent(entry.id)}&key=${encodeURIComponent(key)}&pos=${i}`, { method: "POST", headers: { "Content-Type": type, Authorization: "Bearer " + token }, body: blob }); } catch { res = null; } }
        if (res?.status === 413 || res?.status === 415) skipped++; else if (!res?.ok) lost = true;
      }
      if (skipped && !quiet) toast(`${np(skipped)} फाइल धेरै ठुलो वा नमिल्ने भएकाले सेयर भएन (४० MB सम्म मात्र)।`);
      else if (skipped) toast(`${np(skipped)} फाइल सेयर भएन (४० MB भन्दा ठुलो)।`);
      owe(entry.id, lost); if (lost && !quiet) toast("फोटो पूरा पुगेन। इन्टरनेट राम्रो भएपछि आफैँ फेरि जान्छ।"); return !lost;
    } catch { owe(entry.id, true); return false; }
  }
  async function syncAll(quiet) {
    if (!token) return;
    let entries = [];
    try { entries = window.MeroApp.state.entries || []; } catch {}
    const shared = entries.filter(e => seenBy(e) !== "private");
    let all = true; for (const e of shared) if (!await syncEntry(e, true)) all = false;
    if (!quiet) toast(shared.length ? `${np(shared.length)} साझा पाना सिंक भयो।` : "साझा गर्न मिल्ने पाना छैन।");
    return all;
  }
  window.addEventListener("mero:entry-saved", e => syncEntry(e.detail, false));
  window.addEventListener("mero:entry-deleted", e => { if (token) api("POST", "/api/posts/delete", { local_id: e.detail }).catch(() => {}); });

  /* ---------- boot ---------- */
  function boot() {
    bootAudience();
    // pages shared before money was taken out are sent once more, so the server has no amounts either
    // once with this version: pages whose photo the server holds only in half get it whole again
    if (token && localStorage.getItem("mero.share.whole") !== "1") setTimeout(async () => { if (await syncAll(true)) { localStorage.setItem("mero.share.whole", "1"); window.MeroFeed?.again(); } }, 12000);
    if (token && localStorage.getItem("mero.share.clean") !== "1") setTimeout(async () => { if (await syncAll(true)) localStorage.setItem("mero.share.clean", "1"); }, 6000);
    const page = $("#page-friends"); if (!page) return;
    const wantsAdd = readAddParam();
    new MutationObserver(() => { if (page.classList.contains("active")) render(); }).observe(page, { attributes: true, attributeFilter: ["class"] });
    const bring = () => { if (localStorage.getItem(PENDING_ADD) && token) setTimeout(() => { if (!document.querySelector(".auth-wrap")) window.MeroApp?.showPage("friends"); }, 500); };
    window.addEventListener("mero:unlocked", bring); window.addEventListener("mero:online", bring); if (wantsAdd) setTimeout(() => { if (!document.querySelector(".auth-wrap")) window.MeroApp?.showPage("friends"); }, 400);
    if (token) api("GET", "/api/friends").then(r => document.querySelectorAll("[data-fr-badge]").forEach(b => { b.textContent = r.incoming.length ? np(r.incoming.length) : ""; b.hidden = !r.incoming.length; })).catch(() => {});
  }

  /* कार्डको रङ: कुनै पुरानो cache वा अरू CSS ले जे भने पनि, थिमअनुसार (dark = कालो, light = सेतो) सिधै लगाउने */
  function sendCheck(box, dark, paper, fixed) {
    if (/\.github\.io$/.test(location.hostname) || sendCheck.sent || !box.classList.contains("active")) return;
    const c = box.querySelector(".fx-card"); if (!c) return;
    sendCheck.sent = 1; const cs = getComputedStyle(c);
    fetch("/api/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ msg: `ui-check v43 dark=${dark} card=${cs.backgroundColor} text=${cs.color} ${fixed ? "(JS ले मिलायो)" : "(CSS ठिक)"} url=${location.host} ua=${navigator.userAgent.slice(0, 120)}` }) }).catch(() => {});
  }
  function paintCards() {
    const box = document.getElementById("page-friends"); if (!box) return;
    const dark = document.body.classList.contains("dark");
    const bs = getComputedStyle(document.body);
    let paper = bs.getPropertyValue("--paper").trim(), ink = bs.getPropertyValue("--ink").trim();
    const lum = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c); if (!m) return dark ? 0 : 1; const n = parseInt(m[1], 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
    if (dark && lum(paper) > 0.5) paper = "#000000"; if (!dark && lum(paper) < 0.5) paper = "#ffffff";
    if (dark && lum(ink) < 0.5) ink = "#ffffff"; if (!dark && lum(ink) > 0.5) ink = "#000000";
    const line = dark ? "#2e2e2e" : "rgba(0,0,0,.12)";
    // नयाँ friends-x.css ठिकसँग लागेको छ भने केही नगर्ने; रङ उल्टो देखिए मात्र सिधै लगाउने
    const first = box.querySelector(".fx-card");
    const rgbLum = v => { const m = (v || "").match(/\d+(\.\d+)?/g); return m ? (m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11) / 255 : 0.5; };
    const wrong = first && (dark ? rgbLum(getComputedStyle(first).backgroundColor) > 0.5 : rgbLum(getComputedStyle(first).backgroundColor) < 0.5);
    if (!wrong) { sendCheck(box, dark, paper); return; }
    box.querySelectorAll(".fx-card").forEach(c => { c.style.setProperty("background", paper, "important"); c.style.setProperty("color", ink, "important"); c.style.setProperty("border-color", line, "important"); });
    box.querySelectorAll(".fx-card h3, .fx-card h4").forEach(h => h.style.setProperty("color", ink, "important"));
    box.querySelectorAll(".fx-tabs button:not(.on)").forEach(b => { b.style.setProperty("background", "transparent", "important"); b.style.setProperty("color", ink, "important"); });
    const acc = bs.getPropertyValue("--theme-accent").trim() || (dark ? "#ff3024" : "#C40014");
    box.querySelectorAll(".fx-tabs button.on").forEach(b => { b.style.setProperty("background", acc, "important"); b.style.setProperty("border-color", acc, "important"); b.style.setProperty("color", "#fff", "important"); });
    sendCheck(box, dark, paper, true);
    box.querySelectorAll(".fr-warn pre").forEach(p => { p.style.setProperty("background", dark ? "#151515" : "rgba(0,0,0,.06)", "important"); p.style.setProperty("color", ink, "important"); });
  }
  let paintQ = 0;
  const schedulePaint = () => { if (paintQ) return; paintQ = requestAnimationFrame(() => { paintQ = 0; paintCards(); }); };
  function bootPaint() {
    const page = document.getElementById("page-friends"); if (!page) return setTimeout(bootPaint, 300);
    new MutationObserver(m => { if (m.some(x => x.type === "childList" || x.attributeName === "class")) schedulePaint(); }).observe(page, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    new MutationObserver(schedulePaint).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    paintCards();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootPaint); else bootPaint();
  window.MeroFriends = { openChat, tab: v => goTab(v), at: () => ftab, want: v => { ftab = v === "ask" ? "pals" : v; if ($("#frFriends")) goTab(ftab); }, reload: () => loadFriends(), get list() { return friendsCache; }, pending: () => localStorage.getItem(PENDING_ADD) || new URLSearchParams(location.search).get("add") || "", render, join, adopt: r => { if (!token) { afterConnect(r); window.dispatchEvent(new CustomEvent("mero:online")); } }, syncAll, noMoney, api, openFull, get token() { return token; }, get user() { return me; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
