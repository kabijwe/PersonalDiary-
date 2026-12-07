// Mero Diary — local sign up / login screen.
// The account lives only on this phone. The password is never stored: only a salted PBKDF2 hash.
// This is a privacy lock for the app screen; diary data in the browser is not encrypted by it.
(function () {
  "use strict";
  const KEY = "mero.auth", SESSION = "mero.auth.session", IDLE_MS = 5 * 60 * 1000;
  const enc = new TextEncoder();
  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");
  const unhex = h => new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)));
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const save = a => localStorage.setItem(KEY, JSON.stringify(a));

  async function hash(secret, saltHex) {
    if (!crypto?.subtle) throw new Error("यो ब्राउजरमा सुरक्षित पासवर्ड सुविधा छैन (HTTPS वा localhost चाहिन्छ)।");
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: unhex(saltHex), iterations: 150000, hash: "SHA-256" }, key, 256);
    return hex(bits);
  }
  const randHex = n => hex(crypto.getRandomValues(new Uint8Array(n)));
  function recoveryCode() {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(12));
    let s = ""; r.forEach((v, i) => { s += A[v % A.length]; if (i % 4 === 3 && i < 11) s += "-"; }); return s;
  }

  const css = `
  .auth-wrap{position:fixed;inset:0;z-index:9999;background:#000;color:#f2f2f2;display:flex;align-items:center;justify-content:center;padding:20px;font-family:"Mukta","Noto Sans Devanagari",sans-serif;overflow-y:auto}
  .auth-card{width:min(420px,100%);display:flex;flex-direction:column;gap:14px}
  .auth-logo{width:64px;height:64px;border-radius:18px;background:#C40014;color:#fff;display:flex;align-items:center;justify-content:center;font-family:"Noto Serif Devanagari",serif;font-size:32px;margin:0 auto 4px}
  .auth-card h1{margin:0;text-align:center;font-family:"Noto Serif Devanagari",serif;font-size:26px;font-weight:600}
  .auth-card p.sub{margin:0 0 6px;text-align:center;color:#9a9a9a;font-size:14px;line-height:1.6}
  .auth-card label{display:flex;flex-direction:column;gap:6px;font-size:13px;color:#bdbdbd;font-weight:500}
  .auth-card input{height:50px;border-radius:14px;border:1px solid #2a2a2a;background:#0d0d0d;color:#fff;padding:0 14px;font-size:16px;font-family:inherit;outline:none}
  .auth-card input:focus{border-color:#C40014}
  .auth-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .auth-btn{height:52px;border-radius:26px;border:0;background:#C40014;color:#fff;font-size:17px;font-weight:700;font-family:inherit;cursor:pointer}
  .auth-btn:disabled{opacity:.6}
  .auth-link{background:none;border:0;color:#ff6a60;font-size:14px;font-family:inherit;cursor:pointer;padding:10px;min-height:44px}
  .auth-err{min-height:20px;color:#ff6a60;font-size:13.5px;text-align:center;margin:0}
  .auth-note{font-size:12.5px;color:#8a8a8a;line-height:1.6;margin:0;text-align:center}
  .auth-code{font-family:ui-monospace,monospace;font-size:22px;letter-spacing:.08em;text-align:center;padding:16px;border-radius:14px;background:#160608;border:1px dashed #C40014;color:#fff;user-select:all}
  .auth-eye{position:relative}.auth-eye input{width:100%;padding-right:56px;box-sizing:border-box}
  .auth-eye button{position:absolute;right:4px;bottom:3px;width:44px;height:44px;border:0;background:none;color:#9a9a9a;font-size:13px;font-family:inherit;cursor:pointer}
  .auth-strength{height:4px;border-radius:2px;background:#222;overflow:hidden}.auth-strength i{display:block;height:100%;width:0;background:#C40014;transition:width .2s}
  body.auth-locked{overflow:hidden}`;

  function el(html) { const d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }
  function pw(id, label, ac) { return `<label class="auth-eye">${label}<input id="${id}" type="password" autocomplete="${ac}" required><button type="button" data-eye="${id}" aria-label="पासवर्ड देखाउनुहोस्">देखाउ</button></label>`; }
  let box = null;
  function mount(html) {
    if (!document.getElementById("auth-style")) { const s = document.createElement("style"); s.id = "auth-style"; s.textContent = css; document.head.appendChild(s); }
    if (box) box.remove();
    box = el(`<div class="auth-wrap" role="dialog" aria-modal="true">${html}</div>`);
    document.body.appendChild(box); document.body.classList.add("auth-locked");
    box.querySelectorAll("[data-eye]").forEach(b => b.onclick = () => { const i = box.querySelector("#" + b.dataset.eye); const show = i.type === "password"; i.type = show ? "text" : "password"; b.textContent = show ? "लुकाउ" : "देखाउ"; });
    const first = box.querySelector("input"); if (first) setTimeout(() => first.focus(), 50);
    return box;
  }
  function unlock() { sessionStorage.setItem(SESSION, String(Date.now())); if (box) box.remove(); box = null; document.body.classList.remove("auth-locked"); window.dispatchEvent(new Event("mero:unlocked")); }
  const err = (m) => { const e = box?.querySelector(".auth-err"); if (e) e.textContent = m || ""; };
  const strength = v => Math.min(100, (v.length >= 8 ? 40 : v.length * 5) + (/[A-Z]/.test(v) ? 15 : 0) + (/[0-9]/.test(v) ? 15 : 0) + (/[^A-Za-z0-9]/.test(v) ? 15 : 0) + (v.length >= 12 ? 15 : 0));

  function showSignup() {
    const b = mount(`<form class="auth-card" novalidate>
      <div class="auth-logo" aria-hidden="true">बि</div>
      <h1>खाता बनाउनुहोस्</h1>
      <p class="sub">तपाईंको डायरी यही फोनमा सुरक्षित रहन्छ। खोल्दा यो पासवर्ड चाहिन्छ।</p>
      <label>पूरा नाम<input id="su-name" autocomplete="name" required></label>
      <label>प्रयोगकर्ता नाम<input id="su-user" autocomplete="username" autocapitalize="none" required></label>
      ${pw("su-pass", "पासवर्ड (कम्तीमा ८ अक्षर)", "new-password")}
      <div class="auth-strength" aria-hidden="true"><i></i></div>
      ${pw("su-pass2", "पासवर्ड फेरि लेख्नुहोस्", "new-password")}
      <div class="auth-row"><label>जन्म मिति (ऐच्छिक)<input id="su-dob" type="date"></label><label>जन्म समय (ऐच्छिक)<input id="su-tob" type="time"></label></div>
      <p class="auth-note">जन्म मिति र समय पछि ज्योतिषका विवरण (तारा बल, दशा) का लागि मात्र प्रयोग हुन्छ।</p>
      <p class="auth-err" role="alert"></p>
      <button class="auth-btn" type="submit">खाता बनाउनुहोस्</button>
    </form>`);
    b.querySelector("#su-pass").addEventListener("input", e => b.querySelector(".auth-strength i").style.width = strength(e.target.value) + "%");
    b.querySelector("form").onsubmit = async e => {
      e.preventDefault(); err("");
      const name = b.querySelector("#su-name").value.trim(), user = b.querySelector("#su-user").value.trim().toLowerCase();
      const p1 = b.querySelector("#su-pass").value, p2 = b.querySelector("#su-pass2").value;
      if (!name || !user) return err("नाम र प्रयोगकर्ता नाम भर्नुहोस्।");
      if (p1.length < 8) return err("पासवर्ड कम्तीमा ८ अक्षरको हुनुपर्छ।");
      if (p1 !== p2) return err("दुवै पासवर्ड मिलेनन्।");
      const btn = b.querySelector(".auth-btn"); btn.disabled = true; btn.textContent = "बनाउँदैछ…";
      try {
        const salt = randHex(16), code = recoveryCode(), rsalt = randHex(16);
        save({ v: 1, name, user, salt, hash: await hash(p1, salt), rsalt, rhash: await hash(code.replace(/-/g, ""), rsalt),
          dob: b.querySelector("#su-dob").value || "", tob: b.querySelector("#su-tob").value || "", created: Date.now() });
        showRecovery(code);
      } catch (x) { err(x.message || "खाता बनाउन सकिएन।"); btn.disabled = false; btn.textContent = "खाता बनाउनुहोस्"; }
    };
  }

  function showRecovery(code) {
    const b = mount(`<div class="auth-card">
      <div class="auth-logo" aria-hidden="true">बि</div>
      <h1>पुनः प्राप्ति कोड</h1>
      <p class="sub">पासवर्ड बिर्सिएमा यही कोडले मात्र नयाँ पासवर्ड राख्न सकिन्छ। कागजमा लेखेर सुरक्षित ठाउँमा राख्नुहोस्। यो फेरि देखाइँदैन।</p>
      <div class="auth-code">${code}</div>
      <button class="auth-btn" type="button" id="rc-copy">कोड कपी गर्नुहोस्</button>
      <button class="auth-link" type="button" id="rc-done">मैले कोड राखेँ, डायरी खोल्नुहोस्</button>
    </div>`);
    b.querySelector("#rc-copy").onclick = async () => { try { await navigator.clipboard.writeText(code); b.querySelector("#rc-copy").textContent = "कपी भयो ✓"; } catch { b.querySelector("#rc-copy").textContent = "कपी भएन, हातले लेख्नुहोस्"; } };
    b.querySelector("#rc-done").onclick = unlock;
  }

  let fails = 0, waitUntil = 0;
  function showLogin() {
    const a = load();
    const b = mount(`<form class="auth-card" novalidate>
      <div class="auth-logo" aria-hidden="true">बि</div>
      <h1>नमस्ते, ${escapeHtml(a.name.split(" ")[0])}</h1>
      <p class="sub">आफ्नो डायरी खोल्न पासवर्ड लेख्नुहोस्।</p>
      <input type="text" autocomplete="username" value="${escapeHtml(a.user)}" hidden>
      ${pw("li-pass", "पासवर्ड", "current-password")}
      <p class="auth-err" role="alert"></p>
      <button class="auth-btn" type="submit">खोल्नुहोस्</button>
      ${bioId() ? `<button class="auth-link auth-bio" type="button" id="li-bio">औँठाछाप / फेस अनलकले खोल्नुहोस्</button>` : ""}
      <button class="auth-link" type="button" id="li-forgot">पासवर्ड बिर्सनुभयो?</button>
    </form>`);
    const bioBtn = b.querySelector("#li-bio");
    if (bioBtn) { bioBtn.onclick = () => bioUnlock().then(reportFails).catch(() => err("औँठाछापले खोल्न सकिएन। पासवर्ड प्रयोग गर्नुहोस्।")); setTimeout(() => bioUnlock().catch(() => {}), 350); }
    b.querySelector("form").onsubmit = async e => {
      e.preventDefault(); err("");
      if (Date.now() < waitUntil) return err(`धेरै पटक गलत भयो। ${Math.ceil((waitUntil - Date.now()) / 1000)} सेकेन्डपछि फेरि प्रयास गर्नुहोस्।`);
      const btn = b.querySelector(".auth-btn"); btn.disabled = true;
      try {
        if (await hash(b.querySelector("#li-pass").value, a.salt) === a.hash) { fails = 0; unlock(); reportFails(); return; }
        fails++; if (fails >= 5) { waitUntil = Date.now() + 30000 * (fails - 4); }
        try { const f = JSON.parse(localStorage.getItem("mero.auth.fails") || "[]"); f.push(Date.now()); localStorage.setItem("mero.auth.fails", JSON.stringify(f.slice(-50))); } catch {}
        err("पासवर्ड मिलेन।");
      } catch (x) { err(x.message); } finally { btn.disabled = false; }
    };
    b.querySelector("#li-forgot").onclick = showReset;
  }

  function reportFails() {
    try {
      const f = JSON.parse(localStorage.getItem("mero.auth.fails") || "[]"); localStorage.removeItem("mero.auth.fails");
      if (!f.length) return;
      const last = new Date(f[f.length - 1]).toLocaleString("ne-NP", { timeZone: "Asia/Kathmandu", dateStyle: "medium", timeStyle: "short" });
      setTimeout(() => { const t = document.getElementById("toast"); if (t) { t.textContent = `सावधान: तपाईंले खोल्नुअघि ${String(f.length).replace(/\d/g, d => "०१२३४५६७८९"[d])} पटक गलत पासवर्ड हालिएको थियो (पछिल्लो: ${last})।`; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 6000); } }, 800);
    } catch {}
  }

  function showReset() {
    const a = load();
    const b = mount(`<form class="auth-card" novalidate>
      <div class="auth-logo" aria-hidden="true">बि</div>
      <h1>नयाँ पासवर्ड</h1>
      <p class="sub">खाता बनाउँदा पाएको पुनः प्राप्ति कोड लेख्नुहोस्।</p>
      <label>पुनः प्राप्ति कोड<input id="rs-code" autocapitalize="characters" autocomplete="one-time-code" placeholder="XXXX-XXXX-XXXX"></label>
      ${pw("rs-pass", "नयाँ पासवर्ड", "new-password")}
      ${pw("rs-pass2", "नयाँ पासवर्ड फेरि", "new-password")}
      <p class="auth-err" role="alert"></p>
      <button class="auth-btn" type="submit">पासवर्ड बदल्नुहोस्</button>
      <button class="auth-link" type="button" id="rs-back">‹ फर्कनुहोस्</button>
    </form>`);
    b.querySelector("#rs-back").onclick = showLogin;
    b.querySelector("form").onsubmit = async e => {
      e.preventDefault(); err("");
      const code = b.querySelector("#rs-code").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      const p1 = b.querySelector("#rs-pass").value, p2 = b.querySelector("#rs-pass2").value;
      if (p1.length < 8) return err("पासवर्ड कम्तीमा ८ अक्षरको हुनुपर्छ।");
      if (p1 !== p2) return err("दुवै पासवर्ड मिलेनन्।");
      if (await hash(code, a.rsalt) !== a.rhash) return err("कोड मिलेन।");
      a.salt = randHex(16); a.hash = await hash(p1, a.salt); save(a); unlock();
    };
  }
  function escapeHtml(s) { return String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  // lock again after the app was hidden for a while
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (load() && hiddenAt && Date.now() - hiddenAt > IDLE_MS) { sessionStorage.removeItem(SESSION); showLogin(); }
  });

  /* ---- औँठाछाप / फेस अनलक (WebAuthn, यही फोनमा मात्र) ---- */
  const BIO = "mero.auth.bio";
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  function bioId() { try { return localStorage.getItem(BIO) || ""; } catch { return ""; } }
  async function bioSupported() { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } }
  async function bioRegister() {
    const a = load(); if (!a) throw new Error("पहिले खाता बनाउनुहोस्।");
    if (!(await bioSupported())) throw new Error("यो फोन वा browser मा औँठाछाप अनलक उपलब्ध छैन।");
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: "Mero Diary" },
      user: { id: new TextEncoder().encode(a.user || "me"), name: a.user || "me", displayName: a.name || "Mero Diary" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, timeout: 60000 } });
    localStorage.setItem(BIO, b64u(cred.rawId));
  }
  async function bioUnlock() {
    const id = bioId(); if (!id) throw new Error("no credential");
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: "public-key", id: unb64u(id) }], userVerification: "required", timeout: 60000 } });
    unlock();
  }

  window.MeroAuth = {
    bio: { supported: bioSupported, enabled: () => !!bioId(), register: bioRegister, disable: () => localStorage.removeItem(BIO) },
    account: () => { const a = load(); return a ? { name: a.name, user: a.user, dob: a.dob, tob: a.tob, created: a.created } : null; },
    lock: () => { if (load()) { sessionStorage.removeItem(SESSION); showLogin(); } },
    signOut: () => { sessionStorage.removeItem(SESSION); location.reload(); },
    update: patch => { const a = load(); if (!a) return; ["name", "dob", "tob"].forEach(k => { if (k in patch) a[k] = patch[k]; }); save(a); },
    changePassword: async (oldP, newP) => { const a = load(); if (await hash(oldP, a.salt) !== a.hash) throw new Error("पुरानो पासवर्ड मिलेन।"); if (newP.length < 8) throw new Error("नयाँ पासवर्ड कम्तीमा ८ अक्षर।"); a.salt = randHex(16); a.hash = await hash(newP, a.salt); save(a); }
  };

  function start() {
    if (!load()) showSignup();
    else if (!sessionStorage.getItem(SESSION)) showLogin();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
