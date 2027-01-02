/* Letterpad, page curl, side menu, fingerprint and reminders.
   Run:  python3 -m http.server 8765 --bind 127.0.0.1   and   node tests/letterpad.test.js   (SHOTS=dir saves pictures) */
const { chromium } = (require("./calm"), require("playwright"));
const PORT = process.env.PORT || 8765, LOCAL = `http://localhost:${PORT}/`, IP = `http://127.0.0.1:${PORT}/`;
let pass = 0, fail = 0;
const ok = (n, c, d) => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + n + (d !== undefined ? "  — " + d : "")); };
const ctxInfo = { bsDate: "८ पुस २०८३", tithi: "पूर्णिमा", paksha: "शुक्ल पक्ष", weatherTemp: "१०°C", weatherCondition: "कुहिरो", place: "काठमाडौँ", sunset: "2026-12-23T17:14" };
const entry = (n, title, content, more) => Object.assign({ id: "e" + n, title, content, date: "2026-12-2" + n, type: "diary", visibility: "private", tags: "", media: [], created: n, updated: n, context: ctxInfo }, more);
const ENTRIES = [
  entry(1, "आजको दिनको डायरी", "आज बिहान कुहिरो बाक्लो थियो। घाम झुल्किँदा पारिको डाँडा सुनौलो देखियो।\nचिया खाँदै केही बेर चुपचाप बसेँ, मन हल्का भयो।\n\n#बिहान #हेमन्त"),
  entry(2, "पहाडको बाटो", "उकालो सकिएपछि फर्केर हेरेँ, गाउँ सानो देखियो।\n\n" + "साथीहरूसँग धेरै हाँसियो। फर्किँदा जून पछि पछि आइरह्यो।\n".repeat(40), { gratitude: ["परिवार"], energy: 4 }),
  entry(3, "एउटा सानो कविता", "जून झर्‍यो आँगनमा,\nमैले मुठी खोलेँ,\n\nउज्यालो बस्यो हातमा,\nर म केही बोलिनँ।", { type: "poem" })];
async function open(browser, url, seed = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: "Asia/Kathmandu", permissions: ["notifications"], deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  const page = await ctx.newPage(), errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept());
  await ctx.route(/open-meteo|bigdatacloud|unpkg|trisambat|fonts\.g/, r => r.abort());
  await page.goto(url + "move.html"); await page.evaluate(([e, s]) => { localStorage.setItem("kabijwe.v1", JSON.stringify(Object.assign({ entries: e, settings: { signature: "~ परीक्षक" } }, s))); }, [ENTRIES, seed]);
  await page.goto(url); await page.fill("#su-name", "परीक्षक"); await page.fill("#su-pass", "pass12345");
  await page.click(".auth-btn"); await page.waitForSelector("#rc-done"); await page.click("#rc-done"); await page.waitForTimeout(300);
  return { ctx, page, errors };
}
const shot = async (page, n) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };

