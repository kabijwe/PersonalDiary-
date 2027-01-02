/* Mero Diary · what only some accounts have. The server says which (user.perms, given in its dashboard): "wp" brings poems from WordPress,
   "server" shows how the server is, here in the app. Nothing of it is drawn for anybody else, and the server itself refuses them too. */
(() => {
  "use strict";
  const app = () => window.MeroApp, en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const me = () => { try { return localStorage.getItem("mero.server.token") ? JSON.parse(localStorage.getItem("mero.server.user") || "null") : null; } catch { return null; } };
  const can = k => (me()?.perms || []).includes(k);
  const size = b => { if (b == null) return "—"; let i = 0; while (b >= 1024 && i < 4) { b /= 1024; i++; } return np(b >= 100 || !i ? Math.round(b) : b.toFixed(1)) + " " + ["B", "KB", "MB", "GB", "TB"][i]; };
  const span = s => s == null ? "—" : s < 3600 ? T(`${np(Math.max(1, Math.round(s / 60)))} मिनेट`, `${Math.max(1, Math.round(s / 60))} min`) : s < 86400 ? T(`${np(Math.round(s / 3600))} घण्टा`, `${Math.round(s / 3600)} h`) : T(`${np(Math.floor(s / 86400))} दिन`, `${Math.floor(s / 86400)} days`);
  const ago = (t, now) => t ? now - t < 60 ? T("भर्खरै", "just now") : T(span(now - t) + "अघि", span(now - t) + " ago") : T("छैन", "none");

  let d = null, clock = 0, seen = null;
  function paint() {
    document.querySelectorAll("[data-can]").forEach(x => { x.hidden = !can(x.dataset.can); }); window.MeroNet?.row?.();
    const r = document.getElementById("kpRow"), t = r?.querySelector("small"); if (t && seen) { const W = word(seen); r.classList.toggle("warn", !!W.length); t.dataset.noI18n = ""; t.textContent = W.length ? T("हेर्नुपर्ने कुरा छ", "Needs a look") : T(`सबै ठिक, अहिले ${np(seen.users.now)} जना अनलाइन`, `All well, ${seen.users.now} online now`); }
  }
  async function ask() {
    const h = { Authorization: "Bearer " + localStorage.getItem("mero.server.token") }, r = await fetch("/api/keeper/state", { headers: h, signal: AbortSignal.timeout?.(15000) });
    if (!r.ok) throw Object.assign(new Error(), { status: r.status }); return r.json();
  }
  // the account is asked again now and then, so a right given or taken away shows without signing in anew
  async function renew() {
    const t = localStorage.getItem("mero.server.token"); if (!t) return paint();
    try { const r = await fetch("/api/me", { headers: { Authorization: "Bearer " + t }, signal: AbortSignal.timeout?.(15000) }), d = r.ok && await r.json(); if (d?.user && localStorage.getItem("mero.server.token") === t) localStorage.setItem("mero.server.user", JSON.stringify({ ...me(), ...d.user })); } catch {} paint();
  }

  const line = (v, W = 300, H = 56) => { const m = Math.max(1, ...v), x = i => (i / Math.max(1, v.length - 1) * W).toFixed(1), y = n => (H - 3 - n / m * (H - 8)).toFixed(1), p = v.map((n, i) => `${x(i)} ${y(n)}`).join("L"); return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="M0 ${H}L${p}L${W} ${H}Z"/><path class="l" d="M${p}"/></svg>`; };
  const bars = v => { const m = Math.max(1, ...v); return `<div class="kp-bars" aria-hidden="true">${v.map(n => `<i style="height:${Math.max(4, n / m * 100).toFixed(0)}%"></i>`).join("")}</div>`; };
  const meter = (name, pct, more, high = 85) => `<div class="kp-m${pct >= high ? " hi" : ""}"><span>${name}</span><b>${pct == null ? "—" : np(Math.round(pct)) + "%"}</b><div><i style="width:${Math.min(100, pct || 0).toFixed(0)}%"></i></div><small>${more}</small></div>`;
  const used = x => x?.all ? (1 - x.free / x.all) * 100 : null;
  // the first thing to read: one sentence on whether something needs doing
  function word(s) {
    const L = []; if (used(s.disk) >= 90) L.push(T("डिस्क भरिन लाग्यो", "the disk is nearly full")); if (used(s.mem) >= 92) L.push(T("RAM कम छ", "memory is short")); if (s.bad > 0) L.push(T(`पछिल्लो घण्टा ${np(s.bad)} अनुरोध बिग्रियो`, `${s.bad} requests failed in the last hour`)); if (!s.copy || s.now - s.copy > 3 * 86400) L.push(T("३ दिनदेखि ब्याकअप छैन", "no backup for three days")); if (s.reach === false) L.push(T("बाहिरको ठेगाना खुलेन", "the outside address does not answer")); if (s.heat >= 85) L.push(T("धेरै तातो छ", "it is very hot")); return L;
  }
  function draw(s) {
    const B = d.querySelector(".sheet1-in"), W = word(s), kv = r => `<dl>${r.filter(Boolean).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`, top = B.scrollTop;
    B.innerHTML = `<div class="kp-top ${W.length ? "warn" : ""}"><svg viewBox="0 0 120 84" aria-hidden="true"><path class="w" d="M88 20a22 22 0 0 1 0 26M97 12a34 34 0 0 1 0 42"/><rect x="14" y="8" width="64" height="20" rx="6"/><rect x="14" y="32" width="64" height="20" rx="6"/><rect x="14" y="56" width="64" height="20" rx="6"/><path class="t" d="M44 18h24M44 42h24M44 66h24"/><g class="l"><circle cx="25" cy="18" r="3.200"/><circle cx="25" cy="42" r="3.200"/><circle cx="25" cy="66" r="3.200"/></g></svg><i aria-hidden="true"></i><div><b>${W.length ? T("हेर्नुपर्ने कुरा छ", "Needs a look") : T("सबै ठिक चलिरहेको छ", "All is running well")}</b><p>${W.length ? esc(W.join(", ")) + (en() ? "." : "।") : T(`सर्भर ${span(s.up)}देखि चालु`, `Up for ${span(s.up)}`)}</p></div></div>
      <div class="kp-n">${[[s.users.now, T("अहिले अनलाइन", "online now")], [s.today, T("आज चलाए", "used today")], [s.users.act30, T("यो महिना", "this month")], [s.users.all, T("जम्मा खाता", "accounts")]].map(x => `<div><b>${np(x[0])}</b><span>${x[1]}</span></div>`).join("")}</div>
      <section><h3>${T("कम्प्युटर", "The machine")}</h3><div class="kp-ms">${meter("CPU", s.cpu, s.load ? T("भार ", "load ") + np(s.load[0]) + " / " + np(s.cores) : np(s.cores) + " core")}${meter("RAM", used(s.mem), T(`${size(s.mem?.free)} बाँकी`, `${size(s.mem?.free)} free`), 92)}${meter(T("डिस्क", "Disk"), used(s.disk), T(`${size(s.disk?.free)} बाँकी`, `${size(s.disk?.free)} free`), 90)}</div>${s.line?.length > 3 ? `<figure>${line(s.line)}<figcaption>CPU</figcaption></figure>` : ""}${kv([s.heat && [T("ताप", "Heat"), np(Math.round(s.heat)) + "°C"], s.battery && [T("ब्याट्री", "Battery"), np(s.battery.pct) + "%"], [T("मेसिन चालु भएको", "Machine up"), span(s.machine_up)], [T("प्रणाली", "System"), esc(s.os)]])}</section>
      <section><h3>${T("अनुरोध, २४ घण्टा", "Requests, 24 hours")}</h3><figure>${line(s.hours)}<figcaption>${T("हिजो यतिबेलादेखि अहिलेसम्म", "from this time yesterday until now")}</figcaption></figure>${kv([[T("पछिल्लो घण्टा", "Last hour"), np(s.requests)], [T("साधारण गति", "Usual speed"), s.ms == null ? "—" : np(s.ms) + " ms"], [T("ढिलो हुँदा", "When slow"), s.slow == null ? "—" : np(s.slow) + " ms"], [T("बिग्रिएका", "Failed"), np(s.bad)]])}</section>
      <section><h3>${T("चलाउने मान्छे, १४ दिन", "People, 14 days")}</h3>${bars(s.days)}${kv([[T("यो हप्ता नयाँ", "New this week"), np(s.users.new7)], [T("यो हप्ता चलाए", "Used this week"), np(s.users.act7)]])}</section>
      <section><h3>${T("डाटा र ब्याकअप", "Data and backup")}</h3>${kv([[T("डाटाबेस", "Database"), size(s.db)], [T("साझा फोटो", "Shared photos"), size(s.files)], [T("पछिल्लो ब्याकअप", "Last backup"), ago(s.copy, s.now)], ["Google Drive", s.drive.on ? ago(s.drive.t, s.now) : T("जोडिएको छैन", "not connected")], s.pg && [T("डाटाबेसका जडान", "Connections"), np(s.pg.n) + " / " + np(s.pg.most)]])}</section>
      <section><h3>${T("संस्करण र ठेगाना", "Version and address")}</h3>${kv([[T("सर्भरमा", "On the server"), esc(np(String(s.version)))], s.release && [T("GitHub मा", "On GitHub"), esc(np(s.release))], [T("अद्यावधिक जाँचेको", "Looked for updates"), ago(s.checked, s.now)], [T("बाहिरबाट", "From outside"), s.reach == null ? T("थाहा छैन", "not known") : s.reach ? T("खुल्छ", "opens") : T("खुलेन", "does not open")]])}</section>
      <section><h3>${T("पछिल्ला त्रुटि", "Latest errors")}</h3>${s.errors.length ? `<ul>${s.errors.map(e => `<li><span>${esc(e.msg)}</span><small>${np(e.n)}× · ${ago(e.t, s.now)}</small></li>`).join("")}</ul>` : `<p>${T("केही त्रुटि छैन।", "No errors.")}</p>`}</section>
      <p class="kp-f">${T("यहाँ अङ्क मात्र देखिन्छ। कसले के लेख्यो, कतै देखिँदैन। खाता र अधिकार मिलाउने काम सर्भर कम्प्युटरकै ड्यासबोर्डबाट हुन्छ।", "Only numbers are shown here, never what anybody wrote. Accounts and rights are kept in the dashboard on the server itself.")}</p>`; B.scrollTop = top;
  }
  async function turn() {
    clearTimeout(clock); if (!d?.open) return; const b = d.querySelector("[data-again]"); b?.classList.add("on");
    try { seen = await ask(); if (d?.open) draw(seen); paint(); }
    catch (e) { if (!d?.open) return; if (e.status === 404) { renew(); d.querySelector(".sheet1-in").innerHTML = `<p class="kp-f">${T("यो खातालाई सर्भर हेर्ने अधिकार दिइएको छैन।", "This account may not see the server.")}</p>`; return; }
      const o = d.querySelector(".kp-top"), t = e.status ? T("सर्भरले ठिक जवाफ दिएन।", "The server gave no proper answer.") : navigator.onLine === false ? T("यो फोनमा इन्टरनेट छैन।", "This phone is offline.") : T("सर्भर भेटिएन। कम्प्युटर बन्द वा इन्टरनेट काटिएको हुन सक्छ।", "The server was not reached. The computer may be off or offline."), h = `<i aria-hidden="true"></i><div><b>${t}</b><p>${seen ? T("तलको अङ्क अघिल्लो पटकको हो।", "The numbers below are from before.") : T("फेरि प्रयास हुँदै छ…", "Trying again…")}</p></div>`; if (o) { o.className = "kp-top warn"; o.innerHTML = h; } else d.querySelector(".sheet1-in").innerHTML = `<div class="kp-top warn">${h}</div>`; }
    finally { b?.classList.remove("on"); }
    clock = setTimeout(turn, document.hidden ? 60000 : 10000);
  }
  function open() {
    if (!can("server")) return app()?.toast(T("यो खातालाई सर्भर हेर्ने अधिकार दिइएको छैन।", "This account may not see the server."));
    if (!d) { d = document.createElement("dialog"); d.className = "sheet1 kp"; d.dataset.noI18n = ""; document.body.append(d); d.addEventListener("close", () => clearTimeout(clock)); d.onclick = e => { const b = e.target.closest("button"); if (!b) return; if ("x" in b.dataset) d.close(); else if ("again" in b.dataset) turn(); }; }
    d.innerHTML = `<header><button type="button" data-x aria-label="${T("बन्द", "Close")}">×</button><h2>${T("सर्भरको अवस्था", "Server")}</h2><button type="button" class="sheet1-go" data-again>${T("ताजा", "Refresh")}</button></header><div class="sheet1-in"><p class="kp-f">${T("सर्भरलाई सोध्दै छ…", "Asking the server…")}</p></div>`;
    d.showModal(); document.activeElement?.blur?.(); if (seen) draw(seen); turn();
  }
  window.MeroKeeper = { can, open, paint, renew };
  paint(); setTimeout(renew, 4000); document.addEventListener("visibilitychange", () => { if (!document.hidden) { paint(); if (d?.open) turn(); } });
  window.addEventListener("mero:user", () => setTimeout(paint)); 
})();
