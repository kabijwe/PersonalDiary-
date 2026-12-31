// Look and colours: every page, tab and sheet follows light mode; the chosen palette survives a reload.
// Usage: python3 -m http.server 8765 --bind 127.0.0.1 &  node tests/theme.test.js
const { chromium } = (require("./calm"), require("playwright")); const BASE = process.env.BASE || "http://localhost:8765/", SHOTS = process.env.SHOTS;
let pass = 0, fail = 0; const ok = (n, c, d = "") => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  — " + d)); };
async function open(b, theme, scheme) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Kathmandu", colorScheme: scheme || "light" }), p = await ctx.newPage(); p.errors = []; p.on("pageerror", e => p.errors.push(e.message)); p.on("dialog", d => d.accept());
  await p.route(/open-meteo|bigdatacloud|unpkg|trisambat|fonts\.g|tile/, r => r.abort());
  await p.goto(BASE + "move.html"); await p.evaluate(theme => {
    const day = i => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    localStorage.setItem("mero.auth", JSON.stringify({ name: "राम", user: "ram", salt: "0", hash: "0", created: new Date().toISOString() }));
    localStorage.setItem("kabijwe.v1", JSON.stringify({ entries: Array.from({ length: 12 }, (_, i) => ({ id: "e" + i, title: "डायरी " + i, content: "आज राम्रो दिन। रु ५००", type: "diary", date: day(i), mood: ["शान्त", "खुसी"][i % 2], media: [], created: Date.now() - i * 864e5 })), settings: { theme, darkDefault2: 1 } }));
  }, theme || "dark"); await p.addInitScript(() => sessionStorage.setItem("mero.auth.session", "1")); await p.goto(BASE); await p.waitForTimeout(1200); return p;
}
const press = (p, sel) => p.evaluate(s => { MeroApp.showPage("settings"); document.querySelector(s).click(); }, sel).then(() => p.waitForTimeout(250));
const look = p => p.evaluate(() => { const s = MeroApp.state.settings, c = x => getComputedStyle(x); return { dark: document.body.classList.contains("dark"), theme: s.theme, bg: c(document.body).backgroundColor, accent: c(document.documentElement).getPropertyValue("--theme-accent").trim(), bar: document.querySelector('meta[name="theme-color"]').content, native: c(document.documentElement).colorScheme, on: document.querySelector('[data-seg-for="settingTheme"] .on')?.dataset.v }; });
// large dark areas and unreadable text inside one element; the sky drawing, photos and accent buttons are meant to be dark
const dark = (p, root) => p.evaluate(root => { const rgb = c => (c.match(/[\d.]+/g) || [0, 0, 0, 0]).map((v, i) => c.startsWith("color(srgb") && i < 3 ? v * 255 : +v), lum = m => m[0] * .3 + m[1] * .59 + m[2] * .11, out = new Set();
  document.querySelectorAll(root + "," + root + " *").forEach(e => { if (e.closest(".sky-stage,.s2-stage,.ar-card,.sa-card,svg,img,.toast,canvas,.prof-card,.pf-card,.st-profile,.lpg-themes i,.ft-themes i,.lpg-pal,.lpg-stage,[class*=cover]")) return; const r = e.getBoundingClientRect(); if (r.width < 30 || r.height < 16) return; const c = getComputedStyle(e), m = rgb(c.backgroundColor); if (!e.matches("button.on") && (m[3] ?? 1) > .5 && lum(m) < 80 && Math.max(...m.slice(0, 3)) - Math.min(...m.slice(0, 3)) < 70) out.add(e.tagName + "." + e.className + " " + c.backgroundColor);
    if ([...e.childNodes].some(t => t.nodeType === 3 && t.data.trim())) { let q = e, b = [255, 255, 255]; while (q) { const s = getComputedStyle(q), x = rgb(s.backgroundColor); if (s.backgroundImage !== "none") return; if ((x[3] ?? 1) > .5) { b = x; break; } q = q.parentElement; } if (Math.abs(lum(rgb(c.webkitTextFillColor)) - lum(b)) < 45) out.add("text " + e.tagName + "." + e.className + " " + c.webkitTextFillColor); } }); return [...out].slice(0, 8); }, root);
