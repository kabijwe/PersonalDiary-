/* Mero Diary · आय-व्यय विश्लेषण (शुद्ध गणना, UI छैन)
   Everything is computed on the phone from state.expenses (+ diary moods, trips, SMS balances).
   Personal-finance psychology used:
     • खर्चको गति र अनुमान (spending velocity / forecast)      • ५०/३०/२० नियम (needs · wants · savings, mental accounting)
     • सानो खर्चको पहाड (latte factor)                           • खर्च = कामको घण्टा (time-cost framing / pain of paying)
     • मूड र खर्च (emotional spending)                           • बिनाखर्च दिनको लहर (no-spend streak, habit loop)
     • सप्ताहन्त र राति खर्च (impulse windows)                    • नियमित बिल / सदस्यता (subscription creep)
     • पहिले आफूलाई तिर्नुहोस् (pay-yourself-first savings rate)    • गत महिनासँग तुलना (anchoring) · नयाँ महिना (fresh start)
     • खाताको बाँकी मिलान (reconciliation)                        • कुल सम्पत्ति (net worth trend) */
(function () {
  "use strict";
  const ymd = (t = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(t));
  const dayMs = d => Date.parse(d + "T00:00:00Z");
  const addDays = (d, n) => ymd(dayMs(d) + n * 864e5 + 6 * 36e5);
  const ymAdd = (ym, k) => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 7); };
  const sumA = a => a.reduce((s, x) => s + (+x.amount || 0), 0);
  const isExp = x => x.type === "expense", isInc = x => x.type === "income";
  const hourNP = t => +new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", hour12: false }).format(new Date(t));

  // ५०/३०/२०: आवश्यकता (needs) · इच्छा (wants)
  const NEEDS = new Set(["market", "fuel", "travel", "vehicle", "rent", "home", "util", "net", "bill", "insurance", "tax", "interest", "health", "edu", "work"]);
  const WANTS = new Set(["food", "clothes", "personal", "social", "fun", "gift", "other"]);

  /* ---- महिना (AD महिना होइन, नेपाली महिना) सीमा ---- */
  function bsMonthRange(anyDay) {
    const P = window.MeroPatro; if (!P?.adToBs || !P?.bsToAd) return null;
    try {
      const b = P.adToBs(dayMs(anyDay)); const start = P.bsToAd(b.year, b.month, 1);
      const nb = b.month === 12 ? [b.year + 1, 1] : [b.year, b.month + 1]; const next = P.bsToAd(nb[0], nb[1], 1);
      if (start == null || next == null) return null;
      const s = ymd(+start), e = addDays(ymd(+next), -1);
      return { start: s, end: e, year: b.year, month: b.month, name: b.monthName };
    } catch { return null; }
  }
  function monthOf(day) {           // नेपाली महिना; पात्रो नभए AD महिना
    const r = bsMonthRange(day); if (r) return r;
    const ym = day.slice(0, 7); return { start: ym + "-01", end: addDays(ymAdd(ym, 1) + "-01", -1), year: +ym.slice(0, 4), month: +ym.slice(5), name: ym };
  }
  const prevMonth = m => monthOf(addDays(m.start, -1));
  const inRange = (x, r) => x.date >= r.start && x.date <= r.end;

  /* ---- मुख्य हिसाब ---- */
  function totals(items, r) { const xs = items.filter(x => inRange(x, r)); return { inc: sumA(xs.filter(isInc)), exp: sumA(xs.filter(isExp)), n: xs.length, xs }; }

  // खर्चको गति: महिनाको बाँकी दिनमा यही गतिले कति पुग्छ (ठुला एकपटके/नियमित बिल छुट्टै)
  function forecast(items, m, today, recurring) {
    const xs = items.filter(x => isExp(x) && x.date >= m.start && x.date <= today);
    const spent = sumA(xs), daysDone = Math.max(1, (dayMs(today) - dayMs(m.start)) / 864e5 + 1), daysAll = (dayMs(m.end) - dayMs(m.start)) / 864e5 + 1;
    const big = xs.filter(x => +x.amount >= Math.max(5000, spent * 0.25)), daily = (spent - sumA(big)) / daysDone;
    const left = Math.max(0, daysAll - daysDone);
    const dueBills = (recurring || []).filter(b => b.type === "expense" && b.next >= addDays(today, 1) && b.next <= m.end).reduce((s, b) => s + b.amount, 0);
    return { spent, daily, daysDone: Math.round(daysDone), daysLeft: Math.round(left), projected: Math.round(spent + daily * left + dueBills), dueBills };
  }

  // नियमित बिल/आम्दानी: एउटै वर्ग+विवरण/पठाउने, २–३ महिना लगातार, मिलेको रकम
  function recurring(items, today) {
    const key = x => x.type + "|" + (x.cat || "") + "|" + String(x.note || "").toLowerCase().replace(/sms ·\s*/, "").replace(/[\d•#,.:\-]+/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
    const g = {}; items.filter(x => x.type !== "transfer" && +x.amount > 0).forEach(x => (g[key(x)] ||= []).push(x));
    const out = [];
    Object.values(g).forEach(xs => {
      const months = [...new Set(xs.map(x => x.date.slice(0, 7)))].sort(); if (months.length < 2) return;
      // कम्तीमा २ लगातार महिना
      let run = 1, best = 1; for (let i = 1; i < months.length; i++) { run = ymAdd(months[i - 1], 1) === months[i] ? run + 1 : 1; best = Math.max(best, run); }
      if (best < 2) return;
      if (xs.length > months.length * 1.5) return;                      // महिनामा धेरै पटक हुने (चिया, पेट्रोल) बिल होइन
      const last = xs.slice().sort((a, b) => (a.date > b.date ? 1 : -1)).pop(), amts = xs.map(x => +x.amount).sort((a, b) => a - b), med = amts[Math.floor(amts.length / 2)];
      if (amts.filter(a => Math.abs(a - med) <= med * 0.35).length < Math.ceil(amts.length * 0.6)) return;
      const day = +last.date.slice(8, 10), nextYm = ymAdd(last.date.slice(0, 7), 1), next = nextYm + "-" + String(Math.min(day, 28)).padStart(2, "0");
      out.push({ type: last.type, cat: last.cat, note: last.note, amount: Math.round(med), months: months.length, last: last.date, next: next < today ? addDays(today, 0) : next, overdue: next < today });
    });
    return out.sort((a, b) => b.amount - a.amount);
  }

  // बार, समय, सानो खर्च, बिनाखर्च दिन
  function patterns(items, r, today) {
    const xs = items.filter(x => isExp(x) && inRange(x, r) && x.date <= today), total = sumA(xs) || 1;
    const wd = Array(7).fill(0), wdN = Array(7).fill(0); xs.forEach(x => { wd[new Date(dayMs(x.date)).getUTCDay()] += +x.amount; });
    const days = []; for (let d = r.start; d <= (today < r.end ? today : r.end); d = addDays(d, 1)) { days.push(d); wdN[new Date(dayMs(d)).getUTCDay()]++; }
    const wdAvg = wd.map((v, i) => wdN[i] ? v / wdN[i] : 0), topWd = wdAvg.indexOf(Math.max(...wdAvg));
    const slots = { बिहान: 0, दिउँसो: 0, बेलुका: 0, राति: 0 };
    xs.forEach(x => { const t = x.at || x.created; if (!t || x.fromSms && !x.at) return; const h = hourNP(t); slots[h < 5 ? "राति" : h < 11 ? "बिहान" : h < 17 ? "दिउँसो" : h < 21 ? "बेलुका" : "राति"] += +x.amount; });
    const small = xs.filter(x => +x.amount <= 300), smallSum = sumA(small);
    const spentDays = new Set(xs.map(x => x.date)); const noSpend = days.filter(d => !spentDays.has(d));
    let streak = 0; for (let d = today; d >= r.start && !spentDays.has(d); d = addDays(d, -1)) streak++;
    let bestStreak = 0, run = 0; days.forEach(d => { run = spentDays.has(d) ? 0 : run + 1; bestStreak = Math.max(bestStreak, run); });
    const weekend = xs.filter(x => new Date(dayMs(x.date)).getUTCDay() === 6), weekendShare = sumA(weekend) / total;
    return { wdAvg, topWd, slots, small: small.length, smallSum, smallShare: smallSum / total, noSpend: noSpend.length, streak, bestStreak, days: days.length, weekendShare };
  }

  // ५०/३०/२०
  function rule503020(items, r) {
    const xs = items.filter(x => inRange(x, r)), inc = sumA(xs.filter(isInc)), exp = xs.filter(isExp);
    const needs = sumA(exp.filter(x => NEEDS.has(x.cat))), wants = sumA(exp.filter(x => !NEEDS.has(x.cat))), save = inc - needs - wants;
    const base = inc || needs + wants || 1;
    return { inc, needs, wants, save, pN: needs / base, pW: wants / base, pS: inc ? save / inc : 0 };
  }

  // मूड र खर्च: डायरीमा लेखेको मूडको दिन औसत खर्च
  function moodLink(items, entries) {
    const byDay = {}; items.filter(isExp).forEach(x => byDay[x.date] = (byDay[x.date] || 0) + (+x.amount || 0));
    const mood = {}; (entries || []).forEach(e => { if (!e.mood || e.tripNote) return; const d = e.date || ymd(e.created); (mood[e.mood] ||= new Set()).add(d); });
    const allDays = Object.keys(byDay); if (allDays.length < 5) return null;
    const avgAll = sumA(allDays.map(d => ({ amount: byDay[d] }))) / allDays.length;
    const rows = Object.entries(mood).map(([m, ds]) => { const arr = [...ds]; const s = arr.reduce((a, d) => a + (byDay[d] || 0), 0); return { mood: m, days: arr.length, avg: s / arr.length, diff: avgAll ? (s / arr.length - avgAll) / avgAll : 0 }; })
      .filter(r => r.days >= 2).sort((a, b) => b.diff - a.diff);
    return rows.length ? { avgAll, rows } : null;
  }

  // खर्च = कामको घण्टा (पछिल्ला ३ महिनाको औसत मासिक आम्दानी ÷ १७६ घण्टा)
  function hourlyIncome(items, today) {
    const from = addDays(today, -92), inc = sumA(items.filter(x => isInc(x) && x.date >= from && x.date <= today));
    return inc > 0 ? inc / 3 / 176 : 0;
  }

  // गत महिनासँग वर्गअनुसार
  function catCompare(items, m) {
    const p = prevMonth(m), a = {}, b = {};
    items.filter(x => isExp(x) && inRange(x, m)).forEach(x => a[x.cat] = (a[x.cat] || 0) + (+x.amount || 0));
    items.filter(x => isExp(x) && inRange(x, p)).forEach(x => b[x.cat] = (b[x.cat] || 0) + (+x.amount || 0));
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => ({ cat: k, now: a[k] || 0, prev: b[k] || 0, diff: (a[k] || 0) - (b[k] || 0) })).sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
  }

  // चाडपर्व/यात्रा: पात्रोका पर्व भएको हप्ता र यात्राका खर्च
  // The calendar of one day needs the moon's place, which takes a phone 5–15 ms; a year of it froze the page for seconds.
  // So each day is worked out once, between frames, and kept: { "2026-10-20": ["विजया दशमी"] or 0 }
  let festCache = null, days = null, busy = null; const FEST = "mero.fest.v1";
  const known = () => { if (!days) try { days = JSON.parse(localStorage.getItem(FEST)) || {}; } catch { days = {}; } return days; };
  function look(d) { let info; try { info = window.MeroPatro.dayInfo(dayMs(d)); } catch { return 0; } const h = (info?.items || []).filter(x => x.holiday && x.kind !== "intl").map(x => String(x.name).replace(/\s*\(.*\)$/, "")); return h.length ? h : 0; }
  function fill(miss) {
    const got = known(); if (miss.length <= 3) { miss.forEach(d => { got[d] = look(d); }); keepFest(); return; }
    if (busy) return; busy = new Promise(done => { const q = miss.slice().reverse(), step = () => { const t = performance.now(); while (q.length && performance.now() - t < 9) { const d = q.pop(); got[d] = look(d); } if (q.length) return setTimeout(step, 24); keepFest(); busy = null; festCache = null; done(); window.dispatchEvent(new Event("mero:fest")); }; setTimeout(step, 350); });
  }
  function keepFest() { try { localStorage.setItem(FEST, JSON.stringify(days)); } catch {} }
  function festivals(items, today) {
    const P = window.MeroPatro; if (!P?.dayInfo) return [];
    const first = items.filter(isExp).reduce((m, x) => x.date < m ? x.date : m, today), from = first > addDays(today, -400) ? first : addDays(today, -400);
    const key = from + today + items.length;
    if (festCache?.key === key) return festCache.out;
    const got = known(), miss = []; for (let d = from; d <= today; d = addDays(d, 1)) if (!(d in got)) miss.push(d);
    if (miss.length) { fill(miss); if (miss.length > 3) return festCache?.out || []; }
    const hits = Object.keys(got).filter(d => d >= from && d <= today && got[d]).sort().map(d => ({ d, names: got[d] }));
    // नजिकका (६ दिनभित्र) बिदालाई एउटै चाड मान्ने: जस्तै फूलपाती–दशमी, तिहार
    const groups = []; hits.forEach(h => { const g = groups[groups.length - 1]; if (g && dayMs(h.d) - dayMs(g.end) <= 6 * 864e5) { g.end = h.d; g.names.push(...h.names); } else groups.push({ start: h.d, end: h.d, names: [...h.names] }); });
    const out = groups.map(g => { const s = addDays(g.start, -5), e = addDays(g.end, 1), names = [...new Set(g.names)];
      const big = names.some(n => /विजया दशमी|फूलपाती|महाअष्टमी|महानवमी/.test(n)) ? "दसैँ" : names.some(n => /लक्ष्मी पूजा|भाइटीका|गोवर्धन|कुकुर तिहार|काग तिहार/.test(n)) ? "तिहार" : names.some(n => /तीज/.test(n)) ? "तीज" : names.some(n => /छठ/.test(n)) ? "छठ" : names.some(n => /होली|फागु/.test(n)) ? "होली" : "";
      return { name: (big ? big + " · " : "") + (names.length > 2 ? names[0] + " – " + names[names.length - 1] : names.join(" · ")), date: g.start, end: g.end, days: Math.round((dayMs(e) - dayMs(s)) / 864e5) + 1, amount: sumA(items.filter(x => isExp(x) && x.date >= s && x.date <= e)) }; }).filter(g => g.amount > 0);
    festCache = { key, out: out.sort((a, b) => b.amount - a.amount).slice(0, 6) };
    return festCache.out;
  }
  function tripSpend(items, trips) {
    return (trips || []).map(t => ({ name: t.name, amount: sumA(items.filter(x => isExp(x) && x.tripId === t.id)), start: t.start })).filter(t => t.amount > 0).sort((a, b) => b.start - a.start).slice(0, 6);
  }

  // खाता: सुरुको बाँकी + आम्दानी − खर्च ± सारेको; SMS को Avl Bal सँग मिलान
  function accountBalances(items, accounts, smsTx) {
    return accounts.map(a => {
      let bal = +a.opening || 0; const since = a.openingDate || "0000";
      items.forEach(x => {
        if (x.date < since) return;
        if (x.type === "transfer") { if (x.from === a.id) bal -= +x.amount; if (x.to === a.id) bal += +x.amount; return; }
        if (x.acc === a.id) bal += isInc(x) ? +x.amount : -x.amount;
      });
      let sms = null;
      if (a.sender && smsTx?.length) { const t = smsTx.find(s => s.sender === a.sender && s.balance != null); if (t) sms = { balance: t.balance, at: t.received }; }
      let flow = 0; const ym = ymd().slice(0, 7);
      items.forEach(x => { if (x.date.slice(0, 7) !== ym) return; if (x.type === "transfer") { if (x.from === a.id) flow -= +x.amount; if (x.to === a.id) flow += +x.amount; } else if (x.acc === a.id) flow += isInc(x) ? +x.amount : -x.amount; });
      const known = !!sms || !!a.openingSet;
      return { ...a, computed: bal, sms, known, flow, shown: sms ? sms.balance : a.openingSet ? bal : null, diff: sms && a.openingSet ? sms.balance - bal : null };
    });
  }

  // कुल सम्पत्ति (महिनाअनुसार): खाताको बाँकी + सम्पत्ति + दिएको ऋण − लिएको ऋण
  function netWorth(accountsNow, assets, loans) {
    const acc = accountsNow.reduce((s, a) => s + (a.shown || 0), 0), unknown = accountsNow.filter(a => !a.known && a.flow).length;
    const lb = l => Math.max(0, (+l.amount || 0) - (l.repaid || []).reduce((a, r) => a + (+r.amount || 0), 0));
    const lent = (loans || []).filter(l => l.dir === "lent").reduce((s, l) => s + lb(l), 0), owed = (loans || []).filter(l => l.dir === "borrowed").reduce((s, l) => s + lb(l), 0);
    const ast = (assets || []).reduce((s, x) => s + (+x.value || 0), 0);
    return { acc, lent, owed, assets: ast, total: acc + lent + ast - owed, unknown };
  }

  // बजेट: कुल र वर्गअनुसार
  function budgetStatus(items, m, budget, today) {
    if (!budget) return null;
    const xs = items.filter(x => isExp(x) && inRange(x, m)), spent = sumA(xs);
    const daysAll = (dayMs(m.end) - dayMs(m.start)) / 864e5 + 1, daysLeft = Math.max(0, (dayMs(m.end) - dayMs(today)) / 864e5);
    const cats = Object.entries(budget.cats || {}).filter(([, v]) => +v > 0).map(([k, v]) => { const s = sumA(xs.filter(x => x.cat === k)); return { cat: k, limit: +v, spent: s, p: s / v }; }).sort((a, b) => b.p - a.p);
    const total = +budget.total || 0;
    return { total, spent, p: total ? spent / total : 0, left: total - spent, perDay: total && daysLeft ? Math.max(0, total - spent) / Math.max(1, daysLeft) : 0, daysLeft: Math.round(daysLeft), daysAll, cats };
  }

  // छोटा सुझाव (मनोविज्ञानमा आधारित, सबैभन्दा उपयोगी ३–४ वटा)
  function insights(ctx) {
    const { cmp, pat, rule, fc, bud, mood, hourly, rec, catName, rs, np } = ctx, out = [];
    const up = cmp.find(c => c.prev > 0 && c.diff > 0 && c.diff / c.prev >= 0.2 && c.diff >= 500);
    if (up) out.push({ k: "up", t: `गत महिनाभन्दा <b>${catName(up.cat)}मा ${np(Math.round(up.diff / up.prev * 100))}% बढी</b> (${rs(up.diff)}) खर्च भयो।` });
    const down = cmp.find(c => c.prev > 0 && c.diff < 0 && -c.diff / c.prev >= 0.2 && -c.diff >= 500);
    if (down) out.push({ k: "good", t: `राम्रो! <b>${catName(down.cat)}मा ${rs(-down.diff)} कम</b> खर्च भयो।` });
    if (bud && bud.total && bud.left <= 0) out.push({ k: "warn", t: `यो महिनाको बजेट <b>${rs(-bud.left)} नाघिसक्यो</b>। बाँकी ${np(bud.daysLeft)} दिन अत्यावश्यक मात्र खर्च गर्नुहोस्।` });
    else if (bud && bud.total && fc.projected > bud.total) out.push({ k: "warn", t: `यही गतिमा महिनाको अन्त्यसम्म <b>${rs(fc.projected)}</b> पुग्छ — बजेटभन्दा ${rs(fc.projected - bud.total)} बढी। दिनको <b>${rs(bud.perDay)}</b> भित्र राख्नुहोस्।` });
    if (pat.smallShare >= 0.15 && pat.small >= 8) out.push({ k: "latte", t: `<b>${np(pat.small)} पटक</b> साना (रु ३०० सम्म) खर्च गर्दा जम्मा <b>${rs(pat.smallSum)}</b> पुग्यो — सानो खर्चको पहाड।` });
    if (mood?.rows?.[0] && mood.rows[0].diff >= 0.25) out.push({ k: "mood", t: `डायरीमा <b>“${mood.rows[0].mood}”</b> लेखेका दिन औसत खर्च <b>${np(Math.round(mood.rows[0].diff * 100))}% बढी</b> हुन्छ।` });
    if (pat.streak >= 2) out.push({ k: "good", t: `<b>${np(pat.streak)} दिन</b> देखि कुनै खर्च छैन — लहर जारी राख्नुहोस्!` });
    if (rule.inc && rule.pS < 0.2) out.push({ k: "save", t: `यो महिना आम्दानीको <b>${np(Math.max(0, Math.round(rule.pS * 100)))}%</b> मात्र बचेको छ। तलब आउनेबित्तिकै २०% छुट्टै राख्नुहोस् (पहिले आफूलाई तिर्नुहोस्)।` });
    const due = rec.filter(b => b.type === "expense" && !b.overdue).slice(0, 1)[0];
    if (due) out.push({ k: "bill", t: `अर्को नियमित बिल: <b>${String(due.note || "").replace(/^SMS · [^·]+(?: · |$)/, "").trim() || catName(due.cat)}</b> करिब ${rs(due.amount)}।` });
    if (hourly > 0 && fc.spent > 0) out.push({ k: "time", t: `यो महिनाको खर्च तपाईँको करिब <b>${np(Math.round(fc.spent / hourly))} घण्टा</b> कामबराबर हो।` });
    return out.slice(0, 4);
  }

  window.MeroMoney = { ymd, addDays, monthOf, prevMonth, inRange, totals, forecast, recurring, patterns, rule503020, moodLink, hourlyIncome, catCompare, festivals, tripSpend, accountBalances, netWorth, budgetStatus, insights, NEEDS, WANTS };
})();
