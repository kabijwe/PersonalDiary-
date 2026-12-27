/* My feed: endless list of my pages, friends' pages (answers of server.py are played back here), likes, comments, locked pages.
   Run:  python3 -m http.server 8765 --bind 127.0.0.1   and   node tests/feed.test.js   (SHOTS=dir saves pictures) */
const { chromium } = require("./daytime.js");
const URL0 = `http://localhost:${process.env.PORT || 8765}/`;
let pass = 0, fail = 0; const ok = (n, c, d) => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + n + (d !== undefined ? "  — " + d : "")); };
const PIC = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#8fa8bc"/><path d="M0 300 130 70 210 190 270 120 400 300z" fill="#e6edf1"/></svg>');
const DAY = 864e5, now = Date.now(), iso = t => new Date(t + 20700000).toISOString().slice(0, 10);
const LONG = "आज बिहानै डाँडासम्म हिँडेँ। हिमाल खुलेको थियो, हावा चिसो तर मन हल्का। ".repeat(6);
const ENTRIES = Array.from({ length: 34 }, (_, i) => { const t = now - i * DAY - 6e5; return { id: "e" + i, title: ["पहाडको बिहान", "पुराना साथीसँग", "<b>नयाँ</b>"][i % 3], content: i % 3 ? "चिया पिउँदै पुराना कुरा गर्‍यौँ।" : "**" + LONG + "**", date: iso(t), created: t, updated: t, type: "diary", mood: ["कृतज्ञ", "खुसी"][i % 2], tags: "बिहान हिमाल", visibility: i === 1 ? "friends" : "private", media: i === 0 ? [{ type: "image/svg+xml", data: PIC }] : [], context: { place: "Amargadhi", weatherTemp: "८°C", weatherCondition: "सफा आकाश" } }; });
Object.assign(ENTRIES[2], { locked: { iv: "x", ct: "y" }, content: "गोप्य कुरा" }); Object.assign(ENTRIES[3], { openOn: iso(now + 9 * DAY), content: "भविष्यको कुरा" });
const POSTS = Array.from({ length: 23 }, (_, i) => ({ id: 100 - i, author: i % 4 === 1 ? "बिक्रमादित्य" : "सीता <i>", code: i % 4 === 1 ? "KBJ-ME" : "KBJ-S", mine: i % 4 === 1, title: i % 2 ? "" : "फेवाको किनारमा " + i, content: i % 2 ? "छोटो कुरा" : LONG, mood: "खुसी", visibility: "friends", date: iso(now - i * DAY), time: "08:05", place: "पोखरा", likes: i, liked: false, comments: 1, media: [] }));

