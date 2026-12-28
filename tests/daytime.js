/* Tests that speak of "today, 45 minutes ago" would fail just after midnight in Nepal. In the first two hours of the day
   the clock of the test and of its pages runs three hours ahead. */
require("./calm"); const pw = require("playwright"), shift = (Date.now() + 20700000) % 864e5 < 72e5 ? 108e5 : 0;
const move = shift => { const D = Date, now = () => D.now() + shift; globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(now()); } static now() { return now(); } }; };
if (shift) { move(shift); const real = pw.chromium.launch.bind(pw.chromium); exports.chromium = { launch: async o => { const b = await real(o), make = b.newContext.bind(b); b.newContext = async c => { const x = await make(c); await x.addInitScript(move, shift); return x; }; return b; } }; } else exports.chromium = pw.chromium;
