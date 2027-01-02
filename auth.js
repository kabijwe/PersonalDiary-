// Mero Diary — local sign up / login screen.
// The account lives only on this phone. The password is never stored: only a salted PBKDF2 hash.
// This is a privacy lock for the app screen; diary data in the browser is not encrypted by it.
/* नाम English मा भए पनि लोगोमा नेपाली अक्षर: "Bikramaditya" → "बि", "Kabijwe" → "क" */
window.meroInitial=function(name){
  name=String(name||"").trim(); if(!name||name==="मेरो डायरी") return "मेरो";
  const dev=/^[\u0905-\u0914]|^[\u0915-\u0939]\u093c?(?:\u094d[\u0915-\u0939]\u093c?)*[\u093e-\u094c]?/u.exec(name); if(dev) return dev[0];
  const w=name.toLowerCase().replace(/[^a-z]/g,""); if(!w) return "मेरो";
  const C=[["chh","छ"],["ksh","क्ष"],["gy","ज्ञ"],["bh","भ"],["ch","च"],["dh","ध"],["gh","घ"],["jh","झ"],["kh","ख"],["ph","फ"],["sh","श"],["th","थ"],["b","ब"],["c","क"],["d","द"],["f","फ"],["g","ग"],["h","ह"],["j","ज"],["k","क"],["l","ल"],["m","म"],["n","न"],["p","प"],["q","क"],["r","र"],["s","स"],["t","त"],["v","व"],["w","व"],["x","क्स"],["y","य"],["z","ज"]];
  const V=[["aa","ा","आ"],["ai","ै","ऐ"],["au","ौ","औ"],["ee","ी","ई"],["ii","ी","ई"],["oo","ू","ऊ"],["uu","ू","ऊ"],["a","","अ"],["i","ि","इ"],["u","ु","उ"],["e","े","ए"],["o","ो","ओ"]];
  let i=0,cons="";const c=C.find(([k])=>w.startsWith(k));if(c){cons=c[1];i=c[0].length;
    const c2=C.find(([k])=>w.startsWith(k,i)); if(c2&&/^[ryvwl]$/.test(c2[0])&&V.some(([k])=>w.startsWith(k,i+1))){cons+="्"+c2[1];i+=1;}}
  const v=V.find(([k])=>w.startsWith(k,i));
  if(!cons) return v?v[2]:"ब";
  if(v&&v[0]==="a"&&/^[^aeiou]+a(?:[^aeiouh]|[^aeiou]h)$/.test(name.toLowerCase().split(/\s+/)[0])) return cons+"ा";   // Ram, Shyam, Lal
  return cons+(v?v[1]:"");
};
/* a colour made readable on its ground: the same hue, only lighter (dark ground) or darker (light ground) until the contrast is enough */
window.meroFit=function(c,on,want,dark){
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),lum=h=>rgb(h).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
  const far=h=>{const [x,y]=[lum(h),lum(on)].sort((p,q)=>q-p);return(x+.05)/(y+.05)},[r,g,b]=rgb(c).map(v=>v/255),M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;let l=(M+m)/2;const s=d?d/(1-Math.abs(2*l-1)):0,h=!d?0:M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;
  const make=l=>{const C=(1-Math.abs(2*l-1))*s,x=C*(1-Math.abs(h%2-1)),q=l-C/2;return"#"+[[C,x,0],[x,C,0],[0,C,x],[0,x,C],[x,0,C],[C,0,x]][Math.floor(h)%6].map(v=>Math.round((v+q)*255).toString(16).padStart(2,"0")).join("")};
  let out=c;while(far(out)<want&&l>0&&l<1){l+=dark?.02:-.02;out=make(Math.max(0,Math.min(1,l)))}return out;
};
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
  .auth-wrap{--ab:#000;--ai:#f2f2f2;--am:#9a9a9a;--af:#0d0d0d;--al:#2a2a2a;--aa:#C40014;--at:#ff6a60;position:fixed;inset:0;z-index:9999;background-color:var(--ab);color:var(--ai);display:flex;align-items:center;justify-content:center;padding:20px;font-family:"Mukta","Noto Sans Devanagari",sans-serif;overflow-y:auto}
  .auth-card{width:min(420px,100%);display:flex;flex-direction:column;gap:14px}
  .auth-logo{width:64px;height:64px;border-radius:18px;background:var(--aa);color:var(--ao,#fff);display:flex;align-items:center;justify-content:center;font-family:"Noto Serif Devanagari",serif;font-size:32px;margin:0 auto 4px}
  .auth-card h1{margin:0;text-align:center;font-family:"Noto Serif Devanagari",serif;font-size:26px;font-weight:600}
  .auth-card p.sub{margin:0 0 6px;text-align:center;color:var(--am);font-size:14px;line-height:1.6}
  .auth-card label{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--am);font-weight:500}
  .auth-card input{height:50px;border-radius:14px;border:1px solid var(--al);background:var(--af);color:var(--ai);padding:0 14px;font-size:16px;font-family:inherit;outline:none}
  .auth-card input:focus{border-color:var(--aa)}
  .auth-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .auth-btn{height:52px;border-radius:26px;border:0;background:var(--aa);color:var(--ao,#fff);font-size:17px;font-weight:700;font-family:inherit;cursor:pointer}
  .auth-btn:disabled{opacity:.6}
  .auth-link{background:none;border:0;color:var(--at);font-size:14px;font-family:inherit;cursor:pointer;padding:10px;min-height:44px}
  .auth-err{min-height:20px;color:var(--at);font-size:13.5px;text-align:center;margin:0}
  .auth-card label small{font-size:14px;line-height:1.5;font-weight:400}.auth-card label{font-size:15px}.auth-note a{color:inherit}
  .auth-note{font-size:14px;color:var(--am);line-height:1.6;margin:0;text-align:center}
  .auth-code{font-family:ui-monospace,monospace;font-size:22px;letter-spacing:.08em;text-align:center;padding:16px;border-radius:14px;background:var(--af);border:1px dashed var(--aa);color:var(--ai);user-select:all}
  .auth-eye{position:relative}.auth-eye input{width:100%;padding-right:104px;box-sizing:border-box}
  .auth-eye button{position:absolute;right:4px;bottom:3px;min-width:44px;padding:0 8px;height:44px;border:0;background:none;color:var(--am);font-size:14px;font-family:inherit;cursor:pointer}
  .auth-strength{height:4px;border-radius:2px;background:var(--al);overflow:hidden}.auth-strength i{display:block;height:100%;width:0;background:var(--aa);transition:width .2s}
  .auth-req{color:var(--at);font-style:normal;font-weight:700}
  .auth-opt{font-size:11px;color:var(--am);font-weight:500;margin-left:4px}
  .auth-card select{height:50px;border-radius:14px;border:1px solid var(--al);background:var(--af);color:var(--ai);padding:0 10px;font-size:15px;font-family:inherit}
  .auth-more{border:1px solid var(--al);border-radius:16px;background:var(--af)}
  .auth-more summary{list-style:none;cursor:pointer;padding:14px 44px 14px 16px;display:flex;flex-direction:column;gap:2px;position:relative}
  .auth-more summary::-webkit-details-marker{display:none}
  .auth-more summary::after{content:"›";position:absolute;right:18px;top:50%;transform:translateY(-50%) rotate(90deg);color:var(--aa);font-size:22px;transition:transform .2s}
  .auth-more[open] summary::after{transform:translateY(-50%) rotate(-90deg)}
  .auth-more summary b{font-size:15px;color:var(--ai)}.auth-more summary small{font-size:12px;color:var(--am)}
  .auth-more-body{display:flex;flex-direction:column;gap:12px;padding:4px 14px 14px}
  .auth-sub{font-size:13px;color:var(--at);font-weight:700;margin-top:4px;border-top:1px solid var(--al);padding-top:12px}.auth-sub small{color:var(--am);font-weight:400;margin-left:6px}
  .auth-row3{grid-template-columns:1fr 1fr 1fr}.auth-row label,.auth-row3 label{min-width:0}.auth-row input,.auth-row select{width:100%;box-sizing:border-box;min-width:0}
  .auth-bs{color:var(--at);font-size:12px;min-height:14px}
  .auth-photo{object-fit:cover;border-radius:50%;border:3px solid var(--aa);padding:0;width:72px;height:72px}
  body .auth-wrap .auth-card :is(input,select){background-color:var(--af)!important;color:var(--ai)!important}
  .auth-finger{display:grid;justify-items:center;gap:12px;margin:6px 0 2px;padding:0;border:0;background:none;color:var(--ai);font:600 16px/1.5 inherit;font-family:inherit;cursor:pointer}
  .auth-finger i{position:relative;width:124px;height:124px;display:grid;place-items:center;border-radius:50%;color:var(--at);background:color-mix(in srgb,var(--aa) 13%,var(--ab));border:2px solid color-mix(in srgb,var(--aa) 55%,transparent);transition:transform .15s,background .2s}
  .auth-finger:active i{transform:scale(.96)}
  .auth-finger svg{width:66px;height:66px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
  .auth-finger.wait i::after{content:"";position:absolute;inset:-9px;border-radius:50%;border:3px solid transparent;border-top-color:var(--aa);animation:authTurn 1s linear infinite}
  .auth-finger.ok i{background:var(--aa);color:var(--ao,#fff)}
  .auth-finger:focus-visible{outline:none}.auth-finger:focus-visible i{outline:3px solid var(--at);outline-offset:4px}
  @keyframes authTurn{to{transform:rotate(1turn)}}
  @media(prefers-reduced-motion:reduce){.auth-finger.wait i::after{animation:none;border-color:var(--aa)}}
  .auth-pass{display:flex;flex-direction:column;gap:14px}.auth-pass[hidden],.auth-link[hidden]{display:none}
  dialog.auth-wrap{border:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;overflow:auto}dialog.auth-wrap:not([open]){display:none}dialog.auth-wrap::backdrop{background:#000}
  body.auth-locked{overflow:hidden}body.auth-locked>:not(.auth-wrap):not(dialog.ask):not(#toast):not(#meroWait):not(script):not(style),body.auth-locked>:not(.auth-wrap):not(dialog.ask):not(#toast):not(#meroWait):not(script):not(style) *{visibility:hidden!important}`;

  function el(html) { const d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }
  function pw(id, label, ac) { return `<label class="auth-eye">${label}<input id="${id}" type="password" autocomplete="${ac}" required><button type="button" data-eye="${id}" aria-label="पासवर्ड देखाउनुहोस्">देखाउनुहोस्</button></label>`; }
  let box = null;
  // the look of the diary, kept aside by theme-bridge.js, so the lock has the same colours before the diary itself is read
  function look() {
    let v = null; try { v = JSON.parse(localStorage.getItem("mero.look")); } catch {} if (!box) return; if (!v?.t) v = { t: "light", a: "#2e7d32", lb: "#f1f6f0", lc: "#ffffff" };
    const hex = x => /^#[0-9a-f]{6}$/i.test(x || ""), dark = v.t === "system" ? matchMedia("(prefers-color-scheme: dark)").matches : v.t !== "light", L = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return .299 * r + .587 * g + .114 * b; };
    const bg = hex(dark ? v.db : v.lb) ? (dark ? v.db : v.lb) : dark ? "#000000" : "#f5f5f3", card = hex(dark ? v.dc : v.lc) ? (dark ? v.dc : v.lc) : dark ? "#0d0d0d" : "#ffffff", a = hex(v.a) ? v.a : "#C40014";
    const set = { "--ab": bg, "--af": card, "--ai": dark ? "#f2f2f2" : "#1a1a1a", "--am": dark ? "#a8a8a8" : "#5a5a5a", "--al": dark ? "#ffffff26" : "#0000002e", "--aa": a, "--ao": L(a) > .62 ? "#111" : "#fff", "--at": window.meroFit(a, bg, 4.8, dark) };
    for (const k in set) box.style.setProperty(k, set[k]); box.classList.toggle("light", !dark); box.classList.toggle("lokta-paper", !dark && bg.toLowerCase() === "#f3ead6");
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = bg;
  }
  function mount(html) {
    if (!document.getElementById("auth-style")) { const s = document.createElement("style"); s.id = "auth-style"; s.textContent = css; document.head.appendChild(s); }
    if (box) box.remove();
    // a window of its own, over every window that was open: a page being written must not stay above the lock
    box = el(`<dialog class="auth-wrap" aria-modal="true">${html}</dialog>`); const mine = box; mine.addEventListener("cancel", e => { if (e.target === mine) e.preventDefault(); }); mine.addEventListener("close", e => { if (e.target === mine && box === mine && mine.isConnected) mine.showModal(); });
    document.body.appendChild(box); document.body.classList.add("auth-locked"); box.showModal();
    look();
    box.querySelectorAll("[data-eye]").forEach(b => b.onclick = () => { const i = box.querySelector("#" + b.dataset.eye); const show = i.type === "password"; i.type = show ? "text" : "password"; b.textContent = show ? "लुकाउनुहोस्" : "देखाउनुहोस्"; });
    const first = box.querySelector("input"); if (first) setTimeout(() => first.focus(), 50);
    return box;
  }
  function unlock() { stopBio?.abort(); sessionStorage.setItem(SESSION, String(Date.now())); if (box) box.remove(); box = null; document.body.classList.remove("auth-locked"); window.dispatchEvent(new Event("mero:unlocked")); }
  const err = (m) => { const e = box?.querySelector(".auth-err"); if (e) e.textContent = m || ""; };
  const strength = v => Math.min(100, (v.length >= 8 ? 40 : v.length * 5) + (/[A-Z]/.test(v) ? 15 : 0) + (/[0-9]/.test(v) ? 15 : 0) + (/[^A-Za-z0-9]/.test(v) ? 15 : 0) + (v.length >= 12 ? 15 : 0));

  const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const req = t => `<span class="auth-lt">${t} <em class="auth-req" aria-label="अनिवार्य">*</em></span>`;
  const opt = t => `<span class="auth-lt">${t} <span class="auth-opt">ऐच्छिक</span></span>`;
  // shared with the settings profile form so both ask for the same details
  function detailFields(p, a = {}) {
    return `<div class="auth-row"><label>${opt("फोन नम्बर")}<input id="${p}-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="98XXXXXXXX" value="${escapeHtml(a.phone)}"></label>
      <label>${opt("इमेल")}<input id="${p}-email" type="email" autocomplete="email" autocapitalize="none" placeholder="name@gmail.com" value="${escapeHtml(a.email)}"></label></div>
      <div class="auth-sub">जन्म विवरण <small>कुण्डली, जन्म तिथि र जन्मदिन सम्झाउन</small></div>
      <div class="auth-row"><label>${opt("जन्म मिति (ई.सं.)")}<input id="${p}-dob" type="date" value="${escapeHtml(a.dob)}"><small class="auth-bs" id="${p}-dobbs"></small></label>
      <label>${opt("जन्म समय")}<input id="${p}-tob" type="time" value="${escapeHtml(a.tob)}"></label></div>
      <label>${opt("जन्म स्थान")}<input id="${p}-pob" autocomplete="off" placeholder="जस्तै: डडेल्धुरा, अमरगढी" value="${escapeHtml(a.pob)}"></label>
      <div class="auth-sub">शरीर <small>स्वास्थ्य नोटका लागि</small></div>
      <div class="auth-row auth-row3"><label>${opt("उचाइ (से.मि.)")}<input id="${p}-height" type="number" inputmode="decimal" min="40" max="250" step="0.1" value="${escapeHtml(a.height)}"></label>
      <label>${opt("तौल (के.जी.)")}<input id="${p}-weight" type="number" inputmode="decimal" min="2" max="300" step="0.1" value="${escapeHtml(a.weight)}"></label>
      <label>${opt("रक्त समूह")}<select id="${p}-blood"><option value="">थाहा छैन</option>${BLOOD.map(x => `<option${a.blood === x ? " selected" : ""}>${x}</option>`).join("")}</select></label></div>`;
  }
  function bindDetails(root, p) {
    const dob = root.querySelector(`#${p}-dob`), out = root.querySelector(`#${p}-dobbs`);
    const show = () => { try { const ms = dob.value ? Date.parse(dob.value + "T00:00:00Z") : NaN; let r = ms ? window.MeroPatro?.adToBs?.(ms) : null, approx = false; if (!r && ms && window.KabijwePanchang?.bsEstimate) { r = window.KabijwePanchang.bsEstimate(ms); approx = true; } out.textContent = r ? `${approx ? "≈ " : ""}वि.सं. ${String(r.day).replace(/\d/g, d => "०१२३४५६७८९"[d])} ${r.monthName} ${String(r.year).replace(/\d/g, d => "०१२३४५६७८९"[d])}` : ""; } catch { out.textContent = ""; } };
    if (dob && out) { dob.addEventListener("input", show); show(); }
  }
  function readDetails(root, p) {
    const v = id => (root.querySelector(`#${p}-${id}`)?.value || "").trim();
    const d = { phone: v("phone").replace(/[\s\-()]/g, ""), email: v("email").toLowerCase(), dob: v("dob"), tob: v("tob"), pob: v("pob").slice(0, 80), height: v("height"), weight: v("weight"), blood: v("blood") };
    if (d.phone && !/^\+?[0-9]{7,15}$/.test(d.phone)) throw new Error("फोन नम्बर मिलेन (७–१५ अङ्क)।");
    if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) throw new Error("इमेल ठेगाना मिलेन।");
    if (d.dob && d.dob > new Date().toISOString().slice(0, 10)) throw new Error("जन्म मिति भविष्यको हुन सक्दैन।");
    if (d.height && !(+d.height >= 40 && +d.height <= 250)) throw new Error("उचाइ ४०–२५० से.मि. भित्र लेख्नुहोस्।");
    if (d.weight && !(+d.weight >= 2 && +d.weight <= 300)) throw new Error("तौल २–३०० के.जी. भित्र लेख्नुहोस्।");
    return d;
  }

  // the first letter of the account's own name; before there is an account, मे for Mero diary
  const letter = name => String(name || "").trim() ? window.meroInitial(name) : "मे";
  const logo = () => `<div class="auth-logo" aria-hidden="true">${escapeHtml(letter(load()?.name))}</div>`;

  /* ── the two doors: a name, an email and a password; everything else can wait ── */
  const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  async function post(path, body) {   // a refusal carries its status; no answer at all carries none
    let r, d; try { const c = new AbortController(), k = setTimeout(() => c.abort(), 20000); r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: c.signal }); d = await r.json(); clearTimeout(k); } catch { throw new Error("सर्भर भेटिएन। इन्टरनेट हेरेर फेरि प्रयास गर्नुहोस्।"); }
    if (!r.ok) throw Object.assign(new Error(d.error || "भएन।"), { status: r.status }); return d;
  }
  // the name used inside this phone only; nobody is asked for it
  const inner = (email, name) => { const u = String(email || name || "").split("@")[0].toLowerCase().replace(/[^a-z0-9._]/g, "").slice(0, 30); return u.length < 3 ? "diary" : u; };
  async function keepAccount(o, password) { const salt = randHex(16), code = recoveryCode(), rsalt = randHex(16); save({ v: 1, salt, hash: await hash(password, salt), rsalt, rhash: await hash(code.replace(/-/g, ""), rsalt), created: Date.now(), ...o }); return code; }
  const wait = (btn, t) => { const was = btn.textContent; btn.disabled = true; btn.textContent = t; return () => { btn.disabled = false; btn.textContent = was; }; };

  // opened from a friend's link: who is calling, and the code for those who write in the app instead
  async function invited(b) {
    const code = window.MeroFriends?.pending?.() || new URLSearchParams(location.search).get("add"); if (!code || !/^[A-Z0-9-]{4,12}$/i.test(code)) return; let n = ""; try { const r = await fetch("/api/users/search?q=" + encodeURIComponent(code)); n = (await r.json()).results?.[0]?.name || ""; } catch {}
    if (!b.isConnected) return; const p = document.createElement("p"); p.className = "sub"; p.id = "su-call"; p.textContent = (n ? `${n} ले तपाईंलाई साथी बनाउन बोलाउनुभएको छ। ` : "साथीको निम्तो आएको छ। ") + `खाता बनाएपछि अनुरोध आफैँ जान्छ। एप छ भने एपको साथीहरू मा यो कोड लेख्नुहोस्: ${code.toUpperCase()}`; b.querySelector("h1").after(p);
  }
  function showSignup() {
    const b = mount(`<form class="auth-card" novalidate>
      <div class="auth-logo" aria-hidden="true">मे</div>
      <h1>आफ्नो डायरी सुरु गर्नुहोस्</h1>
      <label>नाम<input id="su-name" autocomplete="name" required></label>
      <label>इमेल<input id="su-email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" placeholder="name@gmail.com"><small>पासवर्ड बिर्सिए कोड यहीँ आउँछ। नराखे डायरी यही फोनमा मात्र बस्छ।</small></label>
      ${pw("su-pass", "पासवर्ड (कम्तीमा ८ अक्षर)", "new-password")}
      <div class="auth-strength" aria-hidden="true"><i></i></div>
      <p class="auth-err" role="alert"></p>
      <button class="auth-btn" type="submit">सुरु गर्नुहोस्</button>
      <p class="auth-note" id="su-what">इमेल राखेर सुरु गर्दा अनलाइन खाता पनि बन्छ। नाम, इमेल, पासवर्डको जाँच्ने चिह्न, प्रोफाइल फोटो, एपको संस्करण र फोनको मोडल Mero Diary को सर्भरमा जान्छ। नाम र फोटो अरू सदस्यले साथी थप्न देख्छन्, पछि बन्द गर्न मिल्छ। फोन हराए फर्काउन <b>डायरी हरेक दिन लक भएर सर्भरमा जोगिन्छ</b>। त्यो तपाईंको पासवर्ड वा पुनः प्राप्ति कोडले मात्र खुल्छ, सर्भर चलाउनेले पढ्न सक्दैन। सेटिङमा बन्द गर्न मिल्छ। <a href="privacy.html" target="_blank" rel="noopener">गोपनीयता</a></p>
      <button class="auth-link" type="button" id="su-login">पहिले नै खाता छ? लगइन गर्नुहोस्</button>
    </form>`);
    b.querySelector("#su-name").addEventListener("input", e => { b.querySelector(".auth-logo").textContent = letter(e.target.value); });
    invited(b);
    b.querySelector("#su-login").onclick = () => showOnlineLogin(b.querySelector("#su-email").value.trim());
    b.querySelector("#su-pass").addEventListener("input", e => b.querySelector(".auth-strength i").style.width = strength(e.target.value) + "%");
    b.querySelector("form").onsubmit = async e => {
      e.preventDefault(); err("");
      const name = b.querySelector("#su-name").value.trim(), email = b.querySelector("#su-email").value.trim().toLowerCase(), password = b.querySelector("#su-pass").value;
      if (name.length < 2) return err("आफ्नो नाम लेख्नुहोस्।");
      if (email && !MAIL.test(email)) return err("इमेल ठेगाना मिलेन।");
      if (password.length < 8) return err("पासवर्ड कम्तीमा ८ अक्षरको हुनुपर्छ।");
      const back = wait(b.querySelector(".auth-btn"), "बनाउँदै छ…"); let on = null;
      try {
        if (email) {
          try { on = await post("/api/signup", { name, email, password, listed: true }); }
          catch (x) { if (x.status === 409) return showOnlineLogin(email, "यो इमेलको खाता पहिल्यै छ। त्यसको पासवर्ड लेख्नुहोस्।"); if (x.status === 400 || x.status === 403 || x.status === 429) throw x; }   // no server just now: the diary starts, the email is kept and asked about again
        }
        if (on) { localStorage.setItem("mero.server.token", on.token); localStorage.setItem("mero.server.user", JSON.stringify(on.user)); dispatchEvent(new Event("mero:user")); }
        const code = await keepAccount({ name, user: inner(email, name), email }, password); if (on) { window.MeroFriends?.adopt?.(on); keepSafe(password, code); }
        window.dispatchEvent(new CustomEvent("mero:auth-signup", { detail: { password } })); showRecovery(code);
      } catch (x) { err(x.message || "खाता बनाउन सकिएन।"); back(); }
    };
  }

  // on another phone: the online account opens a diary here too, and its backup comes back
  async function enter(d, password) {
    const u = d.user || {}; localStorage.setItem("mero.server.token", d.token); localStorage.setItem("mero.server.user", JSON.stringify(u)); dispatchEvent(new Event("mero:user"));
    const code = await keepAccount({ name: u.name || inner(u.email), user: inner(u.email, u.name), email: u.email || "", phone: u.phone || "" }, password); window.MeroFriends?.adopt?.(d);
    let bk = null; try { const x = await fetch("/api/backup/info", { headers: { Authorization: "Bearer " + d.token } }); if (x.ok) bk = (await x.json()).backup; } catch {}
    window.dispatchEvent(new CustomEvent("mero:auth-login", { detail: { password } })); if (!bk) keepSafe(password, code); showRecovery(code, bk ? () => restoreAfter(password) : null);
  }
  function showOnlineLogin(email = "", why = "") {
    const b = mount(`<form class="auth-card" novalidate>
      <div class="auth-logo" aria-hidden="true">मे</div>
      <h1>लगइन गर्नुहोस्</h1>
      <label>इमेल<input id="ol-id" autocomplete="username" autocapitalize="none" inputmode="email" value="${escapeHtml(email)}"></label>
      ${pw("ol-pass", "पासवर्ड", "current-password")}
      <p class="auth-err" role="alert"></p>
      <button class="auth-btn" type="submit">लगइन गर्नुहोस्</button>
      <button class="auth-link" type="button" id="ol-forgot">पासवर्ड बिर्सनुभयो? इमेलमा कोड मगाउनुहोस्</button>
      <button class="auth-link" type="button" id="ol-back">‹ नयाँ डायरी सुरु गर्नुहोस्</button>
    </form>`); err(why); if (email) b.querySelector("#ol-pass").focus();
    const id = () => b.querySelector("#ol-id").value.trim();
    b.querySelector("#ol-back").onclick = showSignup;
    b.querySelector("#ol-forgot").onclick = async e => { const m = id().toLowerCase(); err(""); if (!MAIL.test(m)) { b.querySelector("#ol-id").focus(); return err("पहिले आफ्नो इमेल लेख्नुहोस्।"); } const back = wait(e.target, "कोड पठाउँदै…"); try { await post("/api/reset/request", { email: m }); showOnlineReset(m); } catch (x) { err(x.message); back(); } };
    b.querySelector("form").onsubmit = async e => {
      e.preventDefault(); err(""); const password = b.querySelector("#ol-pass").value; if (!id() || !password) return err("इमेल र पासवर्ड दुवै लेख्नुहोस्।");
      const back = wait(b.querySelector(".auth-btn"), "जाँच्दै छ…"); try { await enter(await post("/api/login", { email: id(), password }), password); } catch (x) { err(x.message); back(); }
    };
  }
  function showOnlineReset(email) {
    const b = mount(`<form class="auth-card" novalidate>
      <div class="auth-logo" aria-hidden="true">मे</div>
      <h1>नयाँ पासवर्ड</h1>
      <p class="sub">${escapeHtml(email)} मा खाता भए ६ अङ्कको कोड पुग्छ। नआए Spam पनि हेर्नुहोस्।</p>
      <label>इमेलमा आएको कोड<input id="or-code" inputmode="numeric" autocomplete="one-time-code" placeholder="000000"></label>
      ${pw("or-pass", "नयाँ पासवर्ड (कम्तीमा ८ अक्षर)", "new-password")}
      <p class="auth-err" role="alert"></p>
      <button class="auth-btn" type="submit">पासवर्ड राखेर खोल्नुहोस्</button>
      <button class="auth-link" type="button" id="or-back">‹ फर्कनुहोस्</button>
    </form>`);
    b.querySelector("#or-back").onclick = () => showOnlineLogin(email);
    b.querySelector("form").onsubmit = async e => {
      e.preventDefault(); err(""); const code = b.querySelector("#or-code").value.replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).replace(/\D/g, ""), password = b.querySelector("#or-pass").value;
      if (code.length !== 6) return err("६ अङ्कको कोड लेख्नुहोस्।"); if (password.length < 8) return err("पासवर्ड कम्तीमा ८ अक्षरको हुनुपर्छ।");
      const back = wait(b.querySelector(".auth-btn"), "खोल्दै छ…"); try { await enter(await post("/api/reset/confirm", { email, code, password }), password); } catch (x) { err(x.message); back(); }
    };
  }
  // the daily locked copy begins with the account; what it is stands in the lines above the button, and the settings turn it off
  function keepSafe(password, code) { let n = 0; (function go() { if (window.MeroBackup?.begin) return void window.MeroBackup.begin(password, code).catch(() => {}); if (++n < 80) setTimeout(go, 500); })(); }
  function restoreAfter(password) {
    let tries = 0;
    (function go() {
      if (!(window.MeroBackup && document.getElementById("importData"))) { if (++tries < 40) setTimeout(go, 250); return; }
      window.MeroBackup.restore(password).then(ok => { if (ok) localStorage.setItem("mero.backup.auto", "1"); }, () => window.MeroBackup.askRestore());
    })();
  }

  const putText = async t => { try { await navigator.clipboard.writeText(t); return true; } catch {} const x = document.createElement("textarea"); x.value = t; x.readOnly = true; x.style.cssText = "position:fixed;top:0;left:0;opacity:0"; document.body.append(x); x.select(); x.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand("copy"); } catch {} x.remove(); return ok; };
  // the code as a picture: whose diary, the code, the day, and how it is used
  async function codePicture(code, a) {
    try { await document.fonts?.ready; } catch {}
    const c = document.createElement("canvas"), W = c.width = 1080, H = c.height = 1080, g = c.getContext("2d"), F = getComputedStyle(document.body).fontFamily || "sans-serif", say = (t, y, font, color) => { g.font = font; g.fillStyle = color; let k = +font.match(/(\d+)px/)[1]; while (g.measureText(t).width > W - 150 && k > 20) g.font = font.replace(/\d+px/, --k + "px"); g.fillText(t, W / 2, y); };
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.fillStyle = "#c40014"; g.fillRect(0, 0, W, 190); g.textAlign = "center"; say("Mero Diary", 122, `700 72px ${F}`, "#fff");
    say("पुनः प्राप्ति कोड", 312, `700 58px ${F}`, "#191919"); say(a.name + (a.user ? `  (${a.user})` : ""), 388, `400 42px ${F}`, "#5f5f5f");
    g.fillStyle = "#f1f1ee"; g.beginPath(); g.roundRect ? g.roundRect(60, 450, W - 120, 210, 28) : g.rect(60, 450, W - 120, 210); g.fill(); say(code, 582, `700 78px ui-monospace, Menlo, monospace`, "#191919");
    say("पासवर्ड बिर्सिए: “पासवर्ड बिर्सनुभयो?” थिचेर यो कोड लेख्नुहोस्।", 760, `400 38px ${F}`, "#191919"); say("यो कोड अरू कसैलाई नदेखाउनुहोस्।", 824, `400 38px ${F}`, "#191919"); say(new Date(Date.now() + 20700000).toISOString().slice(0, 10), 980, `400 36px ${F}`, "#5f5f5f");
    return new Promise(r => c.toBlob(r, "image/png"));
  }
  async function keepPicture(code, a) {
    const b = await codePicture(code, a), name = `mero-diary-code-${new Date(Date.now() + 20700000).toISOString().slice(0, 10)}.png`; if (!b) throw new Error("x");
    if (window.MeroNative?.down) { try { await window.MeroNative.down(b, name); return true; } catch (e) { if (e.name !== "NotSupportedError") throw e; } }
    const l = document.createElement("a"), u = URL.createObjectURL(b); l.href = u; l.download = name; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return false;
  }
  function showRecovery(code, after, inside) {
    const b = mount(`<div class="auth-card">
      ${logo()}
      <h1>पुनः प्राप्ति कोड</h1>
      <p class="sub">पासवर्ड बिर्सिए यही कोडले नयाँ पासवर्ड राख्न सकिन्छ। यो कोड फेरि देखाइँदैन।</p>
      <div class="auth-code">${code}</div>
      <p class="sub" id="rc-say" role="status">कोडको फोटो फोनमा राख्दै…</p>
      <button class="auth-btn" type="button" id="rc-copy">कोड कपी गर्नुहोस्</button>
      <button class="auth-link" type="button" id="rc-save">फोटो फेरि राख्नुहोस्</button>
      <button class="auth-link" type="button" id="rc-done">मैले कोड राखेँ, डायरी खोल्नुहोस्</button>
    </div>`), tell = t => { b.querySelector("#rc-say").textContent = t; };
    const keep = () => keepPicture(code, load() || { name: "" }).then(sure => tell(sure ? "✓ कोडको फोटो फोनको Downloads मा राखियो। फोन हराए काम लागोस् भनेर एक प्रति अन्त पनि राख्नुहोस्।" : "कोडको फोटो download मा पठाइयो। आयो कि आएन, एक पटक हेर्नुहोस्।"), () => tell("फोटो राख्न सकिएन। कोड कपी गर्नुहोस् वा कागजमा लेख्नुहोस्।"));
    b.querySelector("#rc-save").onclick = keep; keep();
    b.querySelector("#rc-copy").onclick = async () => { b.querySelector("#rc-copy").textContent = await putText(code) ? "कपी भयो ✓" : "कपी भएन, हातले लेख्नुहोस्"; };
    b.querySelector("#rc-done").onclick = () => inside ? unlock() : offerBio(() => { unlock(); if (after) after(); });
  }

  let fails = 0, waitUntil = 0;
  function showLogin() {
    const a = load(), bio = !!bioId();
    const b = mount(`<form class="auth-card" novalidate>
      ${(() => { try { const m = JSON.parse(localStorage.getItem("mero.profile.media") || "{}"); return m.avatar ? `<img class="auth-logo auth-photo" src="${m.avatar}" alt="">` : `${logo()}`; } catch { return `${logo()}`; } })()}
      <h1>नमस्ते, ${escapeHtml(a.name.split(" ")[0])}</h1>
      <p class="sub">${bio ? "आफ्नो डायरी औँठाछापले खोल्नुहोस्।" : "आफ्नो डायरी खोल्न पासवर्ड लेख्नुहोस्।"}</p>
      ${bio ? finger("li-bio", "औँठाछाप / फेस अनलकले खोल्नुहोस्") : ""}
      <input type="text" autocomplete="username" value="${escapeHtml(a.user)}" hidden>
      <p class="auth-err" role="alert"></p>
      ${bio ? `<button class="auth-link" type="button" id="li-usepass">पासवर्डले खोल्नुहोस्</button>` : ""}
      <div class="auth-pass"${bio ? " hidden" : ""}>${pw("li-pass", "पासवर्ड", "current-password")}
      <button class="auth-btn" type="submit">खोल्नुहोस्</button>
      <button class="auth-link" type="button" id="li-forgot">पासवर्ड बिर्सनुभयो?</button></div>
    </form>`);
    if (bio) {
      const btn = b.querySelector("#li-bio"), pass = b.querySelector(".auth-pass"), more = b.querySelector("#li-usepass"), open = () => { pass.hidden = false; more.hidden = true; };
      more.onclick = () => { open(); b.querySelector("#li-pass").focus(); };
      const go = async quiet => {
        err(""); btn.classList.add("wait");
        try { await bioUnlock(); reportFails(); }
        catch (e) { if (box !== b || quiet) return; open(); err(e.message || "औँठाछापले खोल्न सकिएन। पासवर्ड प्रयोग गर्नुहोस्।"); }
        finally { btn.classList.remove("wait"); }
      };
      // asked by itself once; if that is waved away, the button waits and nothing is scolded
      btn.onclick = () => go(false); (function soon() { setTimeout(() => { if (box !== b) return; if (document.querySelector("#meroWait:not(.go)")) return soon(); if (!document.hidden) go(true); }, 350); })();
    }
    b.querySelector("form").onsubmit = async e => {
      e.preventDefault(); err("");
      if (Date.now() < waitUntil) return err(`धेरै पटक गलत भयो। ${Math.ceil((waitUntil - Date.now()) / 1000)} सेकेन्डपछि फेरि प्रयास गर्नुहोस्।`);
      const btn = b.querySelector(".auth-btn"); btn.disabled = true;
      try {
        const typed = b.querySelector("#li-pass").value;
        if (await hash(typed, a.salt) === a.hash) { fails = 0; offerBio(() => { unlock(); reportFails(); window.dispatchEvent(new CustomEvent("mero:auth-login", { detail: { password: typed } })); }); return; }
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
      setTimeout(() => { const t = document.getElementById("toast"); if (t) { t.textContent = `सावधान: तपाईँले खोल्नुअघि ${String(f.length).replace(/\d/g, d => "०१२३४५६७८९"[d])} पटक गलत पासवर्ड हालिएको थियो (पछिल्लो: ${last})।`; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 6000); } }, 800);
    } catch {}
  }

  function showReset() {
    const a = load();
    const b = mount(`<form class="auth-card" novalidate>
      ${logo()}
      <h1>नयाँ पासवर्ड</h1>
      <p class="sub">खाता बनाउँदा पाएको पुनः प्राप्ति कोड लेख्नुहोस्।</p>
      <label>पुनः प्राप्ति कोड<input id="rs-code" autocapitalize="characters" autocomplete="one-time-code" placeholder="XXXX-XXXX-XXXX"></label>
      ${pw("rs-pass", "नयाँ पासवर्ड", "new-password")}
      ${pw("rs-pass2", "नयाँ पासवर्ड फेरि", "new-password")}
      <p class="auth-err" role="alert"></p>
      <button class="auth-btn" type="submit">पासवर्ड बदल्नुहोस्</button>
      ${localStorage.getItem("mero.server.token") ? `<button class="auth-link" type="button" id="rs-mail">कोड छैन? इमेलमा कोड मगाउनुहोस्</button>` : ""}
      <button class="auth-link" type="button" id="rs-back">‹ फर्कनुहोस्</button>
    </form>`);
    b.querySelector("#rs-back").onclick = showLogin; let mail = false;
    const ask = async (path, body) => { let r, d = {}; try { r = await fetch("/api/lock/" + path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("mero.server.token") }, body: JSON.stringify(body) }); d = await r.json(); } catch { throw new Error("सर्भर भेटिएन। इन्टरनेट हेरेर फेरि प्रयास गर्नुहोस्।"); } if (!r.ok) throw new Error(d.error || "भएन।"); return d; };
    const m = b.querySelector("#rs-mail"); if (m) m.onclick = async () => {
      err(""); m.disabled = true;
      try { const d = await ask("code", {}), i = b.querySelector("#rs-code"); mail = true; b.querySelector(".sub").textContent = `${d.to} मा ६ अङ्कको कोड पठाइयो। नआए Spam पनि हेर्नुहोस्।`; i.closest("label").firstChild.textContent = "इमेलमा आएको कोड"; i.placeholder = "000000"; i.inputMode = "numeric"; i.value = ""; i.focus(); m.textContent = "फेरि कोड पठाउनुहोस्"; } catch (x) { err(x.message); }
      m.disabled = false;
    };
    b.querySelector("form").onsubmit = async e => {
      e.preventDefault(); err("");
      const code = b.querySelector("#rs-code").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      const p1 = b.querySelector("#rs-pass").value, p2 = b.querySelector("#rs-pass2").value;
      if (p1.length < 8) return err("पासवर्ड कम्तीमा ८ अक्षरको हुनुपर्छ।");
      if (p1 !== p2) return err("दुवै पासवर्ड मिलेनन्।");
      if (mail) { try { await ask("check", { code: b.querySelector("#rs-code").value.replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)) }); } catch (x) { return err(x.message); } }
      else if (await hash(code, a.rsalt) !== a.rhash) return err("कोड मिलेन।");
      a.salt = randHex(16); a.hash = await hash(p1, a.salt); save(a); unlock();
    };
  }
  function escapeHtml(s) { return String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  // lock again after the app was hidden for a while
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else { if (load() && !box && hiddenAt && Date.now() - hiddenAt > IDLE_MS) { sessionStorage.removeItem(SESSION); showLogin(); } seen(); }
  });
  /* In the Android app a plain cover lies over the diary from the moment it is left (DiaryActivity), so that neither the list of open apps nor the first
     instant after coming back shows a page. It is taken away only here, after the lock, if one is due, has been drawn */
  const six = v => { const m = String(v).match(/[\d.]+/g); return m && m.length >= 3 && !/, 0\)$/.test(v) ? "#" + m.slice(0, 3).map(x => Math.round(+x).toString(16).padStart(2, "0")).join("") : ""; };
  function tint() { const e = document.createElement("i"); e.style.cssText = "position:absolute;visibility:hidden;color:var(--theme-text,var(--theme-accent,#2e7d32))"; document.body.append(e); const c = six(getComputedStyle(e).color); e.remove(); return { b: six(getComputedStyle(document.body).backgroundColor) || "#000000", c }; }
  function seen() { const n = window.MeroNative?.call; if (!n) return; let t = 0; const off = () => { if (t) { clearTimeout(t); t = 0; n("veil", { on: !!load(), ...tint(), p: window.MeroPen?.get() || undefined }).catch(() => {}); } }; t = setTimeout(off, 500); requestAnimationFrame(() => requestAnimationFrame(off)); }

  /* ---- औँठाछाप / फेस अनलक (WebAuthn, यही फोनमा मात्र) ---- */
  const BIO = "mero.auth.bio";
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  function bioId() { try { return localStorage.getItem(BIO) || ""; } catch { return ""; } }
  // browsers tie a fingerprint to a site name, so it never works on a bare IP address such as 127.0.0.1
  const onIp = () => /^[\d.]+$|:/.test(location.hostname);
  // inside the Android app the phone's own fingerprint box answers; a browser uses a passkey that never leaves the phone
  const phone = (op, more) => window.MeroNative?.call ? window.MeroNative.call(op, more) : null;
  async function bioSupported() {
    try { const q = phone("bio.state"); if (q) return !!(await q).has; return !onIp() && !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
  }
  let stopBio = null, asking = null;
  const WHY = { NotAllowedError: "औँठाछाप मिलेन वा रद्द भयो। फेरि थिच्नुहोस्, वा पासवर्डले खोल्नुहोस्।", InvalidStateError: "औँठाछाप पहिल्यै राखिएको छ।" };
  async function bioRegister() {
    const a = load(); if (!a) throw new Error("पहिले खाता बनाउनुहोस्।");
    if (!(await bioSupported())) throw new Error("यो फोन वा ब्राउजरमा औँठाछाप अनलक उपलब्ध छैन।");
    const q = phone("bio.ask", { title: "औँठाछाप राख्नुहोस्", cancel: "रद्द" });
    if (q) { try { await q; } catch { throw new Error("औँठाछाप दिइएन। फेरि प्रयास गर्नुहोस्।"); } localStorage.setItem(BIO, "phone"); return; }
    let cred; try { cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: "Mero Diary" },
      user: { id: new TextEncoder().encode(a.user || "me"), name: a.user || "me", displayName: a.name || "Mero Diary" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, timeout: 60000 } }); }
    catch (e) { throw new Error(e.name === "NotAllowedError" ? "औँठाछाप दिइएन। फेरि प्रयास गर्नुहोस्।" : "औँठाछाप सक्रिय हुन सकेन। फोनमा screen lock र औँठाछाप राखिएको छ कि हेर्नुहोस्।"); }
    localStorage.setItem(BIO, b64u(cred.rawId));
  }
  // one question at a time: a tap while the phone is already asking joins that question
  const bioUnlock = () => asking ||= bioAsk().finally(() => { asking = null; });
  async function bioAsk() {
    const id = bioId(); if (!id) throw new Error("औँठाछाप राखिएको छैन।");
    stopBio = new AbortController(); const { signal } = stopBio;
    try {
      if (id === "phone") { const q = phone("bio.ask", { title: "मेरो डायरी खोल्नुहोस्", cancel: "पासवर्ड" }); if (!q) throw new Error("no phone"); await q; }
      else {
        const got = await navigator.credentials.get({ signal, publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: "public-key", id: unb64u(id), transports: ["internal"] }], userVerification: "required", timeout: 60000 } });
        if (!(new Uint8Array(got.response.authenticatorData)[32] & 4)) throw new Error("not verified");   // the finger, face or screen lock itself, not only a touch
      }
    } catch (e) { throw new Error(WHY[e.name] || "औँठाछापले खोल्न सकिएन। पासवर्ड प्रयोग गर्नुहोस्।"); }
    if (!signal.aborted) unlock();
  }
  const PRINT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 6.200A9 9 0 0 1 18.500 6.200M3.500 11.500a8.500 8.500 0 0 1 17 0c0 2-.1 3.700-.6 5.500M6.500 18.500c.6-1.700.8-3.800.8-6.500a4.700 4.700 0 0 1 9.400 0c0 3.200-.4 5.900-1.300 8.500M4 15.500c.2-1 .3-2.100.3-3.500M12 11.800c0 4-.6 6.700-1.900 9.200M9.700 12a2.300 2.300 0 0 1 4.600 0c0 1.700-.1 3.200-.4 4.700"/></svg>';
  const finger = (id, text) => `<button class="auth-finger" type="button" id="${id}"><i>${PRINT}</i><span>${text}</span></button>`;
  // after a right password on a phone that has a fingerprint: offered once, later it stays in settings
  async function offerBio(then) {
    let no = true; try { no = !!localStorage.getItem(BIO + ".no"); } catch {}
    if (no || bioId() || !(await bioSupported())) return then();
    const b = mount(`<div class="auth-card">
      ${logo()}
      <h1>अर्को पटक औँठाछापले?</h1>
      <p class="sub">पासवर्ड नलेखी डायरी खुल्छ। औँठाछाप यही फोनमा मात्र रहन्छ, डायरीले देख्दैन।</p>
      ${finger("of-yes", "औँठाछाप राख्न यहाँ थिच्नुहोस्")}
      <p class="auth-err" role="alert"></p>
      <button class="auth-link" type="button" id="of-no">अहिले होइन</button>
      <p class="auth-note">पछि सेटिङ → खाता र सुरक्षाबाट खोल्न वा बन्द गर्न मिल्छ। पासवर्ड सधैँ चल्छ।</p>
    </div>`), yes = b.querySelector("#of-yes");
    yes.onclick = async () => { err(""); yes.disabled = true; yes.classList.add("wait"); try { await bioRegister(); yes.classList.remove("wait"); yes.classList.add("ok"); const t = document.querySelector("#ftBio"); if (t) t.checked = true; setTimeout(then, 450); } catch (e) { err(e.message); yes.disabled = false; yes.classList.remove("wait"); } };
    b.querySelector("#of-no").onclick = () => { localStorage.setItem(BIO + ".no", "1"); then(); };
  }

  window.MeroAuth = {
    newCode: async pass => { const a = load(); if (await hash(pass, a.salt) !== a.hash) throw new Error("पासवर्ड मिलेन।"); const code = recoveryCode(); a.rsalt = randHex(16); a.rhash = await hash(code.replace(/-/g, ""), a.rsalt); save(a); showRecovery(code, null, true); },
    look, right: async p => { const a = load(); return !!a && await hash(String(p || ""), a.salt) === a.hash; },
    bio: { onIp, supported: bioSupported, enabled: () => !!bioId(), register: bioRegister, disable: () => localStorage.removeItem(BIO) },
    veil: () => seen(),
    account: () => { const a = load(); return a ? { name: a.name, user: a.user, dob: a.dob, tob: a.tob, pob: a.pob || "", phone: a.phone || "", email: a.email || "", height: a.height || "", weight: a.weight || "", blood: a.blood || "", bio: a.bio || "", created: a.created } : null; },
    detailFields, bindDetails, readDetails,
    lock: () => { if (load()) { sessionStorage.removeItem(SESSION); showLogin(); } },
    signOut: () => { sessionStorage.removeItem(SESSION); location.reload(); },
    update: patch => { const a = load(); if (!a) return; ["name", "dob", "tob", "pob", "phone", "email", "height", "weight", "blood", "bio"].forEach(k => { if (k in patch) a[k] = patch[k]; }); save(a); },
    changePassword: async (oldP, newP) => { const a = load(); if (await hash(oldP, a.salt) !== a.hash) throw new Error("पुरानो पासवर्ड मिलेन।"); if (newP.length < 8) throw new Error("नयाँ पासवर्ड कम्तीमा ८ अक्षर।"); a.salt = randHex(16); a.hash = await hash(newP, a.salt); save(a); }
  };

  function start() {
    const door = /[?&](signup|login)=1\b/.exec(location.search)?.[1];   // the two links the keeper sends; on a phone that has its diary they only open it
    if (door) { const u = new URL(location.href); u.searchParams.delete(door); history.replaceState(history.state, "", u.pathname + u.search + u.hash); }
    if (!load()) door === "login" ? showOnlineLogin() : showSignup();
    else if (!sessionStorage.getItem(SESSION)) showLogin();
    seen();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
