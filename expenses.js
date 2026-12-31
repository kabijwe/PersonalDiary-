/* Mero Diary · आय-व्यय: सारांश (घेरा, अनुमान, खाता, समयरेखा), पात्रो/सूची, विश्लेषण (money-insights.js),
   खाता र कुल सम्पत्ति, ऋण/सम्पत्ति, SMS। किप्याडसहित छिटो थप्ने पाना, खाताबीच सार्ने, बजेट सूचना, रिपोर्ट/CSV।
   Diary “रु ५००” amounts still become records. Everything lives in state (expenses, moneyAccounts, moneyBudget). */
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
  const CATS = [["food", "खाना", "◒"], ["market", "बजार / किनमेल", "▤"], ["fuel", "इन्धन / पेट्रोल", "⊙"], ["travel", "यातायात", "⇄"], ["vehicle", "सवारी मर्मत", "⚙"], ["rent", "घर भाडा", "⌂"], ["home", "घरायसी सामान", "⊞"], ["util", "बिजुली / पानी", "ϟ"], ["net", "मोबाइल / इन्टरनेट", "◉"], ["bill", "अन्य बिल", "≡"], ["insurance", "बिमा", "◈"], ["tax", "कर / शुल्क", "§"], ["interest", "ब्याज / किस्ता", "%"], ["health", "स्वास्थ्य", "✚"], ["edu", "शिक्षा", "✎"], ["clothes", "पोसाक / जुत्ता", "◊"], ["personal", "व्यक्तिगत हेरचाह", "✂"], ["social", "सामाजिक / पाहुना", "☰"], ["fun", "मनोरञ्जन", "♪"], ["work", "कामको सामग्री", "⚒"], ["gift", "उपहार / सहयोग", "❖"], ["other", "अन्य", "•"]];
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
      let section = null; const auto = new Set([...(e.auto || []).map(a => a.t), ...(e.told || [])]);   // lines day-lines.js wrote from these very records
      String(e.content || "").split("\n").forEach((l, i) => {
        if (auto.has(l)) return;
        const hits = [...l.matchAll(AMT)];
        if (!hits.length) { if (INC_RE.test(l)) section = "income"; else if (EXP_RE.test(l)) section = "expense"; return; }
        if (SKIP_RE.test(l)) return;
        const type = INC_RE.test(l) ? "income" : EXP_RE.test(l) ? "expense" : section || "expense";
        const note = l.replace(AMT, "").replace(/[:：\-–•]+\s*$/, "").replace(/^[-•*\s]+/, "").replace(/\s{2,}/g, " ").trim() || e.title || "डायरीबाट";
        hits.forEach((m, j) => { const v = toNum(m[1] || m[2]); if (v > 0) out.push({ id: "d-" + e.id + "-" + i + (j ? "-" + j : ""), entryId: e.id, amount: v, type, cat: window.MeroMoneyAI?.guess({ type, note }).cat || "other", note, date: e.date || ymd(e.created), pay: "", fromDiary: true, created: e.created || Date.now() }); });
      });
    });
    return out;
  }
  // keep saved diary records in step with the pages; returns true if anything changed
  function syncDiary() {
    const want = opt("diary", true) ? parseDiary().filter(x => !(S().moneySkip || []).includes(x.id)) : [], keep = list().filter(x => !x.fromDiary), old = new Map(list().filter(x => x.fromDiary).map(x => [x.id, x]));
    const sig = x => [x.amount, x.type, x.note, x.date, x.cat].join("|");
    const changed = want.length !== old.size || want.some(w => !old.has(w.id) || sig(old.get(w.id)) !== sig(w));
    if (!changed) return false;
    S().expenses = [...keep, ...want.map(w => old.has(w.id) ? Object.assign(old.get(w.id), w) : w)];
    return true;
  }
  // the same money written twice (a page, a bank message, a trip note, by hand): same day, kind and amount from different places
  const src = x => x.fromDiary ? "डायरी" : x.fromSms ? "SMS" : x.tripId ? "यात्रा" : "आफैँ लेखेको";
  function twins() {
    const by = {}, out = [], ok = new Set(S().moneyApart || []); list().forEach(x => { if (x.type !== "transfer" && !x.loanId && +x.amount > 0) (by[[x.date, x.type, +x.amount]] ||= []).push(x); });
    Object.values(by).forEach(l => { for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (src(l[i]) !== src(l[j]) && !ok.has([l[i].id, l[j].id].sort().join("~"))) { out.push([l[i], l[j]]); return; } }); return out.sort((a, b) => a[0].date < b[0].date ? 1 : -1);
  }
  // the bank message stays before the others, a page goes first; what the other one said is kept as the note
  function join(a, b) {
    const rank = x => x.fromSms ? 3 : x.fromDiary ? 0 : x.tripId ? 2 : 1, [k, d] = rank(a) >= rank(b) ? [a, b] : [b, a];
    if (d.tripId && !k.tripId) k.tripId = d.tripId; if (d.note) { if (k.fromSms) { if (!k.memo) k.memo = d.note; } else if (!k.note) k.note = d.note; } if (k.fromSms && !k.mine && d.cat && d.cat !== "other") k.cat = d.cat;
    if (d.fromDiary) (S().moneySkip ||= []).push(d.id); (S().trips || []).forEach(t => (t.updates || []).forEach(u => { if (u.expenseId === d.id) u.expenseId = k.id; })); (S().fuel || []).forEach(f => { if (f.expenseId === d.id) f.expenseId = k.id; });
    const i = list().indexOf(d); if (i >= 0) list().splice(i, 1); app().persist(); render(); window.dispatchEvent(new CustomEvent("mero:expenses-changed"));
  }
  const twinHTML = () => { const l = twins(); if (!l.length) return ""; const [a, b] = l[0], one = x => `<p><small>${src(x)}</small><span>${esc(x.memo || x.note || catInfo(x.type, x.cat)[1])}</span></p>`; return `<section class="mn-twin"><b>${AI().T("एउटै खर्च दुई ठाउँबाट आयो?", "The same expense twice?")}</b><p class="mn-tw-a">${rs(a.amount)} <small>${bs(a.date)}${l.length > 1 ? AI().T(" · अरू ", " · more ") + np(l.length - 1) : ""}</small></p>${one(a)}${one(b)}<div><button type="button" class="btn primary" data-tw="1">${AI().T("एउटै हो", "It is the same")}</button><button type="button" class="btn secondary" data-tw="0">${AI().T("फरक हुन्", "They differ")}</button></div></section>`; };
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
  const ASSET_CATS = ["जग्गा", "घर / फ्ल्याट", "सुन / चाँदी", "गाडी / मोटरसाइकल", "बैंक / बचत", "लगानी / सेयर", "अन्य"];
  let finType = "borrowed", finAsset = ASSET_CATS[0], finEdit = null;
  const loansArr = () => (S().loans ||= []), assetsArr = () => (S().assets ||= []);
  const loanBal = l => Math.max(0, (+l.amount || 0) - (l.repaid || []).reduce((a, r) => a + (+r.amount || 0), 0));
  function finTotals() {
    const borrowed = loansArr().filter(l => l.dir === "borrowed").reduce((a, l) => a + loanBal(l), 0);
    const lent = loansArr().filter(l => l.dir === "lent").reduce((a, l) => a + loanBal(l), 0);
    const assets = assetsArr().reduce((a, x) => a + (+x.value || 0), 0);
    return { borrowed, lent, assets, net: assets + lent - borrowed };
  }
  const byDate = (a, b) => (b.date + (b.created || 0) > a.date + (a.created || 0) ? 1 : -1);
  /* ऋण लिँदा/दिँदा र तिर्दा/फिर्ता पाउँदा छानेको खाताको बाँकी आफैँ घट्ने/बढ्ने (खर्च/आम्दानीमा नगनिने "सारेको" कारोबार) */
  const loanAccDef = () => opt("loanAcc", "cash");
  function accSelect(attr, cls = "") {
    const cur = loanAccDef();
    return `<select class="ex-in fin-acc ${cls}" ${attr} aria-label="कुन खाता">${accounts().map(a => `<option value="${esc(a.id)}"${a.id === cur ? " selected" : ""}>${esc(a.name)}</option>`).join("")}<option value=""${cur === "" ? " selected" : ""}>खातामा नजोड्ने</option></select>`;
  }
  function loanMove(l, amount, accId, kind, date, repAt) {
    if (!accId) return;
    setOpt("loanAcc", accId);
    const L = "loan:" + l.id, out = (l.dir === "borrowed") === (kind === "repay");   // ऋण तिर्दा वा ऋण दिँदा खाताबाट रुपैयाँ जान्छ
    list().push({ id: "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type: "transfer", amount, from: out ? accId : L, to: out ? L : accId,
      date: date || ymd(), at: Date.now(), created: Date.now(), loanId: l.id, loanKind: kind, ...(repAt ? { repayAt: repAt } : {}),
      note: (kind === "repay" ? (l.dir === "borrowed" ? "ऋण तिरेको" : "ऋण फिर्ता पाएको") : (l.dir === "borrowed" ? "ऋण लिएको" : "ऋण दिएको")) + ": " + l.party });
  }
  function loanRow(l) {
    const b = loanBal(l), lent = l.dir === "lent", paid = (+l.amount || 0) - b, reps = (l.repaid || []).slice().sort((x, y) => (y.at || 0) - (x.at || 0));
    const pct = l.amount > 0 ? Math.min(100, Math.round(paid / l.amount * 100)) : 0;
    if (finEdit === l.id) return `<div class="ex-item fin-item fin-editing"><span class="ex-ic">✎</span><div class="fin-edit">
        <label>${lent ? "कसलाई" : "कसबाट"}<input class="ex-in" id="feParty" maxlength="80" value="${esc(l.party)}"></label>
        <label>${lent ? "दिएको रकम (रु)" : "लिएको रकम (रु)"}<input class="ex-in" id="feAmt" type="number" inputmode="decimal" min="0" step="any" value="${+l.amount || ""}"></label>
        <label>मिति<input class="ex-in" id="feDate" type="date" value="${esc(l.date)}" max="${ymd()}"></label>
        <label>विवरण<input class="ex-in" id="feNote" maxlength="80" value="${esc(l.note || "")}"></label>
        <div class="fin-edit-b"><button type="button" class="small-btn" data-fe-cancel>रद्द</button><button type="button" class="btn primary" data-fe-save="${esc(l.id)}">सुरक्षित गर्नुहोस्</button></div></div></div>`;
    return `<div class="ex-item fin-item"><span class="ex-ic">${lent ? "⇪" : "⇩"}</span><span class="ex-txt">
        <span class="fin-top"><b>${esc(l.party)}</b><button type="button" class="mn-link" data-fe="${esc(l.id)}">✎ सच्याउनुहोस्</button></span>
        <small>${lent ? "ऋण दिएको" : "ऋण लिएको"} · ${bs(l.date)}${l.note ? " · " + esc(l.note) : ""}</small>
        <span class="fin-math"><span>${lent ? "दिएको" : "लिएको"} <b>${rs(l.amount)}</b></span><span>− ${lent ? "फिर्ता पाएको" : "तिरेको"} <b class="mn-g">${rs(paid)}</b></span><span>= बाँकी <b class="${b > 0 ? "mn-r" : "mn-g"}">${rs(b)}</b></span></span>
        <span class="fin-bar"><i style="width:${pct}%"></i></span><small>${b <= 0 ? "पूरै चुक्ता भयो ✓" : np(pct) + "% " + (lent ? "फिर्ता आयो" : "तिरियो")}</small>
        ${reps.length ? `<details class="fin-reps"><summary>${lent ? "फिर्ता पाएको" : "तिरेको"} विवरण (${np(reps.length)} पटक)</summary>${reps.map(r => `<div class="fin-rep"><span>${bs(r.date)}${r.acc ? " · " + esc(accName(r.acc)) : ""}</span><b>${rs(r.amount)}</b><button type="button" class="fin-rep-x" data-fin-rep="${esc(l.id)}:${r.at || ""}:${r.amount}" aria-label="यो भुक्तानी हटाउनुहोस्">×</button></div>`).join("")}</details>` : ""}
      </span><span class="fin-act"><input class="ex-in fin-pay" type="number" inputmode="decimal" min="0" step="any" placeholder="रकम" aria-label="रकम" data-fin-pay-amt="${esc(l.id)}">${b > 0 ? accSelect(`data-fin-pay-acc="${esc(l.id)}" aria-label="${lent ? "कुन खातामा पाएँ" : "कुन खाताबाट तिरेँ"}"`, "fin-acc-s") : ""}<button type="button" class="small-btn" data-fin-pay="${esc(l.id)}" ${b <= 0 ? "disabled" : ""}>${lent ? "फिर्ता पाएँ" : "तिरेँ"}</button><button type="button" class="small-btn" data-fin-del="loan:${esc(l.id)}" aria-label="मेटाउनुहोस्">×</button></span></div>`;
  }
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
            ${finType === "asset" ? "" : `<label class="fin-accrow"><span>${finType === "borrowed" ? "रुपैयाँ कुन खातामा आयो?" : "रुपैयाँ कुन खाताबाट गयो?"}</span>${accSelect('id="finAcc"')}</label>`}
            <button class="btn primary ex-save" type="submit">${finType === "asset" ? "सम्पत्ति थप्नुहोस्" : "ऋण थप्नुहोस्"}</button>
          </form>
          <h3 class="ex-h">ऋण (${np(loans.length)})</h3>
          ${loans.length ? loans.map(loanRow).join("") : `<p class="ex-empty">कुनै ऋण छैन।</p>`}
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
      else { const l = { ...rec, dir: finType, party: name, amount, repaid: [] }; loansArr().push(l); loanMove(l, amount, $("#finAcc")?.value || "", "open", rec.date); }
      app().persist(); toast("सुरक्षित भयो।"); render();
    };
    page.querySelectorAll("[data-fin-pay]").forEach(b => b.onclick = () => {
      const l = loansArr().find(x => x.id === b.dataset.finPay); if (!l) return;
      const v = +page.querySelector(`[data-fin-pay-amt="${b.dataset.finPay}"]`).value, bal = loanBal(l);
      if (!(v > 0)) { toast("रकम लेख्नुहोस्।"); return; }
      const amt = Math.min(v, bal);
      const accId = page.querySelector(`[data-fin-pay-acc="${b.dataset.finPay}"]`)?.value || "";
      const at = Date.now(); (l.repaid ||= []).push({ amount: amt, date: ymd(), at, acc: accId }); l.updated = at;
      loanMove(l, amt, accId, "repay", ymd(), at);
      app().persist(); toast(rs(amt) + (l.dir === "lent" ? " फिर्ता पाइयो" : " तिरियो") + (accId ? " · " + accName(accId) + (l.dir === "lent" ? " मा थपियो" : " बाट घट्यो") : "") + "।" + (v > bal ? " (बाँकी मात्र)" : "")); render();
    });
    page.querySelectorAll("[data-fe]").forEach(b => b.onclick = () => { finEdit = b.dataset.fe; render(); $("#feAmt")?.focus(); });
    page.querySelector("[data-fe-cancel]")?.addEventListener("click", () => { finEdit = null; render(); });
    page.querySelector("[data-fe-save]")?.addEventListener("click", async e => {
      const l = loansArr().find(x => x.id === e.currentTarget.dataset.feSave); if (!l) return;
      const day0 = $("#feDate").value, note0 = $("#feNote").value.trim(), amt = +$("#feAmt").value, party = $("#feParty").value.trim(), paid = (l.repaid || []).reduce((a, r) => a + (+r.amount || 0), 0);
      if (!(amt > 0)) { toast("रकम लेख्नुहोस्।"); return; }
      if (!party) { toast("नाम लेख्नुहोस्।"); return; }
      if (amt < paid && !await MeroAsk.yes(`फिर्ता/तिरेको ${rs(paid)} भन्दा कम रकम राख्दै हुनुहुन्छ। ठिक हो?`)) return;
      Object.assign(l, { amount: amt, party, date: day0 || l.date, note: note0, updated: Date.now() });
      // ऋण लिँदा/दिँदा खातामा गएको कारोबार पनि सँगै मिलाउने
      list().filter(x => x.loanId === l.id && (x.loanKind === "open" || (!x.loanKind && /^ऋण (लिएको|दिएको):/.test(x.note || "")))).forEach(x => { x.amount = amt; x.date = l.date; x.note = (l.dir === "borrowed" ? "ऋण लिएको: " : "ऋण दिएको: ") + party; x.updated = Date.now(); });
      list().filter(x => x.loanId === l.id).forEach(x => { x.note = String(x.note || "").replace(/:.*$/, ": " + party); });
      finEdit = null; app().persist(); toast("ऋण सच्याइयो · बाँकी " + rs(loanBal(l))); render();
    });
    page.querySelectorAll("[data-fin-rep]").forEach(b => b.onclick = async () => {
      const [id, at, amt] = b.dataset.finRep.split(":"), l = loansArr().find(x => x.id === id); if (!l) return;
      if (!await MeroAsk.yes(rs(+amt) + " को यो भुक्तानी हटाउने?")) return;
      const k = (l.repaid || []).findIndex(r => String(r.at || "") === at && +r.amount === +amt); if (k < 0) return;
      l.repaid.splice(k, 1); l.updated = Date.now();
      S().expenses = list().filter(x => !(x.loanId === id && at && String(x.repayAt) === at));
      app().persist(); toast("हटाइयो · बाँकी " + rs(loanBal(l))); render();
    });
    page.querySelectorAll("[data-fin-del]").forEach(b => b.onclick = async () => {
      const [kind, id] = b.dataset.finDel.split(":");
      const linked = kind === "loan" ? list().filter(x => x.loanId === id).length : 0;
      if (!await MeroAsk.yes(linked ? `यो ऋण र यसले खातामा गरेका ${np(linked)} कारोबार हटाउने हो?` : "यो हटाउने हो?")) return;
      if (kind === "loan") { S().loans = loansArr().filter(x => x.id !== id); S().expenses = list().filter(x => x.loanId !== id); } else S().assets = assetsArr().filter(x => x.id !== id);
      app().persist(); render();
    });
  }

  /* ═════════════ नयाँ डिजाइन: सारांश · पात्रो · विश्लेषण · खाता · ऋण · SMS ═════════════ */
  const M = () => window.MeroMoney;
  const DEF_ACC = [{ id: "cash", name: "नगद", kind: "cash" }, { id: "bank", name: "बैंक", kind: "bank" }, { id: "wallet", name: "eSewa / Khalti", kind: "wallet" }, { id: "card", name: "कार्ड", kind: "card" }];
  const PAY2ACC = { "नगद": "cash", "बैंक": "bank", "eSewa / Khalti": "wallet", "कार्ड": "card" };
  const ACC_IC = { cash: "₹", bank: "▥", wallet: "◫", card: "▭" };
  function accounts() {
    const A = (S().moneyAccounts ||= DEF_ACC.map(a => ({ ...a })));
    // SMS बाट आएका पठाउने (बैंक/वालेट) लाई आफैँ खाता बनाउने
    list().forEach(x => { if (x.fromSms && x.smsSender && !A.some(a => a.sender === x.smsSender)) A.push({ id: "sms-" + x.smsSender, name: x.smsSender, kind: /esewa|khalti|ime|pay/i.test(x.smsSender) ? "wallet" : "bank", sender: x.smsSender }); if (x.smsTo && !A.some(a => a.sender === x.smsTo)) A.push({ id: "sms-" + x.smsTo, name: x.smsTo, kind: /esewa|khalti|ime|pay/i.test(x.smsTo) ? "wallet" : "bank", sender: x.smsTo }); });
    return A;
  }
  const accOf = x => x.acc || (x.fromSms && x.smsSender ? "sms-" + x.smsSender : PAY2ACC[x.pay] || "cash");
  const accName = id => { if (String(id || "").startsWith("loan:")) { const l = (S().loans || []).find(x => x.id === id.slice(5)); return "ऋण" + (l ? ": " + l.party : ""); } return (accounts().find(a => a.id === id) || {}).name || "नगद"; };
  const withAcc = items => items.map(x => x.type === "transfer" ? x : (x.acc ? x : { ...x, acc: accOf(x) }));
  const budget = () => (S().moneyBudget ||= { total: 0, cats: {} });
  const catName = k => catInfo("expense", k)[1];
  const smsTx = () => { try { return JSON.parse(localStorage.getItem("mero.sms.all") || "[]"); } catch { return []; } };
  const WD = ["आइत", "सोम", "मङ्गल", "बुध", "बिही", "शुक्र", "शनि"];
  const tm = t => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(t)).replace(/\d/g, d => "०१२३४५६७८९"[d]);

  let tab = "home", anchor = null, calDay = null, listMode = "cal", flt = "all", q = "", anaOpen = {};
  document.addEventListener("mero:enter", e => { if (e.detail === "expenses") { tab = "home"; anchor = calDay = null; listMode = "cal"; flt = "all"; q = ""; anaOpen = {}; } });
  const mon = () => M().monthOf(anchor || ymd());

  const cleanNote = n => String(n || "").replace(/^SMS · [^·]+(?: · |$)/, "").trim();
  function txRow(x) {
    const c = x.type === "transfer" ? ["transfer", "सारेको", "⇄"] : catInfo(x.type, x.cat);
    const sub = x.type === "transfer" ? accName(x.from) + " → " + accName(x.to) : [c[1], accName(accOf(x)), x.fromSms ? "SMS" : "", x.fromDiary ? "डायरी" : "", x.tripId ? "यात्रा" : ""].filter(Boolean).join(" · ");
    const t = x.at || (x.fromSms ? null : x.created);
    const smsTxt = x.fromSms ? cleanNote(x.note) : "", title = x.memo || cleanNote(x.note) || c[1];
    const act = x.loanId ? `data-mn-go="loan"` : x.fromDiary ? "" : `data-mn-edit="${esc(x.id)}"`;
    return `<div class="mn-tx ${x.type}" ${act}><span class="mn-dot"></span><span class="mn-tx-t"><b>${esc(title)}${x.fromSms && !x.memo ? ` <i class="mn-memo-ask">✎ के मा?</i>` : ""}</b>${x.memo && smsTxt ? `<small class="mn-smsline">SMS: ${esc(smsTxt)}</small>` : ""}<small>${t ? tm(t) + " · " : ""}${esc(sub)}</small></span><b class="mn-amt">${x.type === "income" ? "+" : x.type === "transfer" ? "" : "−"}${rs(x.amount)}</b></div>`;
  }

  /* ---------- सारांश ---------- */
  const AI = () => window.MeroMoneyAI;
  // what may still be spent comes first; bills known to come are set aside from the daily figure
  function hero(m, t, bud, b, fc, cur) {
    const { T, rs, np } = AI(), M_ = T(m.name, AI().month(m)), io = `<div class="ma-io"><span>${T("आम्दानी", "Income")} <b class="mn-g">${rs(t.inc)}</b></span><span>${T("खर्च", "Spent")} <b class="mn-r">${rs(t.exp)}</b></span><span>${T("बचत", "Saved")} <b>${t.inc < t.exp ? "−" : ""}${rs(Math.abs(t.inc - t.exp))}</b></span></div>`, days = T(np(fc.daysLeft) + " दिन बाँकी", fc.daysLeft + " days left");
    if (!bud.total) return `<section class="ma-hero" data-no-i18n><p>${T(esc(M_) + "मा खर्च", "Spent in " + esc(M_))}</p><b class="ma-big">${rs(t.exp)}</b>${cur && t.exp ? `<p>${T("दिनको औसत ", "A day on average ")}${rs(fc.daily)} · ${days}</p>` : ""}${io}<button type="button" class="mn-link" data-mn-go="ana:budget">${T("+ बजेट राख्नुहोस्", "+ Set a budget")}</button></section>`;
    const left = bud.total - t.exp, free = left - (cur ? fc.dueBills : 0);
    return `<section class="ma-hero" data-no-i18n><p>${left < 0 ? T(esc(M_) + "मा बजेटभन्दा बढी खर्च", "Over the budget in " + esc(M_)) : cur ? T(esc(M_) + "मा अझै खर्च गर्न मिल्ने", "Still free to spend in " + esc(M_)) : T(esc(M_) + "को बजेटबाट बचेको", "Left of the budget of " + esc(M_))}</p><b class="ma-big${left < 0 ? " mn-r" : ""}">${rs(Math.abs(left))}</b>
      ${cur && left >= 0 ? `<p>${free > 0 && fc.daysLeft ? T(`दिनको करिब ${rs(free / fc.daysLeft)} · `, `About ${rs(free / fc.daysLeft)} a day · `) : ""}${days}${fc.dueBills ? T(` · आउने बिल ${rs(fc.dueBills)} छुट्याएर`, ` · bills of ${rs(fc.dueBills)} set aside`) : ""}</p>` : ""}
      <div class="ma-bar"><i style="width:${Math.min(100, t.exp / bud.total * 100).toFixed(1)}%"></i></div><p>${T(`${rs(bud.total)} बजेटमध्ये ${rs(t.exp)} खर्च`, `${rs(t.exp)} of ${rs(bud.total)} spent`)}</p>${io}</section>`;
  }
  // from SMS and waiting: what the app is sure of goes in with one tap, only of those that are on the screen
  const dev = s => String(s).replace(/[०-९]/g, d => "०१२३४५६७८९".indexOf(d));
  let allFresh = false;
  const freshList = () => { const l = window.MeroSms?.pending?.() || []; return allFresh ? l.slice(0, 60) : l.slice(0, 4); };
  function fresh() {
    const all = window.MeroSms?.pending?.() || [], l = freshList(); if (!l.length) return "";
    const { T, rs, np } = AI(), name = window.MeroExpenses.catName, sure = l.filter(t => window.MeroSms.guess(t).cat).length;
    return `<section class="ma-new" data-no-i18n><h3>${T(np(all.length) + " नयाँ कारोबार, ठिक छ?", all.length + " new, all right?")}</h3>${l.map(t => { const g = window.MeroSms.guess(t); return `<button type="button" class="ma-tx" data-fresh="${esc(t.id)}"><span><b>${esc(t.note || t.sender)}</b><b class="${t.type === "income" ? "mn-g" : ""}">${t.type === "income" ? "+" : "−"} ${rs(t.amount)}</b></span><span><small>${t.note ? esc(t.sender) + " · " : ""}${AI().bs(window.MeroSms.day(t))} ${np(dev(window.MeroSms.time(t)))}</small><i class="${g.cat ? "" : "q"}">${g.cat ? esc(name(t.type, g.cat)) : T("के हो?", "What?")}</i></span></button>`; }).join("")}
      ${all.length > l.length ? `<button type="button" class="mn-link" id="maAll">${T("सबै " + np(all.length) + " हेर्नुहोस्", "See all " + all.length)}</button>` : ""}${sure ? `<button type="button" class="btn primary ma-b" id="maKeep">${T(np(sure) + " वटा ठिक छ, थप्नुहोस्", "Add these " + sure)}</button>` : ""}</section>`;
  }
  function facts() { const items = withAcc(all()), today = ymd(), m = M().monthOf(today), bills = M().recurring(items, today); return { items, today, bills, fc: M().forecast(items, m, today, bills), budget: +budget().total || 0, loans: S().loans, balances: M().accountBalances(items, accounts(), smsTx()) }; }
  let finds = [];
  function found() { finds = AI().find(facts()); const { T, np } = AI(); return finds.length ? `<section class="ma-found" data-no-i18n><h3>${T("ध्यान दिने कुरा", "Worth a look")}</h3>${finds.slice(0, 2).map(AI().finding).join("")}${finds.length > 2 ? `<button type="button" class="mn-link" id="maFinds">${T("सबै " + np(finds.length) + " हेर्नुहोस्", "See all " + finds.length)}</button>` : ""}</section>` : ""; }
  function remind(rec) {
    const title = (cleanNote(rec.note) || catInfo("expense", rec.cat)[1]) + " · " + rs(rec.amount);
    (S().reminders ||= []).push({ id: "r" + Date.now().toString(36), title, dueAt: new Date(rec.next + "T09:00:00+05:45").toISOString(), repeat: "monthly", category: "bill", note: "आय-व्ययबाट नियमित बिल", createdAt: new Date().toISOString(), fired: false, dismissed: false, done: false });
    app().persist(); toast("हरेक महिनाको रिमाइन्डर बन्यो: " + bs(rec.next));
  }
  function homeHTML(items, m, today) {
    const t = M().totals(items, m), bud = budget(), rec = M().recurring(items, today), cur = today >= m.start && today <= m.end;
    const fc = M().forecast(items, m, cur ? today : m.end, rec), bs2 = M().budgetStatus(items, m, bud.total || Object.keys(bud.cats || {}).length ? bud : null, cur ? today : m.end);
    const accs = M().accountBalances(items, accounts(), smsTx()).filter(a => a.known || a.flow || list().some(x => accOf(x) === a.id));
    const tl = items.filter(x => x.date >= m.start && x.date <= m.end).sort(byDate);
    const show = cur ? tl.filter(x => x.date >= M().addDays(today, -1)) : tl.slice(0, 6);
    return `
      ${hero(m, t, bud, bs2, fc, cur)}
      ${cur ? fresh() : ""}
      ${cur ? `<button type="button" class="ma-open" id="maOpen"><span>रुपैयाँको कुरा सोध्नुहोस्</span><i aria-hidden="true">➤</i></button>${found()}` : ""}
      ${accs.length ? `<h4 class="mn-h">खाता र वालेट</h4><div class="mn-accs">${accs.map(a => `<button type="button" class="mn-ac k-${a.kind}" data-mn-go="acc"><span>${ACC_IC[a.kind] || "▥"} ${esc(a.name)}</span>${a.known ? `<b>${a.shown < 0 ? "−" : ""}${rs(Math.abs(a.shown))}</b><small>${a.sms ? "SMS अनुसार बाँकी" : "हिसाबअनुसार बाँकी"}</small>` : `<b class="${a.flow < 0 ? "mn-r" : "mn-g"}">${a.flow < 0 ? "−" : "+"}${rs(Math.abs(a.flow))}</b><small>यो महिना · बाँकी राख्नुहोस्</small>`}</button>`).join("")}</div>` : ""}
      <h4 class="mn-h">${cur ? "आज र हिजो" : "पछिल्ला कारोबार"}</h4>
      ${show.length ? `<div class="mn-tl">${show.map(txRow).join("")}</div>` : `<p class="mn-empty">${cur ? "आज र हिजो कुनै कारोबार छैन। तलको बटनबाट थप्नुहोस्।" : "यो महिनामा कारोबार छैन।"}</p>`}
      ${tl.length > show.length ? `<button type="button" class="mn-link" data-mn-go="cal:list">यो महिनाका सबै ${np(tl.length)} कारोबार ›</button>` : ""}`;
  }

  /* ---------- पात्रो र सूची ---------- */
  function calHTML(items, m, today) {
    const xs = items.filter(x => x.date >= m.start && x.date <= m.end);
    if (listMode === "list") return listHTML(items, m, today);
    const per = {}; xs.forEach(x => { const r = per[x.date] ||= { e: 0, i: 0 }; if (x.type === "expense") r.e += +x.amount; if (x.type === "income") r.i += +x.amount; });
    const mx = Math.max(1, ...Object.values(per).map(r => r.e));
    const cells = []; const pad = new Date(Date.parse(m.start + "T00:00:00Z")).getUTCDay();
    for (let i = 0; i < pad; i++) cells.push(`<span class="mn-cd blank"></span>`);
    for (let d = m.start, n = 1; d <= m.end; d = M().addDays(d, 1), n++) {
      const r = per[d], lvl = r && r.e ? Math.min(4, Math.ceil(r.e / mx * 4)) : 0;
      cells.push(`<button type="button" class="mn-cd l${lvl}${r && r.i ? " inc" : ""}${d === today ? " today" : ""}${d === calDay ? " sel" : ""}${d > today ? " fut" : ""}" data-mn-day="${d}"><b>${np(n)}</b>${r && r.e ? `<small>${np(r.e >= 1000 ? (r.e / 1000).toFixed(r.e >= 10000 ? 0 : 1) + "k" : Math.round(r.e))}</small>` : ""}</button>`);
    }
    const day = calDay && calDay >= m.start && calDay <= m.end ? calDay : (today >= m.start && today <= m.end ? today : null);
    const dx = day ? xs.filter(x => x.date === day).sort(byDate) : [];
    const de = dx.filter(x => x.type === "expense").reduce((a, x) => a + +x.amount, 0), di = dx.filter(x => x.type === "income").reduce((a, x) => a + +x.amount, 0);
    return `<div class="mn-cal">${WD.map(w => `<span class="mn-wk">${w.slice(0, 2)}</span>`).join("")}${cells.join("")}</div>
      <p class="mn-leg"><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> कम → धेरै खर्च · <i class="inc"></i> आम्दानी</p>
      ${day ? `<div class="mn-dayhead"><span>${bs(day)} (${WD[new Date(Date.parse(day + "T00:00:00Z")).getUTCDay()]})</span><span>${di ? `<b class="mn-g">+${rs(di)}</b> ` : ""}${de ? `<b class="mn-r">−${rs(de)}</b>` : ""}</span></div>
        ${dx.length ? `<div class="mn-tl">${dx.map(txRow).join("")}</div>` : `<p class="mn-empty">यो दिन कुनै कारोबार छैन।${day <= today ? ` <button type="button" class="mn-link" data-mn-add="expense" data-mn-date="${day}">+ यो दिनमा थप्नुहोस्</button>` : ""}</p>`}` : ""}`;
  }
  function listHTML(items, m, today) {
    const ql = q.trim().toLowerCase();
    let xs = ql ? items.slice() : items.filter(x => x.date >= m.start && x.date <= m.end);
    xs = xs.filter(x => flt === "all" || (flt === "income" || flt === "expense" || flt === "transfer" ? x.type === flt : flt === "sms" ? x.fromSms : flt === "diary" ? x.fromDiary : x.type !== "transfer" && accOf(x) === flt));
    if (ql) xs = xs.filter(x => [x.note, x.memo, catInfo(x.type, x.cat)[1], accName(accOf(x)), x.amount].join(" ").toLowerCase().includes(ql));
    xs.sort(byDate);
    const groups = {}; xs.slice(0, 400).forEach(x => (groups[x.date] ||= []).push(x));
    const accChips = accounts().filter(a => items.some(x => x.type !== "transfer" && accOf(x) === a.id));
    const e = xs.filter(x => x.type === "expense").reduce((a, x) => a + +x.amount, 0), i = xs.filter(x => x.type === "income").reduce((a, x) => a + +x.amount, 0);
    return `<input class="mn-search" id="mnQ" value="${esc(q)}" placeholder="खोज्नुहोस्: चिया, NEA, तलब, रकम…" autocomplete="off">
      <div class="mn-chips">${[["all", "सबै"], ["expense", "खर्च"], ["income", "आम्दानी"], ["transfer", "सारेको"], ["sms", "SMS बाट"], ["diary", "डायरीबाट"]].concat(accChips.map(a => [a.id, a.name])).map(([k, l]) => `<button type="button" data-mn-flt="${esc(k)}" class="${flt === k ? "on" : ""}">${esc(l)}</button>`).join("")}</div>
      <p class="mn-mu">${ql ? "सबै महिनाबाट खोजिएको · " : ""}${np(xs.length)} कारोबार · <b class="mn-g">+${rs(i)}</b> · <b class="mn-r">−${rs(e)}</b></p>
      ${Object.keys(groups).length ? Object.entries(groups).map(([d, ds]) => `<div class="mn-dayhead"><span>${d === today ? "आज" : bs(d)}</span><span>${rs(ds.filter(x => x.type === "expense").reduce((a, x) => a + +x.amount, 0))}</span></div><div class="mn-tl">${ds.map(txRow).join("")}</div>`).join("") : `<p class="mn-empty">केही भेटिएन।</p>`}
      <label class="st-row st-toggle ex-diary"><span>डायरीका पानामा लेखेका रकम (रु, रुपैयाँ, Rs) आम्दानी/खर्चमा सुरक्षित गर्ने</span><input type="checkbox" id="exDiary" ${opt("diary", true) ? "checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>`;
  }

  /* ---------- विश्लेषण ---------- */
  function ctx(items, m, today, rec, fc, bud) {
    const cur = today >= m.start && today <= m.end, upto = cur ? today : m.end;
    return { cmp: M().catCompare(items, m), pat: M().patterns(items, m, upto), rule: M().rule503020(items, m), fc, bud, mood: M().moodLink(items, window.MeroMind ? window.MeroMind.moodEntries() : S().entries), hourly: M().hourlyIncome(items, today), rec, catName, rs, np };
  }
  function sec(id, title, body, sub) { const open = anaOpen[id] !== false; return `<section class="mn-sec${open ? " open" : ""}" data-mn-sec="${id}"><button type="button" class="mn-sech" data-mn-toggle="${id}"><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}<i>${open ? "▴" : "▾"}</i></button>${open ? `<div class="mn-secb">${body}</div>` : ""}</section>`; }
  function anaHTML(items, m, today) {
    const cur = today >= m.start && today <= m.end, upto = cur ? today : m.end, rec = M().recurring(items, today);
    const fc = M().forecast(items, m, upto, rec), bud = budget(), bst = M().budgetStatus(items, m, bud, upto), c = ctx(items, m, today, rec, fc, bst);
    const t = M().totals(items, m), pm = M().prevMonth(m), pt = M().totals(items, pm);
    const ins = M().insights(c);
    const pctTxt = (a, b) => b ? (a >= b ? "+" : "−") + np(Math.abs(Math.round((a - b) / b * 100))) + "%" : "";
    // ६ महिना
    const months = []; let mm = m; for (let i = 0; i < 6; i++) { months.unshift(mm); mm = M().prevMonth(mm); }
    const mv = months.map(x => [x, M().totals(items, x)]), mxv = Math.max(1, ...mv.map(([, v]) => Math.max(v.inc, v.exp)));
    const byCat = {}; t.xs.filter(x => x.type === "expense").forEach(x => byCat[x.cat] = (byCat[x.cat] || 0) + +x.amount);
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const r = c.rule, p = c.pat, mood = c.mood;
    const wmax = Math.max(1, ...p.wdAvg), smax = Math.max(1, ...Object.values(p.slots));
    const fest = M().festivals(items, today), trips = M().tripSpend(items, S().trips);
    const hourly = c.hourly;
    return `
      <p class="ma-links"><button type="button" class="mn-link" id="maFinds">ध्यान दिने कुरा ›</button><button type="button" class="mn-link" id="maLearned">एपले सिकेका ›</button></p>
      ${ins.length ? `<div class="mn-ins">${ins.map(i => `<p class="k-${i.k}">${i.t}</p>`).join("")}</div>` : ""}
      ${sec("sum", "यो महिना", `<div class="mn-3"><div><small>आम्दानी</small><b class="mn-g">${rs(t.inc)}</b><em>${pt.inc ? "गतभन्दा " + pctTxt(t.inc, pt.inc) : ""}</em></div><div><small>खर्च</small><b class="mn-r">${rs(t.exp)}</b><em>${pt.exp ? "गतभन्दा " + pctTxt(t.exp, pt.exp) : ""}</em></div><div><small>बचत</small><b class="${t.inc - t.exp < 0 ? "mn-r" : "mn-g"}">${t.inc - t.exp < 0 ? "−" : ""}${rs(Math.abs(t.inc - t.exp))}</b><em>${t.inc ? np(Math.round((t.inc - t.exp) / t.inc * 100)) + "% बचत दर" : ""}</em></div></div>
        ${cur && fc.spent ? `<p class="mn-fc">अहिलेसम्म ${np(fc.daysDone)} दिनमा ${rs(fc.spent)} · दैनिक औसत ${rs(fc.daily)} · यही गतिमा अन्त्यसम्म <b>${rs(fc.projected)}</b></p>` : ""}`)}
      ${sec("budget", "बजेट", `${bst && bst.total ? `<div class="mn-bud"><div class="mn-bar"><i style="width:${Math.min(100, bst.p * 100).toFixed(1)}%" class="${bst.p >= 1 ? "over" : bst.p >= 0.8 ? "warn" : ""}"></i></div><p>${rs(bst.spent)} / ${rs(bst.total)} (${np(Math.round(bst.p * 100))}%) · ${bst.left >= 0 ? "बाँकी " + rs(bst.left) : "<b class=mn-r>" + rs(-bst.left) + " बढी</b>"}${cur && bst.left > 0 ? " · दिनको " + rs(bst.perDay) : ""}</p></div>` : ""}
        ${bst?.cats?.length ? bst.cats.map(x => `<div class="mn-cat"><span>${esc(catName(x.cat))}</span><i><s style="width:${Math.min(100, x.p * 100).toFixed(1)}%" class="${x.p >= 1 ? "over" : x.p >= 0.8 ? "warn" : ""}"></s></i><b>${rs(x.spent)}<small> / ${rs(x.limit)}</small></b></div>`).join("") : ""}
        <form class="mn-budf" id="mnBud"><label>महिनाको कुल बजेट<input id="mnBudT" type="number" inputmode="numeric" min="0" value="${bud.total || ""}" placeholder="जस्तै २०,०००"></label>
        <details><summary>वर्गअनुसार सीमा</summary><div class="mn-budcats">${CATS.filter(c => c[0] !== "other").map(([k, l]) => `<label><span>${l}</span><input type="number" inputmode="numeric" min="0" data-mn-bcat="${k}" value="${bud.cats?.[k] || ""}" placeholder="—"></label>`).join("")}</div></details>
        <button class="btn primary sm" type="submit">बजेट सुरक्षित गर्नुहोस्</button><p class="mn-mu">८०% र १००% पुग्दा सूचना आउँछ।</p></form>`, bst?.total ? np(Math.round(bst.p * 100)) + "% प्रयोग" : "राखिएको छैन")}
      ${sec("cats", "खर्च कहाँ गयो", cats.length ? cats.map(([k, v]) => { const cc = c.cmp.find(x => x.cat === k); return `<div class="mn-cat"><span>${catInfo("expense", k)[2]} ${esc(catName(k))}</span><i><s style="width:${(v / (t.exp || 1) * 100).toFixed(1)}%"></s></i><b>${rs(v)}<small>${cc && cc.prev ? " " + (cc.diff >= 0 ? "▲" : "▼") + np(Math.abs(Math.round(cc.diff / cc.prev * 100))) + "%" : ""}</small></b></div>`; }).join("") + (hourly ? `<p class="mn-mu">▲▼ गत महिनासँग तुलना · कुल खर्च = करिब <b>${np(Math.round(t.exp / hourly))} घण्टा</b> कामको कमाइ</p>` : `<p class="mn-mu">▲▼ गत महिनासँग तुलना</p>`) : `<p class="mn-empty">खर्च छैन।</p>`)}
      ${sec("rule", "आवश्यकता · इच्छा · बचत (५०/३०/२०)", r.inc ? `<div class="mn-503"><i class="n" style="flex:${Math.max(0.001, r.needs)}"></i><i class="w" style="flex:${Math.max(0.001, r.wants)}"></i><i class="s" style="flex:${Math.max(0.001, r.save)}"></i></div>
        <div class="mn-3"><div><small>आवश्यकता</small><b>${np(Math.round(r.pN * 100))}%</b><em>लक्ष्य ५०%</em></div><div><small>इच्छा</small><b>${np(Math.round(r.pW * 100))}%</b><em>लक्ष्य ३०%</em></div><div><small>बचत</small><b class="${r.pS < 0.2 ? "mn-r" : "mn-g"}">${np(Math.round(r.pS * 100))}%</b><em>लक्ष्य २०%+</em></div></div>
        <p class="mn-mu">आवश्यकता: भाडा, बिल, बजार, इन्धन, स्वास्थ्य, शिक्षा, किस्ता… · इच्छा: बाहिर खाना, मनोरञ्जन, लुगा, उपहार… तलब आउनेबित्तिकै बचत छुट्टाउनु (पहिले आफूलाई तिर्नु) सबैभन्दा प्रभावकारी उपाय हो।</p>` : `<p class="mn-empty">यो महिनाको आम्दानी थपेपछि देखिन्छ।</p>`)}
      ${sec("trend", "६ महिनाको तुलना", `<div class="mn-bars">${mv.map(([x, v]) => `<div class="mn-b"><div><i class="g" style="height:${(v.inc / mxv * 100).toFixed(1)}%"></i><i class="r" style="height:${(v.exp / mxv * 100).toFixed(1)}%"></i></div><small>${esc(x.name)}</small></div>`).join("")}</div><p class="mn-leg"><i class="g"></i> आम्दानी <i class="r"></i> खर्च</p>`)}
      ${sec("habit", "बानी र ढाँचा", `<h5>कुन बार कति (दिनको औसत)</h5><div class="mn-wd">${p.wdAvg.map((v, i) => `<div class="${i === p.topWd && v ? "top" : ""}"><i style="height:${(v / wmax * 100).toFixed(1)}%"></i><small>${WD[i].slice(0, 2)}</small></div>`).join("")}</div>
        ${Object.values(p.slots).some(Boolean) ? `<h5>दिनको कुन समय</h5>${Object.entries(p.slots).map(([k, v]) => `<div class="mn-cat"><span>${k}</span><i><s style="width:${(v / smax * 100).toFixed(1)}%"></s></i><b>${rs(v)}</b></div>`).join("")}` : ""}
        <div class="mn-3"><div><small>बिनाखर्च दिन</small><b>${np(p.noSpend)}/${np(p.days)}</b><em>लहर ${np(p.streak)} · उत्कृष्ट ${np(p.bestStreak)}</em></div><div><small>साना खर्च (≤रु ३००)</small><b>${rs(p.smallSum)}</b><em>${np(p.small)} पटक</em></div><div><small>शनिबार</small><b>${np(Math.round(p.weekendShare * 100))}%</b><em>महिनाको खर्च</em></div></div>
        <p class="mn-mu">साना-साना खर्च आफैँमा सानो लाग्छ तर जम्मा ठुलो हुन्छ। बिनाखर्च दिनको लहरले बानी बलियो बनाउँछ।</p>`)}
      ${mood ? sec("mood", "मन र खर्च (डायरीको मूड)", mood.rows.map(x => `<div class="mn-cat"><span>${esc(x.mood)}</span><i><s style="width:${Math.min(100, x.avg / (Math.max(...mood.rows.map(y => y.avg)) || 1) * 100).toFixed(1)}%" class="${x.diff >= 0.25 ? "warn" : ""}"></s></i><b>${rs(x.avg)}<small> ${x.diff >= 0 ? "+" : "−"}${np(Math.abs(Math.round(x.diff * 100)))}%</small></b></div>`).join("") + `<p class="mn-mu">डायरी लेखेका दिनको औसत खर्च (सबै दिनको औसत ${rs(mood.avgAll)})। भावनामा आएर हुने खर्च चिन्न मद्दत गर्छ।</p>`) : ""}
      ${sec("rec", "नियमित बिल र आम्दानी", rec.length ? rec.map((b, i) => `<div class="mn-rec"><span><b>${esc(cleanNote(b.note) || catInfo(b.type, b.cat)[1])}</b><small>${b.type === "income" ? "आम्दानी" : catInfo("expense", b.cat)[1]} · ${np(b.months)} महिना · अर्को करिब ${bs(b.next)}</small></span><b class="${b.type === "income" ? "mn-g" : "mn-r"}">${rs(b.amount)}</b>${b.type === "expense" ? `<button type="button" class="mn-link" data-mn-rem="${i}">रिमाइन्डर</button>` : ""}</div>`).join("") + `<p class="mn-mu">हरेक महिना दोहोरिने बिल आफैँ चिनिएको। सदस्यता र बिल चुपचाप बढ्छन्, यहाँ हेरिरहनुहोस्।</p>` : `<p class="mn-empty">२ महिनाभन्दा बढी लगातार दोहोरिएका कारोबार भेटिएनन्।</p>`)}
      ${fest.length || trips.length ? sec("fest", "चाडपर्व र यात्रा", (fest.length ? `<h5>चाडपर्वको बेला (५ दिन अघिदेखि)</h5>${fest.map(f => `<div class="mn-rec"><span><b>${esc(f.name)}</b><small>${bs(f.date)}${f.end !== f.date ? " – " + bs(f.end) : ""} · ${np(f.days)} दिनको खर्च</small></span><b class="mn-r">${rs(f.amount)}</b></div>`).join("")}` : "") + (trips.length ? `<h5>यात्रा</h5>${trips.map(f => `<div class="mn-rec"><span><b>${esc(f.name)}</b></span><b class="mn-r">${rs(f.amount)}</b></div>`).join("")}` : "")) : ""}
      ${sec("report", "रिपोर्ट", `<div class="mn-btns"><button type="button" class="btn secondary sm" id="mnReport">महिनाको रिपोर्ट (छाप्न / PDF)</button><button type="button" class="btn secondary sm" id="exCsv">सबै हिसाब CSV</button></div>`)}`;
  }

  /* ---------- खाता ---------- */
  function accHTML(items) {
    const bals = M().accountBalances(items, accounts(), smsTx()), nw = M().netWorth(bals, S().assets, S().loans);
    return `<div class="mn-nw"><small>कुल सम्पत्ति (net worth)</small><b class="${nw.total < 0 ? "mn-r" : ""}">${nw.total < 0 ? "−" : ""}${rs(Math.abs(nw.total))}</b>
        <p>खाता ${rs(nw.acc)} + सम्पत्ति ${rs(nw.assets)} + दिएको ऋण ${rs(nw.lent)} − लिएको ऋण ${rs(nw.owed)}</p>${nw.unknown ? `<p class="mn-warn">${np(nw.unknown)} खाताको बाँकी नराखेकाले यसमा गनिएको छैन।</p>` : ""}</div>
      ${bals.map(a => `<div class="mn-accrow k-${a.kind}" data-mn-acc="${esc(a.id)}">
        <div class="mn-acctop"><b>${ACC_IC[a.kind] || "▥"} ${esc(a.name)}</b>${a.known ? `<b>${a.shown < 0 ? "−" : ""}${rs(Math.abs(a.shown))}</b>` : `<b class="mn-mu">बाँकी थाहा छैन</b>`}</div>
        <small>${a.sms ? "SMS अनुसार बाँकी (" + esc(String(a.sms.at).slice(0, 16)) + ")" + (a.openingSet ? " · हिसाबअनुसार " + rs(a.computed) : "") : a.openingSet ? "सुरुको बाँकी " + rs(a.opening) + " (" + bs(a.openingDate) + ") देखि हिसाब" : "आजको बाँकी लेखेर “राख्नुहोस्” थिच्नुहोस्; त्यसपछि हरेक कारोबारले आफैँ मिलाउँछ"} · यो महिना ${a.flow < 0 ? "−" : "+"}${rs(Math.abs(a.flow))}</small>
        ${a.diff != null && Math.abs(a.diff) >= 1 ? `<p class="mn-warn">SMS को बाँकी र हिसाब ${rs(Math.abs(a.diff))} फरक — ${a.diff > 0 ? "आम्दानी" : "खर्च"} छुटेको हुन सक्छ।</p>` : ""}
        <div class="mn-accform"><input type="number" inputmode="decimal" placeholder="सुरुको बाँकी" value="${a.openingSet ? a.opening : ""}" data-mn-open="${esc(a.id)}"><input type="date" value="${a.openingDate || ymd()}" max="${ymd()}" data-mn-opend="${esc(a.id)}"><button type="button" class="btn secondary sm" data-mn-saveacc="${esc(a.id)}">राख्नुहोस्</button>${DEF_ACC.some(d => d.id === a.id) ? "" : `<button type="button" class="mn-x" data-mn-delacc="${esc(a.id)}" aria-label="खाता हटाउनुहोस्">×</button>`}</div>
      </div>`).join("")}
      <form class="mn-newacc" id="mnNewAcc"><input id="mnAccName" maxlength="30" placeholder="नयाँ खाता (जस्तै NIC Asia, Khalti)"><select id="mnAccKind"><option value="bank">बैंक</option><option value="wallet">वालेट</option><option value="cash">नगद</option><option value="card">कार्ड</option></select><button class="btn primary sm" type="submit">थप्नुहोस्</button></form>
      <p class="mn-mu">बैंक/वालेटका SMS ले पठाएको “Avl Bal” भए त्यही देखाइन्छ। सुरुको बाँकी राखे एपले आफ्नो हिसाबसँग मिलाएर छुटेको कारोबार देखाउँछ।</p>`;
  }

  /* ---------- थप्ने पाना (किप्याड) ---------- */
  let sh = null;
  function freqCats(type) {
    const n = {}; list().filter(x => x.type === type).slice(-300).forEach(x => n[x.cat] = (n[x.cat] || 0) + 1);
    const base = (type === "income" ? INC : CATS).filter(c => c[0] !== "other");
    return base.slice().sort((a, b) => (n[b[0]] || 0) - (n[a[0]] || 0));
  }
  function openSheet(type, opts = {}) {
    const ed = opts.edit ? list().find(x => x.id === opts.edit) : null;
    sh = { type: ed ? ed.type : type, amt: ed ? String(ed.amount) : "", cat: ed ? ed.cat : null, acc: ed ? (ed.type === "transfer" ? ed.from : accOf(ed)) : opt("lastAcc", "cash"), to: ed?.to || "bank", date: ed ? ed.date : opts.date || ymd(), note: ed ? (ed.fromSms ? ed.memo || "" : ed.note || "") : "", sms: ed?.fromSms ? cleanNote(ed.note) || ed.smsSender || "SMS" : null, all: false, edit: ed?.id || null };
    if (!sh.cat) sh.cat = (freqCats(sh.type)[0] || ["other"])[0];
    let box = $("#mnSheet"); if (!box) { box = document.createElement("div"); box.id = "mnSheet"; box.className = "mn-sheet-wrap"; document.body.appendChild(box); }
    try { history.pushState({ mnSheet: 1 }, ""); } catch {}
    drawSheet();
  }
  function closeSheet(fromPop) { const b = $("#mnSheet"); if (b) b.remove(); if (!fromPop && history.state?.mnSheet) { try { history.back(); } catch {} } sh = null; }
  window.addEventListener("popstate", () => { if (sh) closeSheet(true); });
  const amtText = () => `<small>रु</small>${sh.amt ? np(Number(sh.amt.replace(/\.$/, "")).toLocaleString("en-IN", { maximumFractionDigits: 2 })) + (sh.amt.endsWith(".") ? "." : "") : "०"}`;
  function drawSheet() {
    const box = $("#mnSheet"); if (!box || !sh) return;
    const cats = sh.type === "income" ? INC : CATS, fc = freqCats(sh.type), first = fc.slice(0, 7), mine = cats.find(c => c[0] === sh.cat), top = mine && !first.some(c => c[0] === sh.cat) ? [...first.slice(0, 6), mine] : first;
    const last = sh.type !== "transfer" && list().filter(x => x.type === sh.type && x.cat === sh.cat).sort(byDate)[0];
    const accs = accounts();
    const typing = box.querySelector(".mn-sheet.typing") && document.activeElement?.id === "shNote" ? " typing" : "";
    box.innerHTML = `<div class="mn-sheet${typing}${box.firstElementChild ? "" : " in"}" role="dialog" aria-modal="true" aria-label="कारोबार थप्नुहोस्">
      <div class="mn-grab"></div>
      <div class="mn-seg">${[["expense", "खर्च"], ["income", "आम्दानी"], ["transfer", "सार्नुहोस्"]].map(([k, l]) => `<button type="button" data-sh-type="${k}" class="${sh.type === k ? "on " + k : ""}">${l}</button>`).join("")}</div>
      <div class="mn-amtd ${sh.type}">${amtText()}</div>
      <p class="mn-hint">${sh.type === "transfer" ? "बैंकबाट नगद झिक्दा वा वालेटमा हाल्दा — आम्दानी/खर्चमा गनिँदैन" : last ? `पछिल्लो पटक “${esc(AI().told(last) || catInfo(last.type, last.cat)[1])}” · ${rs(last.amount)} <button type="button" class="mn-link" data-sh-repeat>दोहोर्‍याउनुहोस्</button>` : "&nbsp;"}</p>
      ${sh.type === "transfer" ? `<div class="mn-tr"><label>बाट<select id="shFrom">${accs.map(a => `<option value="${esc(a.id)}"${a.id === sh.acc ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select></label><span>→</span><label>मा<select id="shTo">${accs.map(a => `<option value="${esc(a.id)}"${a.id === sh.to ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select></label></div>`
        : `<div class="mn-cg">${top.map(([k, l, ic]) => `<button type="button" data-sh-cat="${k}" class="${k === sh.cat ? "on" : ""}"><i>${ic}</i>${esc(l.split(" / ")[0])}</button>`).join("")}<button type="button" data-sh-all aria-expanded="${!!sh.all}" class="${sh.all ? "open" : ""}"><i>${sh.all ? "×" : "⋯"}</i>${sh.all ? "बन्द" : "अरू"}</button></div>`}
      <div class="mn-meta">${sh.type === "transfer" ? "" : `<select id="shAcc" aria-label="खाता">${accs.map(a => `<option value="${esc(a.id)}"${a.id === sh.acc ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select>`}
        <input id="shDate" type="date" value="${sh.date}" max="${ymd()}" aria-label="मिति"><input id="shNote" maxlength="80" value="${esc(sh.note)}" placeholder="${sh.sms ? "✎ के मा? (जस्तै: किराना, भाडा)" : "✎ के मा?"}" autocomplete="off"></div>
      ${sh.sms ? `<p class="mn-smsorig"><b>SMS बाट</b> ${esc(sh.sms)}<br><small>यो SMS मा के का लागि भनेर लेखिएको छैन भने माथि आफ्नै नोट लेख्नुहोस्। SMS को मूल विवरण पनि साथै रहन्छ।</small></p>` : ""}
      <div class="mn-keys${sh.all ? " all" : ""}"><div class="mn-kp">${["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"].map(k => `<button type="button" data-kp="${k}">${k === "." || k === "⌫" ? k : np(k)}</button>`).join("")}</div>${sh.all ? `<div class="mn-cg mn-every">${cats.map(([k, l, ic]) => `<button type="button" data-sh-cat="${k}" class="${k === sh.cat ? "on" : ""}"><i>${ic}</i>${esc(l.split(" / ")[0])}</button>`).join("")}</div>` : ""}</div>
      <div class="mn-shact">${sh.edit ? `<button type="button" class="btn secondary" data-sh-del>मेटाउनुहोस्</button>` : `<button type="button" class="btn secondary" data-sh-close>रद्द</button>`}<button type="button" class="btn primary" data-sh-save>${sh.edit ? "बदल्नुहोस्" : "थप्नुहोस्"}</button></div>
    </div>`;
    // the note says what it is; the category follows until one is chosen by hand
    $("#shNote").oninput = e => { if (sh.edit || sh.own || sh.type === "transfer") return; const c = AI()?.guess({ type: sh.type, note: e.target.value }).cat; if (!c || c === sh.cat) return; sh.cat = c; const L = [...box.querySelectorAll(".mn-cg:not(.mn-every) [data-sh-cat]")]; let b = L.find(x => x.dataset.shCat === c); if (!b) { b = L[L.length - 1]; const i = catInfo(sh.type, c); b.dataset.shCat = c; b.innerHTML = `<i>${i[2]}</i>${esc(i[1].split(" / ")[0])}`; } L.forEach(x => x.classList.toggle("on", x === b)); };
    // while the phone keyboard is open the number pad steps aside: what is being written and the button stay in sight
    const note = $("#shNote"), sheetEl = box.firstElementChild; note.addEventListener("focus", () => sheetEl.classList.add("typing")); note.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== note) sheetEl.classList.remove("typing"); }, 250)); note.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); note.blur(); } });
    const keepMeta = () => { sh.note = $("#shNote")?.value || sh.note; sh.date = $("#shDate")?.value || sh.date; if ($("#shAcc")) sh.acc = $("#shAcc").value; if ($("#shFrom")) sh.acc = $("#shFrom").value; if ($("#shTo")) sh.to = $("#shTo").value; };
    box.onclick = e => { if (e.target === box) closeSheet(); };
    box.querySelectorAll("[data-sh-type]").forEach(b => b.onclick = () => { keepMeta(); sh.type = b.dataset.shType; sh.cat = (freqCats(sh.type)[0] || ["other"])[0]; sh.all = false; drawSheet(); });
    box.querySelectorAll("[data-sh-cat]").forEach(b => b.onclick = () => { keepMeta(); sh.cat = b.dataset.shCat; sh.own = true; sh.all = false; drawSheet(); });
    box.querySelector("[data-sh-all]")?.addEventListener("click", () => { keepMeta(); sh.all = !sh.all; drawSheet(); });
    box.querySelector("[data-sh-repeat]")?.addEventListener("click", () => { keepMeta(); sh.amt = String(last.amount); sh.note = last.note || ""; sh.acc = accOf(last); drawSheet(); });
    box.querySelectorAll("[data-kp]").forEach(b => b.onclick = () => {
      keepMeta(); const k = b.dataset.kp;
      if (k === "⌫") sh.amt = sh.amt.slice(0, -1);
      else if (k === ".") { if (!sh.amt.includes(".")) sh.amt = (sh.amt || "0") + "."; }
      else if (sh.amt.replace(".", "").length < 10 && !/\.\d\d$/.test(sh.amt)) sh.amt = sh.amt === "0" ? k : sh.amt + k;
      box.querySelector(".mn-amtd").innerHTML = amtText(); if (navigator.vibrate) navigator.vibrate(5);   // only the number changes
    });
    box.querySelector("[data-sh-close]")?.addEventListener("click", () => closeSheet());
    box.querySelector("[data-sh-del]")?.addEventListener("click", async () => { if (!await MeroAsk.yes("यो कारोबार मेटाउने?")) return; const i = list().findIndex(x => x.id === sh.edit); if (i >= 0) list().splice(i, 1); app().persist(); closeSheet(); render(); toast("मेटाइयो।"); });
    box.querySelector("[data-sh-save]").onclick = () => {
      keepMeta(); const amount = +sh.amt; if (!(amount > 0)) { toast("रकम लेख्नुहोस्।"); return; }
      if (sh.type === "transfer" && sh.acc === sh.to) { toast("फरक खाता छान्नुहोस्।"); return; }
      const rec = sh.type === "transfer" ? { type: "transfer", amount, from: sh.acc, to: sh.to, note: sh.note.trim(), date: sh.date || ymd(), cat: "transfer" }
        : { type: sh.type, amount, cat: sh.cat, acc: sh.acc, pay: (accounts().find(a => a.id === sh.acc) || {}).name || "", note: sh.note.trim(), date: sh.date || ymd() };
      if (sh.edit) { const x = list().find(y => y.id === sh.edit); if (x) { if (rec.type === "transfer") { delete x.acc; delete x.pay; }
          if (x.fromSms && rec.type !== "transfer" && rec.cat !== x.cat) { x.mine = 1; AI().learn(rec.type, AI().textOf(x), rec.cat); }   // put right by hand: the next one goes there by itself
          if (x.fromSms) { const memo = rec.note; delete rec.note; if (memo) rec.memo = memo; else delete x.memo; }   // SMS को मूल पाठ जोगाएर आफ्नो नोट छुट्टै
          Object.assign(x, rec, { updated: Date.now() }); } toast("बदलियो।"); }
      else {
        const trip = (S().trips || []).find(t => !t.end);
        list().push({ id: "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), created: Date.now(), at: rec.date === ymd() ? Date.now() : undefined, ...rec, ...(trip && rec.type === "expense" && rec.date >= ymd(trip.start) ? { tripId: trip.id } : {}) });
        toast((rec.type === "income" ? "आम्दानी " : rec.type === "transfer" ? "सारियो " : "खर्च ") + rs(amount) + (rec.type === "transfer" ? "" : " थपियो।"));
      }
      if (rec.type !== "transfer") setOpt("lastAcc", sh.acc);
      app().persist(); const wasExp = rec.type === "expense"; closeSheet(); render();
      if (wasExp) budgetAlert(rec);
      window.dispatchEvent(new CustomEvent("mero:expenses-changed"));
    };
  }
  // बजेटको ८०% / १००% पुग्दा एक पटक सूचना
  function budgetAlert(rec) {
    const b = budget(); if (!b.total && !Object.keys(b.cats || {}).length) return;
    const m = M().monthOf(rec.date), st = M().budgetStatus(withAcc(all()), m, b, ymd()); if (!st) return;
    const sent = (S().moneyAlerts ||= {}), say = (key, msg) => { if (sent[key]) return; sent[key] = 1; app().persist(); toast(msg); try { if ("Notification" in window && Notification.permission === "granted") navigator.serviceWorker?.ready.then(r => r.showNotification("Mero Diary · बजेट", { body: msg, tag: key })); } catch {} };
    const mk = m.start;
    if (st.total) { if (st.p >= 1) say(mk + ":t:100", "यो महिनाको बजेट सकियो (" + rs(st.spent) + " / " + rs(st.total) + ")।"); else if (st.p >= 0.8) say(mk + ":t:80", "बजेटको " + np(Math.round(st.p * 100)) + "% खर्च भयो। बाँकी " + rs(st.left) + "।"); }
    const c = st.cats.find(x => x.cat === rec.cat); if (c) { if (c.p >= 1) say(mk + ":" + c.cat + ":100", catName(c.cat) + "को सीमा नाघ्यो (" + rs(c.spent) + " / " + rs(c.limit) + ")।"); else if (c.p >= 0.8) say(mk + ":" + c.cat + ":80", catName(c.cat) + "को सीमाको " + np(Math.round(c.p * 100)) + "% पुग्यो।"); }
  }

  /* ---------- रिपोर्ट ---------- */
  function report(items, m) {
    const t = M().totals(items, m), today = ymd(), rec = M().recurring(items, today), fc = M().forecast(items, m, today < m.end ? today : m.end, rec), r = M().rule503020(items, m);
    const byCat = {}; t.xs.filter(x => x.type === "expense").forEach(x => byCat[x.cat] = (byCat[x.cat] || 0) + +x.amount);
    const ins = M().insights(ctx(items, m, today, rec, fc, M().budgetStatus(items, m, budget(), today))).map(i => i.t.replace(/<[^>]+>/g, ""));
    const rows = t.xs.slice().sort((a, b) => (a.date > b.date ? 1 : -1)).map(x => `<tr><td>${bs(x.date)}</td><td>${x.type === "income" ? "आम्दानी" : x.type === "transfer" ? "सारेको" : "खर्च"}</td><td>${esc(x.type === "transfer" ? accName(x.from) + " → " + accName(x.to) : catInfo(x.type, x.cat)[1])}</td><td>${esc([x.memo, x.note].filter(Boolean).join(" · "))}</td><td style="text-align:right">${rs(x.amount)}</td></tr>`).join("");
    const w = window.open("", "_blank"); if (!w) { toast("पपअप रोकियो — ब्राउजरमा पपअप अनुमति दिनुहोस्।"); return; }
    w.document.write(`<!doctype html><html lang="ne"><meta charset="utf-8"><title>आय-व्यय रिपोर्ट · ${esc(m.name)} ${np(m.year)}</title><style>body{font-family:system-ui,"Noto Sans Devanagari",sans-serif;margin:24px;color:#111}h1{color:#C40014;margin:0}h2{font-size:15px;margin:18px 0 6px;color:#C40014}table{width:100%;border-collapse:collapse;font-size:12px}td,th{border-bottom:1px solid #ddd;padding:5px;text-align:left}.k{display:flex;gap:12px}.k div{border:1px solid #ddd;border-radius:10px;padding:8px 12px;flex:1}.k b{display:block;font-size:18px}li{margin:3px 0}@media print{button{display:none}}</style>
      <h1>आय-व्यय रिपोर्ट</h1><p>${esc(m.name)} ${np(m.year)} · ${bs(m.start)} – ${bs(m.end)}</p>
      <div class="k"><div>आम्दानी<b>${rs(t.inc)}</b></div><div>खर्च<b>${rs(t.exp)}</b></div><div>बचत<b>${rs(t.inc - t.exp)}</b></div><div>बचत दर<b>${t.inc ? np(Math.round((t.inc - t.exp) / t.inc * 100)) + "%" : "—"}</b></div></div>
      <h2>मुख्य कुरा</h2><ul>${ins.map(i => `<li>${esc(i)}</li>`).join("") || "<li>—</li>"}<li>आवश्यकता ${np(Math.round(r.pN * 100))}% · इच्छा ${np(Math.round(r.pW * 100))}% · बचत ${np(Math.round(r.pS * 100))}%</li></ul>
      <h2>वर्गअनुसार खर्च</h2><table>${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(catName(k))}</td><td style="text-align:right">${rs(v)}</td><td style="text-align:right">${np(Math.round(v / (t.exp || 1) * 100))}%</td></tr>`).join("")}</table>
      <h2>सबै कारोबार</h2><table><tr><th>मिति</th><th>प्रकार</th><th>वर्ग</th><th>विवरण</th><th style="text-align:right">रकम</th></tr>${rows}</table>
      <p><button onclick="print()">छाप्नुहोस् / PDF</button></p></html>`);
    w.document.close();
  }

  /* ---------- मुख्य render ---------- */
  function render() {
    const page = $("#page-expenses"); if (!page || !app() || !M()) return;
    if (syncDiary()) app().persist();
    const items = withAcc(all()), today = ymd(), m = mon();
    const cur = today >= m.start && today <= m.end;
    const TABS = [["home", "सारांश"], ["cal", "पात्रो"], ["ana", "विश्लेषण"], ["acc", "खाता"], ["loan", "ऋण"], ["sms", "SMS"]];
    const body = tab === "home" ? homeHTML(items, m, today) : tab === "cal" ? calHTML(items, m, today) : tab === "ana" ? anaHTML(items, m, today) : tab === "acc" ? accHTML(items) : tab === "loan" ? financeHTML() : (window.MeroSms ? window.MeroSms.html() : `<p class="mn-empty">SMS सुविधा लोड भएन।</p>`);
    const sy = page.querySelector(".mn-tabs")?.scrollLeft || 0;
    page.innerHTML = `
      <div class="mn-top"><div><p class="eyebrow">हिसाब किताब</p><h1>आय-व्यय</h1></div>
        ${["home", "cal", "ana"].includes(tab) ? `<div class="mn-mon"><button type="button" data-mn-mon="-1" aria-label="अघिल्लो महिना">‹</button><b>${esc(m.name)} ${np(m.year)}</b><button type="button" data-mn-mon="1" aria-label="अर्को महिना" ${cur ? "disabled" : ""}>›</button></div>` : ""}</div>
      <nav class="mn-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" aria-selected="${tab === k}" data-mn-tab="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("")}</nav>
      ${tab === "cal" ? `<div class="mn-sub"><button type="button" data-mn-lm="cal" class="${listMode === "cal" ? "on" : ""}">पात्रो</button><button type="button" data-mn-lm="list" class="${listMode === "list" ? "on" : ""}">सूची</button></div>` : ""}
      <div class="mn-body ex-wrap">${tab === "home" || tab === "cal" ? twinHTML() : ""}${body}</div>
      ${["home", "cal", "ana"].includes(tab) ? `<div class="mn-dock"><button type="button" class="d-exp" data-mn-add="expense">− खर्च</button><button type="button" class="d-tr" data-mn-add="transfer" aria-label="खाताबीच सार्नुहोस्">⇄</button><button type="button" class="d-inc" data-mn-add="income">+ आम्दानी</button></div>` : ""}`;
    const tb = page.querySelector(".mn-tabs"); if (tb) tb.scrollLeft = sy;
    bindAll(page, items, m);
  }
  function bindAll(page, items, m) {
    page.querySelectorAll("[data-tw]").forEach(b => b.onclick = () => { const p = twins()[0]; if (!p) return render(); if (b.dataset.tw === "1") { join(p[0], p[1]); toast("एउटै बनाइयो।"); } else { (S().moneyApart ||= []).push(p.map(x => x.id).sort().join("~")); app().persist(); render(); } });
    page.querySelectorAll("[data-mn-tab]").forEach(b => b.onclick = () => { tab = b.dataset.mnTab; render(); page.scrollIntoView({ block: "start" }); });
    page.querySelectorAll("[data-mn-mon]").forEach(b => b.onclick = () => { const k = +b.dataset.mnMon, cm = mon(); anchor = k < 0 ? M().addDays(cm.start, -1) : M().addDays(cm.end, 1); if (anchor > ymd()) anchor = null; calDay = null; render(); });
    page.querySelectorAll("[data-mn-go]").forEach(b => b.onclick = () => { const [t, s] = b.dataset.mnGo.split(":"); tab = t; if (t === "cal" && s) listMode = s; if (s === "budget") anaOpen.budget = true; render(); if (s === "budget") $("#mnBudT")?.focus(); });
    page.querySelectorAll("[data-mn-add]").forEach(b => b.onclick = () => openSheet(b.dataset.mnAdd, { date: b.dataset.mnDate }));
    page.querySelectorAll("[data-mn-edit]").forEach(r => r.onclick = () => openSheet("expense", { edit: r.dataset.mnEdit }));
    page.querySelectorAll("[data-mn-lm]").forEach(b => b.onclick = () => { listMode = b.dataset.mnLm; render(); });
    page.querySelectorAll("[data-mn-day]").forEach(b => b.onclick = () => { calDay = b.dataset.mnDay; render(); });
    page.querySelectorAll("[data-mn-flt]").forEach(b => b.onclick = () => { flt = b.dataset.mnFlt; render(); });
    const qi = $("#mnQ", page); if (qi) { qi.oninput = () => { q = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { const pos = qi.selectionStart; render(); const n = $("#mnQ"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250); }; }
    page.querySelectorAll("[data-mn-toggle]").forEach(b => b.onclick = () => { const id = b.dataset.mnToggle; anaOpen[id] = anaOpen[id] === false; render(); });
    $("#exDiary", page)?.addEventListener("change", e => { setOpt("diary", e.target.checked); if (syncDiary()) app().persist(); render(); });
    $("#exCsv", page)?.addEventListener("click", csv);
    $("#mnReport", page)?.addEventListener("click", () => report(items, m));
    const bf = $("#mnBud", page); if (bf) bf.onsubmit = e => { e.preventDefault(); const b = budget(); b.total = Math.max(0, +$("#mnBudT").value || 0); b.cats = {}; bf.querySelectorAll("[data-mn-bcat]").forEach(i => { if (+i.value > 0) b.cats[i.dataset.mnBcat] = +i.value; }); app().persist(); toast("बजेट सुरक्षित भयो।"); render(); };
    page.querySelectorAll("[data-mn-rem]").forEach(b => b.onclick = () => {
      const rec = M().recurring(items, ymd())[+b.dataset.mnRem]; if (rec) remind(rec);
    });
    page.querySelectorAll("[data-mn-saveacc]").forEach(b => b.onclick = () => {
      const id = b.dataset.mnSaveacc, a = accounts().find(x => x.id === id); if (!a) return;
      const v = page.querySelector(`[data-mn-open="${id}"]`).value, d = page.querySelector(`[data-mn-opend="${id}"]`).value || ymd();
      if (v === "") { delete a.opening; delete a.openingDate; delete a.openingSet; } else { a.opening = +v; a.openingDate = d; a.openingSet = true; }
      app().persist(); toast("सुरक्षित भयो।"); render();
    });
    page.querySelectorAll("[data-mn-delacc]").forEach(b => b.onclick = async () => { if (!await MeroAsk.yes("यो खाता हटाउने? (कारोबार हराउँदैनन्)")) return; S().moneyAccounts = accounts().filter(a => a.id !== b.dataset.mnDelacc); app().persist(); render(); });
    const na = $("#mnNewAcc", page); if (na) na.onsubmit = e => { e.preventDefault(); const n = $("#mnAccName").value.trim(); if (!n) return toast("खाताको नाम लेख्नुहोस्।"); accounts().push({ id: "a" + Date.now().toString(36), name: n, kind: $("#mnAccKind").value }); app().persist(); render(); };
    $("#maOpen", page)?.addEventListener("click", () => AI().openAsk()); $("#maFinds", page)?.addEventListener("click", () => AI().openFind()); $("#maLearned", page)?.addEventListener("click", () => AI().teach(null));
    $("#maAll", page)?.addEventListener("click", () => { allFresh = true; render(); }); $("#maKeep", page)?.addEventListener("click", () => window.MeroSms.add(freshList().filter(t => window.MeroSms.guess(t).cat).map(t => t.id)));
    page.querySelectorAll("[data-fresh]").forEach(b => b.onclick = () => window.MeroSms.teach(b.dataset.fresh));
    page.querySelectorAll(".ma-found .ma-f button").forEach(b => b.onclick = () => AI().act(b, finds, render));
    if (tab === "loan") bindFinance(page);
    if (tab === "sms") window.MeroSms?.bind(page);
  }
  function csv() {
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const an = id => (accounts().find(a => a.id === id) || {}).name || id;
    const rows = all().sort((a, b) => (a.date > b.date ? 1 : -1)).map(x => x.type === "transfer"
      ? [x.date, "सारेको", an(x.from) + " → " + an(x.to), x.note, "", x.amount, ""].map(q).join(",")
      : [x.date, x.type === "income" ? "आम्दानी" : "खर्च", catInfo(x.type, x.cat)[1], [x.memo, x.note].filter(Boolean).join(" · "), accName(accOf(x)), x.amount, x.fromDiary ? "डायरी" : x.fromSms ? "SMS" : ""].map(q).join(","));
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
  // the festivals of the year are ready: only their own part of the page is put in
  window.addEventListener("mero:fest", () => { const p = $("#page-expenses"); if (tab === "ana" && !sh && p?.classList.contains("active") && !p.contains(document.activeElement?.closest?.("input"))) { const y = scrollY; render(); scrollTo(0, y); } });
  document.addEventListener("mero:lang", () => { if ($("#page-expenses")?.classList.contains("active")) render(); });
  const EN_CAT = { food: "Food", market: "Shopping", fuel: "Fuel", travel: "Transport", vehicle: "Vehicle repair", rent: "Rent", home: "Household", util: "Electricity / water", net: "Mobile / internet", bill: "Other bills", insurance: "Insurance", tax: "Tax", interest: "Interest / EMI", health: "Health", edu: "Education", clothes: "Clothes / shoes", personal: "Personal care", social: "Social", fun: "Fun", work: "Work things", gift: "Gifts", salary: "Salary", business: "Business", commission: "Commission", bonus: "Bonus", side: "Side work", other: "Other" };
  window.MeroExpenses = { twins, join, elsewhere: () => S().settings?.moneyElse !== false, catName: (type, k) => AI().T(catInfo(type, k)[1], EN_CAT[catInfo(type, k)[0]]), cats: (type, plain) => (plain ? (type === "income" ? INC : CATS) : [...freqCats(type), ["other", "अन्य"]]), items: () => withAcc(all()), txRow, facts, remind, CATS, INC, PAY, render, openSheet, accounts, monthTotal: () => sum(list().filter(x => x.date.slice(0, 7) === ymd().slice(0, 7))) };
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
