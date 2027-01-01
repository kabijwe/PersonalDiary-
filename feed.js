/* Mero Diary · My feed: my own pages (from this phone) and friends' pages (from server.py), both without an end:
   the next few pages are drawn as the reader comes near the bottom. Also draws the feed on the Friends page. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, friends = () => window.MeroFriends;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const STEP = 10, SHORT = 220, ZONE = 20700000;
  const DAYS = ["आइतबार", "सोमबार", "मङ्गलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"];
  const today = (back = 0) => new Date(Date.now() + ZONE - back * 864e5).toISOString().slice(0, 10);
  const words = t => String(t || "").split(/\s+/).filter(Boolean).length;

  // Nepali day of an ISO date; asked again and again while scrolling, so remembered
  const known = new Map();
  function bs(date) {
    if (!known.has(date)) { let v = null; try { const d = window.KabijwePanchang.bsEstimate(Date.parse(date + "T12:00:00+05:45"), 12); if (d?.monthName) v = d; } catch {} known.set(date, v); }
    return known.get(date);
  }
  const clock = t => { const m = /^(\d\d):(\d\d)$/.exec(t || ""); if (!m) return ""; const h = +m[1]; return (h >= 4 && h < 12 ? "बिहान" : h >= 12 && h < 16 ? "दिउँसो" : h >= 16 && h < 19 ? "साँझ" : "राति") + " " + np((h % 12 || 12) + ":" + m[2]); };
  const timeOf = e => e.created > 1e12 && new Date(e.created + ZONE).toISOString().slice(0, 10) === String(e.date).slice(0, 10) ? new Date(e.created + ZONE).toISOString().slice(11, 16) : "";
  function when(date, time) {
    date = String(date || "").slice(0, 10); const d = bs(date), now = bs(today());
    const day = date === today() ? "आज" : date === today(1) ? "हिजो" : d ? np(d.day) + " " + d.monthName + (now && d.year !== now.year ? " " + np(d.year) : "") + ", " + DAYS[new Date(date + "T12:00:00Z").getUTCDay()] : np(date);
    return [day, clock(time)].filter(Boolean).join(" · ");
  }
  const plain = t => String(t || "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/^\s*#{1,3}\s+/gm, "").trim();
  // cut between words, so a letter never loses its vowel sign
  const cut = t => { if (t.length <= SHORT + 30) return t; const s = t.slice(0, SHORT); return s.slice(0, Math.max(s.lastIndexOf(" "), s.lastIndexOf("\n"), 60)) + "…"; };
  const html = t => esc(t).replace(/\n{2,}/g, "\n").replace(/\n/g, "<br>");
  // the whole page on the paper its writer chose, as a picture of a letter; a long one is cut and opens with a touch
  function letter(look, { title, body, date, full }) {
    const L = window.MeroLetter; if (!look || !L?.sent || !body) return ""; const d = bs(String(date || "").slice(0, 10)), s = full || body.length <= 760 ? body : body.slice(0, Math.max(body.slice(0, 700).lastIndexOf(" "), body.slice(0, 700).lastIndexOf("\n"), 400)) + "…";
    try { return `<div class="fd-lt lpg-stage">${L.sent(look, { title: esc(title || ""), body: html(s), date: d ? np(d.day) + " " + d.monthName + " " + np(d.year) : "", day: date ? DAYS[new Date(String(date).slice(0, 10) + "T12:00:00Z").getUTCDay()] : "" })}</div>${s !== body ? '<button type="button" class="fd-more fd-lm">पूरा पढ्नुहोस्</button>' : ""}`; } catch { return ""; }
  }
  const face = (name, src) => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src || "") ? `<img src="${src}" alt="">` : esc((String(name || "").trim().match(/^[\u0905-\u0939][\u093c\u093e-\u094c]*|^./u) || ["?"])[0]);

  function card(p) {
    const color = window.MeroMind?.COLORS?.[p.mood] || "#8c939d", body = plain(p.body), short = p.full ? body : cut(body);
    const sheet = letter(p.look, { title: p.title, body, date: p.date, full: p.full }), few = !sheet && body && body.length < 130 && !p.media && body.split("\n").length < 5;      // a few words alone stand large, on a ground of the mood
    return `<article class="fd-post${few ? " few" : ""}${sheet ? " lt" : ""}" style="--mood:${p.mood && /^#[0-9a-f]{3,8}$/i.test(color) ? color : "var(--acc)"}" data-post="${esc(p.id)}"${p.open ? ' data-mine tabindex="0"' : ""}>
      <header><span class="fd-face" data-no-i18n${p.uid ? ` data-person="${p.uid}" data-pn="${esc(p.name)}"` : ""}>${face(p.name, p.avatar)}</span><div><b data-no-i18n${p.uid ? ` data-person="${p.uid}" data-pn="${esc(p.name)}"` : ""}>${esc(p.name)}${p.me ? " · म" : ""}</b><small>${esc([p.when, p.where].filter(Boolean).join(" · "))}</small></div>${p.mood ? `<span class="fd-mood"><i style="background:${color}"></i>${esc(p.mood)}</span>` : ""}${p.dot || ""}</header>
      ${sheet}${p.title && !sheet ? `<h2 data-no-i18n>${esc(p.title)}</h2>` : ""}
      ${p.note ? `<p class="fd-note">${esc(p.note)}</p>` : ""}
      ${body && !sheet ? `<p class="fd-text"><span data-no-i18n>${html(short)}</span>${short !== body ? ' <button type="button" class="fd-more">पूरा पढ्नुहोस्</button>' : ""}</p>` : ""}
      ${p.media || ""}
      ${p.sum || ""}${p.acts ? `<footer class="fd-act">${p.acts}</footer>` : `<footer>${p.foot}</footer>`}${p.after || ""}</article>`;
  }

  /* An endless list. next() gives {html, more}; done(newElements) wires them. */
  function endless(box, next, done, empty) {
    // the pages that stand there stay until the new ones are ready; taking them away first made the screen jump
    const old = box.querySelector(":scope>.fd-list")?.children.length ? [...box.children] : null; if (!old) box.replaceChildren();
    const list = document.createElement("div"), end = document.createElement("div"); list.className = "fd-list"; end.className = "fd-end"; end.setAttribute("role", "status"); let busy = false, over = false, stopped = false, hung = !!old; if (hung) { list.hidden = true; box.append(end); } else box.append(list, end);
    const unhang = () => { if (!hung) return; hung = false; old.forEach(x => x.remove()); list.hidden = false; end.before(list); };
    async function more() {
      if (busy || over || stopped) return; busy = true; end.innerHTML = list.children.length || hung ? "" : '<div class="sk big" role="img" aria-label="लोड हुँदै छ…"><i></i><i></i></div>';
      try {
        const r = await next(); if (stopped) return;
        const t = document.createElement("template"); t.innerHTML = r.html; const added = [...t.content.children]; list.append(t.content); unhang(); done(added);
        over = !r.more; end.innerHTML = over ? (list.children.length ? "" : empty) : "";
      } catch (e) { if (stopped) return; over = true; if (hung && list.children.length === 0) end.innerHTML = ""; end.innerHTML = `<p>${esc(e.message)}</p><button type="button" class="btn secondary">फेरि प्रयास गर्नुहोस्</button>`; end.querySelector("button").onclick = () => { over = false; more(); }; }
      busy = false; if (!over && near()) more();
    }
    const near = () => end.offsetParent && end.getBoundingClientRect().top < innerHeight + 700;
    const seen = new IntersectionObserver(x => { if (x.some(y => y.isIntersecting)) more(); }, { rootMargin: "700px" }); seen.observe(end);
    return { more, stop() { stopped = true; seen.disconnect(); } };
  }

  /* ── my pages ── */
  const mine = () => app().state.entries.filter(e => !e.tripNote).sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.created - a.created);
  // pages of mine that no friend sees; they stay on this phone, also when they stand among the others
  const hidden = () => mine().filter(e => (e.visibility || "private") === "private" && !e.pub && !e.locked && !(e.openOn && e.openOn > today()));
  const SEEN = { private: "निजी", selected: "छानिएका साथी", friends: "साथीहरूलाई", public: "सार्वजनिक", draft: "ड्राफ्ट" };
  let myList, counts = {}; const num = n => `<span class="fd-cnt"><span>♥ ${np(n.likes)}</span><span>${np(n.comments)} कमेन्ट</span>${n.views ? `<span aria-label="${np(n.views)} जनाले हेर्नुभयो">${window.MeroTalk.EYE}${np(n.views)}</span>` : ""}</span>`;
  function stats(all) {
    const days = new Set(all.map(e => String(e.date).slice(0, 10))); let n = 0; for (let k = 0; k < 4000; k++) { if (days.has(today(k))) n++; else if (k) break; }
    const open = all.filter(e => !e.locked), num = x => np(Number(x).toLocaleString("en-IN"));
    return [[n, "दिन लगातार"], [all.length, "पाना"], [open.reduce((a, e) => a + words(e.content), 0), "शब्द"], [all.reduce((a, e) => a + (e.media || []).filter(m => m.type?.startsWith("image/")).length, 0), "तस्बिर"]].map(x => `<span><b>${num(x[0])}</b><small>${x[1]}</small></span>`).join("");
  }
  function myCard(e) {
    const c = e.context || {}, ok = v => v && !/लोड|उपलब्ध छैन|गणना|अनुमति|पर्खँदै|--|—|सेवा/.test(String(v)), sealed = e.openOn && e.openOn > today(), shut = e.locked && !window.MeroLock?.isOpen?.(e);
    const place = typeof c.place === "string" && ok(c.place) ? c.place : "", weather = [ok(c.weatherTemp) && c.weatherTemp, ok(c.weatherCondition) && !/स्थान/.test(c.weatherCondition) && c.weatherCondition].filter(Boolean).join(" ");
    const shown = e.locked && !shut && window.MeroLock ? window.MeroLock.display(e) : e, hide = sealed || shut;
    const imgs = hide ? [] : (shown.media || []).filter(m => m.type?.startsWith("image/")), other = hide ? [] : (shown.media || []).filter(m => !m.type?.startsWith("image/"));
    const sounds = other.filter(m => m.type?.startsWith("audio/")), media = (imgs.length ? `<div class="fd-pics n${Math.min(4, imgs.length)}">${imgs.slice(0, 4).map(m => `<img alt="" ${app().mediaSrcAttr(m)}>`).join("")}${imgs.length > 1 ? `<em>${np(imgs.length)} फोटो</em>` : ""}</div>` : "")
      + sounds.slice(0, 3).map(m => `<audio controls preload="none" ${app().mediaSrcAttr(m)}></audio>`).join("") + (other.length > sounds.length ? `<p class="fd-files">${[["video/", "भिडियो"]].map(([t, n]) => [other.filter(m => m.type?.startsWith(t)).length, n]).filter(x => x[0]).map(x => np(x[0]) + " " + x[1]).join(" · ")}</p>` : "");
    const tags = hide ? "" : String(e.tags || "").split(/[\s,]+/).filter(Boolean).slice(0, 3).map(t => "#" + t.replace(/^#/, "")).join(" "), n = counts[e.id];
    let look = null; if (!hide) try { look = window.MeroLetter.wrap(app().state.settings, e); } catch {}
    return card({ look, dot: !hide && !e.locked && window.MeroPost ? window.MeroPost.dot : "", date: e.date, id: e.id, open: true, name: me(), avatar: window.MeroProfile?.media?.()?.avatar, when: when(e.date, timeOf(e)), where: [place, weather].filter(Boolean).join(" · "), mood: hide ? "" : e.mood,
      title: e.locked && shut ? "" : e.title, note: shut ? "🔒 यो पाना ताल्चामा छ" : sealed ? "🔒 भविष्यमा खुल्ने पत्र" : "", body: hide ? "" : shown.content, media,
      foot: `<span>${SEEN[e.visibility] || SEEN.private}</span>${hide ? "" : `<span>${np(words(shown.content))} शब्द</span>`}<span class="fd-r" data-counts${n ? "" : " data-no-i18n"}>${n && (n.likes || n.comments || n.views) ? num(n) : esc(tags)}</span>` });
  }
  const me = () => window.MeroAuth?.account?.()?.name || "म";
  function drawMine() {
    const all = mine(), per = {}; let at = 0, month = "";
    all.forEach(e => { const d = bs(String(e.date).slice(0, 10)), k = d ? d.year + "-" + d.month : ""; per[k] = (per[k] || 0) + 1; });
    $("#feedStats").innerHTML = stats(all); myList?.stop();
    myList = endless($("#feedMine"), async () => {
      const part = all.slice(at, at + STEP); at += part.length;
      return { more: at < all.length, html: part.map(e => {
        const d = bs(String(e.date).slice(0, 10)), k = d ? d.year + "-" + d.month : "", head = k !== month ? `<div class="fd-month">${d ? d.monthName + " " + np(d.year) : "—"} · ${np(per[k])} पाना</div>` : ""; month = k; return head + myCard(e);
      }).join("") };
    }, added => added.forEach(x => app().hydrateMedia(x)), '<p>अहिलेसम्म पाना छैन। माथि “लेख्नुहोस्” थिचेर पहिलो पाना लेख्नुहोस्।</p>');
    myList.more();
  }
  async function loadCounts() {
    if (!friends()?.token || !mine().some(e => e.visibility === "friends" || e.pub)) return;
    try { counts = (await friends().api("GET", "/api/posts/counts")).posts || {}; } catch { return; }
    document.querySelectorAll("#feedMine [data-post]").forEach(x => { const n = counts[x.dataset.post], s = x.querySelector("[data-counts]"); if (n && (n.likes || n.comments || n.views)) { s.removeAttribute("data-no-i18n"); s.innerHTML = num(n); } });
  }

  /* ── friends' pages ── */
  const HELP = '<p><b>अझै पाना छैन।</b><br>माथि “लेख्नुहोस्” थिचेर पहिलो पाना देखाउनुहोस्। साथीहरूले साझा गरेका र अरूले सार्वजनिक गरेका पाना यहाँ देखिन्छन्। लक गरिएका पाना कहिल्यै देखिँदैनन्।</p>';
  // the shape of every photo is known before it comes, so nothing below it moves when it does
  const SHAPE = "mero.pic.shape"; let shapes = null; const shape = () => { if (!shapes) try { shapes = new Map(JSON.parse(localStorage.getItem(SHAPE) || "[]")); } catch { shapes = new Map(); } return shapes; }, ratio = m => +m.r || shape().get(+m.id) || 0;
  document.addEventListener("load", e => { const i = e.target; if (i.tagName !== "IMG" || !i.dataset.pic || !i.naturalWidth) return; const r = +(i.naturalWidth / i.naturalHeight).toFixed(3), m = shape(), id = +i.dataset.pic; if (m.get(id) === r) return; m.delete(id); m.set(id, r); while (m.size > 400) m.delete(m.keys().next().value); clearTimeout(document.__shape); document.__shape = setTimeout(() => { try { localStorage.setItem(SHAPE, JSON.stringify([...m])); } catch {} }, 800); }, true);
  const kept = new Map();      // pages on the screen, for opening one by itself
  function friendCard(p, people, full) {
    kept.set(+p.id, [p, people]);
    const src = (m, w) => `${window.MeroNet?.base || ""}/api/media/${+m.id}?t=${encodeURIComponent(friends().token)}${w ? "&w=900" : ""}`, imgs = p.media.filter(m => m.kind === "image"), late = window.MeroTripMode?.data;
    const media = (imgs.length ? `<div class="fd-pics${full ? " full" : ""}${late ? " late" : ""} n${Math.min(4, imgs.length)}">${imgs.slice(0, full ? 60 : 12).map(m => `<img loading="lazy" alt="" data-pic="${+m.id}"${ratio(m) ? ` style="aspect-ratio:${ratio(m)}"` : ""} ${late ? "data-src" : "src"}="${src(m, !full)}" decoding="async" data-full>`).join("")}${late ? `<button type="button" data-fdlate>${np(imgs.length)} फोटो हेर्नुहोस्</button>` : ""}${imgs.length > 1 && !full ? `<em>${np(imgs.length)} फोटो</em>` : ""}</div>` : "")
      + p.media.filter(m => m.kind !== "image").map(m => m.kind === "video" ? `<video class="fr-video" controls preload="metadata" playsinline src="${src(m)}"></video>` : `<audio class="fr-audio" controls preload="none" src="${src(m)}"></audio>`).join("");
    const st = full && window.MeroTalk.state(p.id) || window.MeroTalk.take(p);      // the open page goes on with the numbers already seen
    return card({ look: p.look, date: p.date, id: p.id, uid: p.uid, full, dot: p.mine && window.MeroPost ? window.MeroPost.dot : !p.mine && p.uid && window.MeroSafety ? `<span data-uid="${p.uid}" data-name="${esc(p.author)}">${window.MeroSafety.dot(p.author)}</span>` : "", name: p.author, me: p.mine, avatar: people?.[p.code]?.avatar, when: when(p.date, p.time), where: [p.place, p.visibility === "public" ? "सार्वजनिक" : ""].filter(Boolean).join(" · "), mood: p.mood, title: p.title, body: p.content, media,
      sum: window.MeroTalk.summary(st), acts: window.MeroTalk.act(st), after: window.MeroTalk.tail(st) });
  }
  const lists = new Map();
  let who = 0, whose = "";
  const small = n => String(n || "").trim().split(/\s+/)[0];
  async function pals(box) {
    let l = friends().list; if (l) row(box, l); try { l = (await friends().api("GET", "/api/friends")).friends; } catch { return; } row(box, l);
  }
  function row(box, l) {
    const b = box.querySelector(".fd-pals"); if (!b) return; const T = window.MeroTalk, h = (l.length ? `<button type="button" class="all" data-pal="0" aria-pressed="${!who}"><span class="tk-face" aria-hidden="true">✦</span><span>सबै</span></button>` : "") + l.map(p => `<button type="button" data-pal="${p.id}" data-name="${esc(p.name)}" aria-pressed="${who === p.id}">${T.face(p.name, p.avatar)}<span data-no-i18n>${esc(small(p.name))}</span></button>`).join("") + `<button type="button" class="add" data-pal="add"><span class="tk-face" aria-hidden="true">＋</span><span>थप्नुहोस्</span></button>`; if (b.__h === h) return; b.__h = h; b.innerHTML = h;
    b.onclick = e => { const x = e.target.closest("[data-pal]"); if (!x) return; if (x.dataset.pal === "add") return window.MeroHub.go("meet"); who = +x.dataset.pal; whose = x.dataset.name || ""; b.querySelectorAll("[data-pal]").forEach(y => y.setAttribute("aria-pressed", y === x)); box.dataset.who = who; b.__h = ""; pages(box); };
  }
  function drawFriends(box, again) {
    if (!box) return; const sig = (friends()?.token || "") + (localStorage.getItem("mero.lang") || "") + hidden().map(e => e.id + e.updated).join();
    if (!again && box.dataset.sig === sig && +box.dataset.who === who && Date.now() - box.dataset.at < 9e5 && box.querySelector(".hb-w") && !box.querySelector(".fd-end button")) { window.MeroTalk.pulse(); return; }      // the same pages are still here: they only learn their new numbers
    box.dataset.sig = sig; box.dataset.who = who; box.dataset.at = Date.now(); lists.get(box)?.stop(); lists.delete(box);
    if (!friends()?.token) { box.innerHTML = '<div class="fd-end"><p>साथीहरूका पाना हेर्न पहिले अनलाइन खाता जोड्नुहोस्।</p><button type="button" class="btn primary">साथीहरू खोल्नुहोस्</button></div>'; box.querySelector("button").onclick = () => app().showPage("friends"); return; }
    const T = window.MeroTalk; if (again && box.querySelector(".fd-body>.fd-list")?.children.length) { T.count(T.unseen); pals(box); pages(box, null, again); setTimeout(T.pulse, 700); return; }
    box.innerHTML = `${window.MeroHub.composer(true)}<div class="fd-pals" role="group" aria-label="कसका पाना"></div><div class="fd-sort" role="group" aria-label="पानाको क्रम"><button type="button" data-sort="top">तपाईंका लागि</button><button type="button" data-sort="new">नयाँ पहिला</button></div><button type="button" class="fd-new" hidden></button><div class="fd-body"></div>`;
    window.MeroHub.wireWrite(box, true); box.querySelector(".fd-new").onclick = () => { who = 0; const r = ready; ready = null; r ? pages(box, r) : drawFriends(box, true); box.querySelector(".fd-new").hidden = true; scrollTo({ top: 0, behavior: "smooth" }); };
    T.count(T.unseen); pals(box); pages(box, null, again); setTimeout(T.pulse, 700);
  }
  /* What was read last stands there at once; the new comes behind it. A face is sent once and kept. */
  const FIRST = "mero.feed.first", FACE = "mero.feed.faces", order = () => localStorage.getItem("mero.feed.sort") === "new" ? "new" : "top"; let ready = null, faces = null;
  const facesOf = () => { if (!faces) try { faces = new Map(JSON.parse(localStorage.getItem(FACE) || "[]")); } catch { faces = new Map(); } return faces; };
  function known1(r) { const f = facesOf(); let n = 0; Object.values(r.people || {}).forEach(p => { if (!p.v) return; if ("avatar" in p) { f.set(p.v, p.avatar || ""); n++; } else p.avatar = f.get(p.v) || ""; }); if (n) { while (f.size > 60) f.delete(f.keys().next().value); try { localStorage.setItem(FACE, JSON.stringify([...f].slice(-40))); } catch { try { localStorage.removeItem(FACE); } catch {} } } return r; }
  const ask = async (q, one) => known1(await friends().api("GET", `/api/feed?who=${who}${one ? "&rank=1" : ""}&kf=${[...facesOf().keys()].slice(-40).join()}${q ? "&before=" + encodeURIComponent(q) : ""}`));
  const mark = r => r.posts.map(p => p.id + "," + p.updated + "," + (p.look ? 1 : 0)).join("|"), my = () => { try { return JSON.parse(localStorage.getItem("mero.server.user"))?.id || 0; } catch { return 0; } };
  const keepFirst = r => { try { const s = JSON.stringify({ u: my(), s: order(), t: Date.now(), r: { ...r, people: Object.fromEntries(Object.entries(r.people).map(([k, p]) => [k, { name: p.name, v: p.v }])) } }); if (s.length < 250000) localStorage.setItem(FIRST, s); } catch {} };
  const oldFirst = () => { try { const c = JSON.parse(localStorage.getItem(FIRST)); return c && c.u === my() && c.s === order() && Date.now() - c.t < 6048e5 && c.r.posts.length ? known1(c.r) : null; } catch { return null; } };
  function pages(outer, fresh, again) {
    const box = outer.querySelector(".fd-body"); lists.get(outer)?.stop(); ready = null; outer.querySelector(".fd-new").hidden = true; outer.querySelectorAll("[data-sort]").forEach(b => { b.setAttribute("aria-pressed", b.dataset.sort === order()); b.onclick = () => { if (b.dataset.sort === order()) return; localStorage.setItem("mero.feed.sort", b.dataset.sort); pages(outer); }; }); outer.querySelector(".fd-sort").hidden = !!who;
    const top = !who && order() === "top", there = new Set(); let pend = null, touched = false, alive = true; const hand = () => { touched = true; }; box.addEventListener("pointerdown", hand, { once: true, passive: true });
    let before = "", before0 = 0, over = false, own0 = who ? [] : hidden(); const text = new Map(), take = d => { const n = d ? own0.findIndex(e => String(e.date).slice(0, 10) < d) : STEP, part = own0.splice(0, n < 0 ? own0.length : n); return part.map(e => [String(e.date).slice(0, 10), myCard(e)]); };
    const l = endless(box, async () => {
      if (over) { const a = take(""); return { more: own0.length > 0, html: a.map(x => x[1]).join("") }; }
      let r, old = false; try {
        if (!before0 && fresh) r = fresh; else if (!before0 && !who && !again && (r = oldFirst())) {
          old = true; const was = mark(r); pend = ask("", top).then(n => { keepFirst(n); if (!alive || !outer.isConnected || lists.get(outer) !== l) return; window.MeroTalk.since(n.now); if (mark(n) === was) { before = n.next || ""; over = !n.next; } else if (touched || scrollY > 60 || $("dialog[open]")) { ready = n; if (n.posts.some(p => !there.has(p.id))) { const b = outer.querySelector(".fd-new"); b.textContent = "नयाँ पाना हेर्नुहोस्"; b.hidden = false; } before = n.next || ""; over = !n.next; } else { alive = false; pages(outer, n); } }, () => {});
        } else { if (pend) { await pend; pend = null; if (!alive) return { more: false, html: "" }; if (over) { const a = take(""); return { more: own0.length > 0, html: a.map(x => x[1]).join("") }; } } r = await ask(before, top && !before); if (!before0 && !who) keepFirst(r); }
      } catch (e) { if (before0 || !own0.length || e.status === 401) throw e; over = true; const a = take(""); return { more: own0.length > 0, html: `<div class="fd-end" role="status"><p>साथीका पाना अहिले आएनन्। तलतिर तानेर फेरि प्रयास गर्नुहोस्।</p><button type="button" class="btn secondary" data-more>फेरि प्रयास गर्नुहोस्</button></div>` + a.map(x => x[1]).join("") }; } before = r.next || "";
      const own = friends().noMoney; r.posts = r.posts.map(p => ({ ...p, title: own(p.title), content: own(p.content) })).filter(p => p.title || p.content || p.media.length);   // pages of friends whose app is older
      if (!before0) { before0 = 1; if (!old) window.MeroTalk.since(r.now); } r.posts = r.posts.filter(p => !there.has(p.id)); r.posts.forEach(p => there.add(p.id)); r.posts.forEach(p => text.set(String(p.id), plain(p.content)));
      if (!r.next) over = true;
      if (top) { const day = new Date(Date.now() + ZONE - 30 * 864e5).toISOString().slice(0, 10), out = []; r.posts.forEach((p, i) => { out.push(friendCard(p, r.people)); if (i % 3 === 2 && own0.length && String(own0[0].date).slice(0, 10) >= day) out.push(myCard(own0.shift())); }); if (!r.next) own0.splice(0).forEach(e => out.push(myCard(e))); return { more: !!r.next, html: out.join("") }; }
      const last = r.posts.at(-1)?.date || "", a = r.next ? take(last) : take(""), all = [...r.posts.map(p => [p.date, friendCard(p, r.people)]), ...a].sort((x, y) => x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : 0);
      return { more: !!r.next || own0.length > 0, html: all.map(x => x[1]).join("") };
    }, added => added.forEach(x => x.matches(".fd-end") ? x.querySelector("button").onclick = () => drawFriends(outer, true) : x.matches("[data-mine]") ? app().hydrateMedia(x) : x.matches(".fd-post") && wire(x, text)), who ? `<p><span data-no-i18n>${esc(whose)}</span> ले अझै पाना देखाउनुभएको छैन।</p>` : HELP);
    lists.set(outer, l); l.more();
  }
  // what post-tools.js needs to draw a page as a picture
  const dated = date => { const d = bs(String(date || "").slice(0, 10)); return { bs: d ? np(d.day) + " " + d.monthName + " " + np(d.year) : "", day: date ? DAYS[new Date(String(date).slice(0, 10) + "T12:00:00Z").getUTCDay()] : "" }; };
  const forShare = p => { const own = friends().noMoney, s = window.MeroTalk.state(p.id) || {}, d = dated(p.date); return { id: p.id, local: p.local, title: own(p.title), body: own(p.content), name: p.author, when: [d.bs, d.day].filter(Boolean).join(", "), ...d, look: p.look, pics: p.media.filter(m => m.kind === "image").map(m => `${window.MeroNet?.base || ""}/api/media/${+m.id}?t=${encodeURIComponent(friends().token)}`), num: { likes: s.likes, kinds: s.kinds, comments: s.comments } }; };
  const forMine = e => { const own = friends().noMoney, d = dated(e.date), n = counts[e.id]; let look = null; try { look = window.MeroLetter.wrap(app().state.settings, e); } catch {} return { local: e.id, title: own(e.title), body: own(e.content), name: me(), when: [d.bs, d.day].filter(Boolean).join(", "), ...d, look, num: n ? { likes: n.likes, comments: n.comments } : null }; };
  // heard on the document: the row of buttons is drawn anew with every heart
  document.addEventListener("click", e => {
    const b = e.target.closest?.(".fd-post :is([data-post-menu],[data-share])"), c = b?.closest(".fd-post"); if (!b) return; e.stopPropagation(); e.preventDefault(); const own = "mine" in c.dataset, x = own ? app().state.entries.find(v => v.id === c.dataset.post) : kept.get(+c.dataset.post)?.[0]; if (!x) return;
    const p = own ? forMine(x) : forShare(x); "share" in b.dataset ? window.MeroPost.share(p) : window.MeroPost.menu(p);
  }, true);
  function wire(x, text) {
    const id = +x.dataset.post; if (!x.closest(".pv")) x.querySelectorAll(".fd-text,h2,.fd-more,.fd-lt").forEach(b => { b.onclick = e => { e.stopPropagation(); window.MeroTalk.sheet(id); }; });
    window.MeroTalk.wire(x); if (!x.closest(".pv")) window.MeroTalk.watch(x);
    const dot = x.querySelector("header [data-uid]"); if (dot) dot.querySelector("[data-sf]").onclick = () => window.MeroSafety.menu({ kind: "post", ref: id, id: +dot.dataset.uid, name: dot.dataset.name, after: () => document.querySelectorAll(".fd-post").forEach(y => { if (y.querySelector(`header [data-uid="${dot.dataset.uid}"]`)) y.remove(); }) });
    x.querySelectorAll("[data-full]").forEach(i => i.onclick = () => x.closest(".pv") ? friends().openFull(i.src) : window.MeroTalk.sheet(id));
  }
  // the pages of one person, for his own page (near.js)
  function of(box, id) {
    lists.get(box)?.stop(); let before = ""; const l = endless(box, async () => { const r = await friends().api("GET", "/api/feed?who=" + +id + (before ? "&before=" + encodeURIComponent(before) : "")), own = friends().noMoney; before = r.next || ""; r.posts = r.posts.map(p => ({ ...p, title: own(p.title), content: own(p.content) })).filter(p => p.title || p.content || p.media.length); return { more: !!r.next, html: r.posts.map(p => friendCard(p, r.people)).join("") }; }, a => a.forEach(x => wire(x, new Map())), '<p>अझै देखाएको पाना छैन।</p>'); lists.set(box, l); l.more();
  }
  // one page, whole, for the window in talk.js
  async function whole(id) {
    let k = kept.get(+id); if (!k) { const r = await friends().api("GET", "/api/posts/one?id=" + +id); if (!r.posts[0]) throw new Error("यो पाना अब देखिँदैन।"); k = [r.posts[0], r.people]; } const own = friends().noMoney, p = { ...k[0], title: own(k[0].title), content: own(k[0].content) };
    const t = document.createElement("template"); t.innerHTML = friendCard(p, k[1], true); const x = t.content.firstElementChild; wire(x, new Map()); return x;
  }

  /* ── the page ── */
  // somebody was blocked or is no friend any more: what was kept of him goes at once
  addEventListener("mero:people-changed", () => localStorage.removeItem(FIRST));
  let view = "", stale = true;
  function show(v) {
    view = v; const page = $("#page-feed"); page.dataset.view = v;
    page.querySelectorAll("[data-feed-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.feedTab === (v === "sum" ? "mine" : v)));
    if (v === "mine") { const w = $("#fdWrite"); if (w && window.MeroHub) { w.innerHTML = window.MeroHub.composer(); window.MeroHub.wireWrite(w); } if (stale) { stale = false; drawMine(); } loadCounts(); }
    if (v === "friends") drawFriends($("#feedFriends"));
    if (v === "sum") { window.MeroFeatures?.renderInsights2?.(); window.scrollTo(0, 0); } else window.MeroHub?.place(v);
  }
  function boot() {
    const page = $("#page-feed"); if (!app() || !page) return setTimeout(boot, 200);
    page.addEventListener("click", e => {
      const t = e.target.closest("[data-feed-tab],[data-feed-view]"); if (t) return show(t.dataset.feedTab || t.dataset.feedView);
      const k = e.target.closest("[data-counts]"), n = k && counts[k.closest("[data-post]").dataset.post]; if (n?.id && (n.likes || n.comments || n.views)) return window.MeroTalk.sheet(n.id, k.closest("[data-post]").querySelector("h2")?.textContent || "");
      const c = e.target.closest("[data-mine]"); if (c) app().openPostView(app().state.entries.find(x => x.id === c.dataset.post));
    });
    page.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("[data-mine]")) e.target.click(); });
    document.addEventListener("mero:enter", e => { if (e.detail === "feed") view = ""; });      // the menu opens it on everything
    page.querySelector("[data-go-people]").onclick = () => app().showPage("people");
    let was = false; const seen = () => { const on = page.classList.contains("active"); if (on && !was) show(!view ? friends()?.token && !document.documentElement.classList.contains("alone") ? "friends" : "mine" : view === "sum" ? "mine" : view); was = on; };
    new MutationObserver(seen).observe(page, { attributes: true, attributeFilter: ["class"] }); seen();
    // anything written, changed, deleted, locked or synced since the list was drawn
    let mark = ""; const look = () => { const m = app().state.entries.map(e => e.id + e.updated + e.visibility + !!e.locked).join(); if (m === mark) return; mark = m; stale = true; if (page.classList.contains("active") && view === "mine" && !$("dialog[open]")) { const y = scrollY; stale = false; drawMine(); scrollTo(0, y); } };
    look(); setInterval(() => { if (page.classList.contains("active")) look(); }, 2000);
    new MutationObserver(look).observe(page, { attributes: true, attributeFilter: ["class"] });
  }
  window.MeroFeed = { forget: id => { kept.delete(+id); localStorage.removeItem(FIRST); }, get waiting() { return !!ready; }, again: () => { const b = $("#feedFriends"); if (!b) return; if ($("#page-feed").classList.contains("active") && view === "friends" && !$("dialog[open]")) drawFriends(b, true); else b.dataset.sig = ""; }, drawFriends, show, open: (id = 0, name = "") => { who = +id || 0; whose = name; view = "friends"; const was = $("#page-feed").classList.contains("active"); if (!was) window.MeroHub.reset("friends"); app().showPage("feed"); if (was) { window.MeroHub.reset("friends"); show("friends"); } }, whole, of };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