async function letterpad(browser) {
  const { ctx, page, errors } = await open(browser, LOCAL);
  const show = i => page.evaluate(i => window.MeroApp.openPostView(window.MeroApp.state.entries[i]), i);
  ok("until something is chosen: Nepali paper, written by hand", await page.evaluate(() => { const d = document.createElement("div"); d.innerHTML = MeroApp.letterPage(MeroApp.state.entries[0], { number: 1, total: 1, settings: {}, entry: {} }); const a = d.firstElementChild; return a.dataset.theme === "lokta" && /Kalam/.test(a.style.getPropertyValue("--lf")); }));
  await page.evaluate(() => { MeroApp.state.settings.letterpad = { k: "auto" }; const E = MeroApp.state.entries; E.push({ ...E[1], id: "third", title: "तेस्रो पाना", content: "छोटो कुरा", date: "2099-01-01", created: Date.now() }); }); await show(0); await page.waitForTimeout(500);
  const text = () => page.locator("#activeBookPage").innerText();
  ok("nickname on the page, no fixed name", /परीक्षक/.test(await text()) && !/KABIJWE/.test(await text()));
  ok("footer shows place, weather and tithi", /काठमाडौँ · १०°C कुहिरो · .*पूर्णिमा/.test(await text()), (await page.locator("#postViewDialog .lpg-info").innerText()).replace(/\n/g, " | "));
  ok("read-aloud icon is gone", await page.locator("#f2Speak").count() === 0);
  ok("handwriting font is loaded from the app itself", await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check("17px Kalam", "डायरी") && [...document.fonts].some(f => /Kalam/.test(f.family) && f.status === "loaded"); }));
  await shot(page, "page");

  // drag to turn
  const cdp = await ctx.newCDPSession(page), touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const drag = async (x0, x1, y, pic) => { await touch("touchStart", x0, y); for (let i = 1; i <= 10; i++) { await touch("touchMove", x0 + (x1 - x0) * i / 10, y - i); await page.waitForTimeout(25); } const n = await page.locator("#postViewDialog .lpg-turn").count(); if (pic) await shot(page, pic); await touch("touchEnd"); await page.waitForTimeout(900); return n; };
  const title = () => page.locator("#activeBookPage h1").innerText();
  ok("dragging lifts the paper", await drag(350, 130, 480, "curl") === 1);
  ok("the page turned and the curl is cleaned up", await title() === "पहाडको बाटो" && await page.locator("#postViewDialog .lpg-turn").count() === 0, await title());
  await page.evaluate(() => { document.querySelector("#activeBookPage .lpg-bd").scrollTop = 200; }); await page.waitForTimeout(100);
  { const c = await page.evaluate(async () => { const b = document.querySelector("#activeBookPage .lpg-bd"), out = []; for (const y of [0, 37, 111, 143, 200]) { b.scrollTop = y; b.dispatchEvent(new Event("scroll")); await new Promise(r => requestAnimationFrame(r)); const m = /(\d+(?:\.\d+)?)px, rgb\(0, 0, 0\) \1px, rgb\(0, 0, 0\) (\d+(?:\.\d+)?)px/.exec(getComputedStyle(b).maskImage), top = m ? +m[1] : 0, end = m ? +m[2] : b.clientHeight, box = b.getBoundingClientRect(), z = box.height / b.offsetHeight, r = document.createRange(), w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); while (w.nextNode()) { r.selectNodeContents(w.currentNode); for (const q of r.getClientRects()) { const a = (q.top - box.top) / z, e = (q.bottom - box.top) / z; if (e > top + 2 && a < top - 2 || a < end - 2 && e > end + 2) out.push([y, a, e, top, end].map(Math.round).join("/")); } } } b.scrollTop = 200; return out; }); ok("no line is shown in half, wherever one stops", !c.length, c.slice(0, 4).join(" ")); }
  await drag(330, 290, 500); ok("a short drag falls back", await title() === "पहाडको बाटो" && await page.evaluate(() => document.querySelector("#activeBookPage .lpg-bd").scrollTop > 150 && document.querySelector("#activeBookPage").style.visibility === ""));
  await drag(350, 120, 500, "curl-long"); ok("a long, scrolled page turns too", await title() === "तेस्रो पाना"); ok("poems are not among the pages", await page.evaluate(() => { const e = MeroApp.state.entries.find(x => x.type === "poem"); document.querySelector("#postViewDialog").dataset.n = ""; return !!e && !document.querySelector("#activeBookPage").classList.contains("is-poem"); }));
  await drag(60, 330, 500); ok("dragging right goes back", await title() === "पहाडको बाटो");
  await page.evaluate(() => { document.querySelector("#bookPrev").click(); }); await page.waitForTimeout(1200); ok("the button turns the page", await title() === "आजको दिनको डायरी"); await page.evaluate(() => { const E = MeroApp.state.entries; E.splice(E.findIndex(x => x.id === "third"), 1); });
  await touch("touchStart", 350, 480); await touch("touchMove", 300, 482); await touch("touchMove", 200, 484); await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }); await page.waitForTimeout(800);
  ok("an interrupted drag leaves nothing stuck", await page.locator("#postViewDialog .lpg-turn").count() === 0 && await page.evaluate(() => document.querySelector("#activeBookPage").style.visibility === ""));
  while (await title() !== "आजको दिनको डायरी") { await page.evaluate(() => document.querySelector("#bookPrev").click()); await page.waitForTimeout(1200); }

  // design panel
  await page.click("#bookCustomize"); await page.waitForTimeout(150); await shot(page, "panel");
  const T = n => page.locator("#postViewDialog .lpg-tabs button", { hasText: n }).click(), css = v => page.evaluate(v => document.querySelector("#activeBookPage").style.getPropertyValue(v), v);
  ok("page stays visible above the panel", await page.evaluate(() => { const a = document.querySelector("#activeBookPage").getBoundingClientRect(), b = document.querySelector("#postViewDialog .lpg-panel").getBoundingClientRect(); return b.top - a.top > 300 && b.bottom <= innerHeight + 1; }));
  for (const k of ["saf", "rekha", "mudra", "jun", "kuhiro", "kalo", "kapi", "lokta", "akash", "samjhana", "kuna", "kitab"]) { await page.click(`#postViewDialog [data-theme-key="${k}"]`); if (process.env.SHOTS) { await page.waitForTimeout(150); await page.locator("#activeBookPage").screenshot({ path: `${process.env.SHOTS}/t-${k}.png` }).catch(() => {}); } ok("theme " + k, await page.evaluate(k => document.querySelector("#activeBookPage").dataset.theme === k, k)); }
  await page.click('#postViewDialog [data-theme-key="mudra"]'); await T("अक्षर"); await page.click('#postViewDialog [data-k="f"][data-v="Tillana"]');
  await page.locator("#postViewDialog #lpc-fs").evaluate(x => { x.value = 22; x.dispatchEvent(new Event("input", { bubbles: true })); });
  ok("font and size change", /Tillana/.test(await css("--lf")) && await css("--fs") === "22");
  await T("शिर"); await page.fill("#postViewDialog #lpc-nick", "हिमाली <b>"); ok("nickname changes and is shown as plain text", (await page.locator("#postViewDialog .lpg-hd b").innerText()) === "हिमाली <b>");
  ok("typing the nickname keeps the field focused", await page.evaluate(() => document.activeElement.id === "lpc-nick"));
  await T("फुटर"); await page.click('#postViewDialog [data-i="sun"]'); ok("footer information can be chosen", /सूर्यास्त साँझ ५:१४/.test(await page.locator("#postViewDialog .lpg-info").innerText())); await shot(page, "footer");
  await T("थिम"); await page.click('#postViewDialog [data-theme-key="saf"]'); ok("each theme keeps its own settings", await css("--fs") === "17"); await page.click('#postViewDialog [data-theme-key="mudra"]'); ok("and gets them back", await css("--fs") === "22");
  await page.click('#postViewDialog [data-scope="page"]'); await page.click('#postViewDialog [data-theme-key="jun"]'); await page.click("#postViewDialog [data-done]"); await show(1); ok("a page's own design stays on that page", await page.evaluate(() => document.querySelector("#activeBookPage").dataset.theme === "mudra"));
  await page.waitForTimeout(400); await page.reload(); await page.waitForTimeout(900);
  ok("design survives a reload", await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("kabijwe.v1")); return s.settings.letterpad.k === "mudra" && s.settings.letterpad.t.mudra.fs === 22 && s.entries[0].pageStyle.lp.k === "jun"; }));
  ok("bad stored values cannot reach the page", await page.evaluate(() => { const s = window.MeroApp.state.settings; s.letterpad.t.mudra = { paper: "red;position:fixed", f: "x", mar: "9e9", orn: "zz", hf: "a;b", ft: "<img src=x onerror=alert(1)>", shp: "x", frd: "1;" }; s.letterpad.sign = { w: 9, h: 9, d: "M0 0\"/><script>" }; s.letterpad.bg = "javascript:alert(1)"; s.letterpad.t.mudra.bg = true; s.letterpad.t.mudra.sg = "draw"; window.MeroApp.openPostView(window.MeroApp.state.entries[1]); const st = document.querySelector("#activeBookPage").getAttribute("style"); document.querySelector("#postViewDialog").close(); return !/fixed|9e9|'x'|a;b/.test(st) && !document.querySelector("#activeBookPage :is(script,img[src^=java],img[src=x])"); }));
  ok("no sideways overflow", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  // zoom, dark mode, add-later
  await page.evaluate(() => { window.MeroApp.state.settings.letterpad = { k: "auto" }; document.body.classList.add("dark"); }); await show(1); ok("dark mode picks the black theme by itself", await page.evaluate(() => document.querySelector("#activeBookPage").dataset.theme === "kalo")); await shot(page, "dark");
  const w = () => page.evaluate(() => { const r = document.querySelector("#activeBookPage").getBoundingClientRect(); return Math.round(r.width); }), fs = () => page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("#activeBookPage h1")); return r.getBoundingClientRect().height; });
  const w1 = await w(), f1 = await fs(); await page.evaluate(() => document.querySelector("#bookZoomIn").click()); ok("zoom enlarges the writing, not the page width", Math.abs(await w() - w1) < 3 && await fs() > f1 * 1.15, `${w1}→${await w()} px, ${f1.toFixed(0)}→${(await fs()).toFixed(0)}`);
  ok("add-later button is with the other buttons", await page.locator(".book-actions .f3-addlater").count() === 1);
  await page.evaluate(() => document.querySelector("#postViewDialog").close());

  ok("no page errors (letterpad)", !errors.length, errors.join("; ") || undefined); await ctx.close();
}

