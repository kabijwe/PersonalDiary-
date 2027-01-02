/* UI smoke test for Mero Diary (composer-redesign).
   Run:  python3 -m http.server 8765   (from the repo root, in another terminal)
         node tests/ui.test.js
   Needs Playwright with Chromium. Network APIs are mocked; nothing leaves the machine. */
const { chromium } = (require("./calm"), require("playwright"));
const BASE = process.env.BASE || "http://localhost:8765/";
let pass = 0, fail = 0;
const ok = (n, c, d) => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + n + (d ? "  — " + d : "")); };

async function setup(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Kathmandu" });
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", d => d.accept());
  await page.route("**/api.open-meteo.com/**", r => r.fulfill({ json: { elevation: 1879, timezone: "Asia/Kathmandu", current: { time: "2026-12-06T12:00", temperature_2m: 14, relative_humidity_2m: 50, apparent_temperature: 13, weather_code: 1, wind_speed_10m: 8.2, wind_direction_10m: 270, wind_gusts_10m: 15, cloud_cover: 10, precipitation: 0, surface_pressure: 810, dew_point_2m: 3, visibility: 20000 }, daily: { time: ["2026-12-06"], temperature_2m_min: [4], temperature_2m_max: [17], sunrise: ["2026-12-06T06:50"], sunset: ["2026-12-06T17:20"], precipitation_probability_max: [0] } } }));
  await page.route(/air-quality|bigdatacloud|unpkg|trisambat|fonts\.g/, r => r.abort());
  await page.goto(BASE); await page.waitForTimeout(900);
  return { ctx, page, errors };
}
const go = (page, n) => page.evaluate(n => document.querySelector(`.nav-item[data-page="${n}"]`).click(), n);

