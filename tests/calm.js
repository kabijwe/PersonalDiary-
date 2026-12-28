/* For the tests: the diary's own question box is answered "yes" (as the browser's was), and the mood ring does not open by itself.
   A page can ask for both by setting window.__real = true before the scripts run (see ask.test.js). */
const { chromium } = require("playwright"), launch = chromium.launch.bind(chromium);
const quiet = () => { if (window.__real) return; try { if (!localStorage.getItem("mero.mind.asked")) localStorage.setItem("mero.mind.asked", "9999999999999"); } catch {} new MutationObserver(() => { const b = document.querySelector("dialog.ask[open] .go"); if (b) b.click(); }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["open"] }); };
chromium.launch = async (...a) => { const b = await launch(...a), ctx = b.newContext.bind(b); b.newContext = async (o = {}) => { const { real, ...x } = o, c = await ctx(x); if (!real) await c.addInitScript(quiet); return c; }; b.newPage = async o => (await b.newContext(o)).newPage(); return b; };
