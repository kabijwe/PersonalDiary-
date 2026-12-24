/* The diary inside the Android app: android/app/src/main/assets/native.js with a stand-in for MainActivity.
   Run:  python3 -m http.server 8765 --bind 127.0.0.1   and   node tests/android.test.js   (SHOTS=dir saves pictures) */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const URL0 = `http://localhost:${process.env.PORT || 8765}/`, SHIM = fs.readFileSync(path.join(__dirname, "../android/app/src/main/assets/native.js"), "utf8");
let pass = 0, fail = 0; const ok = (n, c, d) => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + n + (d !== undefined && !c ? "  — " + d : "")); };
const TX = (id, type, amount, sender, note, received) => ({ id, type, amount, sender, note, received, balance: null, cat: "other", pay: "बैंक" });
// what the phone would answer; `answer` is the user's reply to Android's own question
const PHONE = ({ built, answer, TXS }) => {
  if (window !== top) return; const P = window.phone = { log: [], state: { built, allowed: false }, answer, files: {}, saved: [] };
  window.MeroPort = { postMessage(t) { const q = JSON.parse(t); P.log.push(q.op); let v = true, e;
    if (q.op === "sms.state") v = P.state; if (q.op === "sms.allow") { P.state = { built, allowed: P.answer }; v = { ...P.state, blocked: !P.answer }; }
    if (/^sms\.(senders|scan)$/.test(q.op) && !P.state.allowed) e = "x"; else if (q.op === "sms.senders") v = { senders: [{ sender: "NIC_ASIA", count: 24, money: 20 }, { sender: "eSewa", count: 11, money: 9 }] }; else if (q.op === "sms.scan") { P.want = q.senders; v = { items: TXS.filter(x => q.senders.includes(x.sender)), unread: [], total: 24 }; }
    if (q.op === "file.part") { const f = P.files[q.file] ||= { name: q.name, data: "" }; f.data += atob(q.data); } if (q.op === "file.save") P.saved.push({ ...P.files[q.file], type: q.type }); if (q.op === "share") P.shared = q; if (q.op === "print") P.printed = { size: q.size, html: q.html || "" }; if (q.op === "open") P.opened = q.url;
    setTimeout(() => window.MeroPort.onmessage({ data: JSON.stringify(e ? { id: q.id, ok: false, error: e, name: "NotAllowedError" } : { id: q.id, ok: true, value: v }) }), 5); } };
};
async function open(b, o) {
  const c = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: "block" }), p = await c.newPage(); p.errors = []; p.on("pageerror", e => { if (!/serviceWorker/.test(e.message)) p.errors.push(e.message); }); p.setDefaultTimeout(9000); p.on("dialog", d => d.accept());
  await c.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await c.route("**/api/**", r => { p.api = (p.api || []).concat(r.request().url()); return r.fulfill({ status: 503, json: { error: "x" } }); });
  const day = new Date(Date.now() + 20700000).toISOString().slice(0, 10); await p.addInitScript(PHONE, { built: true, answer: true, TXS: [TX("a1", "expense", 1250, "NIC_ASIA", "किराना", day + " 09:10:00"), TX("a2", "income", 45000, "NIC_ASIA", "तलब", day + " 08:00:00"), TX("a3", "expense", 200, "eSewa", "रिचार्ज", day + " 07:00:00")], ...o }); await p.addInitScript(SHIM);
  await p.addInitScript(() => { if (window !== top) return; sessionStorage.setItem("mero.auth.session", "1"); if (!localStorage.getItem("mero.auth")) localStorage.setItem("mero.auth", JSON.stringify({ name: "राम", user: "ram", salt: "0", hash: "0", created: new Date().toISOString() })); });
  await p.goto(URL0); await p.waitForFunction(() => window.MeroApp && window.MeroSms && !document.querySelector(".auth-wrap")); await p.waitForTimeout(700); return p;
}
const sms = async p => { await p.evaluate(() => MeroApp.showPage("expenses")); await p.click('[data-mn-tab="sms"]'); }, shot = (p, n) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/app-${n}.png` }) : null, log = p => p.evaluate(() => phone.log);

const parts = {
  async money(b) {
    const p = await open(b); await sms(p); await p.waitForSelector("#smAsk"); ok("first it is said what is read, nothing is asked yet", !(await log(p)).some(x => /allow|scan|senders/.test(x)) && /OTP/.test(await p.innerText("#smAsk")) && /सबै SMS/.test(await p.innerText("#smAsk"))); await shot(p, "ask");
    await p.click("#smYes"); await p.waitForSelector(".sm-pick"); ok("after yes: the senders, none chosen", await p.locator(".sm-snd").count() === 2 && await p.locator(".sm-snd input:checked").count() === 0 && !(await log(p)).includes("sms.scan")); await shot(p, "pick");
    await p.check('.sm-snd input[value="NIC_ASIA"]'); await p.click("#smSave"); await p.waitForSelector("[data-sm]"); ok("only the chosen sender is read", JSON.stringify(await p.evaluate(() => phone.want)) === '["NIC_ASIA"]' && await p.locator("[data-sm]").count() === 2); ok("nothing is added unseen", await p.evaluate(() => !(MeroApp.state.expenses || []).some(x => x.fromSms))); await shot(p, "found");
    await p.click("#smAll"); await p.waitForTimeout(150); ok("added after a look", await p.evaluate(() => MeroApp.state.expenses.filter(x => x.fromSms).length) === 2); ok("no server was asked about SMS", !(p.api || []).some(u => /sms/.test(u)));
    await p.evaluate(() => MeroApp.state.expenses.push({ id: "own", type: "expense", amount: 5, cat: "food", date: "2026-12-01", created: 1 })); await p.locator("#smRule").scrollIntoViewIfNeeded(); await shot(p, "rule"); await p.click("#smWipe"); await p.waitForFunction(() => !MeroApp.state.expenses.some(x => x.fromSms)).catch(() => {}); ok("all from SMS can be deleted, own notes stay", await p.evaluate(() => MeroApp.state.expenses.map(x => x.id).join() === "own" && !Object.keys(localStorage).some(k => /mero\.sms\.(all|pending|senders)/.test(k)) && !MeroApp.state.smsSeen.length));
    await p.click("#smStop"); await p.waitForSelector("#smAsk"); await p.evaluate(() => { phone.log.length = 0; }); await p.evaluate(() => MeroSms.check()); ok("stopped: the inbox is not read any more", !(await log(p)).some(x => /scan|senders/.test(x))); ok("no errors", !p.errors.length, p.errors.join(" | "));
  },
  async denied(b) {
    const p = await open(b, { answer: false }); await sms(p); await p.click("#smYes"); await p.waitForSelector("#smSet"); ok("refused: said how to allow, writing by hand stays", /Permissions/.test(await p.innerText("#smAsk"))); await shot(p, "denied"); await p.click("#smNo"); ok("not now leads home", await p.evaluate(() => document.querySelector("#page-home").classList.contains("active")));
    const q = await open(b, { built: false }); await sms(q); await q.waitForSelector("#smCard"); ok("the edition without the permission never asks", await q.locator("#smAsk").count() === 0); ok("no errors", !p.errors.concat(q.errors).length, p.errors.concat(q.errors).join(" | "));
  },
  async files(b) {
    const p = await open(b); const big = 900 * 1024;
    await p.evaluate(n => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([new Uint8Array(n).fill(65)], { type: "text/plain" })); a.download = "ठुलो.txt"; a.click(); URL.revokeObjectURL(a.href); }, big); await p.waitForFunction(() => phone.saved.length === 1); ok("a file is saved whole, also when its address is dropped at once", await p.evaluate(n => phone.saved[0].data.length === n && phone.saved[0].name === "ठुलो.txt", big));
    ok("sharing takes pictures and text", await p.evaluate(async () => { const f = new File(["abc"], "a.jpg", { type: "image/jpeg" }), can = navigator.canShare({ files: [f] }); await navigator.share({ files: [f, f], text: "t", url: "https://x.np/" }); return can && phone.shared.files.length === 2 && phone.shared.text === "t\nhttps://x.np/" && phone.shared.files[0].type === "image/jpeg"; }));
    ok("other sites open outside", await p.evaluate(() => { window.open("https://example.com/"); return phone.opened === "https://example.com/"; }));
    await p.evaluate(() => { const w = window.open("", "_blank"); w.document.write("<html><body><h1>रिपोर्ट</h1><button onclick='print()'>x</button></body></html>"); w.document.close(); }); await p.waitForTimeout(500); await p.frameLocator("dialog iframe").locator("button").click(); await p.waitForFunction(() => phone.printed); ok("a report opens over the diary and prints", await p.evaluate(() => /रिपोर्ट/.test(phone.printed.html))); await p.locator('dialog[open] > button[aria-label="बन्द गर्नुहोस्"]').click();
    await p.evaluate(() => { phone.printed = null; MeroApp.state.entries.push({ id: "q", title: "पहाड", date: "2026-12-23", content: "आज बिहानै डाँडासम्म", type: "diary", media: [], created: 1e12, updated: 1e12, visibility: "private", context: {} }); MeroBook.open(); }); await p.click("#yearBook [data-read]"); const f = p.frameLocator(".yb-read iframe"); await f.locator("#print").waitFor({ timeout: 20000 }); await p.waitForTimeout(1200); await f.locator("#print").click(); await p.waitForFunction(() => phone.printed, null, { timeout: 15000 }); ok("the year book prints on A5, without its scripts", await p.evaluate(() => phone.printed.size === "A5" && /डाँडासम्म/.test(phone.printed.html) && !/<script/.test(phone.printed.html)), await p.evaluate(() => phone.printed.size + phone.printed.html.length)); ok("no errors", !p.errors.length, p.errors.join(" | "));
  },
  async back(b) {
    const p = await open(b); await p.evaluate(() => MeroNative.back()); ok("back at home asks first", await p.locator("#exitBox[open]").count() === 1); await p.evaluate(() => MeroNative.back()); await p.waitForTimeout(50); ok("back again closes the app", (await log(p)).includes("exit"));
    await p.evaluate(() => { document.querySelector("#exitBox").close(); phone.log.length = 0; }); await p.waitForTimeout(900); await p.evaluate(() => MeroNative.back()); await p.click("#exitBox [data-exit]"); await p.waitForTimeout(50); ok("yes closes it", (await log(p)).includes("exit")); ok("no errors", !p.errors.length, p.errors.join(" | "));
  }
};
(async () => { const b = await chromium.launch(), only = process.argv.slice(2); await Promise.all(Object.entries(parts).filter(([k]) => !only.length || only.includes(k)).map(async ([k, f]) => { try { await f(b); } catch (e) { ok(k + " ran to the end", false, e.message.slice(0, 300)); } })); await b.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