const part = {
  async keep(b) {
    { const c = await b.newContext({ serviceWorkers: "block" }), p = await c.newPage(), at = async set => { await p.goto(BASE + "move.html"); await p.evaluate(set => { localStorage.clear(); if (set) localStorage.setItem("kabijwe.v1", JSON.stringify(set)); }, set); await p.goto(BASE); await p.waitForFunction(() => window.MeroApp?.state?.settings?.theme && document.documentElement.style.getPropertyValue("--accent")); await p.waitForTimeout(600); return p.evaluate(() => [MeroApp.state.settings.theme, MeroApp.state.settings.accent.toLowerCase(), document.body.classList.contains("dark")].join()); };
      let g = await at(null); ok("a new diary wears the green forest", g === "light,#2e7d32,false", g); g = await at({ entries: [{ id: "a", title: "x", content: "y", createdAt: new Date().toISOString() }], settings: { theme: "dark", darkDefault2: 1, accent: "#c40014" } }); ok("a used diary keeps its own look", g === "dark,#c40014,true", g); await c.close(); }
    for (const [name, wantDark] of [["रात्रि निलो", true], ["हिमाल सेतो", false]]) { const p = await open(b); await press(p, `[data-theme-preset="${name}"]`); const a = await look(p); await p.reload(); await p.waitForTimeout(1000); const z = await look(p); ok(`“${name}” is the same after a reload`, a.dark === wantDark && JSON.stringify(a) === JSON.stringify(z), JSON.stringify([a, z])); await p.context().close(); }
    const p = await open(b); await press(p, '[data-seg-for="settingTheme"] [data-v="light"]'); let l = await look(p); ok("light: page, phone bar, native controls and button all change", !l.dark && l.bg === "rgb(255, 255, 255)" && l.bar === "rgb(255, 255, 255)" && l.native === "light" && l.on === "light", JSON.stringify(l));
    await p.evaluate(() => { for (const [i, v] of [["settingAccent", "#1e88e5"], ["settingLightBg", "#fff4e0"]]) { const e = document.getElementById(i); e.value = v; e.dispatchEvent(new Event("change", { bubbles: true })); } }); await p.waitForTimeout(300); l = await look(p); ok("a picked colour applies at once", l.accent === "#1e88e5" && l.bg === "rgb(255, 244, 224)", JSON.stringify(l));
    await press(p, "#themeToggle"); l = await look(p); ok("the button at the top and settings agree", l.dark && l.on === "dark" && l.native === "dark", JSON.stringify(l));
    await press(p, '[data-seg-for="settingTheme"] [data-v="system"]'); const s1 = await look(p); await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(250); const s2 = await look(p); ok("“फोनअनुसार” follows the phone", !s1.dark && s2.dark && s2.on === "system", JSON.stringify([s1, s2])); ok("no errors (keep)", !p.errors.length, p.errors.join());
  },
  async light(b) {
    const p = await open(b, "dark"); await press(p, '[data-seg-for="settingTheme"] [data-v="light"]');
    for (const g of await p.evaluate(() => [...document.querySelectorAll("section.page")].map(x => x.id.slice(5)))) {
      await p.evaluate(g => { MeroApp.showPage(g); document.querySelectorAll(`#page-${g} details`).forEach(d => d.open = true); }, g); await p.waitForTimeout(200); const bad = await dark(p, "#page-" + g);
      const tabs = g === "settings" ? 0 : await p.evaluate(g => document.querySelectorAll(`#page-${g} :is([class*=tabs],[class*=seg]) button`).length, g);
      for (let i = 0; i < tabs; i++) { const did = await p.evaluate(([g, i]) => { const x = document.querySelectorAll(`#page-${g} :is([class*=tabs],[class*=seg]) button`)[i]; if (!x?.offsetParent) return ""; x.click(); return x.textContent.trim(); }, [g, i]); if (!did) continue; await p.waitForTimeout(120); (await dark(p, "#page-" + g)).forEach(x => bad.push(did + ": " + x)); if (SHOTS && (g === "expenses" || g === "calendar")) await p.screenshot({ path: `${SHOTS}/th-${g}-${i}.png` }); }
      ok("light page: " + g, !bad.length, [...new Set(bad)].slice(0, 10).join(" | "));
    }
    ok("no errors (light)", !p.errors.length, p.errors.join());
  },
  async sheets(b) {
    const p = await open(b, "light"); const sheet = async (n, go, root) => { await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); document.querySelector(".mn-sheet-wrap")?.remove(); }); await go(); await p.waitForTimeout(400); if (SHOTS) await p.screenshot({ path: `${SHOTS}/th-${n}.png` }); const there = await p.locator(root).count(); const bad = await dark(p, root); ok("light sheet: " + n, there && !bad.length, there ? bad.join(" | ") : "did not open"); };
    await sheet("menu", () => p.click("#navMenu"), "#menuDrawer"); 
    await sheet("editor", () => p.evaluate(() => MeroApp.openEditor()), "#editorDialog");
    await p.evaluate(() => MeroApp.showPage("expenses")); await sheet("expense", () => p.click(".mn-dock .d-exp"), ".mn-sheet"); await sheet("transfer", () => p.click(".mn-dock .d-tr"), ".mn-sheet");
    ok("no errors (sheets)", !p.errors.length, p.errors.join());
  }
};
(async () => { const b = await chromium.launch(), want = process.argv.slice(2); await Promise.all(Object.keys(part).filter(k => !want.length || want.includes(k)).map(k => part[k](b).catch(e => ok(k + " ran", false, e.message.split("\n")[0])))); console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0); })();