async function open(b, { lang = "ne", light = false, token = true, entries = ENTRIES, w = 390, h = 780 } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, timezoneId: "Asia/Kathmandu", deviceScaleFactor: process.env.SHOTS ? 2 : 1, serviceWorkers: "block" }), p = await ctx.newPage(); p.errors = []; p.calls = [];
  p.on("pageerror", e => p.errors.push(e.message)); await ctx.route(/open-meteo|bigdatacloud|unpkg|trisambat|fonts\.g|tile/, r => r.abort());
  await ctx.route("**/api/**", (r, q) => { const u = new URL(q.url()); p.calls.push(u.pathname + u.search); const j = x => r.fulfill({ json: x });
    if (u.pathname === "/api/feed") { if (p.down) return r.fulfill({ status: 503, json: { error: "PostgreSQL चलेको छैन।" } }); const at = +(u.searchParams.get("before") || "|0").split("|")[1], part = POSTS.slice(at, at + 10); return j({ posts: part, people: { "KBJ-S": { name: "सीता", avatar: "" } }, next: at + 10 < POSTS.length ? "2026-01-01|" + (at + 10) : null }); }
    if (u.pathname === "/api/posts/like") return j({ liked: true, likes: 6 }); if (u.pathname === "/api/posts/counts") return j({ posts: { e1: { likes: 3, comments: 1 } } });
    if (/comment/.test(u.pathname)) return j({ comments: [{ id: 1, name: "हरि", body: "राम्रो <b>", can_delete: true }, ...(q.method() === "POST" ? [{ id: 2, name: "म", body: q.postDataJSON().body, can_delete: true }] : [])] });
    return r.fulfill({ status: 503, json: { error: "x" } }); });
  await p.goto(URL0 + "move.html"); await p.evaluate(([e, l, t, th]) => { localStorage.setItem("kabijwe.v1", JSON.stringify({ entries: e, settings: { theme: th } })); localStorage.setItem("mero.lang", l); localStorage.setItem("mero.auth", JSON.stringify({ name: "बिक्रमादित्य", user: "x", salt: "0", hash: "0", created: new Date().toISOString() })); if (t) { localStorage.setItem("mero.server.token", "tok"); localStorage.setItem("mero.server.linked", "x"); } sessionStorage.setItem("mero.auth.session", "1"); }, [entries, lang, token, light ? "light" : "dark"]);
  await p.goto(URL0); await p.waitForFunction(() => window.MeroApp && window.MeroFeed); await p.waitForTimeout(500); await p.evaluate(l => { document.body.classList.toggle("dark", !l); MeroApp.showPage("feed"); }, light); await p.waitForTimeout(400); return p;
}
const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
const count = (p, box) => p.locator(box + " .fd-post").count();
const down = async (p, box) => { let was = -1, n = await count(p, box); const steps = [n]; while (n !== was) { was = n; await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(350); n = await count(p, box); if (n !== was) steps.push(n); } return steps; };

