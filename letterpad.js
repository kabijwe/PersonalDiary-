/* Mero Diary · letterpad of the diary page: six quiet themes, full customisation per theme, and a book-style page curl.
   Settings: state.settings.letterpad = { k: theme or "auto", nick, t: { theme: own changes } };
   a page with its own look keeps { k, t } in entry.pageStyle.lp. app.js draws the page through window.MeroLetter. */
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
    wave: ["लहर", () => or(10, '<path d="M0 5' + Array(10).fill("q7.5-6 15 0t15 0").join("") + '"/>')]
  };
  const FONTS = ["Kalam", "Playpen Sans Deva", "Tillana", "Amita"];
  const INFO = [["date", "मिति"], ["place", "स्थान"], ["wx", "मौसम"], ["tithi", "तिथि"], ["sun", "सूर्यास्त"]];
  const BASE = { f: "Kalam", fs: 17, sp: 1.85, al: "left", ns: 20, orn: "line", forn: "line", th: .8, pat: "none", mar: 32, grain: true, seal: false, date: true, num: true, i: { date: false, place: true, wx: true, tithi: true, sun: false } };
  const THEMES = {
    saf: { n: "सफा", paper: "#fdfcf9", pi: "#1d1d1d", ac: "#1d1d1d", dot: "#c4161c", orn: "accent" },
    rekha: { n: "एक रेखा", paper: "#fbfbf9", pi: "#23282e", ac: "#23282e", dot: "#c4161c", orn: "ridge", forn: "ridge" },
    mudra: { n: "मुद्रा", paper: "#f7f2e8", pi: "#2d2822", ac: "#2d2822", dot: "#94713f", al: "center", seal: true, orn: "none", forn: "short" },
    jun: { n: "जून", paper: "#eef0f2", pi: "#232b3a", ac: "#232b3a", dot: "#4a5a78", al: "center", orn: "moon", f: "Tillana", fs: 18, ns: 23 },
    kuhiro: { n: "कुहिरो", paper: "#e9ece6", pi: "#2b332c", ac: "#2b332c", dot: "#66785f", al: "right", orn: "dbl", pat: "dots", f: "Playpen Sans Deva", fs: 15, ns: 19 },
    kalo: { n: "कालो", paper: "#121213", pi: "#ebe6dc", ac: "#ebe6dc", dot: "#c8a76a", al: "center", orn: "short", forn: "short", grain: false }
  };
  const PALETTES = [["#fdfcf9", "#1d1d1d", "#1d1d1d", "#c4161c"], ["#f7f2e8", "#2d2822", "#2d2822", "#94713f"], ["#eef0f2", "#232b3a", "#232b3a", "#4a5a78"], ["#e9ece6", "#2b332c", "#2b332c", "#66785f"], ["#f6ecea", "#38282a", "#38282a", "#a04a55"], ["#121213", "#ebe6dc", "#ebe6dc", "#c8a76a"]];
  const orn = Object.entries(ORN).map(([k, v]) => [k, v[0]]);
  // [key, label, control, options or min, max, step]
  const TABS = [
    ["थिम", []],
    ["अक्षर", [["f", "अक्षर", "font"], ["fs", "अक्षरको आकार", "range", 13, 24, 1], ["sp", "हरफको दूरी", "range", 1.5, 2.4, .05]]],
    ["रङ", [["pal", "तयार रङ", "pal"], ["paper", "कागजको रङ", "color"], ["pi", "मसीको रङ", "color"], ["ac", "नाम र शीर्षकको रङ", "color"], ["dot", "सानो चिन्हको रङ", "color"]]],
    ["शिर", [["nick", "उपनाम", "text"], ["al", "नामको ठाउँ", "seg", [["left", "बायाँ"], ["center", "बीच"], ["right", "दायाँ"]]], ["ns", "नामको आकार", "range", 15, 34, 1], ["seal", "गोल छाप", "check"], ["date", "मिति देखाउने", "check"], ["orn", "सजावट", "seg", orn], ["th", "रेखाको मोटाइ", "range", .4, 2.4, .2]]],
    ["कागज", [["pat", "कागजको किसिम", "seg", [["none", "सादा"], ["ruled", "धर्का"], ["dots", "थोप्ला"], ["grid", "कोठा"]]], ["mar", "छेउको खाली ठाउँ", "range", 18, 52, 2], ["grain", "कागजको बनोट", "check"]]],
    ["फुटर", [["forn", "सजावट", "seg", orn], ["i", "", "info"], ["num", "पाना नम्बर", "check"]]]
  ];
  const RULES = {}; TABS.forEach(t => t[1].forEach(c => { RULES[c[0]] = c; }));

  // values can come from a restored backup or another phone, so only known-good ones reach the page
  function clean(t, d) {
    const o = Object.assign({}, d, { i: Object.assign({}, d.i) });
    Object.keys(d).forEach(k => {
      const v = t?.[k], r = RULES[k]; if (v == null) return;
      if (k === "i") INFO.forEach(([x]) => { if (typeof v[x] === "boolean") o.i[x] = v[x]; });
      else if (k === "f") { if (FONTS.includes(v)) o.f = v; }
      else if (!r) return;
      else if (r[2] === "range") { if (Number.isFinite(+v)) o[k] = Math.min(r[4], Math.max(r[3], +v)); }
      else if (r[2] === "color") { if (/^#[0-9a-f]{6}$/i.test(v)) o[k] = v; }
      else if (r[2] === "check") o[k] = !!v;
      else if (r[2] === "seg" && r[3].some(x => x[0] === v)) o[k] = v;
    });
    return o;
  }
  const defaults = k => Object.assign({}, BASE, THEMES[k], { i: Object.assign({}, BASE.i) });
  const store = settings => { const s = settings.letterpad && typeof settings.letterpad === "object" ? settings.letterpad : (settings.letterpad = {}); if (s.k !== "auto" && !THEMES[s.k]) s.k = "auto"; if (!s.t || typeof s.t !== "object") s.t = {}; return s; };
  const pick = (settings, entry) => { const own = entry?.pageStyle?.lp; return own && typeof own === "object" ? own : store(settings); };
  const keyOf = src => THEMES[src.k] ? src.k : document.body.classList.contains("dark") ? "kalo" : "rekha";
  function nickname(settings) {
    const set = store(settings).nick; if (typeof set === "string" && set.trim()) return set.trim().slice(0, 40);
    const sign = String(settings.signature || "").replace(/^[~\s]+/, "").trim();
    return sign || window.MeroAuth?.account?.()?.name || "मेरो डायरी";
  }

  /* page: { entry, settings, title, body, media, info: {date, place, wx, tithi, sun}, number, total, poem, zoom, live } → HTML */
  function page(p) {
    const src = pick(p.settings, p.entry), k = keyOf(src), t = clean(src.t?.[k], defaults(k)), nick = nickname(p.settings);
    const info = INFO.filter(x => t.i[x[0]] && p.info[x[0]]).map(x => esc(p.info[x[0]])).join(" · ");
    return `<article class="lpg${t.grain ? " lpg-grain" : ""}${p.poem ? " is-poem" : ""}"${p.live ? ' id="activeBookPage"' : ""} data-theme="${k}" lang="${t.f === "Amita" ? "hi" : "ne"}" style="--paper:${t.paper};--pi:${t.pi};--ac:${t.ac};--dot:${t.dot};--lf:'${t.f}';--fs:${t.fs};--ns:${t.ns};--th:${t.th};--mar:${t.mar};--lhn:${(t.fs * t.sp).toFixed(1)}${p.zoom > 1 ? ";zoom:" + p.zoom : ""}">`
      + (p.live ? '<button type="button" class="day-dot" id="dayDot" aria-label="दिनपत्र: यस दिनको पूरा विवरण" title="दिनपत्र"></button>' : "")
      + `<header class="lpg-hd ${t.al}">${t.seal ? `<div class="lpg-seal" data-no-i18n aria-hidden="true">${esc(initial(nick))}</div>` : ""}<b data-no-i18n>${esc(nick)}</b>${t.date && p.info.date ? `<span>${esc(p.info.date)}</span>` : ""}</header>${ORN[t.orn][1]()}`
      + `<div class="lpg-bd${t.pat === "none" ? "" : " lpg-" + t.pat}"><h1 data-no-i18n>${p.title}</h1><div class="lpg-text" data-no-i18n>${p.body}</div><div class="book-media">${p.media}</div></div>`
      + `<footer>${ORN[t.forn][1](true)}<div class="lpg-info"><span>${info}</span><span>${t.num ? np(p.number) + " / " + np(p.total) : ""}</span></div></footer></article>`;
  }

  /* ── page curl: the fold is the perpendicular bisector between the lifted corner C and the finger Q ──
     Only the part of the page that is on screen is folded, so a very long page turns as smoothly as a short one. */
  const still = window.matchMedia("(prefers-reduced-motion:reduce)");
  function curl({ stage, shell, live, other, forward, low }) {
    const sr = stage.getBoundingClientRect(), vr = shell.getBoundingClientRect();
    const from = Math.max(0, vr.top - sr.top), till = Math.min(live.offsetHeight || sr.height, sr.height, vr.bottom - sr.top), H = till - from, W = stage.clientWidth;
    if (H < 160 || still.matches) return null;
    const box = document.createElement("div"); box.className = "lpg-turn"; box.setAttribute("aria-hidden", "true"); box.style.cssText = `top:${from}px;height:${H}px`;
    box.innerHTML = '<div class="lpg-lay un"></div><div class="lpg-lay"><div class="lpg-strip"></div></div><div class="lpg-lay tp"></div><div class="lpg-lay bk"></div>';
    const [un, us, tp, bk] = box.children;
    const now = live.cloneNode(true); now.removeAttribute("id"); now.querySelectorAll("[id]").forEach(x => x.remove());
    now.style.position = "absolute"; now.style.left = "0"; now.style.top = -from / (parseFloat(live.style.zoom) || 1) + "px"; now.style.minHeight = live.offsetHeight + "px";
    const next = document.createElement("div"); next.innerHTML = other; const nx0 = next.firstElementChild;
    nx0.style.minHeight = H / (parseFloat(nx0.style.zoom) || 1) + "px";
    window.MeroApp?.hydrateMedia?.(next);
    const top = forward ? now : nx0; un.appendChild(forward ? nx0 : now); tp.appendChild(top); bk.appendChild(top.cloneNode(true));
    bk.insertAdjacentHTML("beforeend", `<div class="lpg-veil" style="background:${top.style.getPropertyValue("--paper")}"></div><div class="lpg-strip"></div>`);
    window.MeroApp?.hydrateMedia?.(bk);
    stage.appendChild(box); live.style.visibility = "hidden";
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
      from,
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

  /* ── design panel ── */
  let tab = 0;
  function panel(box, { settings, entry, changed }) {
    const src = () => pick(settings, entry), key = () => keyOf(src()), val = (k = key()) => clean(src().t?.[k], defaults(k));
    const put = o => { const s = src(), k = key(); s.t ||= {}; s.t[k] = Object.assign({}, s.t[k], o); changed(); };
    function control([k, l, ty, a, b, st], t) {
      const id = "lpc-" + k, v = k === "nick" ? nickname(settings) : t[k];
      if (ty === "range") return `<label class="lpg-ctl"><span>${l}</span><input id="${id}" type="range" min="${a}" max="${b}" step="${st}" value="${v}"></label>`;
      if (ty === "check") return `<label class="lpg-ctl"><span>${l}</span><input id="${id}" type="checkbox"${v ? " checked" : ""}></label>`;
      if (ty === "color" || ty === "text") return `<label class="lpg-ctl"><span>${l}</span><input id="${id}" type="${ty}" maxlength="40" value="${esc(v)}"></label>`;
      if (ty === "pal") return `<div class="lpg-ctl col"><span>${l}</span><div class="lpg-pal">${PALETTES.map((p, i) => `<button type="button" data-pal="${i}" aria-label="रङ ${np(i + 1)}" style="background:${p[0]};color:${p[3]}">अ</button>`).join("")}</div></div>`;
      if (ty === "font") return `<div class="lpg-ctl col"><span>${l}</span><div class="lpg-seg fonts" data-no-i18n>${FONTS.map(f => `<button type="button" data-k="f" data-v="${f}" lang="${f === "Amita" ? "hi" : "ne"}" aria-pressed="${v === f}" style="font-family:'${f}'">मेरो डायरी</button>`).join("")}</div></div>`;
      if (ty === "info") return INFO.map(x => `<label class="lpg-ctl"><span>${x[1]}</span><input data-i="${x[0]}" type="checkbox"${v[x[0]] ? " checked" : ""}></label>`).join("");
      return `<div class="lpg-ctl col"><span>${l}</span><div class="lpg-seg">${a.map(o => `<button type="button" data-k="${k}" data-v="${o[0]}" aria-pressed="${v === o[0]}">${o[1]}</button>`).join("")}</div></div>`;
    }
    function draw() {
      const s = src(), t = val(), y = box.scrollTop, x = box.querySelector(".lpg-tabs")?.scrollLeft || 0;
      const sw = (k, n) => { const c = val(k === "auto" ? (document.body.classList.contains("dark") ? "kalo" : "rekha") : k); return `<button type="button" data-theme-key="${k}" aria-pressed="${k === "auto" ? !THEMES[s.k] : s.k === k}"><i style="background:${k === "auto" ? "linear-gradient(100deg,#fbfbf9 50%,#121213 50%)" : c.paper};color:${k === "auto" ? "#888" : c.dot}">${k === "auto" ? "" : "अ"}</i>${n}</button>`; };
      box.innerHTML = `<div class="lpg-top"><div class="lpg-bar"><b>Letterpad सेटिङ</b><button type="button" data-done>सकियो</button></div><div class="lpg-tabs">${TABS.map((q, i) => `<button type="button" data-tab="${i}" aria-pressed="${tab === i}">${q[0]}</button>`).join("")}</div></div>`
        + (tab === 0 ? `<div class="lpg-themes">${sw("auto", "आफैँ")}${Object.keys(THEMES).map(k => sw(k, THEMES[k].n)).join("")}</div>
          <label class="lpg-ctl"><span>यो पानामा मात्र लागू गर्ने</span><input type="checkbox" data-own${entry?.pageStyle?.lp ? " checked" : ""}></label>
          <button type="button" class="lpg-reset" data-reset>यो थिम सुरुकै जस्तो बनाउने</button>` : TABS[tab][1].map(c => control(c, t)).join(""));
      box.scrollTop = y; box.querySelector(".lpg-tabs").scrollLeft = x;
    }
    box.onclick = e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if ("done" in d) return close();
      if (d.tab) { tab = +d.tab; box.scrollTop = 0; draw(); return view(); }
      if (d.themeKey) { src().k = d.themeKey; changed(); }
      else if ("reset" in d) { if (src().t) delete src().t[key()]; changed(); }
      else if (d.pal) { const p = PALETTES[d.pal]; put({ paper: p[0], pi: p[1], ac: p[2], dot: p[3] }); }
      else if (d.k) put({ [d.k]: d.v });
      draw();
    };
    box.oninput = e => {
      const x = e.target, k = x.id.slice(4);
      if ("own" in x.dataset) {
        if (!entry) return;
        if (x.checked) entry.pageStyle = Object.assign({}, entry.pageStyle, { lp: JSON.parse(JSON.stringify({ k: store(settings).k, t: store(settings).t })) });
        else if (entry.pageStyle) { delete entry.pageStyle.lp; if (!Object.keys(entry.pageStyle).length) delete entry.pageStyle; }
        changed(); draw();
      } else if (x.dataset.i) put({ i: Object.assign({}, val().i, { [x.dataset.i]: x.checked }) });
      else if (k === "nick") { store(settings).nick = x.value; changed(); }
      else if (k) put({ [k]: x.type === "checkbox" ? x.checked : x.type === "range" ? +x.value : x.value });
    };
    const host = box.parentElement, shell = box.closest(".post-view-shell");
    // the footer tab shows the end of the page, every other tab its top
    const view = () => { if (shell) shell.scrollTop = tab === TABS.length - 1 ? shell.scrollHeight : (host.querySelector(".lpg-stage")?.offsetTop || 0) - 6; };
    const close = () => { host.classList.remove("lpg-editing"); if (shell) shell.scrollTop = 0; };
    return { open() { draw(); host.classList.add("lpg-editing"); view(); }, close };
  }

  window.MeroLetter = { page, curl, panel, nickname };
})();
