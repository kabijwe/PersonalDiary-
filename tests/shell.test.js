/* Menu drawer, one-screen home, My feed, back button, small map.
   Run: python3 -m http.server 8765 (repo root), then node tests/shell.test.js   (SHOTS=dir saves pictures) */
const { chromium } = require("./daytime.js");
const BASE = process.env.BASE || "http://localhost:8765/", SHOTS = process.env.SHOTS;
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (d ? "  — " + d : "")); };
const weather = { elevation: 1879, timezone: "Asia/Kathmandu", current: { time: "2026-12-06T12:00", temperature_2m: 14, relative_humidity_2m: 50, apparent_temperature: 13, weather_code: 1, wind_speed_10m: 8, wind_gusts_10m: 12, cloud_cover: 10, visibility: 9000 }, daily: { sunrise: ["2026-12-06T06:40"], sunset: ["2026-12-06T17:10"], temperature_2m_max: [18], temperature_2m_min: [6], precipitation_probability_max: [5] } };
async function open(browser, w, h, lang, theme) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: "Asia/Kathmandu", hasTouch: true }), p = await ctx.newPage(); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
  await p.route("**/api.open-meteo.com/**", r => r.fulfill({ json: weather })); await p.route(/air-quality|bigdatacloud|unpkg|trisambat|fonts\.g|tile/, r => r.abort());
  await p.goto(BASE + "move.html"); await p.evaluate(([lang, theme]) => {
    const at = (d, m = 0) => new Date(Date.now() - d * 864e5 - m * 6e4).toISOString(), day = i => at(i).slice(0, 10), M = ["शान्त", "खुसी", "उत्साहित", "सोचमग्न"];
    localStorage.setItem("mero.auth", JSON.stringify({ name: "राम", user: "ram", salt: "0", hash: "0", created: at(40) })); if (lang) localStorage.setItem("mero.lang", lang);
    localStorage.setItem("kabijwe.v1", JSON.stringify({
      entries: Array.from({ length: 24 }, (_, i) => ({ id: "e" + i, title: "आजको डायरी", content: "आज राम्रो दिन। रु ५००", type: "diary", date: day(i % 19), mood: M[i % 4], energy: 1 + i * 7 % 5, stress: 1 + i * 3 % 5, media: [], created: Date.now() - i * 864e5 })),
      reminders: [{ id: "r1", title: "औषधि खाने", dueAt: at(0, -1), category: "medicine" }],
      locationHistory: [0, 20, 45].map(m => ({ id: "g" + m, source: "gps", timestamp: Date.now() - m * 6e4, latitude: 27.7172 + m / 4000, longitude: 85.324, place: "काठमाडौँ", context: {} })),
      settings: { signature: "~ राम", theme } }));
  }, [lang, theme]);
  await p.addInitScript(() => sessionStorage.setItem("mero.auth.session", "1"));
  await p.goto(BASE); await p.waitForTimeout(1500); return p;
}
const active = p => p.evaluate(() => document.querySelector(".page.active").id.replace("page-", ""));
const shot = async (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });
// everything a page shows must end above the bottom bar, without scrolling
const fits = (p, last) => p.evaluate(s => { const n = document.querySelector(".mobile-nav").getBoundingClientRect().top, b = Math.max(...[...document.querySelectorAll(s)].map(x => x.getBoundingClientRect().bottom)); return { ok: b <= n + 1 && document.documentElement.scrollHeight <= innerHeight + 1, d: Math.round(n - b) + "px spare, page " + document.documentElement.scrollHeight + "/" + innerHeight }; }, last);

