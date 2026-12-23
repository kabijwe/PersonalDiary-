/* Letterpad, page curl, side menu, fingerprint and reminders.
   Run:  python3 -m http.server 8765 --bind 127.0.0.1   and   node tests/letterpad.test.js   (SHOTS=dir saves pictures) */
const { chromium } = require("playwright");
const PORT = process.env.PORT || 8765, LOCAL = `http://localhost:${PORT}/`, IP = `http://127.0.0.1:${PORT}/`;
let pass = 0, fail = 0;
const ok = (n, c, d) => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + n + (d !== undefined ? "  — " + d : "")); };
const ctxInfo = { bsDate: "८ पुस २०८३", tithi: "पूर्णिमा", paksha: "शुक्ल पक्ष", weatherTemp: "१०°C", weatherCondition: "कुहिरो", place: "काठमाडौँ", sunset: "2026-12-23T17:14" };
const entry = (n, title, content, more) => Object.assign({ id: "e" + n, title, content, date: "2026-12-2" + n, type: "diary", visibility: "private", tags: "", media: [], created: n, updated: n, context: ctxInfo }, more);
const ENTRIES = [
  entry(1, "आजको डायरी", "आज बिहान कुहिरो बाक्लो थियो। घाम झुल्किँदा पारिको डाँडा सुनौलो देखियो।\nचिया खाँदै केही बेर चुपचाप बसेँ, मन हल्का भयो।\n\n#बिहान #हेमन्त"),
  entry(2, "पहाडको बाटो", "उकालो सकिएपछि फर्केर हेरेँ, गाउँ सानो देखियो।\n\n" + "साथीहरूसँग धेरै हाँसियो। फर्किँदा जून पछि पछि आइरह्यो।\n".repeat(40), { gratitude: ["परिवार"], energy: 4 }),
  entry(3, "एउटा सानो कविता", "जून झर्‍यो आँगनमा,\nमैले मुठी खोलेँ,\n\nउज्यालो बस्यो हातमा,\nर म केही बोलिनँ।", { type: "poem" })];
async function open(browser, url, seed = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: "Asia/Kathmandu", permissions: ["notifications"], deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  const page = await ctx.newPage(), errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept());
  await ctx.route(/open-meteo|bigdatacloud|unpkg|trisambat|fonts\.g/, r => r.abort());
  await page.goto(url + "move.html"); await page.evaluate(([e, s]) => { localStorage.setItem("kabijwe.v1", JSON.stringify(Object.assign({ entries: e, settings: { signature: "~ परीक्षक" } }, s))); }, [ENTRIES, seed]);
  await page.goto(url); await page.fill("#su-name", "परीक्षक"); await page.fill("#su-user", "tester"); await page.fill("#su-pass", "pass12345"); await page.fill("#su-pass2", "pass12345");
  await page.click(".auth-btn"); await page.waitForSelector("#rc-done"); await page.click("#rc-done"); await page.waitForTimeout(300);
  return { ctx, page, errors };
}
const shot = async (page, n) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };

