/* Mero Diary · expenses from a bank message without the permission to read SMS: a message shared or pasted here, or the file of an SMS backup app.
   The rules are those of sms_parse in server.py and SmsParser.java (tests: android/app/src/test/sms.json). Works on the phone alone; codes (OTP) are dropped first. */
(() => {
  "use strict";
  let R;   // made at the first use: an old browser without lookbehind only loses this page, not the diary
  const rules = () => {
    if (R) return R; const w = "[\\p{L}\\p{N}_]", B = `(?:(?<=${w})(?!${w})|(?<!${w})(?=${w}))`, r = (s, f = "iu") => new RegExp(s.replace(/\\b/g, B), f), N = "([0-9][0-9,]*(?:\\.[0-9]{1,2})?)";
    return R = { OTP: r("\\b(otp|one[ \\-]?time|verification|passcode|password|pin\\b|cvv|code\\s*(?::|is)|कोड|पासवर्ड)"), AMT: r(`(?:NPR|Rs\\.?|रु\\.?|रू\\.?|Nrs\\.?)\\s*${N}|${N}\\s*(?:NPR|Rs\\b|रु)`, "giu"),
      DR: r("debit(?:ed)?|withdra(?:wn|wal)|deducted|\\bpaid\\b|payment\\s+(?:of|to|for)|purchase|spent|sent\\s+to|transferred\\s+to|\\bdr\\b|खर्च|डेबिट|भुक्तानी"), CR: r("credit(?:ed)?|deposit(?:ed)?|received|refund|cash\\s*back|\\bcr\\b|जम्मा|क्रेडिट|प्राप्त"),
      BAL: r("(?:avl\\.?|available|avail\\.?|current|total|ledger|a\\/c)?\\s*bal(?:ance)?\\.?\\s*(?:is|:|of)?\\s*$"), REM: r("\\b(?:remarks?|rmks?|narration|desc(?:ription)?|purpose|particulars?)\\b\\s*[:\\-]?\\s*([^.;\\n]{2,40})"),
      KW: r("\\b(?:for|to|at|from)\\b\\s*[:\\-]?\\s*", "giu"), TXT: /[A-Za-z\u0900-\u097F][^.;()\n]{1,40}/y, BAD: r("^(?:your|you|the|a\\/c|ac\\b|account|npr|rs\\b|nrs|xx|#|\\d|login|ref)"), ON: r("\\s+(?:on|dated?)\\s+\\d.*$"), WALLET: r("esewa|khalti|ime\\s*pay|namaste\\s*pay|prabhu\\s*pay"),
      ASK: r("\\b(?:offer|win|won|up\\s?to|discount|apply|eligible|failed|declined|unsuccessful|cancell?ed|will\\s+be|due|overdue|requested|request\\s+(?:of|for)|reminder|get|earn|lucky)\\b|\\d\\s*%|असफल|छुट|अफर|उपहार|तिर्न\\s*बाँकी"),
      OUT: [["util", "\\bnea\\b|electric|बिजुली|khanepani|water"], ["net", "ntc|ncell|worldlink|vianet|internet|recharge|topup|top-up|data\\s*pack"], ["fuel", "fuel|petrol|diesel|\\bnoc\\b"], ["food", "restaurant|cafe|food|foodmandu|bhoj"], ["health", "hospital|pharma|clinic|medic"], ["edu", "school|college|tuition|fee"], ["insurance", "insurance|बीमा"], ["tax", "\\btax\\b|\\btds\\b|कर"], ["travel", "bus|airlines|flight|ticket|pathao|indrive|taxi"]].map(x => [x[0], r(x[1])]),
      IN: [["salary", "salary|\\bsal\\b|तलब|payroll"], ["interest", "interest|ब्याज"], ["commission", "commission|कमिसन"], ["bonus", "bonus|बोनस"]].map(x => [x[0], r(x[1])]) };
  };
  const num = s => +s.replace(/,/g, ""), cut = (s, n) => [...s].slice(0, n).join("");
  async function id(m) { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(m.sender + "|" + m.when + "|" + m.body)); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join("").slice(0, 16); }
  const money = b => { const r = rules(); return !r.OTP.test(b) && b.search(r.AMT) >= 0 && (r.DR.test(b) || r.CR.test(b)); };
  async function parse(m) {
    const r = rules(), b = m.body; if (r.OTP.test(b)) return null; const d = r.DR.exec(b), c = r.CR.exec(b); if (!d && !c) return null;
    const out = !!d && (!c || d.index < c.index), kw = out ? d.index : c.index; let amt = null, bal = null, at = -1;
    for (const a of b.matchAll(r.AMT)) { const v = num(a[1] || a[2]); if (!(v > 0)) continue; if (r.BAL.test(b.slice(Math.max(0, a.index - 28), a.index))) { bal ??= v; continue; } if (amt == null || Math.abs(a.index - kw) < Math.abs(at - kw)) { amt = v; at = a.index; } }
    if (amt == null) return null; let note = ""; const e = r.REM.exec(b);
    if (e) note = e[1].trim(); else for (const k of b.matchAll(r.KW)) { r.TXT.lastIndex = k.index + k[0].length; const t = r.TXT.exec(b); if (t && !r.BAD.test(t[0])) { note = t[0].trim(); break; } }
    note = cut(note.replace(r.ON, "").replace(/\d{4,}/g, x => "••" + x.slice(-2)).replace(/\s+/g, " "), 40).replace(/^[ ,:-]+|[ ,:-]+$/g, "");
    return { ...(r.ASK.test(b) ? { ask: true } : {}), id: await id(m), sender: m.sender, received: m.when, type: out ? "expense" : "income", amount: Math.round(amt * 100) / 100, balance: bal, note, cat: ((out ? r.OUT : r.IN).find(x => x[1].test(b)) || ["other"])[0], pay: r.WALLET.test(m.sender) ? "eSewa / Khalti" : "बैंक" };
  }

  // whose message it is, when only its words came
  const WHO = [["eSewa", /esewa/i], ["Khalti", /khalti/i], ["IME Pay", /ime\s*pay/i], ["NIC ASIA", /nic\s*asia/i], ["Nabil", /\bnabil/i], ["Global IME", /global\s*ime/i], ["NMB", /\bnmb\b/i], ["Siddhartha", /siddhartha/i], ["Everest", /everest\s*bank|\bebl\b/i], ["Himalayan", /himalayan\s*bank|\bhbl\b/i], ["Prabhu", /prabhu/i], ["Kumari", /kumari/i], ["Sanima", /sanima/i], ["Machhapuchchhre", /machh?apuch|\bmbl\b/i], ["Laxmi Sunrise", /laxmi|sunrise/i], ["Prime", /prime\s*(?:bank|commercial)/i], ["Citizens", /citizens/i], ["Standard Chartered", /standard\s*chartered|\bscb\b/i], ["Agriculture", /\badbl?\b|agricultur/i], ["NIMB", /\bnimb\b|nepal\s*investment/i], ["RBB", /\brbb\b|rastriya\s*banijya/i], ["Nepal Bank", /nepal\s*bank/i]];
  const day = t => new Date(t + 20700000).toISOString().slice(0, 10), p2 = x => String(x).padStart(2, "0"), MON = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
  function dated(b) {   // the day written in the message, Bikram or Gregorian; anything odd means today
    const now = Date.now(); let y, m, d, x = /\b(20\d\d)[-/.](\d\d?)[-/.](\d\d?)\b/.exec(b); if (x) [y, m, d] = [+x[1], +x[2], +x[3]];
    else if ((x = /\b(\d\d?)[-/.](\d\d?)[-/.](20\d\d)\b/.exec(b))) [y, m, d] = [+x[3], +x[2], +x[1]]; else if ((x = /\b(\d\d?)[- ]([a-z]{3})[a-z]*[- ,]+(20\d\d)\b/i.exec(b)) && MON.includes(x[2].toLowerCase())) [y, m, d] = [+x[3], MON.indexOf(x[2].toLowerCase()) + 1, +x[1]];
    if (!y) return day(now); let t = null; if (y > 2060) { try { const r = window.MeroPatro?.bsToAd?.(y, m, d); t = typeof r === "number" ? r : r?.ms ?? null; } catch {} } else t = Date.UTC(y, m - 1, d); const z = t != null && new Date(t);
    return z && (y > 2060 || (z.getUTCMonth() === m - 1 && z.getUTCDate() === d)) && t <= now + 864e5 && t > now - 730 * 864e5 ? z.toISOString().slice(0, 10) : day(now);
  }
  function pieces(text) { return text.replace(/\r/g, "").split(/\n\s*\n/).flatMap(b => { const l = b.split("\n").filter(x => x.trim()); return l.filter(money).length > 1 ? l : [b]; }).map(b => b.trim()).filter(Boolean).slice(0, 500); }
  async function words(text) {
    const items = [], miss = []; let codes = 0, l = pieces(String(text).slice(0, 200000));
    for (const b of l) { if (rules().OTP.test(b)) { codes++; continue; } const h = /\b(\d\d?):(\d\d)(?::\d\d)?\s*([ap]m)?/i.exec(b), H = h && (+h[1] % (h[3] ? 12 : 24)) + (/pm/i.test(h[3] || "") ? 12 : 0), when = dated(b), sender = (WHO.find(w => w[1].test(b)) || ["बैंक"])[0], t = await parse({ sender, when: "", body: b }); if (t) items.push({ ...t, received: when + (h && +h[2] < 60 ? ` ${p2(H)}:${h[2]}:00` : "") }); else if (b.search(rules().AMT) >= 0) miss.push({ sender, received: when, text: cut(b.replace(/\d{6,}/g, x => "••" + x.slice(-2)), 220) }); }
    return { items, miss, codes, n: l.length };
  }
  // the file of "SMS Backup & Restore": only what came in, only from names (banks write under a name, people under a number)
  async function file(text) {
    const un = s => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (a, d, x, n) => d || x ? (c => c > 0 && c < 0x110000 ? String.fromCodePoint(c) : "")(d ? +d : parseInt(x, 16)) : ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[n] ?? a), items = []; let n = 0, miss = [];
    for (const m of text.matchAll(/<sms\s((?:[^"'>]|"[^"]*"|'[^']*')*)>/g)) {
      const a = {}; for (const x of m[1].matchAll(/([\w-]+)=(?:"([^"]*)"|'([^']*)')/g)) a[x[1]] = x[2] ?? x[3]; if (a.type !== "1" || !a.body || /^\+?[\d\s-]{7,}$/.test(a.address || "")) continue; if (++n > 20000) break;
      const d = new Date(+a.date); if (!(+a.date > 0) || isNaN(d)) continue; const body = un(a.body), when = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`, t = await parse({ sender: cut(un(a.address || "?"), 40), when, body }); if (t) items.push(t); if (n % 300 === 0) await new Promise(r => setTimeout(r));
    }
    return { items, miss, codes: 0, n };
  }
  window.MeroSmsRead = { parse, words, file, money };
})();
