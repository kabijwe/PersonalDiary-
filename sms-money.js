/* Mero Diary · SMS बाट आम्दानी/खर्च
   server.py reads the phone's inbox with Termux:API (`termux-sms-list`) and sends back only parsed money
   messages from the senders chosen here (bank / eSewa / Khalti …). OTP and other SMS are never read out.
   Every found transaction is checked by the user first (add / flip type / ignore), unless auto-add is on. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = () => window.MeroApp, S = () => app().state, EX = () => window.MeroExpenses;
  const toast = m => app()?.toast?.(m);
  const np = v => String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const rs = v => "रु " + np((+v).toLocaleString("en-IN", { maximumFractionDigits: 2 }));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const opt = (k, d) => { try { return JSON.parse(localStorage.getItem("mero.sms." + k) ?? JSON.stringify(d)); } catch { return d; } };
  const setOpt = (k, v) => localStorage.setItem("mero.sms." + k, JSON.stringify(v));
  const token = () => localStorage.getItem("mero.server.token") || "";
  const seen = () => (S().smsSeen ||= []);
  const CHECK_MS = 15 * 60 * 1000;

  let locked = false;   // the server did not take this browser for the owner of the phone
  // the same server as seen from its own phone (HTTPS runs 363 above the plain port)
  const homeUrl = () => "http://127.0.0.1:" + (location.protocol === "https:" ? (+location.port || 443) - 363 : +location.port || 80) + "/";
  const doors = () => !locked ? "" : `<div class="sm-acts"><button type="button" class="btn primary sm" id="smLogin">मेरो खाताले लगइन</button>${/^(127\.0\.0\.1|localhost)$/.test(location.hostname) || (location.protocol === "https:" && +location.port !== 8443) ? "" : `<a class="btn secondary sm" href="${homeUrl()}" target="_blank" rel="noopener">सर्भर चलेकै फोन हो: यहाँ खोल्नुहोस्</a>`}</div>`;
  let senders = null, pending = opt("pending", []), busy = false, msg = "", showPick = false, lastCheck = opt("last", 0);
  let allTx = opt("all", []), unread = opt("unread", []), ovPeriod = "month", showUnread = false;
  const DAYS = [[30, "१ महिना"], [90, "३ महिना"], [180, "६ महिना"], [365, "१ वर्ष"], [0, "सबै"]];
  const flips = () => opt("flip", {}), ignored = () => opt("ignored", []);
  const txType = t => flips()[t.id] || t.type;

  // the Android app reads this phone's own inbox, after the user allowed it here; no server takes part
  const nat = () => window.MeroNative?.sms, mine = () => !!nat()?.built, open = () => mine() && nat().allowed && opt("on", false);
  let refused = "", wantAll = false;
  async function api(path, body) {
    if (mine()) { const N = window.MeroNative; if (!open()) throw new Error("SMS हेर्ने अनुमति छैन।"); return body ? N.call("sms.scan", body) : N.call("sms.senders", { days: +new URL(path, location.href).searchParams.get("days") }); }
    const h = { "Content-Type": "application/json" }; if (token()) h.Authorization = "Bearer " + token();
    const r = await fetch(path, body ? { method: "POST", headers: h, body: JSON.stringify(body) } : { headers: h });
    const j = await r.json().catch(() => ({}));
    locked = r.status === 403 && /मालिक/.test(j.error || "");
    if (!r.ok) throw new Error(j.error || "सर्भर उत्तर दिएन (" + r.status + ")");
    return j;
  }
  let have = null;   // what is already written down, made once for a long run
  const written = () => { const s = new Set(seen()); (S().expenses || []).forEach(x => { if (x.fromSms) { s.add(String(x.id).slice(2)); if (x.smsTwin) s.add(x.smsTwin); } }); return s; };
  const known = id => (have || written()).has(id);
  // money moved from a bank to one's own wallet comes as two messages: one out, one in, the same amount within ten minutes
  function pairs(tx) {
    const at = t => Date.parse(String(t.received).replace(" ", "T") + "+05:45"), l = tx.filter(t => /\d:\d\d/.test(t.received || "") && !t.ask).map(t => [at(t), t]).sort((a, b) => a[0] - b[0]), m = new Map();
    l.forEach(([a, t], i) => { if (m.has(t.id)) return; for (let j = i + 1; j < l.length && l[j][0] - a <= 6e5; j++) { const o = l[j][1]; if (m.has(o.id) || o.sender === t.sender || o.amount !== t.amount || txType(o) === txType(t) || (/khalti/i.test(o.pay) === /khalti/i.test(t.pay))) continue; m.set(t.id, o); m.set(o.id, t); break; } }); return m;
  }
  function addPair(a, b) {
    const [out, inn] = txType(a) === "expense" ? [a, b] : [b, a], L = (S().expenses ||= []), old = L.filter(x => x.id === "s-" + out.id || x.id === "s-" + inn.id); if (old.length > 1 || old.some(x => x.type === "transfer" || x.memo || x.mine)) return false;
    const move = { type: "transfer", from: "sms-" + out.sender, to: "sms-" + inn.sender, smsTo: inn.sender, smsSender: out.sender, note: "SMS · " + out.sender + " → " + inn.sender, smsTwin: (old[0]?.id === "s-" + inn.id ? out : inn).id, updated: Date.now() };
    if (old[0]) { Object.assign(old[0], move); delete old[0].acc; delete old[0].cat; } else L.push({ id: "s-" + out.id, amount: +out.amount, date: dateOf(out), at: Date.parse(String(out.received).replace(" ", "T") + "+05:45") || undefined, fromSms: true, created: Date.now(), ...move });
    [a, b].forEach(t => { seen().push(t.id); have?.add(t.id); }); return true;
  }
  // everything that is sure is written down; the doubtful ones wait for a look
  function write(items) {
    have = written(); let n = 0; const wait = [], P = pairs(allTx);
    try { items.forEach(t => { const o = P.get(t.id); if (known(t.id)) return; if (o && addPair(t, o)) { n++; return; } if (t.ask) { wait.push(t); return; } if (addOne(t)) n++; }); } finally { have = null; }
    if (n) app().persist(); return { n, wait };
  }
  const dateOf = t => { const m = String(t.received || "").match(/(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date()); };
  const timeOf = t => { const m = String(t.received || "").match(/(\d{2}):(\d{2})/); return m ? np(m[1] + ":" + m[2]) : ""; };
  const catName = (type, k) => { const c = (type === "income" ? [["salary", "तलब"], ["interest", "ब्याज आम्दानी"], ["commission", "कमिसन"], ["bonus", "बोनस"]] : (EX()?.CATS || [])).find(c => c[0] === k); return c ? c[1] : "अन्य"; };

  const AI = () => window.MeroMoneyAI, guess = t => AI()?.guess(t) || { cat: t.cat };
  function addOne(t, memo) {
    if (known(t.id)) return false; const g = guess(t); if (g.why === "learn") AI().agree(t.type, t.note);
    const rec = { id: "s-" + t.id, type: t.type, amount: +t.amount, cat: g.cat || "other", ...(t.picked ? { mine: 1 } : {}), ...(memo ? { memo } : {}), note: ("SMS · " + t.sender + (t.note ? " · " + t.note : "")).slice(0, 80), date: dateOf(t), pay: t.pay || "बैंक", fromSms: true, smsSender: t.sender, acc: "sms-" + t.sender, at: Date.parse(String(t.received).replace(" ", "T") + "+05:45") || undefined, created: Date.now(), updated: Date.now() };
    (S().expenses ||= []).push(rec); seen().push(t.id); have?.add(t.id); return true;
  }
  function savePending() { setOpt("pending", pending.slice(0, 2000)); }
  function done(ids) { pending = pending.filter(t => !ids.includes(t.id)); savePending(); if (seen().length > 20000) S().smsSeen = seen().slice(-16000); app().persist(); EX()?.render?.(); }

  async function check(silent, whole) {
    if (mine() && !open()) return;
    const want = opt("senders", []);
    if (!want.length) { showPick = true; if (!silent) await loadSenders(); return; }
    if (busy) return; busy = true; msg = "SMS जाँच्दै…"; if (!silent) EX()?.render?.();
    try {
      const { items, unread: un = [], total = 0 } = await api("/api/sms/scan", { senders: want, days: silent ? Math.min(opt("days", 90) || 30, 30) : opt("days", 90) });
      const map = new Map(allTx.map(t => [t.id, t])); items.forEach(t => map.set(t.id, t));
      allTx = [...map.values()].sort((a, b) => (b.received > a.received ? 1 : -1)).slice(0, 5000); setOpt("all", allTx);
      unread = un; setOpt("unread", unread);
      const W0 = written(), P0 = new Set(pending.map(p => p.id)), fresh = items.filter(t => !W0.has(t.id) && !P0.has(t.id)); let put = 0;
      if (opt("autoAdd", false)) { const r = write(fresh.concat(pending.filter(t => !t.ask && whole))); put = r.n; const w = written(); pending = pending.filter(t => !w.has(t.id)).concat(r.wait).sort((a, b) => (b.received > a.received ? 1 : -1)); if (put) toast(np(put) + " वटा SMS कारोबार थपियो।"); }
      else pending = pending.concat(fresh).sort((a, b) => (b.received > a.received ? 1 : -1));
      savePending(); lastCheck = Date.now(); setOpt("last", lastCheck);
      msg = np(total) + " SMS पढियो · " + np(items.length) + " कारोबार" + (put ? " · " + np(put) + " लेखियो" : "") + (opt("autoAdd", false) && pending.length ? " · " + np(pending.length) + " जाँच्न बाँकी" : fresh.length && !put ? " · " + np(fresh.length) + " नयाँ" : put ? "" : " · नयाँ छैन") + (un.length ? " · " + np(un.length) + " पढ्न नसकिएका" : "") + "।";
    } catch (e) { msg = e.message; }
    busy = false; EX()?.render?.();
  }
  // one touch: banks and wallets are found by themselves (people write from a number, shops and phone companies only repeat what the bank said), the whole inbox is read and written down
  const SHOP = /ntc|ncell|telecom|smart|daraz|worldlink|vianet|classic|subisu|dish|pathao|indrive|foodmandu|\bnea\b|sarkar|gov/i, person = s => /^\+?[\d\s-]{5,}$/.test(s);
  async function everything() {
    setOpt("days", 0); await loadSenders(); if (!senders) return; const l = senders.filter(s => s.money > 0 && !person(s.sender) && !SHOP.test(s.sender)).map(s => s.sender);
    if (!l.length) { showPick = true; msg = "बैंक वा वालेटको SMS भेटिएन। तलबाट आफैँ छान्न सकिन्छ।"; EX()?.render?.(); return; }
    setOpt("senders", l); setOpt("autoAdd", true); setOpt("auto", true); showPick = false; ovPeriod = "all"; await _check(false, true); schedule();
  }
  async function loadSenders() {
    busy = true; msg = "पठाउनेहरू खोज्दै…"; EX()?.render?.();
    try { senders = (await api("/api/sms/senders?days=" + opt("days", 90))).senders; msg = ""; } catch (e) { msg = e.message; }
    busy = false; EX()?.render?.();
  }

  /* ---------- SMS अनुसार आय-व्यय सारांश ---------- */
  const BSM = new Map(), ymOf = d => { if (!BSM.has(d)) { let k = d.slice(0, 7); try { const r = window.MeroPatro.adToBs(Date.parse(d + "T00:00:00Z")), y = r.year ?? r.y, m = r.month ?? r.m; if (y && m) k = y + "-" + String(m).padStart(2, "0"); } catch {} BSM.set(d, k); } return BSM.get(d); };   // Bikram month of a day
  const ymNow = () => ymOf(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date()));
  const ymAdd = (ym, k) => { const [y, m] = ym.split("-").map(Number), d = new Date(Date.UTC(y, m - 1 + k, 1)); return d.toISOString().slice(0, 7); };
  const bsMonth = ym => { const M = window.MeroPatro?.MONTHS, x = M?.[+ym.slice(5) - 1]; return +ym.slice(0, 4) > 2060 && x ? (Array.isArray(x) ? x[0] : x.ne || x) : np(ym.slice(5)); };
  // every entry of the time, month by month; a month is drawn when it is opened
  let monthOpen = "";
  function detail(l) {
    const by = {}; l.forEach(t => (by[ymOf(dateOf(t))] ||= []).push(t)); const d1 = t => { try { const r = window.MeroPatro.adToBs(Date.parse(dateOf(t) + "T00:00:00Z")); return np(r.day) + " " + r.monthName; } catch { return np(dateOf(t)); } }, sum = (x, k) => x.filter(t => txType(t) === k).reduce((s, t) => s + +t.amount, 0);
    return Object.keys(by).sort().reverse().map(ym => { const x = by[ym], on = ym === monthOpen; return `<div class="sm-mon"><button type="button" data-sm-mon="${ym}" aria-expanded="${on}"><b>${esc(bsMonth(ym) + " " + np(ym.slice(0, 4)))}</b><span>खर्च ${rs(sum(x, "expense"))}<small>आम्दानी ${rs(sum(x, "income"))}, ${np(x.length)} कारोबार</small></span></button>${on ? x.map(t => `<div class="sm-one"><span>${esc(t.note || catName(txType(t), t.cat))}<small>${d1(t)} ${timeOf(t)} · ${esc(t.sender)}</small></span><b class="${txType(t) === "income" ? "ov-pos" : "ov-neg"}">${txType(t) === "income" ? "+" : "−"}${rs(t.amount)}</b></div>`).join("") : ""}</div>`; }).join("");
  }
  function overview() {
    const ig = new Set(ignored()), wait = new Set(pending.filter(t => t.ask).map(t => t.id)), mv0 = pairs(allTx), tx = allTx.filter(t => !ig.has(t.id) && !wait.has(t.id) && !mv0.has(t.id) && t.amount > 0);
    if (!tx.length) return "";
    const now = ymNow();
    const inP = t => { const ym = ymOf(dateOf(t)); return ovPeriod === "month" ? ym === now : ovPeriod === "last" ? ym === ymAdd(now, -1) : ovPeriod === "3m" ? ym >= ymAdd(now, -2) : true; };
    const cur = tx.filter(inP), inc = cur.filter(t => txType(t) === "income"), exp = cur.filter(t => txType(t) === "expense");
    const sumA = a => a.reduce((s, t) => s + (+t.amount || 0), 0), I = sumA(inc), E = sumA(exp), N = I - E;
    // महिनाअनुसार (पछिल्लो ६)
    const months = [...Array(6)].map((_, i) => ymAdd(now, i - 5));
    const mv = months.map(ym => { const xs = tx.filter(t => ymOf(dateOf(t)) === ym); return [ym, sumA(xs.filter(t => txType(t) === "income")), sumA(xs.filter(t => txType(t) === "expense"))]; });
    const mx = Math.max(1, ...mv.map(r => Math.max(r[1], r[2])));
    const bars = `<div class="ov-bars">${mv.map(([ym, a, b]) => `<div class="ov-bar"><div class="ov-bw"><i class="ov-in" style="height:${(a / mx * 100).toFixed(1)}%"></i><i class="ov-out" style="height:${(b / mx * 100).toFixed(1)}%"></i></div><small>${esc(bsMonth(ym))}</small></div>`).join("")}</div>
      <p class="ov-leg"><i class="ov-in"></i> आम्दानी <i class="ov-out"></i> खर्च</p>`;
    // खाताअनुसार (पठाउने) + पछिल्लो बाँकी रकम
    const acc = {}; cur.forEach(t => { const a = acc[t.sender] ||= { i: 0, e: 0, n: 0 }; a[txType(t) === "income" ? "i" : "e"] += +t.amount; a.n++; });
    const lastBal = snd => { const t = tx.find(x => x.sender === snd && x.balance != null); return t ? t.balance : null; };
    const accRows = Object.entries(acc).sort((a, b) => (b[1].i + b[1].e) - (a[1].i + a[1].e)).map(([k, a]) => { const bl = lastBal(k);
      return `<div class="ov-acc"><b>${esc(k)}</b><span class="ov-pos">+${rs(a.i)}</span><span class="ov-neg">−${rs(a.e)}</span><small>${np(a.n)} कारोबार${bl != null ? " · पछिल्लो बाँकी " + rs(bl) : ""}</small></div>`; }).join("");
    const byCat = {}; exp.forEach(t => { const k = catName("expense", t.cat); byCat[k] = (byCat[k] || 0) + (+t.amount); });
    const catRows = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `<div class="ov-cat"><span>${esc(k)}</span><i><s style="width:${(v / (E || 1) * 100).toFixed(1)}%"></s></i><b>${rs(v)}</b></div>`).join("");
    const big = exp.slice().sort((a, b) => b.amount - a.amount)[0], bigI = inc.slice().sort((a, b) => b.amount - a.amount)[0];
    const days = cur.length ? new Set(cur.map(dateOf)).size : 0;
    return `<div class="ex-card sm-ov">
      <h3 class="ex-h">SMS अनुसार आय-व्यय</h3>
      <div class="ov-tabs">${[["month", "यो महिना"], ["last", "गत महिना"], ["3m", "३ महिना"], ["all", "सबै"]].map(([k, l]) => `<button type="button" data-ov="${k}" class="${k === ovPeriod ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="ov-tot"><div><small>आम्दानी</small><b class="ov-pos">${rs(I)}</b><em>${np(inc.length)} पटक</em></div><div><small>खर्च</small><b class="ov-neg">${rs(E)}</b><em>${np(exp.length)} पटक</em></div><div><small>बचत</small><b class="${N < 0 ? "ov-neg" : "ov-pos"}">${N < 0 ? "−" : ""}${rs(Math.abs(N))}</b><em>${I ? np(Math.round(N / I * 100)) + "% बचत" : "—"}</em></div></div>
      ${days ? `<p class="ov-line">${np(days)} दिनमा ${np(cur.length)} कारोबार · दैनिक औसत खर्च ${rs(E / days)}${big ? " · सबैभन्दा ठुलो खर्च " + rs(big.amount) + (big.note ? " (" + esc(big.note) + ")" : "") : ""}${bigI ? " · सबैभन्दा ठुलो आम्दानी " + rs(bigI.amount) + (bigI.note ? " (" + esc(bigI.note) + ")" : "") : ""}</p>` : `<p class="ov-line">यो अवधिमा SMS कारोबार छैन।</p>`}
      <h4 class="ov-h">पछिल्ला ६ महिना</h4>${bars}
      ${accRows ? `<h4 class="ov-h">खाता / वालेटअनुसार</h4>${accRows}` : ""}
      ${catRows ? `<h4 class="ov-h">खर्च कहाँ गयो</h4>${catRows}` : ""}
      ${cur.length ? `<h4 class="ov-h">सबै विवरण</h4>${detail(cur)}` : ""}
      <p class="sm-note">SMS मा आएका सबै कारोबारबाट (थपे पनि नथपे पनि; “बेवास्ता” गरेका बाहेक)। SMS नआउने नगद कारोबार यसमा पर्दैनन्।</p>
    </div>`;
  }
  // no permission here (the usual app, the page on GitHub): the person hands the message over
  const handed = () => !mine() && (!!window.MeroNative || /\.github\.io$/.test(location.hostname));
  function html() { return mine() && !open() ? ask() + give() + overview() : handed() ? give() + overview() : card() + give() + overview() + (open() ? rule() : ""); }
  let gave = "";
  function give() {
    return `<div class="ex-card sm-card" id="smGive"><h3 class="ex-h">बैंकको SMS बाट खर्च थप्नुहोस्</h3><p class="sm-note">SMS को अनुमति चाहिँदैन। तपाईंले दिएको SMS मात्र पढिन्छ, यही फोनमै।</p>
      ${window.MeroNative ? `<p class="sm-how"><b>सजिलो तरिका:</b> Messages मा बैंकको SMS थिचिराख्नुहोस् → <b>Share</b> → <b>Mero Diary</b>।</p>` : ""}
      <label class="sm-lab" for="smText">वा copy गरेर यहाँ टाँस्नुहोस्</label><textarea id="smText" rows="4" placeholder="एक वा धेरै SMS। बीचमा एक लाइन खाली छोड्नुहोस्।"></textarea>
      <button type="button" class="btn primary" id="smRead">कारोबार खोज्नुहोस्</button>
      ${gave ? `<p class="sm-msg" role="status">${esc(gave)}</p>` : ""}
      ${handed() ? found() : ""}
      <details class="sm-old"><summary>पुराना सबै SMS एकैचोटि ल्याउनुहोस्</summary><p class="sm-note">Play Store को “SMS Backup &amp; Restore” एपले बनाएको <b>.xml</b> file यहाँ छान्नुहोस्। नामबाट आएका बैंक र वालेटका SMS मात्र पढिन्छ, OTP र साथीका SMS छोडिन्छ। File कतै पठाइँदैन।</p><button type="button" class="btn secondary" id="smFile">File छान्नुहोस्</button><input type="file" id="smXml" accept=".xml,text/xml,application/xml" hidden></details></div>`;
  }
  async function take(r) {
    const fresh = r.items.filter((t, i) => !known(t.id) && !pending.some(p => p.id === t.id) && r.items.findIndex(x => x.id === t.id) === i), map = new Map(allTx.map(t => [t.id, t])); r.items.forEach(t => map.set(t.id, t));
    allTx = [...map.values()].sort((a, b) => (b.received > a.received ? 1 : -1)).slice(0, 5000); setOpt("all", allTx); pending = pending.concat(fresh).sort((a, b) => (b.received > a.received ? 1 : -1)); savePending();
    gave = fresh.length ? np(fresh.length) + " कारोबार भेटियो। जाँचेर थप्नुहोस्।" + (r.miss.length ? " " + np(r.miss.length) + " SMS बुझिएन, त्यो आफैँ लेख्नुहोस्।" : "") : r.items.length ? "यी कारोबार पहिल्यै आएका छन्।" : r.codes ? "यो OTP वा कोडको SMS हो, त्यसैले पढिएन।" : r.miss.length ? "रकम देखियो तर खर्च हो कि आम्दानी छुटिएन। आफैँ लेख्नुहोस्।" : "यसमा कारोबार भेटिएन।";
    EX()?.render?.(); return fresh.length;
  }
  const readText = t => window.MeroSmsRead.words(t).then(take);
  function bindGive(page) {
    const t = $("#smText", page); if (!t) return; const b = $("#smRead", page);
    b.onclick = async () => { if (!t.value.trim()) return t.focus(); b.disabled = true; try { await readText(t.value); } catch { toast("यो browser मा पढ्न सकिएन।"); b.disabled = false; } };
    $("#smFile", page).onclick = () => $("#smXml", page).click();
    $("#smXml", page).onchange = async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 200e6) return toast("File धेरै ठुलो छ।"); $("#smFile", page).disabled = true; $("#smFile", page).textContent = "पढ्दै…"; try { const s = await f.text(); if (!/<smses|<sms\s/.test(s)) { gave = "यो SMS ब्याकअपको file होइन।"; EX()?.render?.(); return; } await take(await window.MeroSmsRead.file(s)); } catch { gave = "File पढ्न सकिएन।"; EX()?.render?.(); } };
  }
  // a message shared to the diary from the phone's own Messages
  async function shared() {
    if (!window.MeroNative) return; let t; try { t = await window.MeroNative.call("text.take"); } catch { return; } if (!t || typeof t !== "string") return;
    const w = setInterval(async () => { if (!EX() || !app()?.state || !window.MeroAuth?.account?.() || document.querySelector(".auth-wrap")) return; clearInterval(w); app().showPage("expenses"); document.querySelector('[data-mn-tab="sms"]')?.click(); try { await readText(t); } catch {} document.querySelector("#smGive")?.scrollIntoView({ block: "start" }); }, 300);
  }
  // first said what is read and what is not; the phone's own question comes only after "yes"
  function ask() {
    const li = (h, l) => `<h4 class="sm-ah">${h}</h4><ul class="sm-al">${l.map(x => `<li>${x}</li>`).join("")}</ul>`;
    return `<div class="ex-card sm-card" id="smAsk"><h3 class="sm-aq">बैंकका SMS बाट खर्च आफैँ लेख्ने?</h3><p class="sm-note">तपाईंले हुन्छ भनेपछि मात्र सुरु हुन्छ।</p>${li("एपले के गर्छ", ["बैंक र वालेटका सबै SMS आफैँ खोजेर खर्च र आम्दानी लेख्छ", "बैंकबाट आफ्नै वालेटमा सारेको पैसालाई खर्च गन्दैन", "नयाँ SMS एप खोल्दा आफैँ थप्छ", "पक्का नभएको कारोबार तपाईंलाई सोध्छ"])}${li("एपले के गर्दैन", ["OTP, कोड र व्यक्तिगत सन्देश देखाउँदैन, राख्दैन", "SMS फोनबाट बाहिर पठाउँदैन"])}
      <p class="sm-note">Android को अनुमति सबै SMS का लागि हुन्छ। छान्ने काम एपले यही फोनभित्र गर्छ।</p>${refused ? `<p class="sm-msg" role="alert">${refused}</p>` : ""}
      <button type="button" class="btn primary" id="smYes">अनुमति दिनुहोस् र सबै खर्च लेख्नुहोस्</button><button type="button" class="btn secondary" id="smOne">कुन बैंक हेर्ने, आफैँ छान्छु</button>${refused ? '<button type="button" class="btn secondary" id="smSet">फोनको सेटिङ खोल्नुहोस्</button>' : ""}<button type="button" class="btn secondary" id="smNo">अहिले होइन, आफैँ लेख्छु</button></div>`;
  }
  function rule() { return `<div class="ex-card sm-card" id="smRule"><h3 class="ex-h">SMS अनुमति</h3><p class="sm-note">यी सेटिङ यही फोनका लागि मात्र हुन्।</p><button type="button" class="btn secondary" id="smWipe">SMS बाट आएको सबै मेटाउनुहोस्</button><button type="button" class="btn secondary" id="smStop">अनुमति फिर्ता लिनुहोस्</button></div>`; }
  async function allow(all) {
    const s = await window.MeroNative.call("sms.allow"); window.MeroNative.sms = s;
    if (s.allowed) { refused = ""; setOpt("on", true); if (all) return everything(); showPick = true; schedule(); return loadSenders(); }
    refused = s.blocked ? "फोनले अनुमति रोकेको छ। सेटिङमा ⋮ → Allow restricted settings (देखिए मात्र), अनि Permissions → SMS → Allow गर्नुहोस्।" : "अनुमति दिइएन। खर्च आफैँ लेख्न सधैँ मिल्छ।"; EX()?.render?.();
  }
  const forget = () => { ["senders", "pending", "all", "unread", "last", "flip", "ignored"].forEach(k => localStorage.removeItem("mero.sms." + k)); pending = []; allTx = []; unread = []; senders = null; lastCheck = 0; msg = ""; };
  function bindOwn(page) {
    const on = (id, f) => $("#" + id, page)?.addEventListener("click", f);
    on("smYes", () => allow(wantAll = true)); on("smOne", () => allow(wantAll = false)); on("smSet", () => window.MeroNative.call("settings")); on("smNo", () => { toast("ठिक छ। जहिले पनि यहीँबाट सुरु गर्न मिल्छ।"); app().showPage("home"); });
    on("smWipe", async () => { const n = (S().expenses || []).filter(x => x.fromSms).length; if (!await MeroAsk.yes("SMS बाट आएका " + np(n) + " कारोबार र पढिएको सूची मेटाउने? आफैँले लेखेको खर्च रहन्छ।")) return; S().expenses = (S().expenses || []).filter(x => !x.fromSms); S().smsSeen = []; forget(); app().persist(); toast("SMS बाट आएको सबै मेटियो।"); EX()?.render?.(); });
    on("smStop", () => { setOpt("on", false); setOpt("auto", false); schedule(); EX()?.render?.(); toast("एपले अब SMS हेर्दैन। फोनबाट पनि हटाउन Permissions → SMS → Don't allow।"); window.MeroNative.call("settings"); });
  }
  // the permission can be taken away in the phone's settings at any time
  document.addEventListener("visibilitychange", async () => { if (document.hidden || !mine()) return; const was = nat().allowed; window.MeroNative.sms = await window.MeroNative.call("sms.state"); if (was !== nat().allowed) { if (nat().allowed && refused) return allow(wantAll); EX()?.render?.(); } });
  function found() {
    const rows = pending.map(t => `<div class="sm-tx" data-sm="${esc(t.id)}"><div class="sm-top"><b class="${t.type === "income" ? "sm-inc" : "sm-exp"}">${t.type === "income" ? "+" : "−"} ${rs(t.amount)}</b><small>${esc(window.MeroPatro?.adToBs ? (() => { try { const r = window.MeroPatro.adToBs(Date.parse(dateOf(t) + "T00:00:00Z")); return np(r.day) + " " + r.monthName; } catch { return np(dateOf(t)); } })() : np(dateOf(t)))} ${timeOf(t)}</small></div>
        ${t.ask ? `<p class="sm-ask">पक्का छैन: सूचना, अफर वा असफल कारोबार पनि हुन सक्छ।</p>` : ""}<small class="sm-meta">${esc(t.sender)} · ${t.type === "income" ? "आम्दानी" : "खर्च"} · ${esc(EX()?.catName?.(t.type, guess(t).cat || "other") || catName(t.type, t.cat))}${t.note ? " · " + esc(t.note) : ""}${t.balance != null ? " · बाँकी " + rs(t.balance) : ""}</small>
        <div class="sm-acts"><button type="button" class="btn primary sm" data-sm-add>${t.type === "income" ? "आम्दानीमा थप्नुहोस्" : "खर्चमा थप्नुहोस्"}</button><button type="button" class="btn secondary sm" data-sm-cat>वर्ग बदल्नुहोस्</button><button type="button" class="btn secondary sm" data-sm-flip>${t.type === "income" ? "खर्च हो" : "आम्दानी हो"}</button><button type="button" class="btn secondary sm" data-sm-skip>बेवास्ता</button></div></div>`).join("");
    return pending.length ? `<div class="sm-listhead"><span>भेटिएका कारोबार · जाँचेर थप्नुहोस् (${np(pending.length)})</span>${pending.length > 1 ? `<button type="button" class="sm-link" id="smAll">सबै थप्नुहोस्</button>` : ""}</div>${rows}` : "";
  }
  function card() {
    const want = opt("senders", []);
    const pick = showPick || !want.length;
    const list = pick && senders ? `<div class="sm-pick">${senders.map(s => `<label class="sm-snd"><input type="checkbox" value="${esc(s.sender)}" ${want.includes(s.sender) ? "checked" : ""}><b>${esc(s.sender)}</b><small>${np(s.count)} SMS${s.money ? " · " + np(s.money) + " कारोबार" : ""}</small></label>`).join("") || "<p class=\"sm-msg\">SMS भेटिएन।</p>"}
        <button type="button" class="btn primary sm" id="smSave">छानेका पठाउनेका SMS हेर्नुहोस्</button></div>` : "";
    return `<div class="ex-card sm-card" id="smCard">
      <div class="ex-listhead"><h3 class="ex-h">SMS बाट आम्दानी / खर्च</h3><button type="button" class="btn secondary sm" id="smCheck"${busy ? " disabled" : ""}>${busy ? "जाँच्दै…" : "SMS जाँच्नुहोस्"}</button></div>
      ${mine() && !(opt("autoAdd", false) && opt("days", 90) === 0 && want.length) ? `<button type="button" class="btn primary" id="smEvery"${busy ? " disabled" : ""}>सबै SMS बाट खर्च आफैँ लेख्नुहोस्</button>` : ""}
      <p class="sm-note">छानेका पठाउनेका SMS मात्र पढिन्छ · OTP र अरू SMS पढिँदैन · पूरा SMS सुरक्षित हुँदैन</p>
      ${want.length && !pick ? `<p class="sm-who">हेर्ने: ${want.map(esc).join(", ")} <button type="button" class="sm-link" id="smPick">बदल्नुहोस्</button></p>` : ""}
      <div class="sm-days"><span>कति पुराना SMS</span>${DAYS.map(([d, l]) => `<button type="button" data-sm-days="${d}" class="${opt("days", 90) === d ? "on" : ""}">${l}</button>`).join("")}</div>
      ${list}
      ${msg ? `<p class="sm-msg">${esc(msg)}</p>` : ""}${doors()}
      ${unread.length ? `<button type="button" class="sm-link sm-unbtn" id="smUnread">${showUnread ? "▴" : "▾"} पढ्न नसकिएका रकमवाला SMS (${np(unread.length)})</button>${showUnread ? `<div class="sm-unread"><p class="sm-note">यी SMS मा रकम छ तर आम्दानी हो कि खर्च छुट्याउन सकिएन। गलत छुटेको भए यस्तै नमुना पठाउनुहोस्, पढ्ने नियम थपिन्छ।</p>${unread.map(u => `<div class="sm-un"><small>${esc(u.sender)} · ${esc(u.received)}</small><p>${esc(u.text)}</p></div>`).join("")}</div>` : ""}` : ""}
      ${found()}
      <label class="st-row st-toggle ex-diary"><span>नयाँ SMS आफैँ जाँच्ने (एप खुला हुँदा हरेक १५ मिनेट)</span><input type="checkbox" id="smAuto" ${opt("auto", false) ? "checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>
      <label class="st-row st-toggle ex-diary"><span>जाँच नगरी आफैँ थप्ने</span><input type="checkbox" id="smAutoAdd" ${opt("autoAdd", false) ? "checked" : ""}><b class="st-switch" aria-hidden="true"></b></label>
      ${lastCheck ? `<p class="sm-note">पछिल्लो जाँच: ${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(lastCheck)).replace(/\d/g, d => "०१२३४५६७८९"[d])}</p>` : ""}
    </div>`;
  }
  function flip(t) { t.type = t.type === "income" ? "expense" : "income"; t.cat = "other"; delete t.picked; const f = flips(); f[t.id] = t.type; setOpt("flip", f); savePending(); }
  function skip(t) { seen().push(t.id); setOpt("ignored", ignored().concat(t.id).slice(-3000)); done([t.id]); }
  function teach(id) { const t = pending.find(x => x.id === id); if (t) AI()?.teach(t, (cat, memo) => { addOne(t, memo); done([t.id]); }, { skip: () => skip(t), flip: () => flip(t) }); }
  function add(ids) { let n = 0; pending.filter(t => ids.includes(t.id)).forEach(t => { if (addOne(t)) n++; }); toast(np(n) + " वटा थपियो।"); done(ids); }
  function bind(page) {
    bindOwn(page); bindGive(page); bindFound(page); page.querySelectorAll("[data-sm-mon]").forEach(b => b.onclick = () => { monthOpen = monthOpen === b.dataset.smMon ? "" : b.dataset.smMon; EX()?.render?.(); }); page.querySelectorAll("[data-ov]").forEach(b => b.onclick = () => { ovPeriod = b.dataset.ov; EX()?.render?.(); }); const card = $("#smCard", page); if (!card) return;
    $("#smLogin", card)?.addEventListener("click", () => app().showPage("friends"));
    $("#smEvery", card)?.addEventListener("click", everything);
    $("#smCheck", card).onclick = () => { if (!opt("senders", []).length) { showPick = true; loadSenders(); } else check(false); };
    $("#smPick", card)?.addEventListener("click", () => { showPick = true; senders ? EX()?.render?.() : loadSenders(); });
    $("#smSave", card)?.addEventListener("click", () => {
      const v = [...card.querySelectorAll(".sm-snd input:checked")].map(i => i.value);
      if (!v.length) return toast("कम्तीमा एउटा पठाउने छान्नुहोस्।");
      setOpt("senders", v); showPick = false; check(false);
    });
    card.querySelectorAll("[data-sm-days]").forEach(b => b.onclick = () => { setOpt("days", +b.dataset.smDays); senders = null; if (opt("senders", []).length && !showPick) check(false); else { showPick = true; loadSenders(); } });
    $("#smUnread", card)?.addEventListener("click", () => { showUnread = !showUnread; EX()?.render?.(); });
    $("#smAuto", card).onchange = e => { setOpt("auto", e.target.checked); schedule(); };
    $("#smAutoAdd", card).onchange = e => setOpt("autoAdd", e.target.checked);
  }
  function bindFound(card) {
    $("#smAll", card)?.addEventListener("click", () => { const l = pending.some(t => !t.ask) ? pending.filter(t => !t.ask) : pending.slice(), r = write(l.map(t => ({ ...t, ask: false }))); toast(np(r.n) + " वटा थपियो।"); done(l.map(t => t.id)); });
    card.querySelectorAll("[data-sm]").forEach(row => {
      const t = pending.find(x => x.id === row.dataset.sm); if (!t) return;
      row.querySelector("[data-sm-add]").onclick = () => { if (addOne(t)) toast((t.type === "income" ? "आम्दानी " : "खर्च ") + rs(t.amount) + " थपियो।"); done([t.id]); };
      row.querySelector("[data-sm-cat]").onclick = () => teach(t.id);
      row.querySelector("[data-sm-flip]").onclick = () => { flip(t); EX()?.render?.(); };
      row.querySelector("[data-sm-skip]").onclick = () => skip(t);
    });
  }
  let timer = null;
  function schedule() {
    clearInterval(timer); timer = null;
    if (!opt("auto", false) || !opt("senders", []).length) return;
    timer = setInterval(() => { if (document.visibilityState === "visible") check(true); }, 60 * 1000 * 5);
    if (Date.now() - lastCheck > CHECK_MS) setTimeout(() => check(true), 4000);
  }
  // हरेक ५ मिनेटमा हेर्छ, तर १५ मिनेट नपुगी फेरि सर्भर सोध्दैन
  const _check = check; check = async (s, w) => { if (s && Date.now() - lastCheck < CHECK_MS) return; return _check(s, w); };
  window.MeroSms = { shared, html, bind, check: () => _check(false), pending: () => pending, add, teach, guess, day: dateOf, time: timeOf };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule); else schedule();
  shared();
})();