async function letterpad(browser) {
  const { ctx, page, errors } = await open(browser, LOCAL);
  const show = i => page.evaluate(i => window.MeroApp.openPostView(window.MeroApp.state.entries[i]), i);
  await show(0); await page.waitForTimeout(500);
  const text = () => page.locator("#activeBookPage").innerText();
  ok("nickname on the page, no fixed name", /परीक्षक/.test(await text()) && !/KABIJWE/.test(await text()));
  ok("footer shows place, weather and tithi", /काठमाडौँ · १०°C कुहिरो · .*पूर्णिमा/.test(await text()), (await page.locator(".lpg-info").innerText()).replace(/\n/g, " | "));
  ok("read-aloud icon is gone", await page.locator("#f2Speak").count() === 0);
  ok("handwriting font is loaded from the app itself", await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check("17px Kalam", "डायरी") && [...document.fonts].some(f => /Kalam/.test(f.family) && f.status === "loaded"); }));
  await shot(page, "page");

  // drag to turn
  const cdp = await ctx.newCDPSession(page), touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const drag = async (x0, x1, y, pic) => { await touch("touchStart", x0, y); for (let i = 1; i <= 10; i++) { await touch("touchMove", x0 + (x1 - x0) * i / 10, y - i); await page.waitForTimeout(25); } const n = await page.locator(".lpg-turn").count(); if (pic) await shot(page, pic); await touch("touchEnd"); await page.waitForTimeout(900); return n; };
  const title = () => page.locator("#activeBookPage h1").innerText();
  ok("dragging lifts the paper", await drag(350, 130, 480, "curl") === 1);
  ok("the page turned and the curl is cleaned up", await title() === "पहाडको बाटो" && await page.locator(".lpg-turn").count() === 0, await title());
  await page.evaluate(() => { document.querySelector(".post-view-shell").scrollTop = 700; }); await page.waitForTimeout(100);
  await drag(330, 290, 500); ok("a short drag falls back", await title() === "पहाडको बाटो" && await page.evaluate(() => document.querySelector(".post-view-shell").scrollTop > 600 && document.querySelector("#activeBookPage").style.visibility === ""));
  await drag(350, 120, 500, "curl-long"); ok("a long, scrolled page turns too", await title() === "एउटा सानो कविता");
  await drag(60, 330, 500); ok("dragging right goes back", await title() === "पहाडको बाटो");
  await page.evaluate(() => { document.querySelector("#bookPrev").click(); }); await page.waitForTimeout(1200); ok("the button turns the page", await title() === "आजको डायरी");
  await touch("touchStart", 350, 480); await touch("touchMove", 300, 482); await touch("touchMove", 200, 484); await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }); await page.waitForTimeout(800);
  ok("an interrupted drag leaves nothing stuck", await page.locator(".lpg-turn").count() === 0 && await page.evaluate(() => document.querySelector("#activeBookPage").style.visibility === ""));
  while (await title() !== "आजको डायरी") { await page.evaluate(() => document.querySelector("#bookPrev").click()); await page.waitForTimeout(1200); }

  // design panel
  await page.click("#bookCustomize"); await page.waitForTimeout(150); await shot(page, "panel");
  const T = n => page.locator(".lpg-tabs button", { hasText: n }).click(), css = v => page.evaluate(v => document.querySelector("#activeBookPage").style.getPropertyValue(v), v);
  ok("page stays visible above the panel", await page.evaluate(() => { const a = document.querySelector("#activeBookPage").getBoundingClientRect(), b = document.querySelector(".lpg-panel").getBoundingClientRect(); return b.top - a.top > 300 && b.bottom <= innerHeight + 1; }));
  for (const k of ["saf", "rekha", "mudra", "jun", "kuhiro", "kalo"]) { await page.click(`[data-theme-key="${k}"]`); if (process.env.SHOTS) { await page.waitForTimeout(150); await page.locator("#activeBookPage").screenshot({ path: `${process.env.SHOTS}/t-${k}.png` }).catch(() => {}); } ok("theme " + k, await page.evaluate(k => document.querySelector("#activeBookPage").dataset.theme === k, k)); }
  await page.click('[data-theme-key="mudra"]'); await T("अक्षर"); await page.click('[data-v="Tillana"]');
  await page.locator("#lpc-fs").evaluate(x => { x.value = 22; x.dispatchEvent(new Event("input", { bubbles: true })); });
  ok("font and size change", /Tillana/.test(await css("--lf")) && await css("--fs") === "22");
  await T("शिर"); await page.fill("#lpc-nick", "हिमाली <b>"); ok("nickname changes and is shown as plain text", (await page.locator(".lpg-hd b").innerText()) === "हिमाली <b>");
  ok("typing the nickname keeps the field focused", await page.evaluate(() => document.activeElement.id === "lpc-nick"));
  await T("फुटर"); await page.click('[data-i="sun"]'); ok("footer information can be chosen", /सूर्यास्त साँझ ५:१४/.test(await page.locator(".lpg-info").innerText())); await shot(page, "footer");
  await T("थिम"); await page.click('[data-theme-key="saf"]'); ok("each theme keeps its own settings", await css("--fs") === "17"); await page.click('[data-theme-key="mudra"]'); ok("and gets them back", await css("--fs") === "22");
  await page.click("[data-own]"); await page.click('[data-theme-key="jun"]'); await page.click("[data-done]"); await show(1); ok("a page's own design stays on that page", await page.evaluate(() => document.querySelector("#activeBookPage").dataset.theme === "mudra"));
  await page.waitForTimeout(400); await page.reload(); await page.waitForTimeout(900);
  ok("design survives a reload", await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("kabijwe.v1")); return s.settings.letterpad.k === "mudra" && s.settings.letterpad.t.mudra.fs === 22 && s.entries[0].pageStyle.lp.k === "jun"; }));
  ok("bad stored values cannot reach the page", await page.evaluate(() => { const s = window.MeroApp.state.settings; s.letterpad.t.mudra = { paper: "red;position:fixed", f: "x", mar: "9e9", orn: "zz" }; window.MeroApp.openPostView(window.MeroApp.state.entries[1]); const st = document.querySelector("#activeBookPage").getAttribute("style"); document.querySelector("#postViewDialog").close(); return !/fixed|9e9|'x'/.test(st); }));
  ok("no sideways overflow", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  // zoom, dark mode, add-later
  await page.evaluate(() => { delete window.MeroApp.state.settings.letterpad; document.body.classList.add("dark"); }); await show(1); ok("dark mode picks the black theme by itself", await page.evaluate(() => document.querySelector("#activeBookPage").dataset.theme === "kalo")); await shot(page, "dark");
  const w = () => page.evaluate(() => { const r = document.querySelector("#activeBookPage").getBoundingClientRect(); return Math.round(r.width); }), fs = () => page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("#activeBookPage h1")); return r.getBoundingClientRect().height; });
  const w1 = await w(), f1 = await fs(); await page.evaluate(() => document.querySelector("#bookZoomIn").click()); ok("zoom enlarges the writing, not the page width", Math.abs(await w() - w1) < 3 && await fs() > f1 * 1.15, `${w1}→${await w()} px, ${f1.toFixed(0)}→${(await fs()).toFixed(0)}`);
  ok("add-later button is with the other buttons", await page.locator(".book-actions .f3-addlater").count() === 1);
  await page.evaluate(() => document.querySelector("#postViewDialog").close());

  // one menu: ☰ and the bottom bar open the same page
  const active = () => page.evaluate(() => document.querySelector(".page.active").id);
  await page.evaluate(() => window.MeroApp.showPage("calendar")); await page.click("#menuToggle"); ok("☰ opens the menu page", await active() === "page-settings"); await page.waitForTimeout(200); await shot(page, "menu");
  await page.click("#menuToggle"); ok("☰ again goes back", await active() === "page-calendar");
  await page.click('.mobile-nav [data-page="settings"]'); ok("the bottom bar opens the same page", await active() === "page-settings" && /मेनु/.test(await page.locator('.mobile-nav [data-page="settings"]').innerText()));
  ok("menu: profile, then all 14 features, then search and settings", await page.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return document.querySelectorAll("[data-menu-page]").length === 14 && y("#profileCard") < y("#menuFeatures") && y("#menuFeatures") < y(".st-search") && y(".st-search") < y(".st-sections"); }));
  const pages = await page.evaluate(() => [...document.querySelectorAll("[data-menu-page]")].map(b => b.dataset.menuPage)), wrong = [];
  for (const k of pages) { await page.evaluate(() => window.MeroApp.showPage("settings")); await page.click(`[data-menu-page="${k}"]`); if (await active() !== "page-" + k) wrong.push(k); } ok("every feature opens from the menu", !wrong.length, wrong.join() || undefined);
  await page.evaluate(() => window.MeroApp.showPage("settings")); await page.fill("#stSearch", "खर्च"); await page.click("#stResults [data-sti]"); ok("menu search finds features", await active() === "page-expenses");
  await page.evaluate(() => { window.MeroApp.showPage("settings"); document.querySelector('[data-side="sky"]').click(); }); ok("a feature can be hidden from the menu", await page.locator('[data-menu-page="sky"]').count() === 0);
  await page.evaluate(() => { document.querySelector('[data-side="sky"]').click(); document.querySelector("#langToggle").click(); }); await page.waitForTimeout(400); await page.setViewportSize({ width: 320, height: 640 }); await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200); await shot(page, "menu-en");
  ok("menu fits a narrow phone in English", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".menu-grid small")].every(x => x.scrollWidth <= x.clientWidth + 1 && !/[ऀ-ॿ]/.test(x.textContent))), await page.evaluate(() => [...document.querySelectorAll(".menu-grid small")].map(x => x.textContent).join(", ")));
  ok("no page errors (letterpad)", !errors.length, errors.join("; ") || undefined); await ctx.close();
}

