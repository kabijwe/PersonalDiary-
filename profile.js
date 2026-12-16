/* Mero Diary · profile card, side-menu profile + logout, settings segmented controls */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const toast = msg => { const el = $("#toast"); if (!el) return; el.textContent = msg; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2400); };
  const initial = name => (window.meroInitial ? window.meroInitial(name) : (name || "").trim().charAt(0)) || "म";

  function account() { return window.MeroAuth?.account?.() || null; }
  function online() { return window.MeroFriends?.user || (() => { try { return JSON.parse(localStorage.getItem("mero.server.user") || "null"); } catch { return null; } })(); }

  function renderProfile() {
    const a = account(), o = online();
    const name = a?.name || o?.name || "मेरो प्रोफाइल";
    const user = a?.user ? "@" + a.user : "स्थानीय खाता छैन";
    paintMedia(name);
    if ($("#sideName")) $("#sideName").textContent = name;
    if ($("#sideUser")) $("#sideUser").textContent = o?.code ? user + " · " + o.code : user;
    if ($("#profName")) $("#profName").textContent = name;
    if ($("#profUser")) $("#profUser").textContent = user + (a?.created ? " · सदस्य " + np(new Date(a.created).toISOString().slice(0, 10)) + " देखि" : "");
    try {
      const tb = $("#profTithiBday"), M = window.MeroPatro;
      if (a?.dob && M?.lunarKey) {
        const k = M.lunarKey(Date.parse(a.dob + "T00:00:00Z")), p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date());
        const nx = k && M.nextOccurrence(k, Date.parse(p + "T00:00:00Z"));
        let el = tb; if (!el) { el = document.createElement("small"); el.id = "profTithiBday"; el.className = "st-tithi-bday"; $("#profUser")?.after(el); }
        el.textContent = k ? `जन्म तिथि: ${k.label}${nx ? " · यस पटक " + np(nx.bs.day) + " " + nx.bs.monthName + " " + np(nx.bs.year) : ""}` : "";
      } else if (tb) tb.textContent = "";
    } catch {}
    const chip = $("#profOnline");
    if (chip) { chip.textContent = o?.code ? "अनलाइन खाता · " + o.code : "अनलाइन खाता जोडिएको छैन"; chip.classList.toggle("on", !!o?.code); }
    const facts = [a?.blood && "रक्त समूह " + a.blood, a?.pob && "जन्मस्थान " + a.pob, a?.height && np(a.height) + " से.मि.", a?.weight && np(a.weight) + " के.जी."].filter(Boolean);
    let fx = $("#profFacts"); if (!fx && $("#profOnline")) { fx = document.createElement("span"); fx.id = "profFacts"; fx.className = "st-facts"; $("#profOnline").before(fx); }
    if (fx) { fx.textContent = facts.join(" · "); fx.hidden = !facts.length; }
    const form = $("#profForm");
    if (form && (form.hidden || !$("#pf-phone")) && document.activeElement?.form !== form) fillForm(a);
    const last = (() => { try { return JSON.parse(localStorage.getItem("kabijwe.v1") || "{}").settings?.lastExport; } catch { return null; } })();
    const note = $("#stBackupNote");
    if (note) note.textContent = last ? "अन्तिम backup: " + np(new Date(last).toISOString().slice(0, 10)) + "। नियमित Export गर्नुहोस्।" : "अहिलेसम्म backup लिइएको छैन। Export गरेर सुरक्षित ठाउँमा राख्नुहोस्।";
  }

  /* ---- profile photo / logo and cover photo (kept on this phone, copied to the online account if linked) ---- */
  const MEDIA = "mero.profile.media";
  const media = () => { try { return JSON.parse(localStorage.getItem(MEDIA) || "{}"); } catch { return {}; } };
  function setMedia(patch) {
    const m = { ...media(), ...patch }; Object.keys(m).forEach(k => { if (!m[k]) delete m[k]; });
    try { localStorage.setItem(MEDIA, JSON.stringify(m)); } catch { toast("फोनको भण्डारण भरियो, फोटो राख्न सकिएन।"); return false; }
    return true;
  }
  function paintAvatar(el, name, src) {
    if (!el) return;
    if (src) { el.textContent = ""; let img = el.querySelector("img"); if (!img) { img = document.createElement("img"); img.alt = ""; el.appendChild(img); } img.src = src; el.classList.add("has-photo"); }
    else { el.classList.remove("has-photo"); el.textContent = initial(name); }
  }
  function paintMedia(name) {
    const m = media();
    ["#sideAvatar", "#profAvatar", "#profAvatarPrev"].forEach(s => paintAvatar($(s), name, m.avatar));
    const bg = m.cover ? `linear-gradient(180deg,rgba(0,0,0,.25),rgba(20,0,3,.82)),url("${m.cover}") center/cover` : "";
    const top = $("#profileCard .st-profile-top"); if (top) { top.style.background = bg; top.classList.toggle("has-cover", !!m.cover); }
    const prev = $("#profCoverPrev"); if (prev) prev.style.background = m.cover ? `url("${m.cover}") center/cover` : "";
    const side = $("#sideProfile"); if (side) { side.style.backgroundImage = m.cover ? `linear-gradient(90deg,rgba(0,0,0,.78),rgba(40,0,6,.55)),url("${m.cover}")` : ""; side.classList.toggle("has-cover", !!m.cover); }
    if ($("#profAvatarRm")) $("#profAvatarRm").hidden = !m.avatar;
    if ($("#profCoverRm")) $("#profCoverRm").hidden = !m.cover;
  }
  // crop to the target ratio from the centre, then shrink until it fits the size limit the server also enforces
  function shrink(file, w, h, limit) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const r = w / h, sr = img.width / img.height;
        const sw = sr > r ? img.height * r : img.width, sh = sr > r ? img.height : img.width / r;
        const c = document.createElement("canvas"); c.width = Math.min(w, Math.round(sw)); c.height = Math.round(c.width / r);
        const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
        for (let q = 0.85; q >= 0.4; q -= 0.08) { const d = c.toDataURL("image/jpeg", q); if (d.length <= limit) return resolve(d); }
        reject(new Error("फोटो धेरै ठूलो भयो।"));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("यो फोटो खोल्न सकिएन।")); };
      img.src = url;
    });
  }
  async function syncOnline(fields) {
    const token = localStorage.getItem("mero.server.token"); if (!token) return;
    const o = online(), m = media(), a = account();
    if (!fields) { await syncOnline({ avatar: m.avatar || "" }); return syncOnline({ cover: m.cover || "" }); }
    const body = { name: a?.name || o?.name, ...fields };
    try {
      const r = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({})); if (r.ok && d.user) localStorage.setItem("mero.server.user", JSON.stringify(d.user));
    } catch {}
  }
  async function pick(input, kind) {
    const f = input.files?.[0]; input.value = ""; if (!f) return;
    try {
      const data = kind === "avatar" ? await shrink(f, 320, 320, 88000) : await shrink(f, 1000, 400, 185000);
      if (!setMedia({ [kind]: data })) return;
      paintMedia(account()?.name || online()?.name); toast(kind === "avatar" ? "प्रोफाइल फोटो राखियो।" : "कभर फोटो राखियो।");
      syncOnline({ [kind]: data });
    } catch (e) { toast(e.message); }
  }
  function fillForm(a) {
    const box = $("#profDetails"); if (!box) return;
    $("#profNameInput").value = a?.name || "";
    if (window.MeroAuth?.detailFields) { box.innerHTML = window.MeroAuth.detailFields("pf", a || {}); window.MeroAuth.bindDetails(box, "pf"); }
    $("#profForm").querySelectorAll("input,select").forEach(i => { if (i.type !== "file") i.disabled = !a; });
    if ($("#profErr")) $("#profErr").textContent = "";
  }

  function syncSegments() {
    document.querySelectorAll("[data-seg-for]").forEach(seg => {
      const sel = $("#" + seg.dataset.segFor); if (!sel) return;
      seg.querySelectorAll("button").forEach(b => { const on = b.dataset.v === sel.value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    });
  }

  function logout() {
    if (!confirm("लगआउट गर्ने? फेरि खोल्दा पासवर्ड चाहिन्छ।")) return;
    const token = localStorage.getItem("mero.server.token");
    if (token) {
      try { fetch("/api/logout", { method: "POST", headers: { Authorization: "Bearer " + token }, keepalive: true }).catch(() => {}); } catch {}
      localStorage.removeItem("mero.server.token"); localStorage.removeItem("mero.server.user");
    }
    if (window.MeroAuth?.signOut) window.MeroAuth.signOut(); else location.reload();
  }

  function boot() {
    const sideProfile = $("#sideProfile");
    if (sideProfile) sideProfile.addEventListener("click", e => {
      e.preventDefault();
      document.querySelector('.nav-item[data-page="settings"]')?.click();
      $("#sidebar")?.classList.remove("open");
      setTimeout(() => $("#profileCard")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    });
    const sideLogout = $("#sideLogout");
    if (sideLogout) sideLogout.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); logout(); });
    // replace the old sign-out handler in settings with the same logout (also ends the online session)
    const accOut = $("#accOut");
    if (accOut) accOut.onclick = logout;

    const form = $("#profForm");
    if (form) form.addEventListener("submit", e => {
      e.preventDefault();
      if (!window.MeroAuth?.update || !account()) return toast("पहिले खाता बनाउनुहोस्।");
      const name = $("#profNameInput").value.trim(), errEl = $("#profErr");
      if (name.length < 2) { e.stopImmediatePropagation(); if (errEl) errEl.textContent = "नाम कम्तीमा २ अक्षरको हुनुपर्छ।"; return; }
      let d; try { d = window.MeroAuth.readDetails($("#profDetails"), "pf"); } catch (x) { e.stopImmediatePropagation(); if (errEl) errEl.textContent = x.message; return; }
      window.MeroAuth.update({ name, ...d });
      document.activeElement?.blur();
      renderProfile(); fillForm(account()); toast("प्रोफाइल सुरक्षित भयो।");
      const bday = d.dob ? d.dob.slice(5) : "";
      syncOnline({ name, phone: d.phone, birthday: bday });
    });

    $("#profAvatarFile")?.addEventListener("change", e => pick(e.target, "avatar"));
    $("#profCoverFile")?.addEventListener("change", e => pick(e.target, "cover"));
    $("#profAvatarRm")?.addEventListener("click", () => { setMedia({ avatar: "" }); paintMedia(account()?.name); syncOnline({ avatar: "" }); toast("प्रोफाइल फोटो हटाइयो।"); });
    $("#profCoverRm")?.addEventListener("click", () => { setMedia({ cover: "" }); paintMedia(account()?.name); syncOnline({ cover: "" }); toast("कभर फोटो हटाइयो।"); });
    window.MeroProfile = { media, syncOnline, render: renderProfile };

    document.querySelectorAll("[data-seg-for]").forEach(seg => seg.addEventListener("click", e => {
      const b = e.target.closest("button[data-v]"); if (!b) return;
      const sel = $("#" + seg.dataset.segFor); sel.value = b.dataset.v; sel.dispatchEvent(new Event("change", { bubbles: true }));
      $("#" + seg.dataset.segApply)?.click();
      syncSegments();
    }));

    const settingsPage = $("#page-settings");
    if (settingsPage) new MutationObserver(() => { if (settingsPage.classList.contains("active")) { renderProfile(); syncSegments(); } }).observe(settingsPage, { attributes: true, attributeFilter: ["class"] });
    const sidebar = $("#sidebar");
    if (sidebar) new MutationObserver(() => { if (sidebar.classList.contains("open")) renderProfile(); }).observe(sidebar, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("mero:unlocked", renderProfile);
    window.addEventListener("storage", renderProfile);
    renderProfile(); syncSegments();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
