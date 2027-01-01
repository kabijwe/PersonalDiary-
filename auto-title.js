/* Mero Diary · every page gets a name of its own from what is written on it, when no title was given.
   Works on this phone only, by simple rules: the most telling sentence, without its opening filler words, then the hour and the place.
   Nothing written: the day, the hour, the place and the weather make the name.
   A locked page and a letter to the future keep a plain name, so nothing of them can be read outside. */
(function () {
  "use strict";
  const app = () => window.MeroApp, np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const PLAIN = "आजको डायरी", GENERIC = /^(आजको डायरी|मिडिया पोस्ट|डायरीको पोस्ट|मेरो डायरी|mero diary|today'?s diary|diary|(.* · )?छोटो पाना( · .*)?)?$/i;
  const START = /^(आजको दिन|आज|आजकल|हिजो|बिहानै|बिहान|दिउँसो|साँझ|बेलुका|राति|म|मैले|मलाई|हामी|हामीले|अनि|त्यसपछि|त्यसैले|तर|र|पनि|फेरि|today|i|and|then|so|aaja|ma|maile|malai|ani|tara|ra)[\s,]+/i;
  const STOP = new Set("आज हिजो भोलि म मैले मलाई मेरो मेरी मेरा हामी हाम्रो उनी उनले उसले यो त्यो यी ती एक एउटा र अनि तर पनि नै त छ छन् थियो थिए थिएँ हो होइन भयो भएको गरेँ गर्‍यौँ गर्‍यो गरेको धेरै अलि सबै केही के कि को का की मा ले लाई बाट सँग बिहान दिउँसो साँझ राति दिन today the a an i my was is and to of in it aaja ma mero maile malai ani ra pani cha chha thiyo".split(" "));
  const FLAT = /^(दिन )?(राम्रो|रमाइलो|सामान्य|ठिकै|नराम्रो)( दिन)?( (बित्यो|भयो|थियो|छ|रह्यो))?$/;
  const day = t => new Date(t + 20700000).toISOString().slice(0, 10), hidden = e => !!e.locked || !!(e.openOn && e.openOn > day(Date.now()));
  const clean = s => s.replace(/\*\*|__|[☐☑"“”]/g, " ").replace(/^\s*(#{1,3}|[-•]|[\d०-९]+[.)।])\s+/, "").replace(/(^|\s)_|_(?=\s|$)/g, " ").replace(/^[^:\n]{2,24}:\s*(?=\S)/, "").replace(/\s+/g, " ").trim();
  function short(s) {
    for (let t; (t = s.replace(START, "")) !== s && t.split(" ").length > 1;) s = t;
    let w = s.split(" ");
    if (w.length > 7 || [...s].length > 42) { const part = s.split(/[,;—–]| (?:र|अनि|तर|किनभने|and|but|because|ani|tara) /)[0].trim(); if (part.split(" ").length > 1) w = part.split(" "); }
    const cut = w.length > 7; if (cut) { w = w.slice(0, 6); while (w.length > 2 && STOP.has(w[w.length - 1])) w.pop(); }
    s = w.join(" "); if (/^रु\.? ?[\d०-९]/.test(s)) s = "खर्च · " + s; return ([...s].length > 48 ? [...s].slice(0, 46).join("").trim() + "…" : cut ? s + "…" : s).replace(/[,;:\-–—]+(…?)$/, "$1");
  }
  function ideas(e) {
    const text = window.MeroDayLines ? window.MeroDayLines.own(e) : String(e.content || ""), head = text.match(/^\s*#{1,3}\s+(.+)$/m), out = head ? [short(clean(head[1]))] : [];
    const parts = text.split(/\n|[।!?]+|\.(?=\s|$)/).map(clean).filter(s => /[\p{L}\p{N}]/u.test(s) && !/:$/.test(s));
    if (e.type === "poem") return out.concat(parts.slice(0, 6).map(short));
    const root = w => [...w.toLowerCase()].slice(0, 5).join(""), many = {}, words = s => s.split(" ").filter(w => !STOP.has(w.toLowerCase()) && [...w].length > 1);
    parts.forEach(s => new Set(words(s).map(root)).forEach(w => { many[w] = (many[w] || 0) + 1; }));
    return out.concat(parts.map((s, i) => { const t = short(s), w = words(t), n = t.split(" ").length; return [t, w.length * .9 + w.reduce((a, x) => a + Math.min(3, (many[root(x)] || 1) - 1) * 1.2, 0) - Math.min(i, 8) * .45 - (n < 2 ? 3 : 0) - (/…$/.test(t) ? .8 : 0) - (FLAT.test(t) ? 5 : 0)]; }).sort((a, b) => b[1] - a[1]).map(x => x[0]));
  }
  const clock = t => { const d = new Date(t + 20700000), h = d.getUTCHours(); return (h < 4 ? "राति " : h < 12 ? "बिहान " : h < 16 ? "दिउँसो " : h < 19 ? "साँझ " : "राति ") + np((h % 12 || 12) + ":" + String(d.getUTCMinutes()).padStart(2, "0")); };
  // when, where and under what sky a page was written. A page others can read does not say where
  function details(e) {
    const good = v => v && !/--|लोड|अनुमति|पर्खँदै|उपलब्ध|सेवा|गणना|^GPS|^स्थान/.test(v), c = e.context || {}, t = +e.created || Date.now(), d = e.date || day(t), same = d === day(t), b = window.KabijwePanchang?.bsEstimate?.(Date.parse(d + "T06:15:00Z"), 12), own = (e.visibility || "private") === "private";
    const place = own && good(c.place) ? [...String(c.place).split(",")[0].trim()].slice(0, 22).join("") : "", date = b?.monthName ? np(b.day) + " " + b.monthName : np(d), sky = same ? [good(c.weatherCondition) && c.weatherCondition, good(c.weatherTemp) && c.weatherTemp].filter(Boolean).join(" ") : "";
    return { place, sky, when: date + (same ? ", " + clock(t) : ""), where: [same ? clock(t).split(" ")[0] : "", place].filter(Boolean).join(", ") };
  }
  // others: the pages whose names are taken already
  function make(e, others = []) {
    if (e.openOn && e.openOn > day(Date.now())) return "भविष्यको पत्र"; if (e.locked) return PLAIN;
    const used = new Set(others.filter(x => x !== e && x.id !== e.id).map(x => x.title)), list = ideas(e).filter(Boolean);
    const D = details(e); if (e.type !== "poem" && D.where) list.forEach((t, i) => { if (!/…$/.test(t) && [...t].length + [...D.where].length < 46) list[i] = t + " · " + D.where; });
    if (!list.length) {
      const n = k => (e.media || []).filter(m => String(m.type).startsWith(k)).length, what = [[n("image/"), "फोटो"], [n("video/"), "भिडियो"], [n("audio/"), "आवाज"]].filter(x => x[0]).map(x => np(x[0]) + " " + x[1]).join(", ");
      list.push([what, D.when, D.place, D.sky].filter(Boolean).join(" · "));
    }
    const free = list.find(t => !used.has(t)); if (free) return free;
    const base = list[0] + " · " + clock(+e.created || Date.now()); let t = base; for (let i = 2; used.has(t); i++) t = base + " (" + np(i) + ")"; return t;
  }
  // pages from before: those called just "आजको डायरी" get their own name once; a title somebody wrote is never touched
  function fix() {
    const list = app()?.state?.entries; if (!list) return 0; let n = 0;
    list.forEach(e => { if (hidden(e) || !GENERIC.test(String(e.title || "").trim())) return; const t = make(e, list); if (t && t !== e.title) { e.title = t; e.autoTitle = true; n++; } });
    if (n) { app().persist(); app().renderAll(); } return n;
  }
  function boot() {
    if (!app()?.renderAll) return setTimeout(boot, 100);
    fix(); const title = document.getElementById("entryTitle"), body = document.getElementById("entryContent"), box = document.getElementById("editorDialog"), empty = "शीर्षक (नलेखे आफैँ बन्छ)";
    const hint = () => { const c = (window.MeroDayLines?.mine?.(body.value) ?? body.value).trim(); title.placeholder = c.split(/\s+/).length > 2 ? make({ content: c, type: document.getElementById("entryType")?.value, date: document.getElementById("entryDate")?.value, visibility: document.getElementById("entryVisibility")?.value, context: app().editorContext }) : empty; };
    body.addEventListener("input", hint); new MutationObserver(() => { if (box.open) hint(); }).observe(box, { attributes: true, attributeFilter: ["open"] });
  }
  window.MeroTitle = { make, fix, PLAIN };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
