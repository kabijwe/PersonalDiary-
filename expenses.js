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
  const CATS = [["food", "खाना", "◒"], ["market", "बजार / किनमेल", "▤"], ["fuel", "इन्धन / पेट्रोल", "⊙"], ["travel", "यातायात", "⇄"], ["vehicle", "सवारी मर्मत", "⚙"], ["rent", "घर भाडा", "⌂"], ["home", "घरायसी सामान", "⊞"], ["util", "बिजुली / पानी", "ϟ"], ["net", "मोबाइल / इन्टरनेट", "◉"], ["bill", "अन्य बिल", "≡"], ["insurance", "बीमा", "◈"], ["tax", "कर / शुल्क", "§"], ["interest", "ब्याज / किस्ता", "%"], ["health", "स्वास्थ्य", "✚"], ["edu", "शिक्षा", "✎"], ["clothes", "पोसाक / जुत्ता", "◊"], ["personal", "व्यक्तिगत हेरचाह", "✂"], ["social", "सामाजिक / पाहुना", "☰"], ["fun", "मनोरञ्जन", "♪"], ["work", "कामको सामग्री", "⚒"], ["gift", "उपहार / सहयोग", "❖"], ["other", "अन्य", "•"]];
  const INC = [["salary", "तलब", "◆"], ["business", "व्यापार", "▲"], ["commission", "कमिसन", "%"], ["rent", "भाडा आम्दानी", "⌂"], ["interest", "ब्याज आम्दानी", "◎"], ["bonus", "बोनस", "★"], ["side", "अतिरिक्त काम", "⚒"], ["gift", "उपहार", "❖"], ["other", "अन्य", "•"]];
  const PAY = ["नगद", "eSewa / Khalti", "बैंक", "कार्ड"];
  const catInfo = (type, k) => (type === "income" ? INC : CATS).find(c => c[0] === k) || ["other", "अन्य", "•"];
  let view = "month", formType = "expense", formCat = "food", formPay = PAY[0], editing = null;
  const list = () => (S().expenses ||= []);
  const opt = (k, d) => { try { return JSON.parse(localStorage.getItem("mero.exp." + k) ?? JSON.stringify(d)); } catch { return d; } };
  const setOpt = (k, v) => localStorage.setItem("mero.exp." + k, JSON.stringify(v));
  const bs = d => { try { const r = window.MeroPatro?.adToBs?.(dayMs(d)); return r ? np(r.day) + " " + r.monthName : np(d.slice(5)); } catch { return np(d.slice(5)); } };

  // diary pages: "खाना: रु ३००", "तलब ५०,००० रुपैयाँ", "Rs 200" … are saved as real records (fromDiary) so they sync,
  // show in totals, CSV and trips. Edit or delete the page and its records follow. Toggle in settings (default on).
  const toNum = t => +String(t).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d)).replace(/,/g, "");
  const AMT = /(?:रु\.?|रू\.?|Rs\.?|NPR|रुपैयाँ)\s*([\d०-९][\d०-९,]*(?:\.[\d०-९]+)?)|([\d०-९][\d०-९,]*(?:\.[\d०-९]+)?)\s*(?:रुपैयाँ|रुपैंया|रु\b|रू\b|Rs\b|NPR)/gi;
  const INC_RE = /आम्दानी|कमाइ|कमाई|तलब|आय\b|income|salary|बोनस|कमिसन|ब्याज\s*आयो|पाएँ|प्राप्त/i, EXP_RE = /खर्च|expense|तिरेँ|किनेँ|किनें/i;
  const SKIP_RE = /बचत|जम्मा|बाँकी|कुल|total|अनुमान|बजेट/i;
  function parseDiary() {
    const out = [];
    (S().entries || []).forEach(e => {
      let section = null;
      String(e.content || "").split("\n").forEach((l, i) => {
        const hits = [...l.matchAll(AMT)];
        if (!hits.length) { if (INC_RE.test(l)) section = "income"; else if (EXP_RE.test(l)) section = "expense"; return; }
        if (SKIP_RE.test(l)) return;
        const type = INC_RE.test(l) ? "income" : EXP_RE.test(l) ? "expense" : section || "expense";
        const note = l.replace(AMT, "").replace(/[:：\-–•]+\s*$/, "").replace(/^[-•*\s]+/, "").replace(/\s{2,}/g, " ").trim() || e.title || "डायरीबाट";
        hits.forEach((m, j) => { const v = toNum(m[1] || m[2]); if (v > 0) out.push({ id: "d-" + e.id + "-" + i + (j ? "-" + j : ""), entryId: e.id, amount: v, type, cat: "other", note, date: e.date || ymd(e.created), pay: "", fromDiary: true, created: e.created || Date.now() }); });
      });
    });
    return out;
  }
  // keep saved diary records in step with the pages; returns true if anything changed
  function syncDiary() {
    const want = opt("diary", true) ? parseDiary() : [], keep = list().filter(x => !x.fromDiary), old = new Map(list().filter(x => x.fromDiary).map(x => [x.id, x]));
    const sig = x => [x.amount, x.type, x.note, x.date].join("|");
    const changed = want.length !== old.size || want.some(w => !old.has(w.id) || sig(old.get(w.id)) !== sig(w));
    if (!changed) return false;
    S().expenses = [...keep, ...want.map(w => old.has(w.id) ? Object.assign(old.get(w.id), w) : w)];
    return true;
  }
  const fromDiary = () => [];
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

  /* ───── ऋण र सम्पत्ति: दैनिक खर्चबाट छुट्टै राखिन्छ (कुल खर्च/आम्दानीमा गनिँदैन) ───── */
  const FIN_TYPES = [["borrowed", "ऋण लिएँ"], ["lent", "ऋण दिएँ"], ["asset", "सम्पत्ति"]];
  const ASSET_CATS = ["जग्गा", "घर / फ्ल्याट", "सुन / चाँदी", "गाडी / मोटरसाइकल", "बैंक / बचत", "लगानी / शेयर", "अन्य"];
  let finType = "borrowed", finAsset = ASSET_CATS[0];
  const loansArr = () => (S().loans ||= []), assetsArr = () => (S().assets ||= []);
  const loanBal = l => Math.max(0, (+l.amount || 0) - (l.repaid || []).reduce((a, r) => a + (+r.amount || 0), 0));
  function finTotals() {
    const borrowed = loansArr().filter(l => l.dir === "borrowed").reduce((a, l) => a + loanBal(l), 0);
    const lent = loansArr().filter(l => l.dir === "lent").reduce((a, l) => a + loanBal(l), 0);
    const assets = assetsArr().reduce((a, x) => a + (+x.value || 0), 0);
    return { borrowed, lent, assets, net: assets + lent - borrowed };
  }
  const byDate = (a, b) => (b.date + (b.created || 0) > a.date + (a.created || 0) ? 1 : -1);
  function financeHTML() {
    const t = finTotals(), loans = loansArr().slice().sort(byDate), assets = assetsArr().slice().sort(byDate);
    const nameHint = finType === "asset" ? "सम्पत्तिको नाम (जस्तै: बाइक)" : "कसबाट / कसलाई (जस्तै: बैंक, साथी)";
    return `<div class="ex-card ex-fin">
          <div class="ex-listhead"><h3 class="ex-h">ऋण र सम्पत्ति</h3></div>
          <div class="ex-sum ex-fin-sum">
            <div><small>सम्पत्ति</small><b>${rs(t.assets)}</b></div>
            <div><small>ऋण लिएको बाँकी</small><b class="ex-neg">${rs(t.borrowed)}</b></div>
            <div><small>ऋण दिएको बाँकी</small><b class="ex-inc">${rs(t.lent)}</b></div>
            <div><small>खुद सम्पत्ति</small><b class="${t.net < 0 ? "ex-neg" : ""}">${rs(t.net)}</b></div>
          </div>
          <form class="ex-form ex-finform" id="finForm" novalidate>
            <div class="ex-type">${FIN_TYPES.map(([k, l]) => `<button type="button" data-fin-type="${k}" class="${k === finType ? "on" : ""}">${l}</button>`).join("")}</div>
            <input id="finName" class="ex-in" maxlength="80" placeholder="${nameHint}" autocomplete="off">
            <label class="ex-amount"><span>रु</span><input id="finAmount" type="number" inputmode="decimal" min="0" step="any" placeholder="०" required></label>
            ${finType === "asset" ? `<div class="ex-cats">${ASSET_CATS.map(c => `<button type="button" data-fin-asset="${esc(c)}" class="${c === finAsset ? "on" : ""}">${esc(c)}</button>`).join("")}</div>` : ""}
            <div class="ex-row"><input id="finDate" class="ex-in" type="date" value="${ymd()}" max="${ymd()}"><input id="finNote" class="ex-in" maxlength="80" placeholder="विवरण (ऐच्छिक)" autocomplete="off"></div>
            <button class="btn primary ex-save" type="submit">${finType === "asset" ? "सम्पत्ति थप्नुहोस्" : "ऋण थप्नुहोस्"}</button>
          </form>
          <h3 class="ex-h">ऋण (${np(loans.length)})</h3>
          ${loans.length ? loans.map(l => { const b = loanBal(l), lent = l.dir === "lent"; return `<div class="ex-item fin-item"><span class="ex-ic">${lent ? "⇪" : "⇩"}</span><span class="ex-txt"><b>${esc(l.party)}</b><small>${lent ? "ऋण दिएको" : "ऋण लिएको"} · ${bs(l.date)}${l.note ? " · " + esc(l.note) : ""}</small><small>जम्मा ${rs(l.amount)} · बाँकी ${rs(b)}</small></span><span class="fin-act"><input class="ex-in fin-pay" type="number" inputmode="decimal" min="0" step="any" placeholder="रकम" aria-label="रकम" data-fin-pay-amt="${esc(l.id)}"><button type="button" class="small-btn" data-fin-pay="${esc(l.id)}" ${b <= 0 ? "disabled" : ""}>${lent ? "फिर्ता पाएँ" : "तिरेँ"}</button><button type="button" class="small-btn" data-fin-del="loan:${esc(l.id)}" aria-label="मेटाउनुहोस्">×</button></span></div>`; }).join("") : `<p class="ex-empty">कुनै ऋण छैन।</p>`}
          <h3 class="ex-h">सम्पत्ति (${np(assets.length)})</h3>
          ${assets.length ? assets.map(x => `<div class="ex-item fin-item"><span class="ex-ic">◧</span><span class="ex-txt"><b>${esc(x.name)}</b><small>${esc(x.cat || "अन्य")} · ${bs(x.date)}${x.note ? " · " + esc(x.note) : ""}</small><small>मूल्य ${rs(x.value)}</small></span><span class="fin-act"><button type="button" class="small-btn" data-fin-del="asset:${esc(x.id)}" aria-label="मेटाउनुहोस्">×</button></span></div>`).join("") : `<p class="ex-empty">कुनै सम्पत्ति थपिएको छैन।</p>`}
        </div>`;
  }
  function bindFinance(page) {
    const keep = () => { const v = id => $("#" + id)?.value; const h = { name: v("finName"), amt: v("finAmount"), note: v("finNote"), date: v("finDate") }; return () => { if (h.name) $("#finName").value = h.name; if (h.amt) $("#finAmount").value = h.amt; if (h.note) $("#finNote").value = h.note; if (h.date) $("#finDate").value = h.date; }; };
    page.querySelectorAll("[data-fin-type]").forEach(b => b.onclick = () => { finType = b.dataset.finType; const restore = keep(); render(); restore(); });
    page.querySelectorAll("[data-fin-asset]").forEach(b => b.onclick = () => { finAsset = b.dataset.finAsset; page.querySelectorAll("[data-fin-asset]").forEach(x => x.classList.toggle("on", x === b)); });
    $("#finForm").onsubmit = e => {
      e.preventDefault();
      const amount = +$("#finAmount").value, name = $("#finName").value.trim();
      if (!(amount > 0)) { toast("रकम लेख्नुहोस्।"); $("#finAmount").focus(); return; }
      if (!name) { toast(finType === "asset" ? "सम्पत्तिको नाम लेख्नुहोस्।" : "कसबाट / कसलाई लेख्नुहोस्।"); $("#finName").focus(); return; }
      const rec = { id: "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date: $("#finDate").value || ymd(), note: $("#finNote").value.trim(), created: Date.now(), updated: Date.now() };
      if (finType === "asset") assetsArr().push({ ...rec, name, cat: finAsset, value: amount });
      else loansArr().push({ ...rec, dir: finType, party: name, amount, repaid: [] });
      app().persist(); toast("सुरक्षित भयो।"); render();
    };
    page.querySelectorAll("[data-fin-pay]").forEach(b => b.onclick = () => {
      const l = loansArr().find(x => x.id === b.dataset.finPay); if (!l) return;
      const v = +page.querySelector(`[data-fin-pay-amt="${b.dataset.finPay}"]`).value, bal = loanBal(l);
      if (!(v > 0)) { toast("रकम लेख्नुहोस्।"); return; }
      const amt = Math.min(v, bal);
      (l.repaid ||= []).push({ amount: amt, date: ymd(), at: Date.now() }); l.updated = Date.now();
      app().persist(); toast(rs(amt) + (l.dir === "lent" ? " फिर्ता पाइयो।" : " तिरियो।") + (v > bal ? " (बाँकी मात्र तिरिएको)" : "")); render();
    });
    page.querySelectorAll("[data-fin-del]").forEach(b => b.onclick = () => {
      const [kind, id] = b.dataset.finDel.split(":");
      if (!confirm("यो हटाउने हो?")) return;
      if (kind === "loan") S().loans = loansArr().filter(x => x.id !== id); else S().assets = assetsArr().filter(x => x.id !== id);
      app().persist(); render();
    });
  }

  function render() {
    const page = $("#page-expenses"); if (!page || !app()) return;
    if (syncDiary()) app().persist();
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
        ${financeHTML()}
        ${window.MeroSms ? window.MeroSms.html() : ""}
        <div class="ex-card">
          <div class="ex-listhead"><h3 class="ex-h">सबै हिसाब</h3><button type="button" class="btn secondary sm" id="exCsv">CSV</button></div>
          <label class="st-row st-toggle ex-diary"><span>डायरीका पानामा लेखेका रकम (रु, रुपैयाँ, Rs) आम्दानी/खर्चमा सुरक्षित गर्ने</span><input type="checkbox" id="exDiary" ${opt("diary", true) ? "checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>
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
    $("#exDiary").onchange = e => { setOpt("diary", e.target.checked); if (syncDiary()) app().persist(); keepAmount(render); };
    $("#exCsv").onclick = csv;
    bindFinance(page);
    window.MeroSms?.bind(page);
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
    const loanRows = [];
    (S().loans || []).slice().sort((x, y) => (x.date > y.date ? 1 : -1)).forEach(l => {
      const lent = l.dir === "lent";
      loanRows.push([l.date, lent ? "ऋण दिएको" : "ऋण लिएको", l.party, l.note, "", l.amount, "ऋण"].map(q).join(","));
      (l.repaid || []).forEach(r => loanRows.push([r.date, lent ? "फिर्ता पाएको" : "तिरेको", l.party, "", "", r.amount, "ऋण"].map(q).join(",")));
    });
    (S().assets || []).slice().sort((x, y) => (x.date > y.date ? 1 : -1)).forEach(x => loanRows.push([x.date, "सम्पत्ति", x.cat || "अन्य", x.name + (x.note ? " · " + x.note : ""), "", x.value, "सम्पत्ति"].map(q).join(",")));
    const allRows = rows.concat(loanRows);
    const blob = new Blob(["﻿" + ["मिति", "प्रकार", "वर्ग", "विवरण", "भुक्तानी", "रकम", "स्रोत"].map(q).join(",") + "\n" + allRows.join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "mero-kharcha-" + ymd() + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  window.MeroExpenses = { CATS, PAY, render, monthTotal: () => sum(list().filter(x => x.date.slice(0, 7) === ymd().slice(0, 7))) };
  function boot() {
    const page = $("#page-expenses"); if (!page) return;
    new MutationObserver(() => { if (page.classList.contains("active")) render(); }).observe(page, { attributes: true, attributeFilter: ["class"] });
    if (page.classList.contains("active")) render();
    const sync = () => { try { if (app()?.state && syncDiary()) { app().persist(); if (page.classList.contains("active")) render(); } } catch (e) { console.warn("diary money sync", e); } };
    window.addEventListener("mero:entry-saved", () => setTimeout(sync, 50));
    const wait = () => app()?.state ? sync() : setTimeout(wait, 500); wait();
    setInterval(sync, 30000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