async function studio(browser) {
  const { ctx, page, errors } = await open(browser, LOCAL); await page.evaluate(() => window.MeroApp.showPage("letterpad")); await page.waitForTimeout(1000);
  const lp = sel => page.locator("#lpStage .lpg" + (sel || "")), T = n => page.locator("#lpPanel .lpg-tabs button", { hasText: n }).click(), set = (k, v) => page.click(`#lpPanel [data-k="${k}"][data-v="${v}"]`), css = v => page.evaluate(v => document.querySelector("#lpStage .lpg").style.getPropertyValue(v), v);
  const slide = (k, v) => page.locator("#lpc-" + k).evaluate((x, v) => { x.value = v; x.dispatchEvent(new Event("input", { bubbles: true })); }, v), has = c => page.evaluate(c => document.querySelector("#lpStage .lpg").matches(c), c);
  ok("one screen: page above, design below, buttons in reach", await page.evaluate(() => { const v = document.querySelector(".lp-view").getBoundingClientRect(), d = document.querySelector(".lp-do").getBoundingClientRect(), n = document.querySelector(".mobile-nav").getBoundingClientRect(); return v.height > 250 && d.bottom <= n.top + 1 && document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth; })); await shot(page, "studio");
  await page.click('#lpPanel [data-theme-key="lokta"]'); ok("theme shows at once", await has("[data-theme=lokta].lpg-lokta") && await lp(" .lpg-fr").count() === 0 && await lp(" svg").count() === 0);
  await T("अक्षर"); await set("hf", "Yatra One"); await set("ta", "justify"); await slide("hs", 2); await page.check("#lpc-dc"); ok("letters: title font and size, both edges, first letter", /Yatra/.test(await css("--hf")) && /Kalam|Martel/.test(await css("--lf")) && await css("--ta") === "justify" && await css("--hs") === "2" && await has(".lpg-dc"));
  await T("कागज"); await set("pat", "grid"); await set("edge", "holes"); await set("tex", "grad"); ok("paper: lines, holes, blended colour", await lp(" .lpg-grid").count() === 1 && await has(".lpg-e-holes.lpg-grad"));
  await page.locator("[data-photo]").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await page.screenshot() }); await page.waitForSelector("#lpStage .lpg-bg"); ok("own photo behind the page, kept small", await page.evaluate(() => { const v = window.MeroApp.state.settings.letterpad.bg; return /^data:image\/jpeg/.test(v) && v.length < 300000; }), await page.evaluate(() => Math.round(window.MeroApp.state.settings.letterpad.bg.length / 1024) + " KB")); await shot(page, "studio-photo");
  await T("घेरा"); await set("fr", "cor"); await slide("rad", 20); ok("frame", await lp(" .lpg-fr.cor").count() === 1 && await css("--rad") === "20");
  await T("फोटो"); await set("ph", "tape"); await set("php", "top"); ok("photo style, with an example photo", await has(".lpg-ph-tape") && await page.evaluate(() => { const b = document.querySelector("#lpStage .book-media"), t = document.querySelector("#lpStage .lpg-text"); return !!b.querySelector("img") && !!(b.compareDocumentPosition(t) & 4); })); await shot(page, "studio-tape");
  await T("फुटर"); await page.fill("#lpc-ft", "सधैँ हिँडिरहने"); await page.click("[data-sign]"); const box = await page.locator(".lpg-sign svg").boundingBox(); await page.mouse.move(box.x + 60, box.y + 80); await page.mouse.down(); for (let i = 1; i < 14; i++) await page.mouse.move(box.x + 60 + i * 11, box.y + 70 + 26 * Math.sin(i)); await page.mouse.up(); await shot(page, "sign"); await page.click(".lpg-sign [data-ok]"); await page.waitForTimeout(150);
  ok("signature drawn with a finger", await lp(" svg.lpg-sg path").count() === 1 && await page.locator(".lpg-sign").count() === 0); ok("own line in the footer", /सधैँ हिँडिरहने/.test(await lp(" footer").innerText())); await shot(page, "studio-sign");
  await T("थिम"); await page.evaluate(() => { window.prompt = () => "मेरो घर"; }); await page.click("[data-keep-theme]"); await page.waitForTimeout(100); const my = await page.evaluate(() => window.MeroApp.state.settings.letterpad.k); await page.click('#lpPanel [data-theme-key="saf"]'); await page.click(`#lpPanel [data-theme-key="${my}"]`); ok("own theme is kept with everything", my === "my1" && await has("[data-theme=my1].lpg-e-holes") && await lp(" .lpg-fr.cor").count() === 1 && /Yatra/.test(await css("--hf")));
  await page.click('#lpPanel [data-scope="poem"]'); ok("poems: the preview is a poem", await has(".is-poem")); await page.click('#lpPanel [data-theme-key="akash"]'); await page.click('#lpPanel [data-scope="all"]'); await page.waitForTimeout(400);
  ok("poems have their own look, other pages keep theirs", await page.evaluate(() => { const A = window.MeroApp, look = i => { A.openPostView(A.state.entries[i]); const k = document.querySelector("#activeBookPage").dataset.theme; document.querySelector("#postViewDialog").close(); return k; }; return look(2) === "akash" && look(0) === "my1" && look(1) === "my1"; }));
  // writing
  await page.click("#lpWrite"); await page.fill("#lpTitle", "नयाँ कविता"); await page.fill("#lpBody", "पहिलो हरफ\nदोस्रो हरफ"); ok("writing shows on the page", /नयाँ कविता[\s\S]*दोस्रो हरफ/.test(await lp().innerText())); await shot(page, "studio-write"); await page.click("#saveTemplate"); ok("kept for later", await page.evaluate(() => window.MeroApp.state.templates.at(-1).body.includes("दोस्रो")) && await page.locator("[data-template]").count() === 1);
  await page.evaluate(() => { window.print = () => { const b = document.querySelector("#lpPrint"); window.printed = { page: b.querySelectorAll(".lpg").length, text: b.innerText, alone: document.body.classList.contains("print-letter") }; window.dispatchEvent(new Event("afterprint")); }; }); await page.click("#printLetter"); await page.waitForFunction(() => window.printed); ok("PDF has only the page and cleans up", await page.evaluate(() => printed.page === 1 && printed.alone && /नयाँ कविता/.test(printed.text) && !document.querySelector("#lpPrint") && !document.body.classList.contains("print-letter")));
  await page.click("#lpShare"); await page.waitForSelector("#pageShare .ps-pics img", { timeout: 20000 }); ok("share makes a picture of the page", await page.locator("#pageShare .ps-pics img").count() === 1); await page.evaluate(() => document.querySelector("#pageShare").close());
  await page.click("#lpKeep"); await page.waitForTimeout(300); ok("the writing goes to the diary editor as a poem", await page.evaluate(() => document.querySelector("#editorDialog").open && document.querySelector("#entryTitle").value === "नयाँ कविता" && document.querySelector("#entryType").value === "poem")); await page.evaluate(() => document.querySelector("#editorDialog").close());
  await page.waitForTimeout(300); await page.reload(); await page.waitForTimeout(900); ok("everything survives a reload", await page.evaluate(() => { const s = window.MeroApp.state.settings.letterpad; return s.k === "my1" && !!s.own.my1 && !!s.sign && !!s.bg && s.by.poem.k === "akash"; }));
  await page.evaluate(() => { window.confirm = () => true; window.MeroApp.showPage("letterpad"); }); await page.waitForTimeout(200); await page.click("[data-drop]"); await page.waitForTimeout(250); ok("own theme can be deleted, pages fall back", await page.evaluate(() => !window.MeroApp.state.settings.letterpad.own.my1) && await has("[data-theme=rekha],[data-theme=kalo]"));
  ok("no page errors (studio)", !errors.length, errors.join("; ") || undefined); await ctx.close();
}

