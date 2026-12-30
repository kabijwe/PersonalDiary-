/* Mero Diary · भाषा (नेपाली ↔ English)
   - Header button next to the theme button switches the whole UI.
   - Only text made fully of known UI words is translated, so diary text the user wrote stays as written.
   - Originals are kept, so switching back to Nepali restores everything exactly. */
(function () {
  "use strict";
  const KEY = "mero.lang";
  const D = window.MERO_EN || {};
  const DEVA_DIGIT = /[०-९]/g, HAS_DEVA = /[ऀ-ॿ]/;
  const FORM = "input,textarea";
  const SKIP = "script,style,textarea,input,select option[data-user],[contenteditable],[data-no-i18n],.book-content,.book-title,.book-poem,.book-grat,.book-captions,.poem-stanza,.poem-preview,.fr-excerpt,.entry-card>h3,.entry-card>p,.entry-row h3,.entry-row p,.rc-note,blockquote,#brandSignature,.leaflet-tile-pane";
  const ATTRS = ["placeholder", "aria-label", "title"];
  let lang = "ne"; try { lang = localStorage.getItem(KEY) === "en" ? "en" : "ne"; } catch {}
  const textOrig = new Map();   // Text node -> { orig, out }
  const attrOrig = new Map();   // Element -> { attr: { orig, out } }
  const cache = new Map();

  const digits = s => s.replace(DEVA_DIGIT, d => String("०१२३४५६७८९".indexOf(d))).replace(/।/g, ".");
  // a "word": Devanagari letters (no digits/danda), may contain dots like वि.सं. / कि.मि.
  const WORD = /[ऀ-ॣॱ-ॿ]+(?:\.[ऀ-ॣॱ-ॿ]+)*\.?/g;

  const N = "[०-९0-9][०-९0-9.,]*";
  const PRE = [
    [new RegExp("^(" + N + ") वटा( · )?(" + N + ")? ?(नयाँ)?$"), (m, a, b, c) => a + " in all" + (c ? " · " + c + " new" : "")],
    [new RegExp("^(" + N + ") पाना किताबमा जान्छन्।"), "$1 pages go into the book."],
    [new RegExp("ताल्चा लगाएका वा भविष्यका (" + N + ") पाना बन्दै देखिन्छन्।$"), "$1 locked or future pages stay closed in it."],
    [new RegExp("^किताब तयार हुँदै छ… (" + N + ")%$"), "Making the book… $1%"],
    [new RegExp("^◷ पहिले राखेका सम्झना · (" + N + ")$"), "◷ Earlier memories · $1"],
    [new RegExp("^७ घण्टा वा बढी सुतेका (" + N + ") दिनमध्ये (" + N + ") दिन मन हल्का थियो।$"), "With 7 hours of sleep or more, the mood was light on $2 of $1 days."],
    [new RegExp("^कम सुतेका (" + N + ") दिनमध्ये (" + N + ") दिन।$"), "With less sleep, $2 of $1."],
    [new RegExp("^गरेका (" + N + ") दिनमध्ये (" + N + ") दिन मन हल्का थियो।$"), "done: the mood was light on $2 of $1 days."],
    [new RegExp("^नगरेका (" + N + ") दिनमध्ये (" + N + ") दिन।$"), "Not done: $2 of $1."],
    [new RegExp("^पछिल्ला (" + N + ") दिन \\((" + N + ") दिन राखिएको\\)$"), "Last $1 days ($2 kept)"],
    [new RegExp("^(" + N + ") दाना पुग्यो, राम्रो!$"), "$1 beads, well done!"],
    [new RegExp("^(" + N + ") माला पूरा भइसक्यो$"), "$1 mala completed"],
    [new RegExp("^(" + N + ") कुरा सकियो$"), "$1 things done"],
    [new RegExp("^वर्षका लक्ष्य (" + N + ")$"), "Goals of the year $1"],
    [new RegExp("(" + N + ") दिन ढिलो", "g"), (m, n) => n + (/^[१1]$/.test(n) ? " day late" : " days late")],
    [new RegExp("(" + N + ") दिनपछि", "g"), "in $1 days"],
    [new RegExp("(बिहान|दिउँसो|बेलुका|राति) (" + N.replace(".,", ":") + ") बजे", "g"), (m, p, n) => n + (p === "बिहान" || (p === "राति" && /^(१२|[१२३])(:|$)/.test(n)) ? " am" : " pm")],
    [new RegExp("सदस्य\\s+(.+?)\\s+देखि"), "Member since $1"],
    [new RegExp("दिन\\s+(" + N + ")", "g"), "Day $1"],
    [new RegExp("(" + N + ")\\s*को सारांश", "g"), "$1 summary"],
    [new RegExp("(" + N + "(?:\\." + N + ")?)\\s*किमी", "g"), "$1 km"],
    [new RegExp("(" + N + ")\\s*दिनअघि", "g"), "$1 days ago"],
    [new RegExp("(" + N + ")\\s*वर्षअघि", "g"), "$1 years ago"],
    [new RegExp("(" + N + ")\\s*दिन(?![\u0900-\u097F])", "g"), (m, n) => n + (/^[१1]$/.test(n) ? " day" : " days")],
    [new RegExp("(" + N + ")\\s*पाना(?![\u0900-\u097F])", "g"), (m, n) => n + (/^[१1]$/.test(n) ? " page" : " pages")],
    [new RegExp("(" + N + ")\\s*रेकर्ड(?![\u0900-\u097F])", "g"), (m, n) => n + (/^[१1]$/.test(n) ? " record" : " records")],
    [new RegExp("(" + N + ")\\s*कि\\.मि\\.", "g"), "$1 km"],
    [new RegExp("(" + N + ")\\s*मि\\.", "g"), "$1 m"],
    [new RegExp("रु\\.?\\s*(" + N + ")", "g"), "Rs $1"],
    [new RegExp("अनुमानभन्दा\\s+(Rs\\s+\\S+)\\s+कम", "g"), "$1 under estimate"],
    [new RegExp("अनुमानभन्दा\\s+(Rs\\s+\\S+)\\s+बढी", "g"), "$1 over estimate"],
    [new RegExp("(" + N + ")\\s*घण्टा(?![\u0900-\u097F])", "g"), "$1 hr"],
    [new RegExp("(" + N + ")\\s*मिनेट(?![\u0900-\u097F])", "g"), "$1 min"],
    [new RegExp("(" + N + ")\\s*शब्द(?![\u0900-\u097F])", "g"), "$1 words"]
  ];
  // whole text first; if a part (e.g. a place name) is unknown, translate the known parts around it
  const SEP = /(\s·\s|:\s|\s\(|\)|\s—\s|\s\/\s|\s→\s|,\s)/;
  function trParts(s) {
    if (!SEP.test(s)) return null;
    const parts = s.split(SEP); let any = false;
    const out = parts.map((p, i) => { if (i % 2 || !HAS_DEVA.test(p)) return i % 2 ? p : digits(p); const t = trOne(p); if (t != null) { any = true; return t; } return p; });
    return any ? out.join("") : null;
  }
  function tr(s) {
    if (!s || !HAS_DEVA.test(s)) return null;
    if (cache.has(s)) return cache.get(s);
    let out = trOne(s); if (out == null) out = trParts(s);
    if (cache.size > 6000) cache.clear();
    cache.set(s, out); return out;
  }
  function trOne(s) {
    let out = null;
    const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0]; let core = s.trim();
    if (Object.prototype.hasOwnProperty.call(D, core)) out = lead + D[core] + tail;
    else {
      let pre = core; PRE.forEach(([re, rep]) => { pre = pre.replace(re, rep); });
      core = pre;
      // all Devanagari words must be known; try longest dictionary phrase first
      const words = []; let m; WORD.lastIndex = 0;
      while ((m = WORD.exec(core))) words.push({ a: m.index, b: m.index + m[0].length, w: m[0] });
      if (!words.length) out = lead + digits(core) + tail;
      else {
        let res = "", pos = 0, i = 0, ok = true;
        while (i < words.length) {
          let hit = -1, val = null;
          for (let j = Math.min(words.length - 1, i + 7); j >= i; j--) {
            const ph = core.slice(words[i].a, words[j].b);
            if (Object.prototype.hasOwnProperty.call(D, ph)) { hit = j; val = D[ph]; break; }
            const ph2 = ph.replace(/\.$/, "");
            if (ph2 !== ph && Object.prototype.hasOwnProperty.call(D, ph2)) { hit = j; val = D[ph2] + "."; break; }
          }
          if (hit < 0) { ok = false; break; }
          res += digits(core.slice(pos, words[i].a)) + val; pos = words[hit].b; i = hit + 1;
        }
        if (ok) out = lead + (res + digits(core.slice(pos))).replace(/ {2,}/g, " ").replace(/\s+([.,])/g, "$1") + tail;
      }
    }
    return out;
  }

  const skipped = el => !!(el && el.closest && el.closest(SKIP));

  /* on the sky's pages शुक्र is Venus, not Friday */
  const SKY = { "सूर्य": "Sun", "चन्द्र": "Moon", "चन्द्रमा": "Moon", "मङ्गल": "Mars", "बुध": "Mercury", "बृहस्पति": "Jupiter", "गुरु": "Jupiter", "शुक्र": "Venus", "शनि": "Saturn", "राहु": "Rahu", "केतु": "Ketu", "पृथ्वी": "Earth", "अरुण": "Uranus", "वरुण": "Neptune", "प्लुटो": "Pluto", "लग्न": "Ascendant", "सू": "Su", "चं": "Mo", "मं": "Ma", "बु": "Me", "बृ": "Ju", "गु": "Ju", "शु": "Ve", "श": "Sa", "रा": "Ra", "के": "Ke", "ल": "As", "पृ": "Ea", "राशि": "Rashi", "ग्रह": "Planets", "आजको रात": "Tonight",
    "3D आकाश दृश्य": "3D sky view", "सौर्यमण्डल\u200b": "Solar", "आज राति": "Tonight", "फोन आकाशतिर फर्काउनुहोस् — GPS र गाइरोले ग्रह खोज्छ": "Point the phone at the sky to find the planets", "खोल्नुहोस्": "Open", "सौर्यमण्डल": "Solar system", "राशि चक्र": "Zodiac", "जन्म कुण्डली": "Birth chart", "लाइभ": "Live", "सूर्य केन्द्र": "Sun centre", "पृथ्वी केन्द्र": "Earth centre", "पृथ्वी नजिकबाट": "Earth up close", "चलाउनुहोस्": "Play", "रोक्नुहोस्": "Pause", "घण्टा/से": "hour/s", "दिन/से": "day/s", "हप्ता/से": "week/s", "महिना/से": "month/s", "वर्ष/से": "year/s", "ग्रह स्थिति (निरयन, लाहिरी)": "Planet positions (sidereal, Lahiri)", "अंश": "Degree", "पृथ्वीबाट": "From Earth", "कुम्भ सङ्क्रान्ति": "Kumbha Sankranti", "जन्म मिति": "Birth date", "नक्षत्र र पाद": "Nakshatra", "मेरो राशि": "My rashi", "राशि फेर्नुहोस्": "Change", "चन्द्रमाका कला (आउँदा ३० दिन)": "Moon phases (next 30 days)",
    "ग्रहणको सही समय यहाँ हिसाब गरिँदैन; पूर्णिमा/औँसीमा ग्रहण पर्न सक्छ, आधिकारिक पात्रो हेर्नुहोस्।": "Eclipse times are not worked out here; please see the official calendar.", "जन्म मिति राखेपछि कुण्डली यहीँ देखिन्छ।": "Your chart shows here once the birth date is kept.", "जन्म मिति राख्नुहोस्": "Add birth date",
    "सूर्य केन्द्र: ग्रहहरू साँचो दिशा र साँचो गतिमा सूर्य वरिपरि घुम्छन्। घेराको राशि यहाँ सूर्यबाट देखिने दिशा हो; पात्रोको राशि “पृथ्वी केन्द्र”मा। औँलाले तानेर घुमाउनुहोस्, दुई औँलाले नजिक ल्याउनुहोस्। दूरी र आकार देखिने गरी मिलाइएको छ।": "Sun centre: the planets move in their true direction and speed. Drag to turn, pinch to come near. Distances and sizes are adjusted so that all can be seen." };
  const DIRS = { "उत्तर-पूर्व": "north-east", "दक्षिण-पूर्व": "south-east", "दक्षिण-पश्चिम": "south-west", "उत्तर-पश्चिम": "north-west", "उत्तर": "north", "दक्षिण": "south", "पूर्व": "east", "पश्चिम": "west" }, TIMES = { "राति": "night", "बिहान": "morning", "दिउँसो": "afternoon", "साँझ": "evening" };
  const clock = t => t.replace(/(राति|बिहान|दिउँसो|साँझ)\s*([०-९]+):([०-९]+)/g, (_, w, h, m) => { h = +digits(h); return `${h}:${digits(m)} ${w === "बिहान" || w === "राति" && (h === 12 || h < 5) ? "am" : "pm"}`; });
  function skyTr(s) {
    const c = s.trim(); if (SKY[c]) return s.replace(c, SKY[c]); let m;
    if (m = c.match(/^बिहान सूर्योदयअघि (\S+) तिर$/)) return s.replace(c, `before sunrise, in the ${DIRS[m[1]] || m[1]}`);
    if (m = c.match(/^साँझ (\S+) आकाशमा(?:, (.+) सम्म)?$/)) return s.replace(c, `in the evening, in the ${DIRS[m[1]] || m[1]}${m[2] ? ", until " + clock(m[2]) : ""}`);
    if (m = c.match(/^(\S+) राशि$/)) { const t = tr(m[1]); if (t) return s.replace(c, t); }
    if (/^(उदाउने|· अस्ताउने|अस्ताउने)/.test(c)) return s.replace(c, clock(c).replace("उदाउने", "rises").replace("अस्ताउने", "sets"));
    if (m = c.match(/^~?([०-९.]+) लाख कि\.मि\.$/)) return s.replace(c, `~${+(+digits(m[1]) / 10).toFixed(2)} million km`);
    if (m = c.match(/^· (सूर्य|पृथ्वी)बाट ([०-९.]+) AU \(([०-९]+) लाख कि\.मि\.\)$/)) return s.replace(c, `· ${digits(m[2])} AU from the ${SKY[m[1]]} (${+(+digits(m[3]) / 10).toFixed(1)} million km)`);
    return null;
  }
  const inSky = el => el?.closest?.("#page-sky,#skyBig,#skyAR"), trIn = (el, s) => (inSky(el) && skyTr(s)) ?? tr(s);
  function doText(n) {
    const cur = n.nodeValue, rec = textOrig.get(n);
    const orig = rec && cur === rec.out ? rec.orig : cur;   // app changed the text → new original
    if (rec && cur === rec.out) return;
    const out = trIn(n.parentElement, orig) || null;
    if (out != null && out !== orig) { textOrig.set(n, { orig, out }); n.nodeValue = out; }
    else if (rec) textOrig.delete(n);
  }
  function doAttrs(el) {
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const cur = el.getAttribute(a); let map = attrOrig.get(el); const rec = map && map[a];
      if (rec && cur === rec.out) continue;
      const out = trIn(el, cur) || null;
      if (out != null && out !== cur) { if (!map) { map = {}; attrOrig.set(el, map); } map[a] = { orig: cur, out }; el.setAttribute(a, out); }
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (!skipped(root.parentElement)) doText(root); return; }
    if (root.nodeType === 1 && root.matches(FORM) && !root.closest("[data-no-i18n]")) { doAttrs(root); return; }
    if (root.nodeType !== 1 || skipped(root)) return;
    doAttrs(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.nodeType === 1 ? (n.matches(SKIP) ? (n.matches(FORM) && !n.closest("[data-no-i18n]") && doAttrs(n), NodeFilter.FILTER_REJECT) : NodeFilter.FILTER_ACCEPT) : (HAS_DEVA.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)
    });
    let n; while ((n = tw.nextNode())) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  function restore() {
    textOrig.forEach((r, n) => { if (n.nodeValue === r.out) n.nodeValue = r.orig; }); textOrig.clear();
    attrOrig.forEach((m, el) => Object.keys(m).forEach(a => { if (el.getAttribute(a) === m[a].out) el.setAttribute(a, m[a].orig); })); attrOrig.clear();
  }

  // observe app updates while in English
  let pending = new Set(), pendAttr = new Set(), scheduled = false;
  function take(recs) {
    if (lang !== "en") return;
    for (const r of recs) {
      if (r.type === "childList") r.addedNodes.forEach(n => pending.add(n));
      else if (r.type === "attributes") pendAttr.add(r.target);
      else pending.add(r.target);
    }
    if ((pending.size || pendAttr.size) && !scheduled) { scheduled = true; queueMicrotask(flush); }
  }
  function flush() {
    scheduled = false; const list = [...pending]; pending.clear();
    list.forEach(n => { try { walk(n); } catch (e) { console.warn("i18n:", e); } });
    const al = [...pendAttr]; pendAttr.clear();
    al.forEach(el => { try { if (el.isConnected && !(el.matches(SKIP) && !el.matches(FORM))) doAttrs(el); } catch (e) {} });
    // records queued meanwhile can come from other code too (not only our own edits) — keep them
    take(obs.takeRecords().filter(r => !(r.type === "characterData" && textOrig.get(r.target)?.out === r.target.nodeValue) && !(r.type === "attributes" && attrOrig.get(r.target)?.[r.attributeName]?.out === r.target.getAttribute(r.attributeName))));
  }
  const obs = new MutationObserver(take);

  // dialogs (confirm/alert/prompt) speak English too
  ["alert", "confirm", "prompt"].forEach(fn => {
    const orig = window[fn]; if (typeof orig !== "function") return;
    window[fn] = function (msg, ...rest) { return orig.call(window, lang === "en" ? (tr(String(msg)) || msg) : msg, ...rest); };
  });

  function button() {
    const b = document.getElementById("langToggle"); if (!b) return;
    b.textContent = lang === "en" ? "ने" : "EN";
    const label = lang === "en" ? "नेपालीमा बदल्नुहोस्" : "Switch to English";
    b.setAttribute("aria-label", label); b.title = label; b.setAttribute("data-no-i18n", "");
  }
  function apply() {
    document.documentElement.lang = lang === "en" ? "en" : "ne";
    document.documentElement.dataset.lang = lang;
    if (lang === "en") { walk(document.body); const t = tr(document.title); if (t) document.title = t; obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); }
    else { obs.disconnect(); pending.clear(); pendAttr.clear(); restore(); document.title = "Mero diary — मेरो डायरी"; }
    button();
  }
  function set(l) { lang = l === "en" ? "en" : "ne"; try { localStorage.setItem(KEY, lang); } catch {} apply(); document.dispatchEvent(new CustomEvent("mero:lang", { detail: lang })); }

  function init() {
    const theme = document.getElementById("themeToggle");
    if (theme && !document.getElementById("langToggle")) {
      const b = document.createElement("button"); b.type = "button"; b.className = "icon-btn lang-btn"; b.id = "langToggle";
      theme.insertAdjacentElement("afterend", b);   // ◐ EN ☰
      b.addEventListener("click", () => set(lang === "en" ? "ne" : "en"));
    }
    apply();
  }
  window.MeroLang = { get: () => lang, set, refresh: () => lang === "en" && walk(document.body), sky: s => (lang === "en" ? skyTr(s) || tr(s) || s : s), t: s => (lang === "en" ? tr(s) || s : s) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