const PARTS = {
  async mine(b) {
    const p = await open(b); await shot(p, "fd-mine"); const first = p.locator("#feedMine .fd-post").first(), t = await first.innerText();
    ok("page shows place, weather, mood and words", /Amargadhi · ८°C सफा आकाश/.test(t) && /कृतज्ञ/.test(t) && /शब्द/.test(t) && /#बिहान #हिमाल/.test(t) && /^.*आज · /m.test(t), t.replace(/\n/g, " | ").slice(0, 130));
    ok("photo is shown", await first.locator("img").evaluate(i => i.complete && i.naturalWidth > 0)); ok("bold marks are not shown", !/\*\*/.test(t));
    ok("likes of a shared page", /♥ ३ · कमेन्ट १/.test(await p.locator('[data-post="e1"]').innerText()));
    ok("a locked page and a future letter stay closed", !/गोप्य|भविष्यको कुरा/.test(await p.innerText("#feedMine")) && /ताल्चामा/.test(await p.innerText('[data-post="e2"]')) && /भविष्यमा खुल्ने/.test(await p.innerText('[data-post="e3"]')));
    ok("titles are plain text", await p.locator("#feedMine h2 b").count() === 0); ok("four numbers on top", /३४/.test(await p.innerText("#feedStats")), (await p.innerText("#feedStats")).replace(/\n+/g, " "));
    const s = await down(p, "#feedMine"); ok("my pages come little by little, all of them", s[0] < 34 && s.at(-1) === 34 && new Set(await p.locator("#feedMine .fd-post").evaluateAll(a => a.map(x => x.dataset.post))).size === 34, s.join("→"));
    ok("months separate the list", await p.locator(".fd-month").count() >= 2, await p.locator(".fd-month").first().innerText());
    ok("tabs stay in reach while scrolled", await p.evaluate(() => { const r = document.querySelector(".fd-tabs").getBoundingClientRect(), t = document.elementFromPoint(r.left + 40, r.top + r.height / 2); return r.top >= 0 && r.top < 80 && !!t?.closest(".fd-tabs"); })); await shot(p, "fd-scrolled");
    await p.locator('[data-post="e30"]').click(); await p.waitForTimeout(300); ok("a tap opens the page", await p.locator("#postViewDialog[open] #activeBookPage").count() === 1); const y = await p.evaluate(() => scrollY); await p.evaluate(() => document.querySelector("#postViewDialog").close()); await p.waitForTimeout(2200);
    ok("closing it returns to the same place", Math.abs(await p.evaluate(() => scrollY) - y) < 3 && await count(p, "#feedMine") === 34);
    await p.evaluate(() => { MeroApp.state.entries.unshift(Object.assign({}, MeroApp.state.entries[5], { id: "new", title: "ताजा पाना", date: MeroApp.state.entries[0].date, created: Date.now(), updated: Date.now() })); }); await p.waitForTimeout(2300);
    ok("a new page appears by itself", /ताजा पाना/.test(await p.locator("#feedMine .fd-post").first().innerText()));
    ok("no sideways overflow, no errors (mine)", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !p.errors.length, p.errors.join());
  },
  async friends(b) {
    const p = await open(b); await p.click('[data-feed-tab="friends"]'); await p.waitForTimeout(400); await shot(p, "fd-friends"); const one = p.locator("#feedFriends .fd-post").first();
    const s = await down(p, "#feedFriends"); ok("friends' pages come little by little, all of them", s[0] < 23 && s.at(-1) === 23, s.join("→")); await p.evaluate(() => scrollTo(0, 0));
    ok("my own shared page is in the friends' feed", /बिक्रमादित्य · म/.test(await p.innerText("#feedFriends"))); ok("names are plain text", await p.locator("#feedFriends header i:not(.fd-mood i)").count() === 0);
    const short = (await one.innerText()).length; await one.locator(".fd-more").click(); ok("read all opens the text", (await one.innerText()).length > short + 100); await one.locator(".fd-more").click();
    await one.locator("[data-like]").click(); await p.waitForTimeout(150); ok("like", /♥ मन पर्‍यो ६/.test(await one.innerText()));
    await one.locator("[data-cmt]").click(); await p.waitForTimeout(150); await one.locator(".fr-cform input").fill("धन्यवाद"); await one.locator(".fr-cform button").click(); await p.waitForTimeout(200); ok("comment", /धन्यवाद/.test(await one.innerText()) && /कमेन्ट २/.test(await one.innerText())); await shot(p, "fd-comment");
    p.down = true; await p.click('[data-feed-tab="mine"]'); await p.click('[data-feed-tab="friends"]'); await p.waitForTimeout(300); ok("a failure is told, with a way to try again", /PostgreSQL/.test(await p.innerText("#feedFriends"))); p.down = false; await p.click("#feedFriends .fd-end button"); await p.waitForTimeout(300); ok("trying again works", await count(p, "#feedFriends") >= 10);
    ok("no errors (friends)", !p.errors.length, p.errors.join());
  },
  async money(b) {   // friends never get an amount
    const p = await open(b), c = x => p.evaluate(x => MeroFriends.noMoney(x), x);
    ok("the app's own money sentence goes, the rest stays", await c("साथी भेटियो। खर्च जम्मा रु ५००० भयो: खाजामा रु २०० र तरकारीमा रु ४,८००। अरू दिनभन्दा बढी। मन हल्का रह्यो।") === "साथी भेटियो। मन हल्का रह्यो।", await c("साथी भेटियो। खर्च जम्मा रु ५००० भयो: खाजामा रु २०० र तरकारीमा रु ४,८००। अरू दिनभन्दा बढी। मन हल्का रह्यो।"));
    ok("lines and the account form too", await c("• आज जम्मा रु ५०० खर्च भयो: खाजा ५००।\n• आज गएको ठाउँ: असन, करिब 2.5 कि.मि.।\n# आजको हिसाब\nखर्च जम्मा: ५००\n- खाजा ५००\nबाँकी: १,५००\n\nराम्रो दिन") === "• आज गएको ठाउँ: असन, करिब 2.5 कि.मि.।\n\nराम्रो दिन", await c("• आज जम्मा रु ५०० खर्च भयो: खाजा ५००।\n• आज गएको ठाउँ: असन, करिब 2.5 कि.मि.।\n# आजको हिसाब\nखर्च जम्मा: ५००\n- खाजा ५००\nबाँकी: १,५००\n\nराम्रो दिन"));
    ok("English and romanized", await c("Met Ram. Total spent today Rs 500: tea 500. More than usual. Good day. aaja 200 kharcha bhayo") === "Met Ram. Good day. aaja 200 kharcha bhayo".replace(" aaja 200 kharcha bhayo", ""), await c("Met Ram. Total spent today Rs 500: tea 500. More than usual. Good day. aaja 200 kharcha bhayo"));
    const keep = ["गुरु ५ जना आए।", "# आजको काम\nसकेको:\n- बिल तिर्ने\nबाँकी:\n- फोन गर्ने", "आज 3 ठाउँ घुमियो। १०.५ कि.मि. हिँडियो।", "समय खर्च गरेर ३ घण्टा पढेँ।"]; for (const k of keep) ok("not money, not touched: " + k.slice(0, 18), await c(k) === k, await c(k));
    POSTS[0].content = "चिया खाइयो। चियाको रु १२० तिरेँ। घाम राम्रो थियो।"; await p.click('[data-feed-tab="friends"]'); await p.waitForTimeout(400); const t = await p.locator("#feedFriends .fd-post").first().innerText(); ok("nor is it shown in the friends' feed", /घाम राम्रो/.test(t) && !/१२०|रु/.test(t), t); POSTS[0].content = LONG;
    const sent = []; await p.route("**/api/posts/sync", (r, q) => { sent.push(q.postDataJSON()); r.fulfill({ json: { shared: true, post_id: 1, have: [] } }); }); await p.evaluate(() => { const e = MeroApp.state.entries.find(e => e.visibility === "friends"); e.content = "बजार गएँ। आज जम्मा रु ९०० खर्च भयो।"; window.dispatchEvent(new CustomEvent("mero:entry-saved", { detail: e })); }); await p.waitForTimeout(300); ok("what is sent to the server has no amount, my own page keeps it", sent.length && sent.every(s => !/९००/.test(s.content)) && sent.some(s => s.content === "बजार गएँ।") && await p.evaluate(() => MeroApp.state.entries.some(e => /९००/.test(e.content))), JSON.stringify(sent));
    ok("no errors (money)", !p.errors.length, p.errors.join());
  },
  async other(b) {
    await Promise.all([
      (async () => { const p = await open(b, { light: true }); await shot(p, "fd-light"); await p.click('.fd-mine [data-feed-view="sum"]'); await p.waitForTimeout(200); ok("summary and graphs open", await p.locator("#page-feed .ins-stats").isVisible() && !await p.locator("#feedMine").isVisible()); await shot(p, "fd-sum"); await p.click(".fd-back"); ok("and close", await p.locator("#feedMine").isVisible()); ok("no errors (light)", !p.errors.length, p.errors.join()); })(),
      (async () => { const p = await open(b, { lang: "en", token: false, w: 360 }); await shot(p, "fd-en"); const left = (await p.innerText(".fd-tabs") + await p.innerText("#feedStats") + (await p.locator("#feedMine footer").allInnerTexts()).join() + await p.innerText(".fd-mine .fd-link")).replace(/#\S+/g, "").match(/[\u0900-\u097f]+/g); ok("English: buttons and labels", !left, left?.join()); await p.click('[data-feed-tab="friends"]'); await p.waitForTimeout(200); ok("without an online account: a way to connect", await p.locator("#feedFriends button").count() === 1 && !p.calls.some(c => /feed/.test(c)), await p.innerText("#feedFriends")); })(),
      (async () => { const p = await open(b, { entries: [] }); ok("an empty diary says what to do", /पहिलो पाना/.test(await p.innerText("#feedMine"))); ok("no errors (empty)", !p.errors.length, p.errors.join()); })()]);
  }
};
(async () => { const b = await chromium.launch(), only = process.argv.slice(2); await Promise.all(Object.entries(PARTS).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => f(b).catch(e => ok(k + " finished", false, e.message.split("\n").slice(0, 3).join(" "))))); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