(async () => {
  const browser = await chromium.launch();
  const { ctx, page, errors } = await setup(browser);

  // local account
  ok("signup screen shown on first open", await page.locator("#su-name").count() === 1);
  const logo = () => page.locator(".auth-logo").innerText();
  await page.fill("#su-name", "Ram Thapa"); ok("signup logo follows the typed name", await logo() === "रा", await logo());
  ok("first letters", await page.evaluate(() => ["राम", "Shyam", "Bikramaditya", "Kabijwe", "Sita"].map(window.meroInitial).join()) === "रा,श्या,बि,क,सि");
  await page.fill("#su-name", "परीक्षक");
  await page.fill("#su-pass", "pass12345");
  await page.click(".auth-btn"); await page.waitForTimeout(2500);
  ok("recovery code shown", await page.locator("#rc-done").count() === 1);
  await page.click("#rc-done"); await page.waitForTimeout(500);
  ok("app unlocked", await page.locator(".auth-wrap").count() === 0);

  // home feature row
  ok("home row: 5 features + all, fits without scrolling", await page.evaluate(() => { const r = document.querySelector("#homeFeatures"); return r.children.length === 6 && r.scrollWidth <= r.clientWidth && [...r.querySelectorAll("small")].every(x => x.scrollWidth <= x.clientWidth + 1); }));
  ok("home row is last on the page and the quote card is gone", await page.evaluate(() => document.querySelector("#page-home").lastElementChild.id === "homeFeatures" && !document.querySelector("#f2Quote")));
  await page.evaluate(() => window.scrollTo(0, 99999)); await page.waitForTimeout(200);
  ok("write button does not cover the home row", await page.evaluate(() => document.querySelector("#homeWrite").getBoundingClientRect().bottom <= document.querySelector("#homeFeatures").getBoundingClientRect().top && document.querySelector("#homeDiaryFab").hidden));
  await page.click('[data-home-feature="expenses"]');
  ok("home row opens a feature", await page.locator("#page-expenses.active").count() === 1);
  await go(page, "home"); await page.click('[data-home-feature="all"]');
  ok("home row सबै opens the menu", await page.locator("#menuDrawer[open]").count() === 1); await page.keyboard.press("Escape");

  // composer
  await page.click("#homeWrite"); await page.waitForTimeout(500);
  ok("composer opens", await page.evaluate(() => document.querySelector("#editorDialog").open));
  ok("mood section moved out of composer", await page.evaluate(() => getComputedStyle(document.querySelector("#editorDialog .cmp-mind")).display === "none"));
  await page.fill("#entryTitle", "परीक्षण पाना"); await page.fill("#entryContent", "यो परीक्षण हो।");
  await page.click(".cmp-save"); await page.waitForTimeout(700);
  const e = await page.evaluate(() => JSON.parse(localStorage.getItem("kabijwe.v1")).entries[0]);
  ok("entry saved without default mood", e && e.title === "परीक्षण पाना" && !e.mood && e.energy == null, JSON.stringify({ m: e?.mood, en: e?.energy }));

  // मेरो मन
  await go(page, "mind"); await page.waitForTimeout(400);
  ok("mind: 5 usual moods, all 9 one tap away", await page.locator("#page-mind [data-mm]").count() === 5 && await page.click("#page-mind [data-all]").then(() => page.locator("#page-mind [data-mm]").count()) === 9);
  await page.click('#page-mind [data-mm="खुसी"]'); await page.click("#mrKeep"); await page.click('#page-mind [data-dr="sleep"]'); await page.click('.dr [data-h="7"]'); await page.click('.dr [data-to="3"]');
  await page.fill("#drGrat", "घाम"); await page.click(".dr [data-ok]"); await page.waitForTimeout(500); await page.click(".dr [data-x]");
  const md = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("kabijwe.v1")); const d = Object.values(s.mind?.days || {})[0]; return d; });
  ok("mind saved mood/energy/sleep/gratitude", md && md.mood === "खुसी" && md.energy > 0 && md.sleep === 7 && md.grat[0] === "घाम", JSON.stringify(md));

  // patro
  await go(page, "calendar"); await page.waitForTimeout(700);
  ok("patro month grid rendered", await page.locator(".pt-day").count() >= 29);
  ok("1 Mangsir 2083 = 17 Nov 2026", await page.evaluate(() => new Date(MeroPatro.bsToAd(2083, 8, 1)).toISOString().slice(0, 10)) === "2026-11-17");
  ok("6 Dec 2026 = 20 Mangsir 2083", await page.evaluate(() => { const r = MeroPatro.adToBs(Date.UTC(2026, 11, 6)); return r.year === 2083 && r.month === 8 && r.day === 20; }));
  await page.click(".pt-day.today"); await page.waitForTimeout(300);
  ok("tapping a date opens the small popover", await page.locator(".pt-pop").count() === 1);
  await page.click('.pt-pop [data-pp="full"]'); await page.waitForTimeout(300);
  ok("पूरा विवरण opens the day dialog", await page.evaluate(() => document.querySelector("#ptDayDialog")?.open));
  await page.click("#ptDayDialog [data-close]");

  // sky
  await go(page, "sky"); await page.waitForTimeout(600);
  if (await page.locator("#s3Flat").isVisible()) { await page.click("#s3Flat"); await page.waitForTimeout(500); }   // the 3D drawing has its own test (sky.test.js)
  ok("solar system drawn (Sun + 9 planets incl. Pluto)", await page.locator("#skySvg .s2-pl").count() === 10);
  await page.click('[data-skyview="earth"]'); await page.waitForTimeout(400);
  ok("earth-centre view: Earth + Sun, Moon, 8 planets, Rahu, Ketu", await page.locator("#skySvg .s2-pl").count() === 13);
  await page.click('[data-skyjump="3600000"]'); await page.waitForTimeout(1600);
  ok("+1 hour moves the clock", /\+१ घण्टा/.test(await page.locator("#skyBadge").textContent()));
  await page.click('[data-skytab="chakra"]'); await page.waitForTimeout(300);
  await page.click("#skyAROpen"); await page.waitForTimeout(300);
  ok("3D sky view opens", await page.locator("#skyAR:not([hidden])").count() === 1);
  await page.click("#skyAR #goDrag"); await page.waitForTimeout(900);
  ok("3D sky view shows a body card and planet chips", await page.locator("#skyAR #chips button").count() === 10 && (await page.locator("#skyAR #card").textContent()).length > 5);
  await page.click("#skyAR #back"); await page.waitForTimeout(400);
  ok("3D sky view closes back to आकाश", await page.locator("#skyAR[hidden]").count() === 1);
  ok("chakra drawn with lagna and 9 grahas", await page.locator("#skySvg .sky-gl").count() === 9 && await page.locator(".sky-lagna").count() === 1);
  ok("graha table has 10 rows (lagna + 9)", await page.locator("#skyTable tbody tr").count() === 10);

  // friends page without server.py
  await page.evaluate(() => MeroApp.showPage("friends")); await page.waitForTimeout(800);
  ok("friends page explains how to start the server when it is not running", /naya\.sh/.test(await page.locator("#friendsRoot").innerText()));

  // settings
  await go(page, "settings"); await page.waitForTimeout(500);
  ok("profile card shows local name", (await page.locator("#profName").innerText()) === "परीक्षक");
  await page.evaluate(() => { const d = document.querySelector(".st-sec[data-sec=text]"); if (d) d.open = true; });
  await page.click('[data-seg-for="settingFontScale"] [data-v="large"]');
  ok("font size segment applies", await page.evaluate(() => document.querySelector("#settingFontScale").value) === "large");
  await page.click('[data-seg-for="settingFontScale"] [data-v="normal"]');

  // menu profile + logout
  await go(page, "home"); await page.click("#menuToggle"); await page.click('[data-menu-tool="settings"]'); await page.waitForTimeout(300);
  ok("menu shows profile", (await page.locator("#profName").innerText()) === "परीक्षक");
  await page.click("#navMenu"); await page.click('[data-menu-tool="out"]'); await page.waitForTimeout(1500);
  await page.waitForFunction(() => !document.querySelector("#meroWait"));
  ok("logout returns to the password screen", await page.locator(".auth-wrap").count() === 1);
  ok("login logo is the first letter of the name", await logo() === "प", await logo());

  ok("no horizontal scroll at 390px", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok("no JS errors", errors.length === 0, errors.join(" | "));
  await ctx.close(); await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