const T = {
  async menu(b) {
    const p = await open(b, 390, 780); await p.click("#menuToggle"); await p.waitForTimeout(300); await shot(p, "sh-menu");
    const m = await p.evaluate(() => { const d = document.querySelector("#menuDrawer"), r = d.getBoundingClientRect(); return { w: r.width / innerWidth, full: r.height === innerHeight, scroll: d.scrollHeight - d.clientHeight, n: d.querySelectorAll("button").length }; });
    ok("menu takes 80% of the screen", Math.abs(m.w - .8) < .01 && m.full, JSON.stringify(m)); ok("profile, 7 favourites, all features, settings, theme, language, lock and logout on one screen", m.n === 14 && m.scroll <= 0);
    ok("menu starts with the profile", await p.evaluate(() => { const d = document.querySelector("#menuDrawer"); return d.firstElementChild.matches(".md-me") && d.querySelector(".md-me b").textContent === "राम" && d.querySelector(".md-me i").textContent === "रा"; }));
    await p.mouse.click(30, 400); ok("a tap outside closes it", await p.locator("#menuDrawer[open]").count() === 0);
    const wrong = []; for (const k of await p.evaluate(() => { document.querySelector("#navMenu").click(); document.querySelector("[data-menu-all]").click(); return [...document.querySelectorAll("[data-menu-page]")].map(x => x.dataset.menuPage); })) { if (!await p.locator("#menuDrawer[open]").count()) { await p.click("#navMenu"); await p.click("[data-menu-all]"); } await p.click(`.md-grid [data-menu-page="${k}"]`); if (k === "book") { await p.evaluate(() => document.querySelector("#yearBook")?.close()); continue; } if (await active(p) !== k) wrong.push(k); }
    await p.click("#navMenu"); await p.click("[data-menu-all]"); ok("the grid of all features fits and holds 15", await p.evaluate(() => { const d = document.querySelector("#menuDrawer"); return d.querySelectorAll(".md-grid button").length === 15 && d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth + 1; })); ok("a feature once opened is not new any more", await p.locator(".md-grid .new").count() === 0);
    await p.fill(".md-find", "खर्च"); ok("search finds one", await p.locator(".md-grid button:visible").count() === 1); await p.click("[data-menu-edit]"); await p.click('.md-grid [data-menu-page="sky"]'); await p.click('.md-grid [data-menu-page="mind"]'); await p.click("[data-menu-back]"); ok("favourites are one's own choice", await p.evaluate(() => { const l = [...document.querySelectorAll(".md-list [data-menu-page]")].map(x => x.dataset.menuPage); return l.includes("sky") && !l.includes("mind") && l.length === 7; }));
    await p.click("[data-menu-all]"); await p.click("[data-menu-edit]"); for (const k of await p.evaluate(() => [...document.querySelectorAll('.md-grid [aria-pressed="false"]')].map(x => x.dataset.menuPage))) await p.click(`.md-grid [data-menu-page="${k}"]`); await p.click("[data-menu-back]"); await shot(p, "sh-menu-15");
    for (const h of [780, 640]) { await p.setViewportSize({ width: h === 640 ? 360 : 390, height: h }); await p.waitForTimeout(200); ok("all 15 can be starred and fit " + h, await p.evaluate(() => { const d = document.querySelector("#menuDrawer"), r = [...d.querySelectorAll(".md-list button")].map(x => x.getBoundingClientRect()); return r.length === 15 && d.scrollHeight <= d.clientHeight + 1 && r.at(-1).bottom <= d.querySelector(".md-more").getBoundingClientRect().top + 1; })); } await p.setViewportSize({ width: 390, height: 780 }); await p.keyboard.press("Escape");
    ok("bottom button opens the same menu and every feature opens", !wrong.length, wrong.join());
    await p.click("#navMenu"); await p.click('[data-menu-tool="profile"]'); ok("profile opens", await active(p) === "settings" && await p.locator("#profileCard").isVisible());
    await p.evaluate(() => MeroApp.showPage("home")); await p.click("#navMenu"); await p.click('[data-menu-tool="settings"]'); ok("settings opens with its groups", await active(p) === "settings" && await p.locator(".st-sec").count() >= 4);
    await p.click("#navMenu"); await p.waitForTimeout(350); const line = await p.evaluate(() => { const spread = a => Math.max(...a) - Math.min(...a), all = s => [...document.querySelectorAll(s)].map(x => x.getBoundingClientRect()); return [spread(all(".md-list button>span>*").map(r => r.left + r.width / 2)), spread(all(".md-list b").map(r => r.left)), spread(all(".md-list button").map(r => r.height))]; });
    ok("icons, names and rows line up", line.every(x => x < 1.5), line.join()); await p.keyboard.press("Escape");
    await p.click("#navMenu"); await p.click('[data-menu-tool="lock"]'); await p.waitForTimeout(500); ok("lock locks", await p.locator(".auth-wrap").count() === 1, await p.locator(".auth-logo").first().innerText().catch(() => "")); 
    await p.reload(); await p.waitForTimeout(900); const dark = () => p.evaluate(() => document.body.classList.contains("dark")), was = await dark(); await p.click("#navMenu"); await p.click('[data-menu-tool="theme"]'); ok("theme changes from the menu", await dark() !== was); await p.click("#navMenu"); await p.click('[data-menu-tool="lang"]'); await p.waitForTimeout(500); ok("language changes from the menu", await p.evaluate(() => document.documentElement.lang) === "en");
    await Promise.all([[390, 690, ""], [360, 640, ""], [412, 860, "light"]].map(async ([w, h, th]) => { const q = await open(b, w, h, "", th || "dark"); if (th) await q.evaluate(() => document.body.classList.remove("dark")); await q.click("#navMenu"); await q.waitForTimeout(350); await shot(q, `sh-menu-${h}`); ok(`menu fits ${w}×${h}`, await q.evaluate(() => { const d = document.querySelector("#menuDrawer"); return d.scrollHeight <= d.clientHeight + 1 && [...d.querySelectorAll("b")].every(x => x.scrollWidth <= x.clientWidth + 1); })); }));
    ok("no errors (menu)", !p.errors.length, p.errors.join());
  },
  async home(b) {
    await Promise.all([[390, 780], [412, 760], [390, 690], [360, 640], [360, 600], [412, 560], [390, 781, "small"], [390, 782, "large"], [360, 700, "xlarge"], [390, 720, "easy"]].map(async ([w, h, size]) => { const p = await open(b, w, h); if (size) { await p.evaluate(s => { if (s === "easy") document.documentElement.classList.add("f2-easy"); else document.documentElement.dataset.fontScale = s; }, size); await p.waitForTimeout(500); } const f = await fits(p, "#homeFeatures"); ok(`home fits one screen ${w}×${h} ${size || ""}`, f.ok, f.d + ", step " + (await p.getAttribute("#page-home", "data-fit") || 0));
      const sun = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), c = q(".sun-card"), g = q(".sun2-svg"), r = q(".sun2-rise"), e = q(".sun2-set"), a = q(".sun2-rise-t"), z = q(".sun2-set-t"); return { fill: g.width / c.width, mid: Math.abs((r.left + r.right + e.left + e.right) / 4 - (c.left + c.right) / 2), level: Math.abs(r.top - e.top), in: a.left >= c.left - 1 && z.right <= c.right + 1 && a.top >= c.top - 1, head: !!document.querySelector(".sun-card-heading") }; });
      ok(`sun drawing fills its card, centred, no heading ${w}×${h}`, sun.fill > .9 && sun.mid < 8 && sun.level < 1 && sun.in && !sun.head, JSON.stringify(sun)); ok("one write button", await p.locator("#homeDiaryFab:visible, #homeWrite:visible").count() === 1); await shot(p, `sh-home-${h}`);
      if (size) { await p.click("#navMenu"); await p.waitForTimeout(300); await shot(p, "sh-menu-" + size); ok("menu fits with letters " + size, await p.evaluate(() => { const d = document.querySelector("#menuDrawer"); return d.scrollHeight <= d.clientHeight + 1 && [...d.querySelectorAll("button b")].every(x => x.scrollWidth <= x.clientWidth + 1) && Math.abs(d.getBoundingClientRect().height - innerHeight) < 2; }), await p.evaluate(() => { const d = document.querySelector("#menuDrawer"); return d.scrollHeight + "/" + d.clientHeight; })); }
      if (h === 780) { ok("home shows the last footstep", /काठमाडौँ/.test(await p.innerText("#homeSteps")) && /३ पाइला/.test(await p.innerText("#homeSteps")), (await p.innerText("#homeSteps")).replace(/\n/g, " | ")); ok("write button is clear of the home row", await p.evaluate(() => document.querySelector("#homeWrite").getBoundingClientRect().bottom <= document.querySelector("#homeFeatures").getBoundingClientRect().top));
        await p.click("#homeSteps"); ok("footstep line opens footsteps", await active(p) === "records"); } ok("no errors (home)", !p.errors.length, p.errors.join()); }));
  },
  async gap(b) {
    // the home page must not stay tightened, and must not have an empty strip, whatever happened before it opened
    const state = p => p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { fit: document.querySelector("#page-home").dataset.fit, gap: Math.round(r(".loc-controls").top - r(".sun-card").bottom) }; }), good = s => s.fit === "" && s.gap < 14;
    await Promise.all([["plain", async () => {}],
      ["after a scrolled page", async p => { await p.evaluate(() => { MeroApp.showPage("records"); scrollTo(0, 900); }); await p.waitForTimeout(200); await p.evaluate(() => MeroApp.showPage("home")); }],
      ["after a banner went away", async p => { await p.evaluate(() => { const d = document.createElement("div"); d.id = "zz"; d.style.height = "250px"; document.querySelector("#main").prepend(d); dispatchEvent(new Event("resize")); }); await p.waitForTimeout(200); await p.evaluate(() => document.querySelector("#zz").remove()); }],
      ["after the keyboard", async p => { await p.setViewportSize({ width: 390, height: 420 }); await p.waitForTimeout(200); await p.setViewportSize({ width: 390, height: 823 }); }]
    ].map(async ([n, f]) => { const p = await open(b, 390, 823); await f(p); await p.waitForTimeout(500); const s = await state(p); ok("no empty strip on home: " + n, good(s), JSON.stringify(s)); }));
  },
  async feed(b) {
    await Promise.all([["", "dark"], ["", "light"], ["en", "dark"]].map(async ([lang, theme]) => { const p = await open(b, 390, 780, lang, theme); await p.evaluate(t => document.body.classList.toggle("dark", t === "dark"), theme); await p.evaluate(() => MeroApp.showPage("feed")); await p.click("[data-feed-view=sum]"); await p.waitForTimeout(300); const n = `sh-feed-${lang || "ne"}-${theme}`; await shot(p, n);
      const f = await fits(p, "#page-feed .ins-stats,#page-feed .ins-heat-card,#page-feed .ft-card,#page-feed .f3-expcard"); ok("feed cards fit one screen " + n, f.d[0] !== "-", f.d); ok("feed has all five cards", await p.locator("#page-feed :is(.ins-stats,.ins-heat-card,.ft-card)").count() >= 5);
      await p.evaluate(() => MeroApp.showPage("home")); await p.waitForTimeout(200); await shot(p, `sh-home-${lang || "ne"}-${theme}`); ok("no errors (feed)", !p.errors.length, p.errors.join()); }));
  },
  async back(b) {
    const p = await open(b, 390, 780), back = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(250); };
    await p.click('.mobile-nav [data-page="calendar"]'); await p.click('.mobile-nav [data-page="poetry"]'); await back(); ok("back from any page goes home", await active(p) === "home");
    await p.click("#navMenu"); await back(); ok("back closes the menu first", await p.locator("#menuDrawer[open]").count() === 0 && await p.locator("#exitBox[open]").count() === 0);
    await p.mouse.click(200, 90); await back(); ok("back on home asks", await p.locator("#exitBox[open]").count() === 1, (await p.innerText("#exitBox")).replace(/\n+/g, " | ")); ok("it shows today's reminder", /औषधि/.test(await p.innerText("#exitBox"))); await shot(p, "sh-exit");
    await p.click("[data-write]"); await p.waitForTimeout(400); ok("Write opens the editor", await p.locator("#editorDialog[open]").count() === 1);
    await back(); ok("back closes the editor", await p.locator("#editorDialog[open]").count() === 0 && await active(p) === "home");
    await p.mouse.click(200, 90); await back(); await p.click("[data-exit]"); await p.waitForTimeout(400); ok("Exit leaves the app", !/localhost:8765\/$/.test(p.url()), p.url()); ok("no errors (back)", !p.errors.length, p.errors.join());
  },
  async quick(b) {
    const p = await open(b, 320, 640, "en"); await shot(p, "sh-320");
    ok("top bar fits 320px", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector(".brand").getBoundingClientRect().right <= document.querySelector(".quick-btn").getBoundingClientRect().left + 1));
    await p.click(".quick-btn >> nth=0"); ok("first shortcut is expenses", await active(p) === "expenses"); await p.click(".quick-btn >> nth=1"); ok("second shortcut is Mero man", await active(p) === "mind");
    const r = await p.locator(".quick-btn >> nth=0").boundingBox(); await p.mouse.move(r.x + 9, r.y + 9); await p.mouse.down(); await p.waitForTimeout(700); await p.mouse.up(); ok("holding it asks what to put there", await p.locator("#quickChooser[open]").count() === 1); await shot(p, "sh-quick");
    await p.click('[data-q="calendar"]'); await p.click(".quick-btn >> nth=0"); ok("the new feature opens", await active(p) === "calendar"); await p.reload(); await p.waitForTimeout(900); ok("the choice is kept", await p.getAttribute(".quick-btn >> nth=0", "data-quick") === "calendar" && await p.getAttribute(".quick-btn >> nth=1", "data-quick") === "mind");
    await p.click("#menuToggle"); await p.waitForTimeout(350); await shot(p, "sh-menu-en"); ok("English menu fits 320px", await p.evaluate(() => { const d = document.querySelector("#menuDrawer"); return d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth + 1; })); ok("no errors (quick)", !p.errors.length, p.errors.join());
  },
  async map(b) {
    const p = await open(b, 390, 780), h = () => p.evaluate(() => Math.round(document.querySelector("#locationMap").getBoundingClientRect().height)); await p.click('.mobile-nav [data-page="records"]'); await p.waitForTimeout(500); const a = await h(); await shot(p, "sh-map"); await p.click("#rcMapSize"); await p.waitForTimeout(300); const c = await h(); await p.click("#rcMapSize"); await p.waitForTimeout(300);
    ok("map is small, grows and shrinks", a === 150 && c > 280 && await h() === 150, `${a} → ${c} → ${await h()}`); ok("no errors (map)", !p.errors.length, p.errors.join());
  }
};
(async () => { const b = await chromium.launch(), pick = process.argv.slice(2); await Promise.all(Object.entries(T).filter(([k]) => !pick.length || pick.includes(k)).map(([k, f]) => f(b).catch(e => ok(k + " finished", false, e.message.slice(0, 300))))); await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