async function fingerprint(browser) {
  const { ctx, page, errors } = await open(browser, IP);
  await page.evaluate(() => new Promise(res => { const r = indexedDB.open("mero-diary-media", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => { const t = r.result.transaction("files", "readwrite"); t.objectStore("files").put(new Blob(["photo"]), "m1"); t.oncomplete = () => { r.result.close(); res(); }; }; }));
  ok("127.0.0.1 explains the block and offers the move", await page.evaluate(() => document.querySelector("#ftBio").disabled && !document.querySelector("#ftBioMove").hidden));
  const [pop] = await Promise.all([ctx.waitForEvent("page"), page.evaluate(() => document.querySelector("#ftBioMove").click())]);
  await pop.waitForSelector("#go:not([hidden])"); const say = await pop.locator("#msg").innerText();
  const copied = await pop.evaluate(() => new Promise(res => { const r = indexedDB.open("mero-diary-media", 1); r.onsuccess = () => { const g = r.result.transaction("files").objectStore("files").get("m1"); g.onsuccess = async () => res({ file: g.result && await g.result.text(), n: JSON.parse(localStorage.getItem("kabijwe.v1")).entries.length }); }; }));
  ok("diary and photos are copied to localhost", copied.n === 3 && copied.file === "photo", say);
  ok("the original is still at 127.0.0.1", await page.evaluate(() => JSON.parse(localStorage.getItem("kabijwe.v1")).entries.length === 3 && !!localStorage.getItem("mero.auth")));
  const [again] = await Promise.all([ctx.waitForEvent("page"), page.evaluate(() => document.querySelector("#ftBioMove").click())]); await again.waitForSelector("#go:not([hidden])");
  ok("an existing diary at localhost is never replaced", /पहिल्यै/.test(await again.locator("#msg").innerText()));

  const cdp = await ctx.newCDPSession(pop); await cdp.send("WebAuthn.enable"); await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  pop.on("dialog", d => d.accept()); await pop.goto(LOCAL); await pop.waitForSelector("#li-pass, .auth-wrap input[type=password]"); ok("no fingerprint button before it is turned on", await pop.locator("#li-bio").count() === 0);
  await pop.locator(".auth-wrap input[type=password]").fill("pass12345"); await pop.click(".auth-btn"); await pop.waitForFunction(() => !document.querySelector(".auth-wrap")); await pop.waitForTimeout(500);
  await again.close(); await pop.bringToFront();   // like a phone: the browser asks only in the tab in front
  await pop.evaluate(() => document.querySelector("#ftBio").click()); await pop.waitForFunction(() => !!localStorage.getItem("mero.auth.bio"), null, { timeout: 5000 }).catch(() => {});
  ok("fingerprint turns on at localhost", await pop.evaluate(() => window.MeroAuth.bio.enabled()), await pop.locator("#toast").innerText());
  await pop.evaluate(() => window.MeroAuth.lock()); await pop.waitForFunction(() => !document.querySelector(".auth-wrap"), null, { timeout: 5000 }).catch(() => {});
  ok("fingerprint opens the diary", await pop.locator(".auth-wrap").count() === 0);
  ok("no page errors (fingerprint)", !errors.length, errors.join("; ") || undefined); await ctx.close();
}

async function reminders(browser) {
  const soon = new Date(Date.now() + 22000).toISOString(), past = new Date(Date.now() - 3600e3).toISOString();
  const { ctx, page, errors } = await open(browser, LOCAL, { reminders: [{ id: "late", title: "छुटेको औषधि", dueAt: past, repeat: "daily" }, { id: "soon", title: "भेटघाट", dueAt: soon, repeat: "none" }] });
  await page.waitForTimeout(800);
  const fired = id => page.evaluate(id => window.MeroApp.state.reminders.find(r => r.id === id).fired === true, id);
  const shown = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => n.body));
  ok("a reminder missed while closed is shown on opening", await fired("late")); ok("a future one waits", !(await fired("soon")));
  await page.waitForFunction(() => window.MeroApp.state.reminders.find(r => r.id === "soon").fired, null, { timeout: 45000 }).catch(() => {});
  ok("an open app rings on time", await fired("soon"), Math.round((Date.now() - new Date(soon)) / 1000) + " s after");
  await page.waitForTimeout(500); const n = await shown(); ok("phone notifications are created", n.some(x => /भेटघाट/.test(x)), n.join(" | "));
  await page.evaluate(() => { document.querySelector('[data-page="reminders"]').click(); document.querySelector('[data-rem-done="late"]').click(); });
  ok("a daily reminder moves to the next day when done", await page.evaluate(() => { const r = window.MeroApp.state.reminders.find(r => r.id === "late"); return !r.fired && new Date(r.dueAt) > new Date(); }));
  ok("no page errors (reminders)", !errors.length, errors.join("; ") || undefined); await ctx.close();
}

(async () => {
  // the light headless shell always blocks notifications, the full browser does not
  const browser = await chromium.launch({ channel: "chromium" }), all = { letterpad, fingerprint, reminders }, only = process.argv.slice(2);
  await Promise.all(Object.entries(all).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => f(browser).catch(e => ok(k + " finished", false, e.message.split("\n").slice(0, 3).join(" ")))));
  await browser.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
