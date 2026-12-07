/* Mero Diary · खर्च: every income/expense in one place, with today / this week / this month totals,
   daily · weekly · monthly bars, category split, payment method, CSV export. Optional: also count the
   “रु ५००” amounts written inside diary pages. Saved in state.expenses on this phone. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = () => window.MeroApp;
  const S = () => app().state;
  const toast = m => app()?.toast?.(m);
  const np = v => String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const rs = v => "रु " + np(Math.round(v).toLocaleString("en-IN"));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ymd = (t = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(t));
  const dayMs = d => Date.parse(d + "T00:00:00Z");
  const CATS = [["food", "खाना", "◒"], ["travel", "यातायात", "⇄"], ["market", "बजार", "▤"], ["net", "मोबाइल / इन्टरनेट", "◉"], ["bill", "बिल", "≡"], ["health", "स्वास्थ्य", "✚"], ["edu", "शिक्षा", "✎"], ["home", "घर", "⌂"], ["fun", "मनोरञ्जन", "♪"], ["work", "कामको सामग्री", "⚒"], ["gift", "उपहार / सहयोग", "❖"], ["other", "अन्य", "•"]];
  const INC = [["salary", "तलब", "◆"], ["business", "व्यापार", "▲"], ["commission", "कमिसन", "%"], ["gift", "उपहार", "❖"], ["other", "अन्य", "•"]];
  const PAY = ["नगद", "eSewa / Khalti", "बैंक", "कार्ड"];
  const catInfo = (type, k) => (type === "income" ? INC : CATS).find(c => c[0] === k) || ["other", "अन्य", "•"];
  let view = "month", formType = "expense", formCat = "food", formPay = PAY[0], editing = null;
  const list = () => (S().expenses ||= []);
  const opt = (k, d) => { try { return JSON.parse(localStorage.getItem("mero.exp." + k) ?? JSON.stringify(d)); } catch { return d; } };
  const setOpt = (k, v) => localStorage.setItem("mero.exp." + k, JSON.stringify(v));
  const bs = d => { try { const r = window.MeroPatro?.adToBs?.(dayMs(d)); return r ? np(r.day) + " " + r.monthName : np(d.slice(5)); } catch { return np(d.slice(5)); } };

  // amounts written in diary pages (“खाना: रु ३००”), read-only, only if the user turns it on
  function fromDiary() {
    if (!opt("diary", false)) return [];
    const out = [];
    (S().entries || []).forEach(e => String(e.content || "").split("\n").forEach((l, i) => {
      const m = l.match(/रु\.?\s*([\d०-९,]+(?:\.\d+)?)/); if (!m) return;
      const v = +String(m[1]).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).replace(/,/g, ""); if (!v || /बचत|जम्मा|बाँकी/.test(l)) return;
      out.push({ id: "d-" + e.id + "-" + i, amount: v, type: /आम्दानी|कमाइ|तलब/.test(l) ? "income" : "expense", cat: "other", note: l.replace(/:?\s*रु.*/, "").replace(/^[-•\s]+/, "").trim() || e.title || "डायरीबाट", date: e.date || ymd(e.created), pay: "", fromDiary: true });
    }));
    return out;
  }
  const all = () => [...list(), ...fromDiary()];

  function ranges() {
    const today = ymd(), t = dayMs(today), dow = new Date(t).getUTCDay();
    const weekStart = ymd(t - dow * 864e5), month = today.slice(0, 7);
    return { today, weekStart, month };
  }
  function sum(items, type = "expense") { return items.filter(x => x.type === type).reduce((a, x) => a + (+x.amount || 0), 0); }
  function inView(x, R) { return view === "day" ? x.date === R.today : view === "week" ? x.date >= R.weekStart && x.date <= R.today : x.date.slice(0, 7) === R.month; }

  function bars(items) {
    const R = ranges(), t = dayMs(R.today), cols = [];
    if (view === "day") for (let i = 6; i >= 0; i--) { const d = ymd(t - i * 864e5); cols.push([i ? bs(d).split(" ")[0] : "आज", sum(items.filter(x => x.date === d))]); }
    else if (view === "week") for (let i = 7; i >= 0; i--) { const s = dayMs(R.weekStart) - i * 7 * 864e5, a = ymd(s), b = ymd(s + 6 * 864e5); cols.push([i ? np(i) + " हप्ता" : "यो हप्ता", sum(items.filter(x => x.date >= a && x.date <= b))]); }
    else for (let i = 5; i >= 0; i--) { const d = new Date(t); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); const m = d.toISOString().slice(0, 7); cols.push([i ? np(+m.slice(5)) + " महिना" : "यो महिना", sum(items.filter(x => x.date.slice(0, 7) === m))]); }
    const max = Math.max(...cols.map(c => c[1]), 1);
    return `<div class="ex-bars">${cols.map(([l, v]) => `<div class="ex-bar"><em>${v ? np(Math.round(v / (v >= 1000 ? 1000 : 1))) + (v >= 1000 ? "k" : "") : ""}</em><i style="height:${Math.max(3, v / max * 100)}%"></i><small>${l}</small></div>`).join("")}</div>`;
  }

  function render() {
    const page = $("#page-expenses"); if (!page || !app()) return;
    const items = all(), R = ranges();
    const cur = items.filter(x => inView(x, R)), exp = sum(cur), inc = sum(cur, "income");
    const byCat = {}; cur.filter(x => x.type === "expense").forEach(x => byCat[x.cat] = (byCat[x.cat] || 0) + (+x.amount || 0));
    const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const byPay = {}; cur.filter(x => x.type === "expense" && x.pay).forEach(x => byPay[x.pay] = (byPay[x.pay] || 0) + (+x.amount || 0));
    const label = { day: "आज", week: "यो हप्ता", month: "यो महिना" }[view];
    const recent = items.slice().sort((a, b) => (b.date + (b.created || 0) > a.date + (a.created || 0) ? 1 : -1)).slice(0, 60);
    const groups = {}; recent.forEach(x => (groups[x.date] ||= []).push(x));
    const cats = formType === "income" ? INC : CATS;
    page.innerHTML = `
      <div class="page-heading"><div><p class="eyebrow">हिसाब किताब</p><h1>खर्च</h1></div></div>
      <div class="ex-wrap">
        <div class="ex-sum">
          <div><small>आज</small><b>${rs(sum(items.filter(x => x.date === R.today)))}</b></div>
          <div><small>यो हप्ता</small><b>${rs(sum(items.filter(x => x.date >= R.weekStart && x.date <= R.today)))}</b></div>
          <div><small>यो महिना</small><b>${rs(sum(items.filter(x => x.date.slice(0, 7) === R.month)))}</b></div>
        </div>
        <form class="ex-card ex-form" id="exForm" novalidate>
          <div class="ex-type"><button type="button" data-ex-type="expense" class="${formType === "expense" ? "on" : ""}">खर्च</button><button type="button" data-ex-type="income" class="${formType === "income" ? "on" : ""}">आम्दानी</button></div>
          <label class="ex-amount"><span>रु</span><input id="exAmount" type="number" inputmode="decimal" min="0" step="any" placeholder="०" required></label>
          <div class="ex-cats">${cats.map(([k, l, ic]) => `<button type="button" data-ex-cat="${k}" class="${k === formCat ? "on" : ""}"><span>${ic}</span>${l}</button>`).join("")}</div>
          <input id="exNote" class="ex-in" maxlength="80" placeholder="के मा? (जस्तै: बिहानको चिया)" autocomplete="off">
          <div class="ex-row"><input id="exDate" class="ex-in" type="date" value="${R.today}" max="${R.today}">
            <select id="exPay" class="ex-in">${PAY.map(p => `<option${p === formPay ? " selected" : ""}>${p}</option>`).join("")}</select></div>
          <button class="btn primary ex-save" type="submit">${editing ? "बदल्नुहोस्" : formType === "income" ? "आम्दानी थप्नुहोस्" : "खर्च थप्नुहोस्"}</button>
          ${editing ? `<button class="btn secondary" type="button" id="exCancel">रद्द</button>` : ""}
        </form>
        <div class="ex-card">
          <div class="ex-views">${[["day", "दैनिक"], ["week", "साप्ताहिक"], ["month", "मासिक"]].map(([k, l]) => `<button type="button" data-ex-view="${k}" class="${k === view ? "on" : ""}">${l}</button>`).join("")}</div>
          ${bars(items)}
          <div class="ex-period"><div><small>${label}को खर्च</small><b>${rs(exp)}</b></div><div><small>आम्दानी</small><b class="ex-inc">${rs(inc)}</b></div><div><small>बाँकी</small><b class="${inc - exp < 0 ? "ex-neg" : ""}">${rs(inc - exp)}</b></div></div>
          <h3 class="ex-h">${label} के मा कति</h3>
          ${catRows.length ? catRows.map(([k, v]) => { const c = catInfo("expense", k); return `<div class="ex-catrow"><span>${c[2]} ${c[1]}</span><b>${rs(v)}</b><i><s style="width:${v / exp * 100}%"></s></i><em>${np(Math.round(v / exp * 100))}%</em></div>`; }).join("") : `<p class="ex-empty">${label} कुनै खर्च छैन।</p>`}
          ${Object.keys(byPay).length ? `<p class="ex-pay">${Object.entries(byPay).map(([k, v]) => k + ": " + rs(v)).join(" · ")}</p>` : ""}
        </div>
        <div class="ex-card">
          <div class="ex-listhead"><h3 class="ex-h">सबै हिसाब</h3><button type="button" class="btn secondary sm" id="exCsv">CSV</button></div>
          <label class="st-row st-toggle ex-diary"><span>डायरीका पानामा लेखेका “रु” रकम पनि गन्ने</span><input type="checkbox" id="exDiary" ${opt("diary", false) ? "checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>
          ${Object.keys(groups).length ? Object.entries(groups).map(([d, xs]) => `<div class="ex-day"><div class="ex-dayhead"><span>${d === R.today ? "आज" : bs(d)}</span><span>${rs(sum(xs))}</span></div>${xs.map(x => { const c = catInfo(x.type, x.cat); return `<div class="ex-item${x.type === "income" ? " inc" : ""}" ${x.fromDiary ? "" : `data-ex-id="${esc(x.id)}"`}><span class="ex-ic">${c[2]}</span><span class="ex-txt"><b>${esc(x.note || c[1])}</b><small>${c[1]}${x.pay ? " · " + esc(x.pay) : ""}${x.fromDiary ? " · डायरीबाट" : ""}${x.tripId ? " · " + esc((S().trips || []).find(t => t.id === x.tripId)?.name || "यात्रा") : ""}</small></span><span class="ex-amt">${x.type === "income" ? "+" : "−"}${rs(x.amount)}</span>${x.fromDiary ? "" : `<button type="button" class="ex-del" data-ex-del="${esc(x.id)}" aria-label="मेटाउनुहोस्">×</button>`}</div>`; }).join("")}</div>`).join("") : `<p class="ex-empty">अहिलेसम्म केही थपिएको छैन। माथिबाट पहिलो खर्च थप्नुहोस्।</p>`}
        </div>
      </div>`;
    bind(page);
  }
  function bind(page) {
    page.querySelectorAll("[data-ex-type]").forEach(b => b.onclick = () => { formType = b.dataset.exType; formCat = formType === "income" ? "salary" : "food"; keepAmount(render); });
    page.querySelectorAll("[data-ex-cat]").forEach(b => b.onclick = () => { formCat = b.dataset.exCat; page.querySelectorAll("[data-ex-cat]").forEach(x => x.classList.toggle("on", x === b)); });
    page.querySelectorAll("[data-ex-view]").forEach(b => b.onclick = () => { view = b.dataset.exView; keepAmount(render); });
    $("#exPay").onchange = e => formPay = e.target.value;
    $("#exDiary").onchange = e => { setOpt("diary", e.target.checked); keepAmount(render); };
    $("#exCsv").onclick = csv;
    $("#exCancel")?.addEventListener("click", () => { editing = null; render(); });
    page.querySelectorAll("[data-ex-del]").forEach(b => b.onclick = e => {
      e.stopPropagation(); const i = list().findIndex(x => x.id === b.dataset.exDel); if (i < 0) return;
      const [gone] = list().splice(i, 1); app().persist(); render(); toast("मेटाइयो।");
    });
    page.querySelectorAll("[data-ex-id]").forEach(r => r.onclick = e => {
      if (e.target.closest("[data-ex-del]")) return; const x = list().find(y => y.id === r.dataset.exId); if (!x) return;
      editing = x.id; formType = x.type; formCat = x.cat; formPay = x.pay || PAY[0]; render();
      $("#exAmount").value = x.amount; $("#exNote").value = x.note || ""; $("#exDate").value = x.date; $("#exForm").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#exForm").onsubmit = e => {
      e.preventDefault();
      const amount = +$("#exAmount").value; if (!(amount > 0)) { toast("रकम लेख्नुहोस्।"); $("#exAmount").focus(); return; }
      const rec = { amount, type: formType, cat: formCat, note: $("#exNote").value.trim(), date: $("#exDate").value || ymd(), pay: $("#exPay").value };
      if (editing) { Object.assign(list().find(x => x.id === editing) || {}, rec); editing = null; toast("बदलियो।"); }
      else { const trip = (S().trips || []).find(t => !t.end); list().push({ id: "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), created: Date.now(), ...rec, ...(trip && rec.date >= new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(trip.start)) ? { tripId: trip.id } : {}) }); toast((formType === "income" ? "आम्दानी " : "खर्च ") + rs(amount) + " थपियो।"); }
      app().persist(); render(); setTimeout(() => $("#exAmount")?.focus({ preventScroll: true }), 50);
      window.dispatchEvent(new CustomEvent("mero:expenses-changed"));
    };
  }
  function keepAmount(fn) { const a = $("#exAmount")?.value, n = $("#exNote")?.value, d = $("#exDate")?.value; fn(); if (a) $("#exAmount").value = a; if (n) $("#exNote").value = n; if (d) $("#exDate").value = d; }
  function csv() {
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = all().sort((a, b) => (a.date > b.date ? 1 : -1)).map(x => [x.date, x.type === "income" ? "आम्दानी" : "खर्च", catInfo(x.type, x.cat)[1], x.note, x.pay, x.amount, x.fromDiary ? "डायरी" : ""].map(q).join(","));
    const blob = new Blob(["﻿" + ["मिति", "प्रकार", "वर्ग", "विवरण", "भुक्तानी", "रकम", "स्रोत"].map(q).join(",") + "\n" + rows.join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "mero-kharcha-" + ymd() + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  window.MeroExpenses = { render, monthTotal: () => sum(list().filter(x => x.date.slice(0, 7) === ymd().slice(0, 7))) };
  function boot() {
    const page = $("#page-expenses"); if (!page) return;
    new MutationObserver(() => { if (page.classList.contains("active")) render(); }).observe(page, { attributes: true, attributeFilter: ["class"] });
    if (page.classList.contains("active")) render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
