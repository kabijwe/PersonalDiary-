/* Mero Diary · letterpad of the diary page: quiet themes, full customisation per theme, and a book-style page curl.
   Settings: state.settings.letterpad = { k: theme or "auto", nick, t: { theme: own changes }, by: { poem, trip: { k, t } },
   own: { my1: { n: name, v: values } }, sign: { w, h, d }, bg: photo as data URL };
   a page with its own look keeps { k, t } in entry.pageStyle.lp, its own shape in entry.pageStyle.shp and columns in .cols.
   app.js draws the page through window.MeroLetter; letter-studio.js is the Letterpad page. */
(function () {
  "use strict";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const initial = n => (String(n || "मे").trim().match(/^[\u0905-\u0939][\u093c\u093e-\u094c]*|^./u) || ["म"])[0];

  // ── ornaments: any theme can use any of them, above the text or in the footer ──
  const or = (h, b) => `<svg class="lpg-or" viewBox="0 0 300 ${h}" aria-hidden="true">${b}</svg>`;
  const moon = (x, f) => { const r = 5, k = Math.abs(1 - 2 * f) * r; return `<circle cx="${x}" cy="8" r="${r}"/>` + (f >= 1 ? `<circle class="d" cx="${x}" cy="8" r="${r}"/>` : `<path class="d" d="M${x} ${8 - r}A${r} ${r} 0 0 1 ${x} ${8 + r}A${k} ${r} 0 0 ${f > .5 ? 1 : 0} ${x} ${8 - r}"/>`); };
  const wane = (x, f) => `<g transform="translate(${2 * x}) scale(-1 1)">${moon(x, f)}</g>`;
  const ORN = {
    none: ["छैन", () => ""],
    line: ["रेखा", () => or(2, '<path d="M0 1H300"/>')],
    accent: ["रातो टुप्पो", () => or(4, '<path d="M0 2H300"/><path class="a" d="M0 2H30" style="stroke-width:calc(var(--th) + 1.6)"/>')],
    short: ["सानो रेखा", () => or(4, '<path class="a" d="M132 2H168"/>')],
    dbl: ["दोहोरो", () => or(6, '<path d="M0 1H300M0 5H300"/>')],
    ridge: ["हिमाल", foot => foot ? or(12, '<path d="M0 11H196L212 5 218 7.5 228 1.5 238 8 243 6 252 11H300" style="stroke:var(--pi)"/>') : or(32, '<path d="M0 31H64L88 18 96 22 118 3 134 18 141 13 162 31H300" style="stroke:var(--pi)"/><path d="M152 22.4L170 14 178 18 190 10 214 31" opacity=".6"/><circle class="d" cx="160" cy="6" r="3.2"/>')],
    moon: ["जूनका कला", () => or(16, `<path d="M0 8H88M212 8H300"/>${moon(102, .12) + moon(126, .5) + moon(150, 1) + wane(174, .5) + wane(198, .12)}`)],
    wave: ["लहर", () => or(10, '<path d="M0 5' + Array(10).fill("q7.5-6 15 0t15 0").join("") + '"/>')],
    dhaka: ["ढाका", () => or(16, '<path d="M0 1H300M0 15H300"/><path class="d" d="' + Array.from({ length: 15 }, (_, i) => `M${i * 20 + 2} 13L${i * 20 + 10} 3 ${i * 20 + 18} 13Z`).join("") + '"/><path d="' + Array.from({ length: 15 }, (_, i) => `M${i * 20 + 6} 3h-4.5l2.25 3.5ZM${i * 20 + 14} 3h4.5l-2.25 3.5Z`).join("") + '" style="stroke:var(--pi)"/>')],
    kamal: ["कमल", () => or(22, '<path d="M0 18H112M188 18H300"/><path class="a" d="M150 20C141 14 142 6 150 1 158 6 159 14 150 20ZM150 20C139 19 133 13 134 6 141 7 146 11 150 20ZM150 20C161 19 167 13 166 6 159 7 154 11 150 20ZM150 20C137 22 127 19 122 13 131 11 142 13 150 20ZM150 20C163 22 173 19 178 13 169 11 158 13 150 20Z"/>')],
    patti: ["लहरा", () => or(18, '<path d="M0 9' + Array(6).fill("q12.5-7 25 0t25 0").join("") + '" style="stroke:var(--pi)" opacity=".55"/><path class="d" d="' + Array.from({ length: 12 }, (_, i) => { const x = i * 25 + 13, u = i % 2 ? 1 : -1, y = 9 + 3.5 * u; return `M${x} ${y}q1 ${5 * u} 8 ${5 * u}q-1 ${-5 * u}-8 ${-5 * u}Z`; }).join("") + '"/>')],
    mandir: ["मन्दिर", () => or(34, '<path d="M0 33H124M176 33H300"/><path class="a" d="M124 33V31H176V33M133 31V24M167 31V24M145 31V25H155V31M124 25Q136 23 139 18H161Q164 23 176 25ZM142 18V14M158 18V14M133 15Q142 13 145 9H155Q158 13 167 15ZM147 9L150 4 153 9M150 4V1"/>')],
    dhwaja: ["लुङ्दर", () => or(24, '<path d="M0 2Q75 16 150 5T300 3" style="stroke:var(--pi)"/>' + Array.from({ length: 13 }, (_, i) => { const x = 12 + i * 22, q = x / 150, y = x < 150 ? 2 * (1 - q) ** 2 + 32 * q * (1 - q) + 5 * q * q : (t => 5 * (1 - t) ** 2 - 12 * t * (1 - t) + 3 * t * t)(q - 1); return `<path class="d" opacity="${[1, .3, .75, .15, .5][i % 5]}" d="M${x} ${(y + .5).toFixed(1)}h13v10l-6.5-2-6.5 2Z"/>`; }).join(""))]
  };
  const FACES = [["हातले लेखेको", ["Kalam", "Kalam Light", "Kalam Bold", "Playpen Sans Deva", "Playpen Light", "Playpen Bold", "Dekko", "Tillana", "Tillana Bold", "Ranga", "Ranga Bold", "Amita", "Kurale", "Alkatra"]], ["चिल्लो र घुमाउरो", ["Mukta", "Gotu", "Baloo 2", "Laila", "Matangi", "Rhodium Libre"]], ["पुरानो छापा, प्रीति जस्तो", ["Annapurna SIL", "Mero Serif", "Martel", "Tiro Devanagari Sanskrit"]], ["टाइप मेसिन", ["Mero Type", "Mero Type Sura"]], ["सजावटी", ["Yatra One", "Rozha One", "Inknut Antiqua", "Jaini", "Bakbak One", "Gajraj One", "Modak"]]];
  let ownFont = null; const OWN = "Mero Own", FONTS = [...FACES.flatMap(g => g[1]), OWN], HINDI = ["Amita", "Yatra One"];
  // small signs for the round mark; like the ornaments they take the colours of the page
  const MARK = {
    letter: ["अक्षर"], heart: ["मुटु", '<path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 11.500 19 15 12 20Z"/>'], star: ["तारा", '<path d="m12 3 2.700 5.800 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.800Z"/>'],
    sun: ["घाम", '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>'], moon: ["जून", '<path d="M19.500 14.500A8 8 0 1 1 10 4.200a6.500 6.500 0 0 0 9.500 10.300Z"/>'],
    lotus: ["कमल", '<path d="M12 18C8 14 8 9 12 5c4 4 4 9 0 13ZM12 18C7 18 3.500 15 3 10c3 0 5 1 6.200 2.500M12 18c5 0 8.500-3 9-8-3 0-5 1-6.200 2.500"/>'], hill: ["हिमाल", '<path d="M2.500 19 9 7l3.500 6L15 9.500 21.500 19ZM7 10.800l2 1.400 2-1.300"/>'],
    temple: ["मन्दिर", '<path d="M12 2.500V5M5 11c3-.800 5.500-2.800 7-6 1.500 3.200 4 5.200 7 6ZM8 11v3M16 11v3M3.500 17c3-.400 4.500-1.500 5-3h7c.500 1.500 2 2.600 5 3ZM7 17v4M17 17v4M10.500 21v-4M13.500 21v-4M4.500 21h15"/>'], pen: ["कलम", '<path d="M4 20l1.200-5L16 4.200a1.700 1.700 0 0 1 2.400 0l1.400 1.400a1.700 1.700 0 0 1 0 2.400L9 18.800ZM14 6.200l3.800 3.800"/>'],
    leaf: ["पात", '<path d="M5 19C3 10 9 4 20 4c0 11-6 17-15 15ZM5 19 14 10"/>'], book: ["किताब", '<path d="M12 6.500C9.500 4.700 6.500 4.300 3 4.500V18c3.500-.200 6.500.200 9 2 2.500-1.800 5.500-2.200 9-2V4.500c-3.500-.200-6.500.200-9 2ZM12 6.500V20"/>'], photo: ["मेरो फोटो"]
  };
  const INFO = [["date", "मिति"], ["place", "स्थान"], ["wx", "मौसम"], ["tithi", "तिथि"], ["sun", "सूर्यास्त"]];
  // how unevenly the ink lies: [grain, how the noise becomes the strength of the ink]
  const INK = { press: [".35 .5", "0 0 0 -1.5 1.72"], pen: [".035 .06", "0 0 0 -1.7 1.75"], pencil: [".85", "0 0 0 -3.1 2.2"] };
  const BASE = { f: "Kalam", fs: 17, sp: 1.85, al: "left", ns: 20, orn: "line", forn: "line", th: .8, pat: "none", mar: 32, grain: true, seal: false, slp: "hd", sic: "letter", stx: "", ss: 42, sst: "ring", sc: "", srot: 0, sop: 1, sx: 80, sy: 82, nm: true, tt: true, tc: "", frc: "", sgc: "", sga: "right", dp: "hd", dw: false, ds: 12.5, pt: 30, ls: 0, ik: "none", date: true, num: true, hf: "", hs: 1.4, ha: "left", ta: "auto", dc: false, iw: 0, pr: 2, cols: "1", tex: "none", pic: "none", p2: "#c9d9e6", edge: "none", shp: "auto", bg: false, bga: .2, fr: "none", frd: 11, rad: 6, ph: "plain", php: "bottom", phs: 100, sg: "none", sgs: 1.25, ft: "", i: { date: false, place: true, wx: true, tithi: true, sun: false } };
  // pictures of real things under the writing: [name, slice kept at the top %, at the bottom %, free space below the writing % of the width]
  const PICS = { kitabpana: ["पुरानो किताबको पाना", 10, 10, 9], khula: ["पुरानो डायरी", 12, 12, 12], spiral: ["स्पाइरल कापी", 26, 10, 9], mohar: ["मोहर लागेको चिठी", 26, 50, 21], jadibuti: ["जडीबुटी", 45, 49, 20], sharad: ["शरदको पात", 24, 40, 30], yatri: ["यात्रीको चिठी", 18, 50, 32], lahara: ["लहराको घेरा", 24, 24, 24], gulab: ["कागजको गुलाब", 24, 12, 12], phoolrekha: ["फूल र धर्का", 20, 34, 42], jirna: ["च्यातिएको कागज", 24, 30, 16], khata: ["हाजिर कापी", 10, 10, 8], pat: ["पीपलको पात", 14, 58, 44], garmi: ["गर्मीको छायाँ", 20, 20, 12], bihani: ["सूर्योदय", 12, 40, 50], purano: ["पुरानो चिठी", 34, 34, 14], jaleko: ["जलेको कागज", 22, 34, 30], hariyo: ["हरियो उन्यु", 14, 44, 54], saanjh: ["सूर्यास्त", 12, 40, 52] };
  const PIC0 = { orn: "none", forn: "none", grain: false, mar: 42, pt: 34, num: false, i: { date: false, place: false, wx: false, tithi: false, sun: false } };
  const THEMES = {
    jirna: { n: "च्यातिएको कागज", ...PIC0, pic: "jirna", paper: "#efd9a6", pi: "#2b190c", ac: "#4a2a14", dot: "#7a3d18", f: "Mukta", fs: 18, sp: 1.75, iw: .2, hs: 1.5, mar: 44, pt: 44, sg: "name" },
    kitabpana: { n: "पुरानो किताबको पाना", ...PIC0, pic: "kitabpana", paper: "#dccbb0", pi: "#33261d", ac: "#33261d", dot: "#7a4a30", f: "Mero Type", fs: 15, ns: 17, sp: 1.95, hs: 1.2, ik: "type", mar: 58, pt: 52, num: true },
    khula: { n: "पुरानो डायरी", ...PIC0, pic: "khula", paper: "#f2e2c2", pi: "#3a2413", ac: "#5a3216", dot: "#8a4b24", f: "Tillana", fs: 17, mar: 46, pt: 46, sg: "name" },
    spiral: { n: "स्पाइरल कापी", ...PIC0, pic: "spiral", paper: "#f0e7d2", pi: "#2f2c26", ac: "#4f6b45", dot: "#4f7a4b", edge: "spiral", f: "Kalam", mar: 34, pt: 74, dp: "ttl", sg: "name" },
    mohar: { n: "मोहर लागेको चिठी", ...PIC0, pic: "mohar", paper: "#efe9dd", pi: "#33291f", ac: "#4a3320", dot: "#8f1f2b", f: "Kalam", fs: 15, ns: 18, sp: 1.8, mar: 64, pt: 60, sg: "name", sga: "left" },
    jadibuti: { n: "जडीबुटी", ...PIC0, pic: "jadibuti", paper: "#fcefdf", pi: "#3a3127", ac: "#3c6343", dot: "#6f76c4", f: "Laila", fs: 15, ns: 18, mar: 66, pt: 62, al: "center", ha: "center", dp: "ttl", sg: "name", sga: "center" },
    sharad: { n: "शरदको पात", ...PIC0, pic: "sharad", paper: "#efe5cc", pi: "#38281a", ac: "#8f3428", dot: "#b0612a", f: "Kalam", mar: 46, pt: 52, dp: "ttl", sg: "name" },
    yatri: { n: "यात्रीको चिठी", ...PIC0, pic: "yatri", paper: "#dcb88a", pi: "#2e190b", ac: "#4a240e", dot: "#8f1f2b", f: "Mukta", fs: 17, sp: 1.8, iw: .2, mar: 48, pt: 50, al: "right", dp: "ttl", sg: "name", sga: "center" },
    lahara: { n: "लहराको घेरा", ...PIC0, pic: "lahara", paper: "#eed9a0", pi: "#3f2811", ac: "#5b3d1c", dot: "#8a5a2b", f: "Annapurna SIL", fs: 16, mar: 58, pt: 66, al: "center", ha: "center", dp: "ttl", sg: "name", sga: "center" },
    gulab: { n: "कागजको गुलाब", ...PIC0, pic: "gulab", paper: "#f2e7cd", pi: "#4a2f22", ac: "#a8445a", dot: "#c25a72", f: "Gotu", fs: 15, ns: 18, mar: 62, pt: 116, al: "center", ha: "center", dp: "ttl", sg: "name", sga: "center" },
    phoolrekha: { n: "फूल र धर्का", ...PIC0, pic: "phoolrekha", paper: "#ece4d8", pi: "#3b3330", ac: "#285f6b", dot: "#e07d97", pat: "ruled", f: "Playpen Sans Deva", fs: 15, sp: 2, mar: 40, pt: 44, al: "right", dp: "foot", sg: "name", sga: "left" },
    khata: { n: "हाजिर कापी", ...PIC0, pic: "khata", paper: "#e6e7e8", pi: "#1c2140", ac: "#2a2c33", dot: "#4a4d57", pat: "ruled", edge: "khata", f: "Kalam", fs: 17, sp: 1.8, al: "center", ns: 21, orn: "none", forn: "line", num: true, mar: 24, pt: 26, i: { date: false, place: true, wx: false, tithi: true, sun: false } },
    kapi: { n: "कापी", paper: "#fbf9f0", orn: "none", forn: "none", tex: "kapi", grain: false, ik: "press", pi: "#1f3f94", ac: "#1f3f94", dot: "#c4161c", pat: "ruled", edge: "holes", sg: "name" },
    kapido: { n: "स्कुलको कापी", paper: "#faf6e8", orn: "none", forn: "none", tex: "kapi", grain: false, ik: "press", pi: "#1f3f94", ac: "#1f3f94", dot: "#c4161c", pat: "double", edge: "line", f: "Playpen Sans Deva", fs: 16, sp: 2 },
    ganit: { n: "गणितको कापी", paper: "#f8f8f1", orn: "none", forn: "none", tex: "kapi", grain: false, dot: "#c4161c", pi: "#45464a", ac: "#45464a", ik: "pencil", pat: "grid", edge: "line" },
    puranokapi: { n: "पुरानो कापी", paper: "#ecdfbd", orn: "none", forn: "none", tex: "kapi", grain: false, dot: "#c4161c", pi: "#26355e", ac: "#26355e", ik: "press", pat: "ruled", edge: "line", f: "Tillana", fs: 18 },
    pat: { n: "पीपलको पात", ...PIC0, pic: "pat", paper: "#efe5cd", pi: "#3a2a18", ac: "#3a2a18", dot: "#6d7a35" },
    bihani: { n: "सूर्योदय", ...PIC0, pic: "bihani", paper: "#f4ebe6", pi: "#33292f", ac: "#33292f", dot: "#b8653f" },
    saanjh: { n: "सूर्यास्त", ...PIC0, pic: "saanjh", paper: "#f3e2cd", pi: "#46251a", ac: "#46251a", dot: "#b0482a" },
    garmi: { n: "गर्मीको छायाँ", ...PIC0, pic: "garmi", paper: "#f7f6f0", pi: "#26262b", ac: "#26262b", dot: "#5f6f55", f: "Gotu", fs: 16 },
    hariyo: { n: "हरियो उन्यु", ...PIC0, pic: "hariyo", paper: "#d9e6d3", pi: "#1f3520", ac: "#1f3520", dot: "#3f6b3a" },
    purano: { n: "पुरानो चिठी", ...PIC0, pic: "purano", paper: "#e6d6ac", pi: "#3b2410", ac: "#3b2410", dot: "#8a5a2b", f: "Mero Type", fs: 16 },
    jaleko: { n: "जलेको कागज", ...PIC0, pic: "jaleko", paper: "#dcc290", pi: "#2a160a", ac: "#2a160a", dot: "#7a3514", mar: 58, pt: 46 },
    saf: { n: "सफा", paper: "#fdfcf9", pi: "#1d1d1d", ac: "#1d1d1d", dot: "#c4161c", orn: "accent" },
    rekha: { n: "एक रेखा", paper: "#fbfbf9", pi: "#23282e", ac: "#23282e", dot: "#c4161c", orn: "ridge", forn: "ridge" },
    mudra: { n: "मुद्रा", paper: "#f7f2e8", pi: "#2d2822", ac: "#2d2822", dot: "#94713f", al: "center", seal: true, orn: "none", forn: "short" },
    jun: { n: "जून", paper: "#eef0f2", pi: "#232b3a", ac: "#232b3a", dot: "#4a5a78", al: "center", orn: "moon", f: "Tillana", fs: 18, ns: 23 },
    kuhiro: { n: "कुहिरो", paper: "#e9ece6", pi: "#2b332c", ac: "#2b332c", dot: "#66785f", al: "right", orn: "dbl", pat: "dots", f: "Playpen Sans Deva", fs: 15, ns: 19 },
    kalo: { n: "कालो", paper: "#121213", pi: "#ebe6dc", ac: "#ebe6dc", dot: "#c8a76a", al: "center", orn: "short", forn: "short", grain: false },
    lokta: { n: "नेपाली कागज", paper: "#efe3c8", pi: "#2b2118", ac: "#5b3a22", dot: "#8a6a45", f: "Kalam", fs: 17, ns: 22, sp: 1.9, mar: 36, orn: "none", forn: "none", tex: "lokta", grain: false, i: { date: false, place: false, wx: false, tithi: false, sun: false } },
    loktanil: { n: "निलो कागज", paper: "#1f2b47", pi: "#f0e6cc", ac: "#e3c47c", dot: "#d8b25c", f: "Martel", hf: "Yatra One", fs: 15, ns: 23, sp: 1.95, mar: 38, al: "center", ha: "center", orn: "kamal", forn: "short", tex: "lokta", fr: "dbl", grain: false, sg: "name" },
    pothi: { n: "पोथी", paper: "#ecdcb6", pi: "#2a1c10", ac: "#8f2a1a", dot: "#a8321f", f: "Martel", hf: "Yatra One", fs: 15, sp: 1.9, mar: 40, al: "center", ha: "center", ta: "justify", orn: "dbl", forn: "dbl", tex: "lokta", fr: "side", grain: false },
    dhaka: { n: "ढाका", paper: "#fffdf8", pi: "#26211f", ac: "#26211f", dot: "#b3202a", orn: "none", forn: "none", fr: "band", sg: "name" },
    mandir: { n: "मन्दिर", paper: "#f7efe3", pi: "#33241b", ac: "#8c2f1b", dot: "#8c2f1b", al: "center", ha: "center", orn: "mandir", forn: "short", fr: "cor" },
    dhwaja: { n: "लुङ्दर", paper: "#fbfaf6", pi: "#232833", ac: "#232833", dot: "#2e6aa8", orn: "dhwaja", forn: "ridge" },
    gurans: { n: "गुराँस", paper: "#fdf5f3", p2: "#f3c6cc", pi: "#3b2226", ac: "#8f2338", dot: "#c2334d", orn: "patti", forn: "patti", tex: "grad", sg: "name" },
    himal: { n: "हिमाली बिहान", paper: "#fdf8f1", p2: "#f5c9a5", pi: "#33291f", ac: "#33291f", dot: "#d2571f", orn: "ridge", forn: "ridge", tex: "grad" },
    sanjh: { n: "साँझ", paper: "#241c31", p2: "#7d4255", pi: "#f5e9e0", ac: "#ffd9b0", dot: "#f2a65a", orn: "ridge", forn: "short", tex: "grad", grain: false },
    tara: { n: "तारे रात", paper: "#0e1528", pi: "#e6ebf7", ac: "#f2d479", dot: "#f2d479", al: "center", ha: "center", orn: "moon", forn: "line", tex: "tara", grain: false, f: "Tillana", fs: 18 },
    rara: { n: "रारा ताल", paper: "#f0f7f9", p2: "#a5d2de", pi: "#16313c", ac: "#0f5468", dot: "#14708a", orn: "wave", forn: "wave", tex: "grad" },
    ban: { n: "वन", paper: "#f0f4e8", pi: "#1f2e20", ac: "#2f5226", dot: "#4d7a3a", orn: "patti", forn: "line", ph: "round" },
    chiya: { n: "चिया", paper: "#e8d9c3", pi: "#3a2618", ac: "#6b3617", dot: "#8a4b24", f: "Playpen Sans Deva", fs: 15, orn: "accent", tex: "lokta", ph: "tape", phs: 76 },
    akhbar: { n: "अखबार", paper: "#f3f1ea", pi: "#161616", ac: "#161616", dot: "#161616", f: "Martel", hf: "Yatra One", fs: 14, hs: 1.8, sp: 1.8, al: "center", ha: "center", ta: "justify", orn: "dbl", forn: "dbl", ph: "plain" },
    akash: { n: "आकाश", paper: "#f7f5ef", pi: "#232b3a", ac: "#232b3a", dot: "#b8571b", f: "Tillana", orn: "ridge", forn: "ridge", tex: "grad", dc: true, sg: "name" },
    samjhana: { n: "सम्झना", paper: "#f6f1ea", pi: "#1d1d1d", ac: "#1d1d1d", dot: "#c4161c", orn: "none", forn: "none", ph: "tape", phs: 74, sg: "name" },
    kuna: { n: "कुना", paper: "#121213", pi: "#ebe6dc", ac: "#ebe6dc", dot: "#e2403a", orn: "none", forn: "short", grain: false, fr: "cor", sg: "name" },
    type: { n: "टाइप मेसिन", paper: "#f1ead8", pi: "#24211d", ac: "#24211d", dot: "#a3241d", f: "Mero Type", fs: 16, ns: 19, sp: 1.85, ls: .5, orn: "none", forn: "none", ik: "type", mar: 36, sg: "name" },
    kitab: { n: "किताब", paper: "#ffffff", pi: "#1d1d1d", ac: "#1d1d1d", dot: "#1d1d1d", fs: 16, sp: 1.9, orn: "none", fr: "thin", ta: "justify", ph: "round", sg: "name" }
  };
  const PALETTES = [["#fdfcf9", "#1d1d1d", "#1d1d1d", "#c4161c"], ["#f7f2e8", "#2d2822", "#2d2822", "#94713f"], ["#eef0f2", "#232b3a", "#232b3a", "#4a5a78"], ["#e9ece6", "#2b332c", "#2b332c", "#66785f"], ["#f6ecea", "#38282a", "#38282a", "#a04a55"], ["#121213", "#ebe6dc", "#ebe6dc", "#c8a76a"]];
  const orn = Object.entries(ORN).map(([k, v]) => [k, v[0]]);
  // [key, label, control, options or min, max, step]
  const SIDE = [["left", "बायाँ"], ["center", "बीच"], ["right", "दायाँ"]];
  const TABS = [
    ["थिम", []],
    ["सजिलो", []],      // what is changed most, filled below from the others
    ["अक्षर", [["f", "लेखाइको अक्षर", "font"], ["hf", "नाम र शीर्षकको अक्षर", "font", "लेखाइ जस्तै"], ["fs", "लेखाइको आकार", "range", 13, 24, 1], ["hs", "शीर्षकको आकार", "range", 1, 2.2, .1], ["sp", "हरफको दूरी", "range", 1.5, 2.4, .05], ["iw", "मसीको गाढापन", "range", 0, .6, .1], ["pr", "अक्षरको दाब", "range", 0, 3, 1], ["ik", "मसीको छाप", "seg", [["none", "सफा"], ["press", "डटपेनले थिचेको"], ["pen", "मसीकलम"], ["pencil", "सिसाकलम"], ["type", "टाइप मेसिन जस्तो"]]], ["ha", "शीर्षकको ठाउँ", "seg", SIDE], ["ta", "लेखाइ मिलाउने", "seg", [["auto", "आफैँ"], ["left", "बायाँ"], ["justify", "दुवै छेउ"], ["center", "बीच"]]], ["ls", "अक्षर बीचको दूरी", "range", 0, 3, .25], ["dc", "ठुलो पहिलो अक्षर", "check"], ["tt", "शीर्षक देखाउने", "check"]]],
    ["कागज", [["shp", "पानाको आकार", "seg", [["auto", "लेख अनुसार"], ["a5", "किताब"], ["sq", "१:१ चौकोस"]]], ["cols", "लेखका स्तम्भ", "seg", [["1", "१"], ["2", "२"], ["3", "३"], ["4", "४"]]], ["pat", "धर्का", "seg", [["none", "सादा"], ["ruled", "धर्का"], ["double", "दोहोरो धर्का"], ["dots", "थोप्ला"], ["grid", "कोठा"]]], ["edge", "छेउ", "seg", [["none", "सादा"], ["line", "रातो धर्का"], ["holes", "प्वाल"], ["khata", "खाताको धर्का"], ["spiral", "स्पाइरल तार"]]], ["pic", "कागजको चित्र", "seg", [["none", "छैन"], ...Object.entries(PICS).map(([k, v]) => [k, v[0]])]], ["tex", "कागजको किसिम", "seg", [["none", "सादा"], ["lokta", "नेपाली कागज"], ["kapi", "कापीको पाना"], ["grad", "मिसिने रङ"], ["tara", "तारा"]]], ["p2", "माथिको रङ (मिसिने रङमा)", "color"], ["bg", "पछाडि आफ्नो फोटो", "bgi"], ["bga", "पछाडिको फोटोको गाढापन", "range", .05, .6, .05], ["mar", "छेउको खाली ठाउँ", "range", 18, 84, 2], ["pt", "माथिको खाली ठाउँ", "range", 16, 130, 2], ["grain", "कागजको बनोट", "check"]]],
    ["घेरा", [["fr", "घेरा", "seg", [["none", "छैन"], ["thin", "पातलो"], ["dbl", "दोहोरो"], ["cor", "कुना"], ["side", "दुवै छेउ"], ["band", "ढाका"]]], ["frd", "घेराको दूरी", "range", 6, 20, 1], ["frc", "घेराको रङ", "color", "dot"], ["rad", "कुनाको गोलाइ", "range", 0, 28, 2]]],
    ["फोटो", [["ph", "फोटो", "seg", [["plain", "सादा"], ["round", "गोलो"], ["tape", "टाँसेको"]]], ["php", "ठाउँ", "seg", [["top", "माथि"], ["bottom", "तल"]]], ["phs", "फोटोको आकार", "range", 40, 100, 5]]],
    ["शिर", [["nick", "उपनाम", "text"], ["nm", "नाम देखाउने", "check"], ["al", "नामको ठाउँ", "seg", SIDE], ["ns", "नामको आकार", "range", 15, 34, 1], ["date", "मिति देखाउने", "check"], ["dp", "मितिको ठाउँ", "seg", [["hd", "नामसँग"], ["ttl", "शीर्षकमाथि"], ["foot", "फुटर"]]], ["dw", "बार पनि देखाउने", "check"], ["ds", "मितिको आकार", "range", 10, 20, .5], ["orn", "सजावट", "seg", orn], ["th", "रेखाको मोटाइ", "range", .4, 2.4, .2]]],
    ["गोल चिह्न", [["seal", "गोल चिह्न देखाउने", "check"], ["slp", "राख्ने ठाउँ", "seg", [["hd", "नामसँग"], ["tl", "माथि बायाँ"], ["tc", "माथि बीच"], ["tr", "माथि दायाँ"], ["bl", "तल बायाँ"], ["bc", "तल बीच"], ["br", "तल दायाँ"], ["free", "जहाँ मन लाग्यो"]]], ["sx", "दायाँ–बायाँ सार्ने", "range", 0, 100, .5], ["sy", "माथि–तल सार्ने", "range", 0, 100, .5], ["sic", "भित्रको चिह्न", "seg", Object.entries(MARK).map(([x, v]) => [x, v[0]])], ["stx", "आफ्नै अक्षर (३ सम्म)", "line"], ["logo", "चिह्नमा आफ्नो फोटो", "logo"], ["ss", "चिह्नको आकार", "range", 24, 130, 2], ["sst", "घेराको किसिम", "seg", [["ring", "रेखा"], ["dbl", "दोहोरो"], ["fill", "भरिएको"], ["sq", "चौकोस"], ["none", "छैन"]]], ["sc", "चिह्नको रङ", "color", "dot"], ["srot", "ढल्काउने", "range", -45, 45, 3], ["sop", "गाढापन", "range", .1, 1, .05]]],
    ["फुटर", [["sg", "हस्ताक्षर", "seg", [["none", "छैन"], ["name", "उपनाम"], ["draw", "मेरो सही"]]], ["sign", "औँलाले सही गर्ने", "sign"], ["sgs", "हस्ताक्षरको आकार", "range", .8, 2.4, .1], ["sga", "हस्ताक्षरको ठाउँ", "seg", SIDE], ["sgc", "हस्ताक्षरको रङ", "color", "dot"], ["ft", "फुटरमा आफ्नो वाक्य", "line"], ["forn", "सजावट", "seg", orn], ["i", "", "info"], ["num", "पाना नम्बर", "check"]]],
    ["रङ", [["pal", "तयार रङ", "pal"], ["paper", "कागजको रङ", "color"], ["pi", "मसीको रङ", "color"], ["ac", "नामको रङ", "color"], ["tc", "शीर्षकको रङ", "color", "ac"], ["dot", "सानो चिह्नको रङ", "color"]]]
  ];
  const pickC = k => { for (const t of TABS) for (const c of t[1]) if (c[0] === k) return c; }; const EASY = ["fs", "sp", "ta", "pal", "pat", "fr", "shp", "hs"].map(pickC);
  const RULES = {}, STORED = { sign: 1, logo: 1 }; TABS.forEach(t => t[1].forEach(c => { if (!STORED[c[2]]) RULES[c[0]] = c; }));

  TABS[1][1] = EASY;
  // settings that only mean something together with another one
  const HANGS = { sx: t => t.seal && t.slp === "free", sy: t => t.seal && t.slp === "free", stx: t => t.seal && t.sic === "letter", logo: t => t.seal, frc: t => t.fr !== "none", dp: t => t.date, dw: t => t.date, ds: t => t.date, sga: t => t.sg !== "none", sgc: t => t.sg !== "none", sgs: t => t.sg !== "none", tc: () => true };
  ["slp", "sic", "ss", "sst", "sc", "srot", "sop"].forEach(k => { HANGS[k] = t => t.seal; });
  const MARKS = TABS.findIndex(t => t[0] === "गोल चिह्न");

  // values can come from a restored backup or another phone, so only known-good ones reach the page
  function clean(t, d) {
    const o = Object.assign({}, d, { i: Object.assign({}, d.i) });
    Object.keys(d).forEach(k => {
      const v = t?.[k], r = RULES[k]; if (v == null) return;
      if (k === "i") INFO.forEach(([x]) => { if (typeof v[x] === "boolean") o.i[x] = v[x]; });
      else if (k === "f") { if (FONTS.includes(v)) o.f = v; }
      else if (!r) return;
      else if (r[2] === "font") { if (FONTS.includes(v) || (k === "hf" && v === "")) o[k] = v; }
      else if (r[2] === "line") o[k] = String(v).slice(0, k === "stx" ? 12 : 60);
      else if (r[2] === "range") { if (Number.isFinite(+v)) o[k] = Math.min(r[4], Math.max(r[3], +v)); }
      else if (r[2] === "color") { if (/^#[0-9a-f]{6}$/i.test(v)) o[k] = v; }
      else if (r[2] === "check" || r[2] === "bgi") o[k] = !!v;
      else if (r[2] === "seg" && r[3].some(x => x[0] === v)) o[k] = v;
    });
    return o;
  }
  // the red of a theme follows the colour chosen for the whole app, kept strong enough to be seen on its paper
  const REDS = ["#c4161c", "#e2403a", "#c8102e", "#d8343a"], lum = h => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  function themeRed(own, paper) {
    let c = document.documentElement.style.getPropertyValue("--theme-accent").trim(); if (!/^#[0-9a-f]{6}$/i.test(c) || c.toLowerCase() === "#c40014") return own;
    const P = lum(paper), to = P < .2 ? 255 : 0, ratio = () => { const a = lum(c); return (Math.max(a, P) + .05) / (Math.min(a, P) + .05); };
    for (let i = 0; i < 8 && ratio() < 3; i++) c = "#" + [1, 3, 5].map(j => Math.round(parseInt(c.slice(j, j + 2), 16) * .85 + to * .15).toString(16).padStart(2, "0")).join("");
    return c;
  }
  const mine = settings => { const o = store(settings).own; return o && typeof o === "object" ? o : {}; };
  // a theme the user saved keeps complete values, checked like everything else that is stored
  const defaults = (k, settings) => THEMES[k] ? Object.assign({}, BASE, THEMES[k], { i: Object.assign({}, BASE.i, THEMES[k].i) }) : clean(mine(settings)[k]?.v, Object.assign({}, BASE, THEMES.saf));
  const store = settings => { const s = settings.letterpad && typeof settings.letterpad === "object" ? settings.letterpad : (settings.letterpad = {}); if (!s.t || typeof s.t !== "object") s.t = {}; return s; };
  const kind = e => e?.type === "poem" ? "poem" : e?.tripNote ? "trip" : "";
  const isLook = x => x && typeof x === "object" ? x : null;
  const pick = (settings, entry) => isLook(entry?.pageStyle?.lp) || isLook(store(settings).by?.[kind(entry)]) || store(settings);
  // "auto" goes with the look of the whole app: a coloured app theme has its own paper
  // the Nepali paper became a plain sheet: what was once changed on the old one (its band, frame, colours) is dropped, letters and sizes stay
  function plainLokta(settings) { const lp = settings.letterpad; if (!lp || lp.v >= 2) return; lp.v = 2; const o = lp.t?.lokta; if (o) ["orn", "forn", "fr", "frd", "edge", "tex", "paper", "pi", "ac", "dot", "sg", "seal", "grain", "bg", "al", "ha", "hf", "i"].forEach(k => delete o[k]); }
  const WITH = { "#f3ead6": "lokta", "#fbf0f0": "gurans", "#ebf4f7": "rara", "#efe4d4": "chiya", "#f1f6f0": "ban", "#171121": "sanjh", "#070b14": "tara" };
  const autoKey = settings => { const dark = document.body.classList.contains("dark"), c = settings?.paletteOn && WITH[String((dark ? settings.darkBg : settings.lightBg) || "").toLowerCase()]; return c || (dark ? "kalo" : "rekha"); };
  const keyOf = (src, settings) => THEMES[src.k] || (typeof src.k === "string" && Object.hasOwn(mine(settings), src.k)) ? src.k : src.k === "auto" ? autoKey(settings) : "lokta";   // until something is chosen: Nepali paper, written by hand
  const look = (settings, entry) => { plainLokta(settings); const src = pick(settings, entry), k = keyOf(src, settings), t = clean(src.t?.[k], defaults(k, settings)), view = settings.bookView; if (view >= 1 && view <= 4) { t.shp = "sq"; t.cols = String(+view); }   // 1:1 … 4:4 stays on while pages turn
    if (THEMES[k] && REDS.includes(THEMES[k].dot) && t.dot === THEMES[k].dot) t.dot = themeRed(t.dot, t.paper); return { k, t }; };
  const photoOf = settings => { const v = store(settings).bg; return typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : ""; };
  const logoOf = settings => { const v = store(settings).logo; return typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : ""; };
  const signOf = settings => { const g = store(settings).sign; return g && /^[ML\d. ]{4,60000}$/.test(g.d || "") && g.w > 0 && g.h > 0 ? { w: +g.w, h: +g.h, d: g.d } : null; };
  function nickname(settings) {
    const set = store(settings).nick; if (typeof set === "string" && set.trim()) return set.trim().slice(0, 40);
    const sign = String(settings.signature || "").replace(/^[~\s]+/, "").trim();
    return sign || window.MeroAuth?.account?.()?.name || "मेरो डायरी";
  }

  // the picture keeps its lower part as it is; only the plain paper in the middle grows with the page
  const picture = k => { const p = PICS[k]; return p ? `<i class="lpg-pic" aria-hidden="true" style="border-image-source:url(img/kagaj/${k}.webp);border-image-slice:${p[1]}% 0 ${p[2]}% 0 fill;border-image-width:${(p[1] * 1.414).toFixed(1)}cqw 0 ${(p[2] * 1.414).toFixed(1)}cqw 0"></i>` : ""; };
  /* page: { entry, settings, title, body, media, info: {date, place, wx, tithi, sun}, number, total, poem, zoom, live } → HTML */
  function page(p) {
    const { k, t } = look(p.settings, p.entry), nick = nickname(p.settings), head = t.hf || t.f, bg = t.bg && photoOf(p.settings), sg = signOf(p.settings);
    const info = INFO.filter(x => t.i[x[0]] && p.info[x[0]]).map(x => esc(p.info[x[0]])).join(" · ");
    const sign = t.sg === "draw" && sg ? `<svg class="lpg-sg ${t.sga}" viewBox="0 0 ${sg.w} ${sg.h}" style="width:calc(${(34 * sg.w / sg.h).toFixed(1)}*var(--sgs)*var(--u));height:calc(34*var(--sgs)*var(--u))" role="img" aria-label="हस्ताक्षर"><path d="${sg.d}"/></svg>` : t.sg !== "none" ? `<div class="lpg-sg ${t.sga}" data-no-i18n>~ ${esc(nick)}</div>` : "";
    const logo = t.sic === "photo" && logoOf(p.settings), three = window.Intl?.Segmenter ? [...new Intl.Segmenter("ne").segment(t.stx.trim())].slice(0, 3).map(x => x.segment).join("") : t.stx.trim().slice(0, 4);
    const mark = t.seal ? `<div class="lpg-seal ${t.sst}${t.slp === "free" ? " free" : ""}" data-no-i18n aria-hidden="true" style="--ss:${t.ss};--sc:${t.sc || t.dot};--sr:${t.srot}deg;--sx:${t.sx}%;--sy:${t.sy <= 50 ? (t.sy * 1.7).toFixed(2) + "cqw" : `calc(100% - ${((100 - t.sy) * 1.7).toFixed(2)}cqw)`};opacity:${t.sop}${three && t.sic === "letter" ? `;--sn:${[1, 1, .74, .56][[...three.replace(/[\u0900-\u0903\u093a-\u094f]/g, "")].length] || .56}` : ""}">${logo ? `<img src="${logo}" alt="">` : MARK[t.sic][1] ? `<svg viewBox="0 0 24 24">${MARK[t.sic][1]}</svg>` : esc(three || initial(nick))}</div>` : "";
    const row = at => mark && t.slp[0] === at && t.slp.length === 2 && t.slp !== "hd" ? `<div class="lpg-sr ${t.slp[1]}">${mark}</div>` : "";
    const when = t.date && p.info.date ? esc((t.dw && p.info.day ? p.info.day + ", " : "") + p.info.date) : "";
    const media = `<div class="book-media">${p.media}</div>`, cls = ["lpg", t.grain && !PICS[t.pic] && "lpg-grain", PICS[t.pic] && "lpg-has-pic", ["jaleko", "jirna", "lahara"].includes(t.pic) && "lpg-burnt", p.poem && "is-poem", t.tex !== "none" && "lpg-" + t.tex, t.edge !== "none" && "lpg-e-" + t.edge, "lpg-ph-" + t.ph, t.pr && "lpg-dab" + (lum(t.paper) < .2 ? " lpg-night" : ""), t.dc && !p.poem && "lpg-dc", t.ik !== "none" && (t.ik === "type" ? "lpg-typed" : "lpg-" + t.ik), t.fr !== "none" && t.fr !== "side" && "lpg-framed"].filter(Boolean).join(" ");
    const cf = [1, .86, .74, .64][t.cols - 1];   // narrow columns need smaller letters
    const mar = Math.max(t.mar, t.fr === "none" ? 0 : t.frd + 11);
    return `<article class="${cls}"${p.live ? ' id="activeBookPage"' : ""} data-theme="${esc(k)}" data-shape="${t.shp}" data-cols="${t.cols}" lang="${HINDI.includes(t.f) ? "hi" : "ne"}" style="--paper:${t.paper};--pi:${t.pi};--ac:${t.ac};--dot:${t.dot};--p2:${t.p2};--lf:'${t.f}';--hf:'${head}';--fs:${+(t.fs * cf).toFixed(2)};--tf:${(cf ** -.6).toFixed(2)};--ns:${t.ns};--hs:${t.hs};--ha:${t.ha};--ta:${p.poem && (t.ta === "auto" || t.ta === "justify") ? "center" : t.ta === "auto" ? "left" : t.ta};--iw:${t.iw};--th:${t.th};--mar:${mar};--frd:${t.frd};--rad:${t.rad};--phs:${t.phs}%;--sgs:${t.sgs};--tc:${t.tc || t.ac};--sgc:${t.sgc || t.dot};--ds:${t.ds};--pt:${t.pt}${PICS[t.pic] ? `;--pb:${PICS[t.pic][3]}` : ""};--ls:${t.ls};--dab:${t.pr};--lhn:${(t.fs * t.sp * cf).toFixed(1)}${p.zoom > 1 ? ";--zm:" + p.zoom : ""}">`
      + picture(t.pic) + (INK[t.ik] ? `<svg class="lpg-ink" aria-hidden="true"><filter id="lpgInk" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="${INK[t.ik][0]}" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${INK[t.ik][1]}"/><feComposite in="SourceGraphic" operator="in"/></filter></svg>` : t.ik === "type" ? '<svg class="lpg-ink" aria-hidden="true"><filter id="lpgInk" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.1" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".09 .14" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.5 1.75"/><feComposite in="d" operator="in"/></filter></svg>' : "")
      + (bg ? `<img class="lpg-bg" src="${bg}" alt="" style="opacity:${t.bga}">` : "") + (t.edge !== "none" ? '<i class="lpg-edge" aria-hidden="true"></i>' : "") + (t.fr !== "none" ? `<i class="lpg-fr ${t.fr}" aria-hidden="true"${t.frc ? ` style="--dot:${t.frc};--pi:${t.frc}"` : ""}></i>` : "")
      + (p.live ? '<button type="button" class="day-dot" id="dayDot" aria-label="दिनपत्र: यस दिनको पूरा विवरण" title="दिनपत्र"></button>' : "")
      + `${t.slp === "free" ? mark : ""}${row("t")}<header class="lpg-hd ${t.al}">${t.slp === "hd" ? mark : ""}${t.nm ? `<b data-no-i18n>${esc(nick)}</b>` : ""}${when && t.dp === "hd" ? `<span>${when}</span>` : ""}</header>${ORN[t.orn][1]()}`
      + `<div class="lpg-bd${t.pat === "none" ? "" : " lpg-" + t.pat}">${when && t.dp === "ttl" ? `<div class="lpg-dt">${when}</div>` : ""}${t.tt ? `<h1 data-no-i18n>${p.title}</h1>` : ""}${t.php === "top" ? media : ""}<div class="lpg-text" data-no-i18n>${p.body}</div>${sign}${t.php === "top" ? "" : media}</div>`
      + `<footer>${row("b")}${ORN[t.forn][1](true)}${when && t.dp === "foot" ? `<div class="lpg-dt foot">${when}</div>` : ""}${t.ft.trim() ? `<div class="lpg-ft" data-no-i18n>${esc(t.ft.trim())}</div>` : ""}<div class="lpg-info"><span>${info}</span><span>${t.num ? np(p.number) + " / " + np(p.total) : ""}</span></div></footer></article>`;
  }
  /* A square page: the writing becomes smaller until everything fits (to about 60 %); longer than that, the page grows.
     Returns false when it did not fit. */
  // a heading stands on one line: too long, its letters become smaller, down to half; only what is longer still takes a second line
  function line(el) {
    for (const h of el.querySelectorAll(".lpg-bd h1,.lpg-hd b")) { h.style.setProperty("--one", 1); h.style.whiteSpace = "nowrap"; const s = h.clientWidth / h.scrollWidth; if (!(s < 1)) continue; const k = Math.floor(s * 98) / 100; if (k >= .5) { h.style.setProperty("--one", k); if (h.scrollWidth > h.clientWidth + 1) h.style.setProperty("--one", (k * .95).toFixed(3)); } else { h.style.whiteSpace = ""; h.style.setProperty("--one", .8); } }
  }
  /* The open page keeps its size and its design; what does not fit is made to fit inside it, in this order: the room between lines and paragraphs, the photos (side by side, smaller), the letters.
     Letters stay readable: when even that is not enough, everything stands as before and the page is scrolled. */
  const EASE = [[1, 1], [.94, 1], [.88, 1], [.86, .95], [.85, .9], [.84, .85], [.83, .8], [.82, .75], [.82, .7], [.81, .66]];
  function whole(el, bd) {
    const st = el.style, pics = bd.querySelector(".book-photos"), ok = () => bd.scrollHeight <= bd.clientHeight + 1, z = parseFloat(getComputedStyle(document.body).zoom) || 1;
    if (!el.dataset.fs) { el.dataset.fs = st.getPropertyValue("--fs"); el.dataset.lh = st.getPropertyValue("--lhn"); }
    const set = (l, f) => { st.setProperty("--fs", (el.dataset.fs * f).toFixed(2)); st.setProperty("--lhn", (el.dataset.lh * l * f).toFixed(2)); }, back = () => { set(1, 1); el.classList.remove("lpg-tight"); st.removeProperty("--php"); el.dataset.fit = ""; };
    back(); if (!bd.clientHeight || ok()) return true; const H = bd.clientHeight, tall = pics && pics.offsetHeight > 60 ? Math.max(pics.offsetHeight, H * .3) : H * .5, used = () => { const g = document.createRange(), b = bd.getBoundingClientRect(), k = b.height / (bd.offsetHeight || 1) || 1; g.selectNodeContents(bd); return (g.getBoundingClientRect().bottom - b.top) / k + bd.scrollTop + parseFloat(getComputedStyle(bd).paddingBottom); }; el.classList.add("lpg-tight");
    if (!el.dataset.gaps) { el.dataset.gaps = 1; bd.querySelectorAll(".lpg-text br").forEach(x => { let q = x.previousSibling; while (q && q.nodeType === 3 && !q.data.trim()) q = q.previousSibling; if (q?.nodeName === "BR" || q?.className === "lpg-gp") { const g = document.createElement("i"); g.className = "lpg-gp"; x.replaceWith(g); } }); }      // an empty line between paragraphs becomes a smaller room
    for (let i = 0; i < EASE.length; i++) {
      const [l, f] = EASE[i]; set(l, f); if (i && parseFloat(getComputedStyle(bd).fontSize) * z < 11.5) break;
      if (!pics) { if (ok()) { el.dataset.fit = i; return true; } continue; }
      // the photos take the room that the words leave, if it is enough to see them
      st.setProperty("--php", "0px"); const left = Math.floor(H - used()) - 2, want = H * Math.max(.16, .4 - i * .05); if (left >= want) { st.setProperty("--php", Math.min(left, tall) + "px"); if (!ok()) st.setProperty("--php", Math.max(40, Math.min(left, tall) - (bd.scrollHeight - H) - 2) + "px"); if (ok()) { el.dataset.fit = i; return true; } }
    }
    back(); return false;
  }
  function fit(el) {
    if (!el) return true; line(el); const open_ = el.closest(".lpg-read") && el.querySelector(".lpg-bd");
    if (el.dataset.shape !== "sq") {
      if (!open_ || +el.style.getPropertyValue("--zm") > 1 || el.closest(".lpg-editing")) return true;      // while a design is chosen, its sizes are shown as they are
      if (!open_.__fit) { open_.__fit = 1; open_.addEventListener("load", e => { if (e.target.tagName === "IMG" && el.isConnected) whole(el, open_); }, true); document.fonts?.ready.then(() => { if (el.isConnected) { line(el); whole(el, open_); } }); }
      return whole(el, open_);
    }
    const st = el.style, bd = el.closest(".lpg-read") && el.querySelector(".lpg-bd"); if (bd && +st.getPropertyValue("--zm") > 1) return true;
    if (!el.dataset.fs) { el.dataset.fs = st.getPropertyValue("--fs"); el.dataset.lh = st.getPropertyValue("--lhn"); }
    const set = k => { st.setProperty("--fs", (el.dataset.fs * k).toFixed(2)); st.setProperty("--lhn", (el.dataset.lh * k).toFixed(2)); st.setProperty("--fit", k.toFixed(2)); };
    const least = st.minHeight; st.minHeight = ""; let ok = false;
    for (let k = 1; k >= .6 && !ok; k -= .05) { set(k); ok = bd ? bd.scrollHeight <= bd.clientHeight + 1 : el.offsetHeight <= el.offsetWidth + 2; }
    if (!ok) set(1); st.minHeight = least; return ok;
  }

  /* The open book: every page gets the same height, long writing scrolls inside its page. Square pages are as high as wide,
     others use the free height of the screen, so nothing jumps while turning. shape: the shape all pages share. */
  function frame(stage, shell, shape) {
    const z = parseFloat(getComputedStyle(document.body).zoom) || 1, W = stage.clientWidth; stage.classList.add("lpg-read");
    if (shape === "sq") return stage.style.setProperty("--bh", W + "px");
    // the design sheet is not counted, so the page keeps its size and place when a design is changed
    const y = shell.scrollTop, sheet = shell.querySelector(".lpg-editing .lpg-panel"); stage.style.setProperty("--bh", "0px"); const rest = shell.scrollHeight - (sheet ? sheet.offsetHeight - 10 : 0);
    stage.style.setProperty("--bh", Math.round(Math.min(W * (shape === "a5" ? 1.41 : 1.7), Math.max(330, innerHeight / z * .94 - rest - 4))) + "px"); shell.scrollTop = y;
  }
  /* Long writing scrolls inside its page, but no line is ever shown in half: one that the edge would cut waits until it fits.
     A button below tells that there is more, and brings the next lines. */
  function lines(b) {
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), box = b.getBoundingClientRect(), z = box.height / (b.offsetHeight || 1) || 1, r = document.createRange(), out = [];
    while (w.nextNode()) { if (!w.currentNode.data.trim()) continue; r.selectNodeContents(w.currentNode); for (const q of r.getClientRects()) { if (q.height < 4) continue; const a = (q.top - box.top) / z + b.scrollTop, e = a + q.height / z, l = out[out.length - 1]; if (l && a < l[1] - (l[1] - l[0]) * .5 && e > l[0] + (l[1] - l[0]) * .5) { l[0] = Math.min(l[0], a); l[1] = Math.max(l[1], e); } else out.push([a, e]); } }
    return out.sort((x, y) => x[0] - y[0]);
  }
  function more(el) {
    const b = el?.querySelector(".lpg-bd"); if (!b) return; b.__cut?.(); let L = null, size = ""; const go = document.createElement("button"); go.type = "button"; go.className = "lpg-next"; go.setAttribute("data-no-i18n", ""); go.textContent = localStorage.getItem("mero.lang") === "en" ? "More ↓" : "अझै छ ↓"; let low = 0;
    const f = () => {
      const H = b.clientHeight, T = b.scrollTop, over = b.scrollHeight - H - T > 6, k = b.scrollHeight + "/" + H + "/" + b.clientWidth; b.classList.toggle("lpg-more", over); go.hidden = !over; if (b.scrollHeight - H <= 6) { b.style.maskImage = b.style.webkitMaskImage = ""; return; }
      if (k !== size) { size = k; L = lines(b); } let top = 0, end = over ? H - 34 : H;
      for (const [a, e] of L) { if (a < T - 1 && e > T + 1) top = Math.max(top, e - T); if (a - T < end - 1 && e - T > end + 1) { end = Math.max(top + 1, a - T); break; } if (a - T >= end) break; }
      low = T + end; const m = top || end < H ? `linear-gradient(#0000 ${top.toFixed(1)}px,#000 ${top.toFixed(1)}px ${end.toFixed(1)}px,#0000 ${end.toFixed(1)}px)` : ""; b.style.maskImage = b.style.webkitMaskImage = m;
    };
    go.onclick = e => { e.stopPropagation(); b.scrollTo({ top: Math.max(b.scrollTop + 40, low - 2), behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }; b.after(go);
    b.addEventListener("scroll", f, { passive: true }); b.addEventListener("load", f, true); document.fonts?.ready.then(() => { if (b.isConnected) { size = ""; f(); } }); b.__cut = () => { b.removeEventListener("scroll", f); b.removeEventListener("load", f, true); go.remove(); b.style.maskImage = b.style.webkitMaskImage = ""; }; f();
  }

  /* ── page curl: the fold is the perpendicular bisector between the lifted corner C and the finger Q ──
     Only the part of the page that is on screen is folded, so a very long page turns as smoothly as a short one. */
  const still = window.matchMedia("(prefers-reduced-motion:reduce)");
  function curl({ stage, shell, live, other, forward, low }) {
    const sr = stage.getBoundingClientRect(), vr = shell.getBoundingClientRect();
    const fixed = stage.classList.contains("lpg-read"), from = Math.max(0, vr.top - sr.top), till = Math.min(live.offsetHeight || sr.height, sr.height, vr.bottom - sr.top), H = till - from, W = stage.clientWidth;
    if (H < 160 || still.matches) return null;
    const box = document.createElement("div"); box.className = "lpg-turn"; box.setAttribute("aria-hidden", "true"); box.style.cssText = `top:${from}px;height:${H}px`;
    box.innerHTML = '<div class="lpg-lay un"></div><div class="lpg-lay"><div class="lpg-strip"></div></div><div class="lpg-lay tp"></div><div class="lpg-lay bk"></div>';
    const [un, us, tp, bk] = box.children;
    const now = live.cloneNode(true); now.removeAttribute("id"); now.querySelectorAll("[id]").forEach(x => x.remove());
    now.style.position = "absolute"; now.style.left = "0"; now.style.top = -from + "px"; now.style.minHeight = live.offsetHeight + "px";
    const next = document.createElement("div"); next.innerHTML = other; const nx0 = next.firstElementChild;
    if (fixed) { nx0.style.position = "absolute"; nx0.style.left = "0"; nx0.style.top = -from + "px"; } else nx0.style.minHeight = H + "px";
    window.MeroApp?.hydrateMedia?.(next);
    const top = forward ? now : nx0; un.appendChild(forward ? nx0 : now); tp.appendChild(top); bk.appendChild(top.cloneNode(true));
    bk.insertAdjacentHTML("beforeend", `<div class="lpg-veil" style="background:${top.style.getPropertyValue("--paper")}"></div><div class="lpg-strip"></div>`);
    window.MeroApp?.hydrateMedia?.(bk);
    stage.appendChild(box); [un, tp, bk].forEach(x => fit(x.firstElementChild));
    const read = live.querySelector(".lpg-bd")?.scrollTop; if (read) (forward ? [tp, bk] : [un]).forEach(x => { const b = x.querySelector(".lpg-bd"); if (b) b.scrollTop = read; });   // the leaving page stays where it was read
    live.style.visibility = "hidden";
    // light glides over white paper, only a trace of it over black
    const rgb = parseInt(top.style.getPropertyValue("--paper").slice(1), 16), shine = ((rgb >> 16) + (rgb >> 8 & 255) + (rgb & 255)) / 3 < 110 ? "#fff2" : "#fff7";
    const C = [W, low ? H : 0]; let Q = forward ? [W - 1, C[1] + (low ? -1 : 1)] : [-W, C[1]];
    const lim = (q, a, r) => { const dx = q[0] - a[0], dy = q[1] - a[1], l = Math.hypot(dx, dy); return l > r ? [a[0] + dx * r / l, a[1] + dy * r / l] : q; };
    function fold(q) {
      q = lim(q, [0, C[1]], W); q = lim(q, [0, H - C[1]], Math.hypot(W, H)); Q = q;
      let nx = C[0] - q[0], ny = C[1] - q[1]; const l = Math.hypot(nx, ny);
      if (l < 1) { tp.style.clipPath = ""; bk.style.visibility = us.style.visibility = "hidden"; return; }
      bk.style.visibility = us.style.visibility = ""; nx /= l; ny /= l;
      const mx = (C[0] + q[0]) / 2, my = (C[1] + q[1]) / 2, k = mx * nx + my * ny, g = p => p[0] * nx + p[1] * ny - k;
      const cut = s => { const R = [[0, 0], [W, 0], [W, H], [0, H]], o = []; R.forEach((a, i) => { const b = R[(i + 1) % 4], u = g(a) * s, v = g(b) * s; if (u >= 0) o.push(a); if (u * v < 0) { const t = u / (u - v); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o.length ? `polygon(${o.map(p => p[0].toFixed(1) + "px " + p[1].toFixed(1) + "px").join()})` : "polygon(0 0,0 0,0 0)"; };
      tp.style.clipPath = cut(-1); bk.style.clipPath = cut(1);
      bk.style.transform = `matrix(${1 - 2 * nx * nx},${-2 * nx * ny},${-2 * nx * ny},${1 - 2 * ny * ny},${2 * k * nx},${2 * k * ny})`;
      const an = Math.atan2(ny, nx), c = Math.min(l / 2, W * .55);
      const pos = (e, w, bg) => { e.style.cssText = `width:${w}px;background:${bg};transform:translate(${mx}px,${my - 1500}px) rotate(${an}rad)`; };
      pos(bk.lastElementChild, c + 2, `linear-gradient(90deg,#0004,${shine} 16%,#fff0 38%,#0000 70%,#0003)`);
      pos(us.firstChild, Math.min(90, c * .7 + 12), "linear-gradient(90deg,#0006,#0002 35%,#0000)");
    }
    fold(Q);
    return {
      from: fixed ? 0 : from,
      // finger movement since the touch began → fold
      drag(dx, dy) { const s = low ? -1 : 1; fold([forward ? W + Math.min(0, dx) * 1.7 : -W + Math.max(0, dx) * 1.7, C[1] + s * Math.min(H * .16, Math.abs(dx) * .35) + dy * .5]); },
      // lay the sheet flat on the left (turned) or on the right (not turned)
      settle(left, ms) {
        return new Promise(done => {
          const a = [...Q], to = [left ? -W : W, C[1]], up = low ? -1 : 1, t0 = performance.now();
          let over = false; const finish = () => { if (over) return; over = true; clearTimeout(guard); box.remove(); live.style.visibility = ""; done(); };
          const guard = setTimeout(finish, ms + 900);   // animation frames stop while the app is in the background
          (function f(t) { if (over) return; const u = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - u) ** 3; fold([a[0] + (to[0] - a[0]) * e, a[1] + (to[1] - a[1]) * e + up * Math.sin(Math.PI * e) * H * .06]); u < 1 ? requestAnimationFrame(f) : finish(); })(t0);
        });
      }
    };
  }

  /* ── drawing a signature with a finger ── */
  function askSign() {
    return new Promise(done => {
      const d = document.createElement("dialog"); d.className = "lpg-sign"; d.innerHTML = `<b>यहाँ औँलाले सही गर्नुहोस्</b><svg viewBox="0 0 320 170" aria-label="सही गर्ने ठाउँ"><path d="M20 130H300" class="b"/><path class="p"/></svg><div><button type="button" data-clear>मेट्नुहोस्</button><button type="button" data-no>रद्द</button><button type="button" data-ok>राख्नुहोस्</button></div>`;
      const svg = d.querySelector("svg"), path = svg.querySelector(".p"); let lines = [], cur = null, out = null;
      const at = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * 320 / r.width, (e.clientY - r.top) * 170 / r.height]; };
      const text = (ls, x = 0, y = 0) => ls.map(l => l.map((p, i) => (i ? "L" : "M") + (p[0] - x).toFixed(1) + " " + (p[1] - y).toFixed(1)).join("")).join("");
      svg.onpointerdown = e => { e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch {} cur = [at(e)]; lines.push(cur); };
      svg.onpointermove = e => { if (!cur) return; const p = at(e), q = cur[cur.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5) return; cur.push(p); path.setAttribute("d", text(lines)); };
      svg.onpointerup = svg.onpointercancel = () => { cur = null; };
      d.onclick = e => {
        const b = e.target.closest("button")?.dataset; if (!b) return;
        if ("clear" in b) { lines = []; path.setAttribute("d", ""); return; }
        const pts = lines.filter(l => l.length > 1), all = pts.flat();
        if ("ok" in b) { if (all.length < 4) return; const x = Math.min(...all.map(p => p[0])) - 3, y = Math.min(...all.map(p => p[1])) - 3, w = Math.max(...all.map(p => p[0])) + 3 - x, h = Math.max(...all.map(p => p[1])) + 3 - y; out = { w: +w.toFixed(1), h: +Math.max(h, w / 9).toFixed(1), d: text(pts, x, y) }; }
        d.close();
      };
      d.onclose = () => { d.remove(); done(out); }; document.body.appendChild(d); d.showModal();
    });
  }
  // a small copy is enough behind the writing, and it stays inside the diary's own storage and backup
  async function askPhoto(file, small) {
    const i = new Image(), u = URL.createObjectURL(file); i.src = u;
    try { await i.decode(); const k = Math.min(1, (small ? 240 : 900) / Math[small ? "min" : "max"](i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = i.naturalWidth * k; c.height = i.naturalHeight * k; const g = c.getContext("2d"); if (small) { const s = Math.min(i.naturalWidth, i.naturalHeight); c.width = c.height = Math.round(s * k); g.drawImage(i, (i.naturalWidth - s) / 2, (i.naturalHeight - s) / 2, s, s, 0, 0, c.width, c.height); return c.toDataURL("image/webp", .85); } g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .72); }
    finally { URL.revokeObjectURL(u); }
  }

  /* ── design controls: over an open diary page and on the Letterpad page ──
     getEntry() is the page in the preview; scopes says what the design may be used for; onScope lets the host change the preview. */
  const SCOPES = { all: "सबै पाना", poem: "कविता", trip: "यात्रा", page: "यो पाना मात्र" };
  const copy = x => JSON.parse(JSON.stringify(x));
  // the mark on the page can be taken with a finger and put anywhere, while the design is open
  const held = e => { const m = e.target.closest?.(".lpg-seal"); return m && m.closest("#lpStage,.lpg-editing .lpg-stage") ? m : null; };
  document.addEventListener("touchstart", e => { if (held(e)) e.stopPropagation(); }, { capture: true, passive: true });
  document.addEventListener("pointerdown", e => {
    const m = held(e), box = m?.closest("#page-letterpad,#postViewContent")?.querySelector(".lpg-panel"); if (!m || !box?.placeMark || e.button) return; e.preventDefault(); e.stopPropagation();
    const q = m.getBoundingClientRect(), a = m.closest(".lpg").getBoundingClientRect(), z = q.width / (m.offsetWidth || 1) || 1, x0 = e.clientX, y0 = e.clientY; let dx = 0, dy = 0; try { m.setPointerCapture(e.pointerId); } catch {}
    const lim = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), turn = getComputedStyle(m).transform;
    const move = v => { if (v.pointerId !== e.pointerId) return; dx = lim(v.clientX - x0, a.left - q.left, a.right - q.right); dy = lim(v.clientY - y0, a.top - q.top, a.bottom - q.bottom); m.style.transform = `translate(${dx / z}px,${dy / z}px) ${turn === "none" ? "" : turn}`; };
    const end = v => { if (v.pointerId !== e.pointerId) return; ["pointermove", "pointerup", "pointercancel"].forEach((n, i) => document.removeEventListener(n, i ? end : move, true)); if (v.type === "pointercancel" || Math.hypot(dx, dy) < 5) { m.style.transform = ""; return; } const y = q.top + q.height / 2 + dy - a.top, H = a.width * 1.7, half = v => Math.round(v * 200) / 2;
      // counted from the nearer end of the page, in widths of the page: so it stands beside the heading or the footer on short and long pages alike
      box.placeMark(half((q.left + q.width / 2 + dx - a.left) / a.width), y <= a.height / 2 ? Math.min(50, half(y / H)) : Math.max(50.5, 100 - half((a.height - y) / H))); };
    document.addEventListener("pointermove", move, true); document.addEventListener("pointerup", end, true); document.addEventListener("pointercancel", end, true);
  }, true);

  // while the design is open, touching a part of the page brings the settings of that part
  let pressed = null; document.addEventListener("pointerdown", e => { pressed = [e.clientX, e.clientY]; }, true);
  document.addEventListener("click", e => {
    const at = e.target.closest?.("#lpStage,.lpg-editing .lpg-stage"); if (!at || !e.target.closest(".lpg") || e.target.closest("button,a,input,[contenteditable=true]") || pressed && Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > 8) return;
    const box = at.closest("#page-letterpad,#postViewContent")?.querySelector(".lpg-panel"), q = s => e.target.closest(s); if (!box?.goTab || !box.offsetHeight) return;
    const to = q(".lpg-seal") ? ["गोल चिह्न", "ss"] : q(".book-media") ? ["फोटो", "phs"] : q("h1") ? ["सजिलो", "hs"] : q(".lpg-hd b") ? ["शिर", "ns"] : q(".lpg-hd,.lpg-dt") ? ["शिर", "ds"] : q("footer") ? ["फुटर"] : q(".lpg-text") ? ["सजिलो", "fs"] : ["कागज"]; box.goTab(...to);
  });

  // bar: where save and undo stand when they are not inside the panel (the Letterpad page keeps them in its heading)
  function panel(box, { settings, getEntry, changed, scopes, onScope, preview, done, bar }) {
    let steps = [], last = "", when = 0, kept = false;
    let tab = 0, scope = "";
    const S = () => store(settings), src = () => pick(settings, getEntry()), key = () => keyOf(src(), settings), val = (k = key()) => clean(src().t?.[k], defaults(k, settings));
    const now = () => { const e = getEntry(); return isLook(e?.pageStyle?.lp) ? "page" : isLook(S().by?.[kind(e)]) ? kind(e) : scope === "poem" || scope === "trip" ? scope : "all"; };
    const put = o => { const s = src(), k = key(); if ("shp" in o || "cols" in o) delete settings.bookView; s.t ||= {}; s.t[k] = Object.assign({}, s.t[k], o); changed(); };
    const tidy = e => { if (e.pageStyle && !Object.keys(e.pageStyle).length) delete e.pageStyle; };
    const say = m => window.MeroApp?.toast(m);
    // every change can be taken back; a slider that is still moving counts as one step
    const snap = () => { const { bg, logo, sign, ...rest } = S(), e = getEntry(); return { e, big: { bg, logo, sign }, rest: JSON.stringify(rest), view: settings.bookView, at: now(), pg: JSON.stringify(e?.pageStyle || null) }; };
    const did = (was, tag) => {
      const n = snap(); if (n.rest === was.rest && n.view === was.view && JSON.stringify(was.e?.pageStyle || null) === was.pg && ["bg", "logo", "sign"].every(k => n.big[k] === was.big[k])) return;
      if (!(tag && tag === last && Date.now() - when < 900)) { steps.push(was); if (steps.length > 40) steps.shift(); } last = tag || ""; when = Date.now(); kept = false; paint();
    };
    function undo() {
      const w = steps.pop(); if (!w) return; const s = S(), from = now(); Object.keys(s).forEach(k => delete s[k]); Object.assign(s, JSON.parse(w.rest)); Object.entries(w.big).forEach(([k, v]) => { if (v !== undefined) s[k] = v; });
      if (w.view === undefined) delete settings.bookView; else settings.bookView = w.view; if (w.e) { const g = JSON.parse(w.pg); if (g) w.e.pageStyle = g; else delete w.e.pageStyle; }
      last = ""; kept = false; if (w.at !== from) { scope = w.at; onScope?.(w.at); } changed(); draw();
    }
    const BAR = () => `<button type="button" data-undo aria-label="अघिल्लो अवस्थामा फर्काउनुहोस्"${steps.length ? "" : " disabled"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3"/></svg></button><button type="button" class="main" data-keep-all${done ? " data-done" : ""}>${kept ? "✓ सेभ भयो" : "सेभ गर्नुहोस्"}</button>`;
    const paint = () => { const b = bar || box.querySelector(".lpg-bar>span"); if (b) b.innerHTML = BAR(); };
    function keepAll() {
      if (window.MeroApp?.persist() === false) return; kept = true; say({ all: "सेभ भयो। सबै पानामा लागू छ।", poem: "सेभ भयो। कवितामा लागू छ।", trip: "सेभ भयो। यात्रामा लागू छ।", page: "सेभ भयो। यो पानामा मात्र लागू छ।" }[now()]); if (done) done(); else paint();
    }
    const onBar = d => "undo" in d ? (undo(), true) : "keepAll" in d ? (keepAll(), true) : false;
    if (bar) bar.onclick = e => { const b = e.target.closest("button"); if (b) onBar(b.dataset); };
    box.placeMark = (x, y) => { const was = snap(); put({ slp: "free", sx: Math.min(100, Math.max(0, x)), sy: Math.min(100, Math.max(0, y)) }); did(was); draw(); };
    function use(to) {
      const e = getEntry(), was = copy({ k: src().k, t: src().t || {} }), kd = kind(e);
      if (to === "page") { if (!e) return; e.pageStyle = Object.assign({}, e.pageStyle, { lp: was }); }
      else {
        if (e?.pageStyle?.lp && now() === "page" && !onScope) { delete e.pageStyle.lp; tidy(e); }
        if (to === "all") { if (!onScope && S().by) delete S().by[kd]; }
        else { S().by = Object.assign({}, S().by); if (!isLook(S().by[to])) S().by[to] = was; }
      }
      scope = to; onScope?.(to); changed();
    }
    function control([k, l, ty, a, b, st], t) {
      const id = "lpc-" + k, v = k === "nick" ? nickname(settings) : t[k];
      if (ty === "range") return `<div class="lpg-ctl rg"><label for="${id}">${l}</label><button type="button" data-nudge="-1" aria-label="${l} घटाउनुहोस्">−</button><input id="${id}" type="range" min="${a}" max="${b}" step="${st}" value="${v}"><button type="button" data-nudge="1" aria-label="${l} बढाउनुहोस्">+</button></div>`;
      if (ty === "check") return `<label class="lpg-ctl"><span>${l}</span><input id="${id}" type="checkbox"${v ? " checked" : ""}></label>`;
      if (ty === "color" || ty === "text" || ty === "line") return `<label class="lpg-ctl"><span>${l}</span><input id="${id}" type="${ty === "line" ? "text" : ty}" maxlength="${k === "stx" ? 12 : ty === "line" ? 60 : 40}" value="${esc(ty === "color" ? v || t[a] : v)}"></label>`;
      if (ty === "pal") return `<div class="lpg-ctl col"><span>${l}</span><div class="lpg-pal">${PALETTES.map((p, i) => `<button type="button" data-pal="${i}" aria-label="रङ ${np(i + 1)}" style="background:${p[0]};color:${p[3]}">अ</button>`).join("")}</div></div>`;
      if (ty === "font") return `<div class="lpg-ctl col"><span>${l}</span><div class="lpg-seg fonts">${a ? `<button type="button" data-k="${k}" data-v="" aria-pressed="${!v}">${a}</button>` : ""}${FACES.map(g => `<h5>${g[0]}</h5>` + g[1].map(f => `<button type="button" data-no-i18n data-k="${k}" data-v="${f}" lang="${HINDI.includes(f) ? "hi" : "ne"}" aria-label="${f}" aria-pressed="${v === f}" style="font-family:'${f}'">मेरो डायरी</button>`).join("")).join("")}<h5>आफ्नै अक्षर</h5>${ownFont ? `<button type="button" data-no-i18n data-k="${k}" data-v="${OWN}" lang="ne" aria-label="${esc(ownFont.name)}" aria-pressed="${v === OWN}" style="font-family:'${OWN}'">मेरो डायरी</button>` : ""}<label class="lpg-pick">${ownFont ? "अर्को फाइल" : "अक्षरको फाइल राख्नुहोस्"}<input type="file" accept=".ttf,.otf,.woff,.woff2" data-own-font="${k}"></label></div></div>`;
      if (ty === "info") return INFO.map(x => `<label class="lpg-ctl"><span>${x[1]}</span><input data-i="${x[0]}" type="checkbox"${v[x[0]] ? " checked" : ""}></label>`).join("");
      if (ty === "sign") return `<div class="lpg-ctl"><span>${l}</span><button type="button" data-sign>${signOf(settings) ? "फेरि गर्नुहोस्" : "सही गर्नुहोस्"}</button></div>`;
      if (ty === "logo") return `<div class="lpg-ctl"><span>${l}</span><label class="lpg-pick">${logoOf(settings) ? "फेर्नुहोस्" : "फोटो छान्नुहोस्"}<input type="file" accept="image/*" data-photo="logo"></label></div>`;
      if (ty === "bgi") return `<div class="lpg-ctl"><span>${l}</span><span class="lpg-seg"><label class="lpg-pick">${photoOf(settings) ? "फेर्नुहोस्" : "फोटो छान्नुहोस्"}<input type="file" accept="image/*" data-photo></label>${photoOf(settings) ? `<button type="button" data-k="bg" data-v="${v ? "" : "1"}" aria-pressed="${!!v}">${v ? "हटाउनुहोस्" : "देखाउनुहोस्"}</button>` : ""}</span></div>`;
      return `<div class="lpg-ctl ${a.length > 4 ? "col" : "in"}"><span>${l}</span><div class="lpg-seg">${a.map(o => `<button type="button" data-k="${k}" data-v="${o[0]}" aria-pressed="${v === o[0]}"${MARK[o[0]]?.[1] && k === "sic" ? ` class="ic" aria-label="${o[1]}"><svg viewBox="0 0 24 24" aria-hidden="true">${MARK[o[0]][1]}</svg>` : ">" + o[1]}</button>`).join("")}</div></div>`;
    }
    function draw() {
      const s = src(), t = val(), y = box.scrollTop, keep = [".lpg-tabs", ".lpg-themes"].map(q => box.querySelector(q)?.scrollLeft || 0), own = mine(settings), dark = document.body.classList.contains("dark");
      const sw = (k, n) => { const c = val(k === "auto" ? autoKey(settings) : k), on = k === "auto" ? s.k === "auto" : key() === k && s.k !== "auto"; return `<button type="button" data-theme-key="${esc(k)}" aria-pressed="${on}"${own[k] ? " data-no-i18n" : ""}><i style="background:${k === "auto" ? "linear-gradient(100deg,#fbfbf9 50%,#121213 50%)" : PICS[c.pic] ? `url(img/kagaj/${c.pic}.webp) bottom/cover ${c.paper}` : c.tex === "grad" ? `linear-gradient(${c.p2},${c.paper})` : c.paper};color:${k === "auto" ? "#888" : c.dot};font-family:'${c.f}'">${k === "auto" || PICS[c.pic] ? "" : "अ"}</i>${esc(n)}</button>`; };
      const use = scopes(), at = now();
      box.innerHTML = `<div class="lpg-top">${done ? '<div class="lpg-bar"><b>लेटरप्याड डिजाइन</b><span></span></div>' : ""}<div class="lpg-tabs" role="tablist">${TABS.map((q, i) => `<button type="button" role="tab" data-tab="${i}" aria-selected="${tab === i}">${q[0]}</button>`).join("")}</div></div>`
        + (tab === 0 ? `<div class="lpg-themes">${sw("auto", "आफैँ")}${Object.keys(own).map(k => sw(k, String(own[k]?.n || "मेरो").slice(0, 20))).join("")}${Object.keys(THEMES).map(k => sw(k, THEMES[k].n)).join("")}</div>
          <div class="lpg-ctl in"><span>कहाँ लागू गर्ने</span><div class="lpg-seg">${use.map(k => `<button type="button" data-scope="${k}" aria-pressed="${at === k}">${SCOPES[k]}</button>`).join("")}</div></div>
          <div class="lpg-seg lpg-do"><button type="button" data-keep-theme>मेरो थिममा राख्नुहोस्</button>${own[key()] ? '<button type="button" data-drop>यो थिम मेटाउनुहोस्</button>' : '<button type="button" data-reset>सुरुकै जस्तो बनाउनुहोस्</button>'}${at === "all" ? "" : '<button type="button" data-unscope>छुट्टै डिजाइन हटाउनुहोस्</button>'}</div>` : TABS[tab][1].filter(c => c[0] === "seal" || !HANGS[c[0]] || HANGS[c[0]](t)).map(c => control(c, t)).join("") + (tab === MARKS && t.seal ? '<p class="lpg-tip">माथिको पानामा चिह्नलाई औँलाले समातेर जहाँ पनि सार्न मिल्छ।</p>' : ""));
      paint();
      box.scrollTop = y; [".lpg-tabs", ".lpg-themes"].forEach((q, i) => { const e = box.querySelector(q); if (e) e.scrollLeft = keep[i]; });
    }
    async function keepTheme() {
      const own = Object.assign({}, mine(settings)), n = await MeroAsk.text("थिमको नाम", "मेरो " + np(Object.keys(own).length + 1)); if (n == null) return;
      let i = 1; while (own["my" + i]) i++; own["my" + i] = { n: (n.trim() || "मेरो").slice(0, 20), v: val() }; S().own = own; src().k = "my" + i; changed(); draw(); say("मेरो थिममा राखियो।");
      const strip = box.querySelector(".lpg-themes"); if (strip) strip.scrollLeft = 0;
    }
    box.onclick = async e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.nudge) { const r = b.parentNode.querySelector("input"); r.value = +r.value + d.nudge * Math.max(+r.step, (r.max - r.min) / 20); r.dispatchEvent(new Event("input", { bubbles: true })); return; }
      if (onBar(d)) return; const was = snap();
      if (d.tab) { tab = +d.tab; box.scrollTop = 0; draw(); setTimeout(() => { const s = box.querySelector(".lpg-tabs"), x = s?.querySelector(`[data-tab="${tab}"]`); if (x) s.scrollLeft = x.offsetLeft - s.offsetLeft - (s.clientWidth - x.offsetWidth) / 2; }, 60); return preview?.(TABS[tab][0]); }
      if ("keepTheme" in d) { await keepTheme(); return did(was); }
      if ("drop" in d) { const k = key(); if (!await MeroAsk.yes("यो थिम मेटाउने?")) return; delete S().own[k]; src().k = "auto"; changed(); }
      else if ("sign" in d) { const g = await askSign(); if (!g) return; S().sign = g; put({ sg: "draw" }); }
      else if (d.themeKey) { src().k = d.themeKey; changed(); }
      else if (d.scope) { if (d.scope !== now()) use(d.scope); }
      else if ("unscope" in d) { const at = now(), e = getEntry(); if (at === "page") { delete e.pageStyle.lp; tidy(e); } else if (S().by) delete S().by[at]; scope = "all"; onScope?.("all"); changed(); }
      else if ("reset" in d) { if (src().t) delete src().t[key()]; changed(); }
      else if (d.pal) { const p = PALETTES[d.pal]; put({ paper: p[0], pi: p[1], ac: p[2], dot: p[3] }); }
      else if (d.k === "sg" && d.v === "draw" && !signOf(settings)) { const g = await askSign(); if (!g) return; S().sign = g; put({ sg: "draw" }); }
      else if (d.k === "sic" && d.v === "photo" && !logoOf(settings)) return box.querySelector('[data-photo="logo"]').click();
      else if (d.k) put({ [d.k]: d.k === "bg" ? !!d.v : d.v });
      did(was); draw(); if (d.k === "slp" || d.k === "dp") preview?.(d.v[0] === "b" && d.v !== "bg" || d.v === "foot" ? "फुटर" : "शिर");
    };
    box.oninput = async e => {
      const x = e.target, k = x.id.slice(4), was = snap();
      if (x.dataset.ownFont) { const k = x.dataset.ownFont; if (await ownFile(x.files[0])) { put({ [k]: OWN }); did(was); } return draw(); }
      if ("photo" in x.dataset) { const f = x.files[0]; if (!f) return; try { if (x.dataset.photo === "logo") { S().logo = await askPhoto(f, true); put({ sic: "photo" }); } else { S().bg = await askPhoto(f); put({ bg: true }); } did(was); } catch { say("यो फोटो खुलेन।"); } return draw(); }
      if (x.dataset.i) put({ i: Object.assign({}, val().i, { [x.dataset.i]: x.checked }) });
      else if (k === "nick") { S().nick = x.value; changed(); }
      else if (k) put({ [k]: x.type === "checkbox" ? x.checked : x.type === "range" ? +x.value : x.value });
      did(was, x.type === "checkbox" ? "" : x.id); if (k === "sy") preview?.(+x.value > 55 ? "फुटर" : "शिर"); if (k === "seal") { draw(); box.querySelector("#lpc-seal")?.focus(); }
    };
    // a part of the page was touched: its settings come up
    box.goTab = (name, k) => { const i = TABS.findIndex(t => t[0] === name); if (i < 0) return; tab = i; box.scrollTop = 0; draw(); const s = box.querySelector(".lpg-tabs"), x = s?.querySelector(`[data-tab="${i}"]`), c = k && (box.querySelector("#lpc-" + k) || box.querySelector(`[data-k="${k}"]`))?.closest(".lpg-ctl"); if (x) s.scrollLeft = x.offsetLeft - s.offsetLeft - (s.clientWidth - x.offsetWidth) / 2; if (c) { box.scrollTop = c.offsetTop - (box.querySelector(".lpg-top")?.offsetHeight || 0) - 6; c.classList.add("hit"); setTimeout(() => c.classList.remove("hit"), 1400); } };
    return { draw, fresh: () => { steps = []; kept = false; }, scope: () => now(), tab: () => TABS[tab][0] };
  }

  /* the person's own letters: a font file kept only on this phone. It must hold Nepali letters in Unicode. */
  const fdb = f => new Promise((y, n) => { const q = indexedDB.open("mero-font", 1); q.onupgradeneeded = () => q.result.createObjectStore("f"); q.onerror = () => n(q.error); q.onsuccess = () => { const r = f(q.result.transaction("f", "readwrite").objectStore("f")); r.onsuccess = () => { y(r.result); q.result.close(); }; r.onerror = () => { n(r.error); q.result.close(); }; }; });
  async function useFont(o) {
    const face = new FontFace(OWN, o.data.slice(0)); await face.load(); const g = document.createElement("canvas").getContext("2d"), probe = new FontFace("mero-probe", o.data.slice(0)); await probe.load(); document.fonts.add(probe);
    const w = f => { g.font = `60px ${f}`; return ["क", "म", "ज्ञ", "ठ"].map(c => g.measureText(c).width).join(); }, blank = w('"mero-probe",monospace') === w("monospace"); document.fonts.delete(probe); if (blank) throw new Error("letters");
    [...document.fonts].filter(f => f.family.replace(/"/g, "") === OWN).forEach(f => document.fonts.delete(f)); document.fonts.add(face); ownFont = o;
  }
  async function ownFile(f) { if (!f) return false; try { if (f.size > 6e6) throw new Error("size"); const o = { name: f.name.slice(0, 60), type: f.type, data: await f.arrayBuffer() }; await useFont(o); await fdb(s => s.put(o, "own")); return true; } catch (e) { MeroApp.toast(e.message === "letters" ? "यो फाइलमा युनिकोड नेपाली अक्षर छैन (प्रीति जस्तो पुरानो फन्ट चल्दैन)।" : e.message === "size" ? "फाइल धेरै ठुलो छ। ६ MB भन्दा सानो राख्नुहोस्।" : "यो अक्षरको फाइल खुलेन।"); return false; } }
  fdb(s => s.get("own")).then(o => o && useFont(o)).catch(() => {});
  /* The paper of a shared page, for the phones of friends: the look without the photo, the own logo and the drawn signature, which stay on this phone. */
  function wrap(settings, entry) { const { k, t } = look(settings, entry), o = Object.assign({}, t, { bg: false }); if (o.f === OWN) o.f = "Kalam"; if (o.hf === OWN) o.hf = ""; if (o.sg === "draw") o.sg = "name"; if (o.sic === "photo") o.sic = "letter"; const d = defaults(THEMES[k] ? k : "saf", settings), small = {}; Object.keys(o).forEach(x => { if (x !== "i" && o[x] !== d[x]) small[x] = o[x]; }); return { k: THEMES[k] ? k : "saf", t: small, n: t.nm || o.sg === "name" ? nickname(settings) : "", p: entry?.type === "poem" ? 1 : 0 }; }
  /* The same page drawn on a friend's phone: v from wrap(), every value checked again by look(). It is as high as its writing. */
  function sent(v, { title = "", body = "", media = "", date = "", day = "" } = {}) {
    const k = THEMES[v?.k] ? v.k : "saf", t = Object.assign({}, v?.t && typeof v.t === "object" ? v.t : {}, { shp: "free", bg: false, num: false, cols: "1", ...(v?.n ? {} : { nm: false, sg: "none" }) }), s = { letterpad: { v: 2, k, t: { [k]: t }, nick: String(v?.n || "—").slice(0, 40) } };
    return page({ settings: s, entry: null, title, body, media, info: { date, day }, number: 1, total: 1, poem: !!v?.p }).replace(/data-shape="[^"]*"/, 'data-shape="free"');
  }
  window.MeroLetter = { wrap, sent, ownFont: () => ownFont, page, curl, panel, nickname, fit, frame, more, kind, themes: () => Object.keys(THEMES), shape: (settings, entry) => look(settings, entry).t.shp, columns: (settings, entry) => +look(settings, entry).t.cols };
})();