// the round mark can stand anywhere, save and undo are always in reach
async function mark(browser) {
  const { ctx, page, errors } = await open(browser, LOCAL); await page.evaluate(() => window.MeroApp.showPage("letterpad")); await page.waitForTimeout(400);
  const T = (n, h = "#lpPanel") => page.locator(h + " .lpg-tabs button", { hasText: n }).click(), set = (k, v) => page.click(`#lpPanel [data-k="${k}"][data-v="${v}"]`), S = () => page.evaluate(() => { const s = window.MeroApp.state.settings.letterpad; return s.t[s.k] || {}; });
  const at = () => page.evaluate(() => { const m = document.querySelector("#lpStage .lpg-seal").getBoundingClientRect(), a = document.querySelector("#lpStage .lpg").getBoundingClientRect(); return [(m.left + m.width / 2 - a.left) / a.width, (m.top + m.height / 2 - a.top) / a.height, m.width]; });
  await page.click('#lpPanel [data-theme-key="saf"]'); const seen = []; for (const n of await page.locator("#lpPanel .lpg-tabs button").allInnerTexts()) { await T(n); seen.push(await page.evaluate(() => { const r = document.querySelector("#page-letterpad [data-keep-all]").getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("[data-keep-all]") != null; })); } await page.locator("#lpStage .lpg-text").click({ position: { x: 20, y: 8 } }); await page.waitForTimeout(150); const sel = () => page.locator('#lpPanel .lpg-tabs [aria-selected="true"]').innerText(); ok("touching the writing brings what is changed most", await sel() === "सजिलो", await sel()); const z0 = await page.inputValue("#lpc-fs"); await page.click('#lpPanel [data-nudge="1"]'); ok("a step larger by one touch", +await page.inputValue("#lpc-fs") === +z0 + 1); await page.click('#lpPanel [data-nudge="-1"]'); await page.locator("#lpStage .lpg-hd b").click(); await page.waitForTimeout(150); ok("touching the name brings its settings", await sel() === "शिर", await sel()); ok("save is in reach on every tab", seen.length === 10 && seen.every(Boolean), seen.join());
  await T("गोल चिह्न"); ok("nothing to set while the mark is off", await page.locator("#lpPanel [data-k]").count() === 0); await page.check("#lpc-seal"); const where = {}; for (const k of ["tl", "tc", "tr", "bl", "bc", "br"]) { await set("slp", k); await page.waitForTimeout(60); where[k] = await at(); }
  ok("six fixed places", where.tl[0] < .3 && Math.abs(where.tc[0] - .5) < .05 && where.tr[0] > .7 && where.tl[1] < .3 && where.bl[1] > .7 && where.bl[0] < .3 && where.br[0] > .7, JSON.stringify(where)); ok("the preview shows the end of the page for a low mark", await page.evaluate(() => { const m = document.querySelector("#lpStage .lpg-seal").getBoundingClientRect(), v = document.querySelector(".lp-view").getBoundingClientRect(); return m.bottom <= v.bottom + 1 && m.top >= v.top; }));
  await set("sic", "heart"); await set("sst", "fill"); await page.locator("#lpc-ss").evaluate(x => { for (const v of [60, 70, 80]) { x.value = v; x.dispatchEvent(new Event("input", { bubbles: true })); } }); ok("sign, border and size", await page.locator("#lpStage .lpg-seal.fill svg").count() === 1 && (await at())[2] > where.br[2] * 1.6);
  await page.click("[data-undo]"); ok("undo takes a whole slide back, not the rest", !(await S()).ss && (await S()).sic === "heart"); 
  await set("slp", "tr"); const m = await page.locator("#lpStage .lpg-seal").boundingBox(); await page.mouse.move(m.x + 15, m.y + 15); await page.mouse.down(); await page.mouse.move(m.x - 85, m.y + 95, { steps: 6 }); await page.mouse.up(); const f = await S(), g = await page.locator("#lpStage .lpg-seal").boundingBox(); ok("dragged to a place of its own", f.slp === "free" && Math.abs(g.x - m.x + 100) < 5 && Math.abs(g.y - m.y - 80) < 5, JSON.stringify([f, m, g])); await shot(page, "mark");
  await set("sic", "letter"); await page.fill("#lpc-stx", "क्षराख"); ok("own letters, three at most", /^\S+$/.test(await page.locator("#lpStage .lpg-seal").innerText()) && (await page.locator("#lpStage .lpg-seal").innerText()) !== "क्षराखख"); await page.locator('[data-photo="logo"]').setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await page.screenshot() }); await page.waitForSelector("#lpStage .lpg-seal img"); ok("own photo in the mark, kept small", await page.evaluate(() => window.MeroApp.state.settings.letterpad.logo.length < 90000));
  await T("शिर"); await set("dp", "ttl"); await page.check("#lpc-dw"); ok("date above the title with its weekday", /बार, /.test(await page.locator("#lpStage .lpg-bd .lpg-dt").innerText())); await page.uncheck("#lpc-nm"); ok("name can be hidden", await page.locator("#lpStage .lpg-hd b").count() === 0); await T("रङ"); await page.locator("#lpc-tc").evaluate(x => { x.value = "#0055aa"; x.dispatchEvent(new Event("input", { bubbles: true })); }); ok("title has a colour of its own", await page.evaluate(() => getComputedStyle(document.querySelector("#lpStage h1")).color) === "rgb(0, 85, 170)");
  await page.click("[data-keep-all]"); ok("save writes at once and says so", await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("kabijwe.v1")).settings.letterpad; return s.t.saf.tc === "#0055aa" && !!s.logo; }) && /सेभ भयो/.test(await page.locator("[data-keep-all]").innerText()));
  // over an open page, with a finger
  await page.evaluate(() => window.MeroApp.openPostView(window.MeroApp.state.entries[1])); await page.waitForTimeout(200); const no = await page.locator(".book-navigation span").innerText(); await page.click("#bookCustomize"); await T("गोल चिह्न", "#postViewDialog"); const top0 = await page.evaluate(() => document.querySelector("#activeBookPage").getBoundingClientRect().top), r = await page.locator("#activeBookPage .lpg-seal").boundingBox(), cdp = await page.context().newCDPSession(page), t = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await t("touchStart", r.x + 12, r.y + 12); for (let i = 1; i < 8; i++) await t("touchMove", r.x + 12 - i * 14, r.y + 12 + i * 5); await t("touchEnd"); await page.waitForTimeout(500); const s = await page.locator("#activeBookPage .lpg-seal").boundingBox(); const top1 = await page.evaluate(() => document.querySelector("#activeBookPage").getBoundingClientRect().top); ok("a finger moves the mark, the page does not turn", Math.abs(s.x - r.x + 98) < 6 && Math.abs(s.y - r.y - 35) < 6 && Math.abs(top1 - top0) < 2 && await page.locator(".book-navigation span").innerText() === no, JSON.stringify([r, s])); await shot(page, "mark-read");
  await page.click("#postViewDialog [data-keep-all]"); ok("save closes the design over the page", await page.locator(".lpg-editing").count() === 0); await page.click("#bookShare"); await page.click('[data-how="one"]').catch(() => {}); await page.waitForSelector("#pageShare .ps-pics img", { timeout: 20000 }); await page.locator("#pageShare .ps-pics img").first().screenshot({ path: (process.env.SHOTS || "/tmp") + "/mark-share.png" });
  ok("no page errors (mark)", !errors.length, errors.join("; ") || undefined); await ctx.close();
}

