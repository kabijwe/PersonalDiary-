/* The lock screen: fingerprint (a stand-in for the phone's own reader), password, and the theme it wears after the app was closed.
   Run: python3 -m http.server 8765 --bind 127.0.0.1   and   node tests/lock.test.js */
const { chromium } = (require("./calm"), require("playwright")), URL0 = process.env.BASE || "http://localhost:8765/";
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (!c && d !== undefined ? "  — " + JSON.stringify(d) : "")); };
async function open(b, before) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", timezoneId: "Asia/Kathmandu" }), p = await c.newPage(); p.errors = []; p.on("pageerror", e => p.errors.push(e.message)); p.setDefaultTimeout(9000);
  await c.route(/^https?:\/\/(?!localhost)/, r => r.abort()); if (before) await p.addInitScript(before); return p;
}
async function signup(p) {
  await p.goto(URL0 + "?login=1"); await p.waitForSelector("#ol-id"); if (new URL(p.url()).search) throw new Error("the address keeps ?login"); await p.goto(URL0 + "?signup=1"); await p.fill("#su-name", "राम"); await p.fill("#su-pass", "gopya-1234"); await p.click(".auth-btn"); await p.click("#rc-done");
}
const shut = p => p.waitForFunction(() => !document.querySelector(".auth-wrap")), lock = p => p.evaluate(() => MeroAuth.lock()), err = p => p.innerText(".auth-err");
const part = {
  async browser(b) {
    const p = await open(b), cdp = await p.context().newCDPSession(p); await cdp.send("WebAuthn.enable");
    const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    const user = v => cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: v });
    await signup(p); await p.waitForSelector("#of-yes"); ok("offered after the account is made", true);
    await p.click("#of-yes"); await shut(p); ok("the fingerprint is kept and the diary opens", await p.evaluate(() => MeroAuth.bio.enabled()));
    await p.waitForFunction(() => window.MeroApp); await lock(p); await shut(p); ok("the lock asks by itself and opens", true);
    await user(false); await lock(p); await p.waitForTimeout(900); ok("a wrong finger does not open", await p.locator(".auth-wrap").count() === 1); ok("asking by itself scolds nobody", await err(p) === "");
    await p.click("#li-bio"); await p.waitForFunction(() => document.querySelector(".auth-err").textContent); ok("a tap tells why and brings the password", /मिलेन/.test(await err(p)) && await p.isVisible("#li-pass"), await err(p));
    await p.fill("#li-pass", "galat-0000"); await p.click(".auth-btn"); await p.waitForFunction(() => /पासवर्ड मिलेन/.test(document.querySelector(".auth-err").textContent)); ok("a wrong password does not open", await p.locator(".auth-wrap").count() === 1);
    await p.fill("#li-pass", "gopya-1234"); await p.click(".auth-btn"); await shut(p); ok("the password still opens", true);
    await user(true); await p.evaluate(() => MeroAuth.bio.disable()); await lock(p); ok("switched off: password only", await p.isVisible("#li-pass") && !await p.locator("#li-bio").count());
    await p.fill("#li-pass", "gopya-1234"); await p.click(".auth-btn"); await p.click("#of-no"); await shut(p); await lock(p); await p.fill("#li-pass", "gopya-1234"); await p.click(".auth-btn"); await shut(p); ok("“not now” is not asked again", true); ok("no errors (browser)", !p.errors.length, p.errors);
  },
  async phone(b) {
    const p = await open(b, () => { window.said = []; window.MeroNative = { call: (op, m) => { said.push(op); return op === "bio.state" ? Promise.resolve({ has: true }) : op === "bio.ask" ? window.no ? Promise.reject(Object.assign(new Error("bio"), { name: "NotAllowedError" })) : Promise.resolve(true) : new Promise(() => {}); }, back() {} }; });
    await signup(p); await p.click("#of-yes"); await shut(p); await p.waitForFunction(() => window.MeroApp); await lock(p); await shut(p); ok("in the app the phone's own box opens it", await p.evaluate(() => said.filter(x => x === "bio.ask").length === 2 && localStorage.getItem("mero.auth.bio") === "phone"));
    await p.evaluate(() => { window.no = true; }); await lock(p); await p.waitForTimeout(700); ok("a no from the phone keeps it shut", await p.locator(".auth-wrap").count() === 1); await p.click("#li-bio"); await p.waitForFunction(() => document.querySelector(".auth-err").textContent); ok("and the password comes", await p.isVisible("#li-pass"));
  },
  async none(b) { const p = await open(b); await signup(p); await shut(p); ok("no reader: nothing is offered", true); await p.waitForFunction(() => window.MeroApp); await lock(p); ok("password as before", await p.isVisible("#li-pass")); },
  async look(b) {
    const p = await open(b); await signup(p); await p.waitForFunction(() => window.MeroTheme && !document.querySelector("#meroWait")); const press = async n => { await p.evaluate(n => { MeroApp.showPage("settings"); document.querySelector(`[data-theme-preset="${n}"]`).click(); }, n); await p.waitForTimeout(300); };
    const css = (s, k) => p.evaluate(([s, k]) => getComputedStyle(document.querySelector(s))[k], [s, k]);
    const all = await p.evaluate(() => [...document.querySelectorAll("[data-theme-preset]")].map(b => b.dataset.themePreset)); ok("24 themes", all.length === 24);
    const seen = new Set(); let one = true; for (const n of all) { await press(n); seen.add(await css(".menu-drawer", "backgroundColor") + await css(".mobile-nav button span", "color") + await css("#langToggle", "color")); one &&= await p.evaluate(n => [...document.querySelectorAll('[data-theme-preset][aria-pressed="true"]')].map(b => b.dataset.themePreset).join() === n, n); } ok("the menu has its own colours in every theme", seen.size === 24, seen.size); ok("the chosen one is marked", one);
    await press("नेपाली कागज"); await press("रात्रि निलो"); await p.click("#themeToggle"); await p.waitForTimeout(200); ok("◐ keeps to one theme, not the last one's paper", await css("body", "backgroundColor") === "rgb(237, 245, 253)" && !await p.evaluate(() => document.body.classList.contains("lokta-paper")), await css("body", "backgroundColor"));
    for (const [n, bg] of [["गुराँस", "rgb(251, 240, 240)"], ["पन्ना", "rgb(7, 18, 13)"]]) { await press(n); await p.evaluate(() => sessionStorage.removeItem("mero.auth.session")); await p.reload(); await p.waitForSelector(".auth-wrap"); const got = await css(".auth-wrap", "backgroundColor"); ok("after closing, the lock wears " + n, got === bg, got); await p.fill("#li-pass", "gopya-1234"); await p.click(".auth-btn"); await shut(p); await p.waitForFunction(() => window.MeroTheme && !document.querySelector("#meroWait")); }
    ok("no errors (look)", !p.errors.length, p.errors);
  },
  async old(b) {   // a theme chosen before v319
    const p = await open(b); await signup(p); await p.waitForFunction(() => window.MeroTheme && !document.querySelector("#meroWait")); await p.evaluate(() => { Object.assign(MeroApp.state.settings, { paletteOn: true, theme: "dark", accent: "#1e88e5", darkBg: "#070b14", darkCard: "#111a2b", lightBg: "#f3ead6", lightCard: "#fcf6e8" }); delete MeroApp.state.settings.lookPaired; MeroApp.persist(); }); await p.waitForTimeout(400); await p.reload(); await p.waitForFunction(() => window.MeroApp?.state?.settings?.lookPaired);
    const s = await p.evaluate(() => { const s = MeroApp.state.settings; return [s.accent, s.darkBg, s.lightBg, s.lightCard].join(); }); ok("an older choice gets its own light half", s === "#1e88e5,#070b14,#edf5fd,#ffffff", s);
  }
};
(async () => { const b = await chromium.launch(), want = process.argv.slice(2); for (const k of Object.keys(part)) if (!want.length || want.includes(k)) await part[k](b).catch(e => ok(k + " ran", false, e.message.split("\n")[0])); console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0); })();
