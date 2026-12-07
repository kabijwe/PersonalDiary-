/* Mero Diary · profile card, side-menu profile + logout, settings segmented controls */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const toast = msg => { const el = $("#toast"); if (!el) return; el.textContent = msg; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2400); };
  const initial = name => (name || "").trim().charAt(0) || "म";

  function account() { return window.MeroAuth?.account?.() || null; }
  function online() { return window.MeroFriends?.user || (() => { try { return JSON.parse(localStorage.getItem("mero.server.user") || "null"); } catch { return null; } })(); }

  function renderProfile() {
    const a = account(), o = online();
    const name = a?.name || o?.name || "मेरो प्रोफाइल";
    const user = a?.user ? "@" + a.user : "स्थानीय खाता छैन";
    ["#sideAvatar", "#profAvatar"].forEach(s => { const el = $(s); if (el) el.textContent = initial(name); });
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
    const form = $("#profForm");
    if (form && document.activeElement?.form !== form) {
      $("#profNameInput").value = a?.name || "";
      $("#profDob").value = a?.dob || "";
      $("#profTob").value = a?.tob || "";
      form.querySelectorAll("input").forEach(i => i.disabled = !a);
    }
    const last = (() => { try { return JSON.parse(localStorage.getItem("kabijwe.v1") || "{}").settings?.lastExport; } catch { return null; } })();
    const note = $("#stBackupNote");
    if (note) note.textContent = last ? "अन्तिम backup: " + np(new Date(last).toISOString().slice(0, 10)) + "। नियमित Export गर्नुहोस्।" : "अहिलेसम्म backup लिइएको छैन। Export गरेर सुरक्षित ठाउँमा राख्नुहोस्।";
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
      const name = $("#profNameInput").value.trim();
      if (name.length < 2) return toast("नाम कम्तीमा २ अक्षरको हुनुपर्छ।");
      window.MeroAuth.update({ name, dob: $("#profDob").value, tob: $("#profTob").value });
      renderProfile(); toast("प्रोफाइल सुरक्षित भयो।");
      document.activeElement?.blur();
    });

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