async function square(browser) {
  const { ctx, page, errors } = await open(browser, LOCAL); const show = i => page.evaluate(i => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); window.MeroApp.openPostView(window.MeroApp.state.entries[i]); }, i);
  const size = () => page.evaluate(() => { const r = document.querySelector("#activeBookPage").getBoundingClientRect(); return [r.width, r.height]; }), pics = async () => { await page.click("#bookShare"); await page.click('[data-how="one"]'); await page.waitForSelector("#pageShare .ps-pics img", { timeout: 25000 }); await page.waitForTimeout(200); const r = await page.evaluate(() => Promise.all([...document.querySelectorAll("#pageShare .ps-pics img")].map(async i => { await i.decode(); return [i.naturalWidth, i.naturalHeight]; }))); return r; };
  await show(0); await page.waitForTimeout(300); const [w, h] = await size(); ok("a page is tall by itself", h > w * 1.3, `${w}×${h}`);
  const normal = await pics(); ok("the shared picture ends soon after the writing", normal.length === 1 && normal[0][1] < normal[0][0] * 1.2, normal.join()); await shot(page, "share-normal"); await page.evaluate(() => document.querySelector("#pageShare").close());
  await page.click("#bookZoomIn"); await page.click("#bookSquare"); await page.waitForTimeout(150); const [w1, h1] = await size(); ok("1:1 makes the page square, also from an enlarged page", Math.abs(w1 - h1) < 3, `${w1}×${h1}`); ok("the button shows it is on", await page.getAttribute("#bookSquare", "aria-pressed") === "true"); await shot(page, "square");
  const one = await pics(); ok("the shared picture is square", one.length === 1 && Math.abs(one[0][0] - one[0][1]) < 6, one.join()); await shot(page, "share-square"); await page.evaluate(() => document.querySelector("#pageShare").close());
  const cols = () => page.evaluate(() => getComputedStyle(document.querySelector("#activeBookPage .lpg-text")).columnCount), label = () => page.innerText("#bookSquare"), seen = [];
  for (let n = 2; n <= 4; n++) { await page.click("#bookSquare"); await page.waitForTimeout(80); seen.push(await label() + "=" + await cols()); } ok("next taps: 2:2, 3:3, 4:4 with so many columns", seen.join() === "२:२=2,३:३=3,४:४=4", seen.join());
  await page.click("#bookSquare"); const [w2, h2] = await size(); ok("the tap after 4:4 brings the page back", h2 > w2 * 1.3 && await cols() === "auto" && await label() === "१:१" && await page.getAttribute("#bookSquare", "aria-pressed") === "false");
  await show(1); await page.click("#bookSquare"); const long = await pics(); ok("a long page becomes several squares", long.length > 2 && long.every(x => Math.abs(x[0] - x[1]) < 3), long.length + " pictures"); await shot(page, "share-long");
  await page.evaluate(() => document.querySelector("#pageShare").close());
  for (let n = 2; n <= 4; n++) { await page.click("#bookSquare"); await page.waitForTimeout(120); const r = await page.evaluate(() => { const p = document.querySelector("#activeBookPage"), t = p.querySelector(".lpg-text"); return { over: t.scrollWidth - t.clientWidth, h: p.offsetHeight }; }); ok(`long page in ${n} columns stays inside the paper`, r.over <= 1, JSON.stringify(r)); await shot(page, "cols" + n); }
  const bt = () => page.evaluate(() => document.querySelector("#bookSquare").getBoundingClientRect().top), was = await bt(); for (let i = 0; i < 4; i++) await page.click("#bookSquare"); await page.click("#bookSquare"); ok("the button is still on the screen on a long page", await bt() > 0 && await bt() < 844, `${was} → ${await bt()}`); for (let i = 0; i < 5; i++) await page.click("#bookSquare");
  const c4 = await pics(); ok("a page with columns is shared as one picture", c4.length === 1, c4.join()); await shot(page, "share-cols"); await page.evaluate(() => document.querySelector("#pageShare").close());
  await page.waitForTimeout(400); await page.reload(); await page.waitForTimeout(900); await show(1); ok("the columns are remembered", await cols() === "4" && await label() === "४:४");
  ok("no page errors (square)", !errors.length, errors.join("; ") || undefined); await ctx.close();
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
  await pop.locator(".auth-wrap input[type=password]").fill("pass12345"); await pop.click(".auth-btn"); await pop.click("#of-no"); await pop.waitForFunction(() => !document.querySelector(".auth-wrap")); await pop.waitForTimeout(500);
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
  await page.evaluate(() => { document.querySelector('[data-page="reminders"]').click(); }); ok("and it rings", await page.locator(".rg-on[open]").count() === 1); await page.evaluate(() => MeroRinger.close("soon")); await page.click('#din [data-c="rlate"]');
  ok("a daily reminder moves to the next day when done", await page.evaluate(() => { const r = window.MeroApp.state.reminders.find(r => r.id === "late"); return !r.fired && new Date(r.dueAt) > new Date(); }));
  ok("no page errors (reminders)", !errors.length, errors.join("; ") || undefined); await ctx.close();
}

(async () => {
  // the light headless shell always blocks notifications, the full browser does not
  const browser = await chromium.launch({ channel: "chromium" }), all = { letterpad, studio, mark, square, fingerprint, reminders }, only = process.argv.slice(2);
  await Promise.all(Object.entries(all).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => f(browser).catch(e => ok(k + " finished", false, e.message.split("\n").slice(0, 3).join(" ")))));
  await browser.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
