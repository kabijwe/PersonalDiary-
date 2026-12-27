/* Mero Diary · दिन / हप्ता / महिना सारांश (मुलायम वक्र ग्राफसहित)
   Shared by मेरा पाइलाहरू and यात्रा. Each caller gives compute(bucket) → { value, stats: [[label, text], …] }.
   Weeks start on आइतबार; months are Nepali (बिक्रम संवत्) months when the calendar is available. */
(function () {
  "use strict";
  const DAY = 864e5, TZ = 20700000;                                           // +५:४५
  const np = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ymd = t => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(t));
  const startOf = d => Date.parse(d + "T00:00:00+05:45");
  const WD = ["आइत", "सोम", "मङ्गल", "बुध", "बिही", "शुक्र", "शनि"];
  const bsDay = ms => { try { const b = window.MeroPatro.adToBs(Date.parse(ymd(ms) + "T00:00:00Z")); return { d: b.day, m: b.monthName }; } catch { return null; } };
  const state = {};

  function buckets(period) {
    const today = ymd(Date.now()), t0 = startOf(today), out = [];
    if (period === "day") for (let i = 13; i >= 0; i--) { const s = t0 - i * DAY, b = bsDay(s); out.push({ key: ymd(s), start: s, end: s + DAY - 1, label: b ? np(b.d) : np(ymd(s).slice(8)), long: (i === 0 ? "आज · " : i === 1 ? "हिजो · " : "") + (b ? np(b.d) + " " + b.m : ymd(s)) + " (" + WD[new Date(s + TZ).getUTCDay()] + ")" }); }
    else if (period === "week") {
      const ws = t0 - new Date(t0 + TZ).getUTCDay() * DAY;
      for (let i = 7; i >= 0; i--) { const s = ws - i * 7 * DAY, e = s + 7 * DAY - 1, a = bsDay(s), z = bsDay(e);
        out.push({ key: "w" + ymd(s), start: s, end: e, label: a ? np(a.d) + " " + String(a.m).slice(0, 2) : np(ymd(s).slice(8)), long: (i === 0 ? "यो हप्ता · " : i === 1 ? "गत हप्ता · " : "") + (a && z ? np(a.d) + " " + a.m + " – " + np(z.d) + " " + z.m : ymd(s) + " – " + ymd(e)) }); }
    } else {
      const M = window.MeroMoney; let m = M?.monthOf ? M.monthOf(today) : null;
      for (let i = 0; i < 6; i++) {
        if (!m) { const d = new Date(t0 + TZ); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); const s = startOf(d.toISOString().slice(0, 10)); const n = new Date(d); n.setUTCMonth(n.getUTCMonth() + 1);
          out.unshift({ key: "m" + ymd(s), start: s, end: startOf(n.toISOString().slice(0, 10)) - 1, label: np(ymd(s).slice(5, 7)), long: ymd(s).slice(0, 7) }); continue; }
        out.unshift({ key: "m" + m.start, start: startOf(m.start), end: startOf(m.end) + DAY - 1, label: String(m.name).slice(0, 4), long: (i === 0 ? "यो महिना · " : i === 1 ? "गत महिना · " : "") + m.name + " " + np(m.year) });
        m = M.prevMonth(m);
      }
    }
    return out;
  }

  function smooth(P) {   // monotone cubic: वास्तविक मानभन्दा माथि/तल नउछिट्टिने
    const n = P.length; if (n < 2) return ""; const dx = [], m = [], t = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = P[i + 1][0] - P[i][0] || 1e-6; m[i] = (P[i + 1][1] - P[i][1]) / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
    let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += `C${(P[i][0] + h).toFixed(1)},${(P[i][1] + t[i] * h).toFixed(1)} ${(P[i + 1][0] - h).toFixed(1)},${(P[i + 1][1] - t[i + 1] * h).toFixed(1)} ${P[i + 1][0].toFixed(1)},${P[i + 1][1].toFixed(1)}`; }
    return d;
  }

  function mount(el, cfg) {
    if (!el) return;
    const st = state[cfg.id] ||= { period: "day", sel: null };
    const val = p => { const l = buckets(p).map(b => cfg.compute(b).value || 0); let i = l.length - 1; while (i >= 0 && !l[i]) i--; return i; };
    if (cfg.auto) {   // nothing walked at all: no card; else open where there is something
      const p = ["day", "week", "month"].find(p => val(p) >= 0); el.hidden = !p; if (!p) { el.innerHTML = ""; return; }
      if (!st.own) st.period = p; const i = val(st.period); if (!st.own && i >= 0) st.sel = i;
    }
    const bs = buckets(st.period), data = bs.map(b => ({ ...b, ...cfg.compute(b) }));
    const sel = st.sel != null && st.sel < data.length ? st.sel : data.length - 1;
    const W = 320, H = cfg.compact ? 104 : 132, L = 14, R = W - 14, top = 22, bot = H - 26;
    const vmax = Math.max(...data.map(d => d.value || 0));
    const X = i => L + (data.length > 1 ? i / (data.length - 1) : 0.5) * (R - L), Y = v => bot - (vmax > 0 ? v / vmax : 0) * (bot - top);
    const P = data.map((d, i) => [X(i), Y(d.value || 0)]), path = smooth(P), id = "pg" + cfg.id;
    const cur = data[sel], prev = data[sel - 1];
    const diff = prev && prev.value ? Math.round((cur.value - prev.value) / prev.value * 100) : null;
    const lblEvery = data.length > 8 ? 2 : 1;
    el.innerHTML = `<div class="pg-card${cfg.compact ? " pg-compact" : ""}">
      <div class="pg-head"><b>${esc(cfg.title)}</b><div class="pg-seg" role="tablist">${[["day", "दिन"], ["week", "हप्ता"], ["month", "महिना"]].map(([k, l]) => `<button type="button" role="tab" aria-selected="${st.period === k}" data-pg="${k}" class="${st.period === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <p class="pg-cur"><span>${esc(cur.long)}</span><b>${cfg.fmt(cur.value || 0)}</b>${diff != null ? `<em class="${diff >= 0 ? "up" : "dn"}">${diff >= 0 ? "▲" : "▼"} ${np(Math.abs(diff))}%</em>` : ""}</p>
      ${vmax > 0 ? `<svg class="pg-svg" style="aspect-ratio:${W}/${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(cfg.metric)} ग्राफ">
        <defs><linearGradient id="${id}a" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--theme-accent,#ff3024)" stop-opacity=".28"/><stop offset="1" stop-color="var(--theme-accent,#ff3024)" stop-opacity="0"/></linearGradient>
        <linearGradient id="${id}l" x1="0" x2="${W}" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="currentColor" stop-opacity=".25"/><stop offset=".5" stop-color="currentColor" stop-opacity=".95"/><stop offset="1" stop-color="currentColor" stop-opacity=".7"/></linearGradient></defs>
        <line x1="0" x2="${W}" y1="${bot}" y2="${bot}" class="pg-base"/>
        <line x1="${X(sel).toFixed(1)}" x2="${X(sel).toFixed(1)}" y1="${top - 8}" y2="${bot}" class="pg-guide"/>
        <path d="${path}L${P[P.length - 1][0].toFixed(1)},${bot}L${P[0][0].toFixed(1)},${bot}Z" fill="url(#${id}a)"/>
        <path d="${path}" fill="none" stroke="url(#${id}l)" stroke-width="2.4" stroke-linecap="round"/>
        ${P.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === sel ? 5 : 2.6}" class="${i === sel ? "pg-sel" : data[i].value ? "pg-dot" : "pg-zero"}"/>`).join("")}
        <text x="${Math.min(R - 4, Math.max(L + 4, X(sel))).toFixed(1)}" y="${(P[sel][1] - 10).toFixed(1)}" text-anchor="${X(sel) < 50 ? "start" : X(sel) > W - 50 ? "end" : "middle"}" class="pg-v">${esc(cfg.short ? cfg.short(cur.value || 0) : cfg.fmt(cur.value || 0))}</text>
        ${data.map((d, i) => (i % lblEvery === (data.length - 1) % lblEvery || i === sel) ? `<text x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="pg-x${i === sel ? " on" : ""}">${esc(d.label)}</text>` : "").join("")}
        ${data.map((d, i) => `<rect x="${(X(i) - (R - L) / Math.max(1, data.length - 1) / 2).toFixed(1)}" y="0" width="${((R - L) / Math.max(1, data.length - 1)).toFixed(1)}" height="${H}" fill="transparent" data-pg-i="${i}" style="cursor:pointer"/>`).join("")}
      </svg>` : `<p class="pg-empty">यो अवधिमा ${esc(cfg.metric)} छैन।</p>`}
      <div class="pg-stats"${cfg.auto && !(cur.stats || []).length ? " hidden" : ""}>${(cur.stats || []).map(([k, v]) => `<div><small>${esc(k)}</small><b>${v}</b></div>`).join("")}</div>
    </div>`;
    el.querySelectorAll("[data-pg]").forEach(b => b.onclick = () => { st.period = b.dataset.pg; st.sel = null; st.own = true; mount(el, cfg); });
    el.querySelectorAll("[data-pg-i]").forEach(r => r.onclick = () => { st.sel = +r.dataset.pgI; st.own = true; mount(el, cfg); });
  }
  window.MeroPeriod = { mount, buckets };
})();
