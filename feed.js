/* Mero Diary · My feed: my own pages (from this phone) and friends' pages (from server.py), both without an end:
   the next few pages are drawn as the reader comes near the bottom. Also draws the feed on the Friends page. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, friends = () => window.MeroFriends;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const STEP = 10, SHORT = 150, ZONE = 20700000;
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
  const face = (name, src) => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src || "") ? `<img src="${src}" alt="">` : esc((String(name || "").trim().match(/^[\u0905-\u0939][\u093c\u093e-\u094c]*|^./u) || ["?"])[0]);

  function card(p) {
    const color = window.MeroMind?.COLORS?.[p.mood] || "#8c939d", body = plain(p.body), short = cut(body);
    return `<article class="fd-post" data-post="${esc(p.id)}"${p.open ? ' data-mine tabindex="0"' : ""}>
      <header><span class="fd-face" data-no-i18n>${face(p.name, p.avatar)}</span><div><b data-no-i18n>${esc(p.name)}${p.me ? " · म" : ""}</b><small>${esc(p.when)}</small>${p.where ? `<small>${esc(p.where)}</small>` : ""}</div>${p.mood ? `<span class="fd-mood"><i style="background:${color}"></i>${esc(p.mood)}</span>` : ""}${p.dot || ""}</header>
      ${p.title ? `<h2 data-no-i18n>${esc(p.title)}</h2>` : ""}
      ${p.note ? `<p class="fd-note">${esc(p.note)}</p>` : ""}
      ${body ? `<p class="fd-text"><span data-no-i18n>${html(short)}</span>${short !== body ? ' <button type="button" class="fd-more">पूरा पढ्नुहोस्</button>' : ""}</p>` : ""}
      ${p.media || ""}
      ${p.sum || ""}${p.acts ? `<footer class="fd-act">${p.acts}</footer>` : `<footer>${p.foot}</footer>`}${p.after || ""}</article>`;
  }

  /* An endless list. next() gives {html, more}; done(newElements) wires them. */
  function endless(box, next, done, empty) {
    box.innerHTML = '<div class="fd-list"></div><div class="fd-end" role="status"></div>';
    const list = box.firstChild, end = box.lastChild; let busy = false, over = false, stopped = false;
    async function more() {
      if (busy || over || stopped) return; busy = true; end.textContent = "लोड हुँदै छ…";
      try {
        const r = await next(); if (stopped) return;
        const t = document.createElement("template"); t.innerHTML = r.html; const added = [...t.content.children]; list.append(t.content); done(added);
        over = !r.more; end.innerHTML = over ? (list.children.length ? "" : empty) : "";
      } catch (e) { over = true; end.innerHTML = `<p>${esc(e.message)}</p><button type="button" class="btn secondary">फेरि प्रयास गर्नुहोस्</button>`; end.querySelector("button").onclick = () => { over = false; more(); }; }
      busy = false; if (!over && near()) more();
    }
    const near = () => end.offsetParent && end.getBoundingClientRect().top < innerHeight + 700;
    const seen = new IntersectionObserver(x => { if (x.some(y => y.isIntersecting)) more(); }, { rootMargin: "700px" }); seen.observe(end);
    return { more, stop() { stopped = true; seen.disconnect(); } };
  }

  /* ── my pages ── */
  const mine = () => app().state.entries.filter(e => !e.tripNote).sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.created - a.created);
  const SEEN = { private: "निजी", selected: "छानिएका साथी", friends: "साथीहरूलाई", public: "सार्वजनिक", draft: "ड्राफ्ट" };
  let myList, counts = {};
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
    const media = (imgs.length ? `<div class="fd-pics n${Math.min(4, imgs.length)}">${imgs.slice(0, 4).map(m => `<img alt="" ${app().mediaSrcAttr(m)}>`).join("")}${imgs.length > 4 ? `<em>+${np(imgs.length - 4)}</em>` : ""}</div>` : "")
      + (other.length ? `<p class="fd-files">${[["video/", "भिडियो"], ["audio/", "आवाज"]].map(([t, n]) => [other.filter(m => m.type?.startsWith(t)).length, n]).filter(x => x[0]).map(x => np(x[0]) + " " + x[1]).join(" · ")}</p>` : "");
    const tags = hide ? "" : String(e.tags || "").split(/[\s,]+/).filter(Boolean).slice(0, 3).map(t => "#" + t.replace(/^#/, "")).join(" "), n = counts[e.id];
    return card({ id: e.id, open: true, name: me(), avatar: window.MeroProfile?.media?.()?.avatar, when: when(e.date, timeOf(e)), where: [place, weather].filter(Boolean).join(" · "), mood: hide ? "" : e.mood,
      title: e.locked && shut ? "" : e.title, note: shut ? "🔒 यो पाना ताल्चामा छ" : sealed ? "🔒 भविष्यमा खुल्ने पत्र" : "", body: hide ? "" : shown.content, media,
      foot: `<span>${SEEN[e.visibility] || SEEN.private}</span>${hide ? "" : `<span>${np(words(shown.content))} शब्द</span>`}<span class="fd-r" data-counts${n ? "" : " data-no-i18n"}>${n && (n.likes || n.comments) ? `♥ ${np(n.likes)} · कमेन्ट ${np(n.comments)}` : esc(tags)}</span>` });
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
    }, added => added.forEach(x => app().hydrateMedia(x)), '<p>अहिलेसम्म पाना छैन। ✎ थिचेर पहिलो पाना लेख्नुहोस्।</p>');
    myList.more();
  }
  async function loadCounts() {
    if (!friends()?.token || !mine().some(e => e.visibility === "friends" || e.pub)) return;
    try { counts = (await friends().api("GET", "/api/posts/counts")).posts || {}; } catch { return; }
    document.querySelectorAll("#feedMine [data-post]").forEach(x => { const n = counts[x.dataset.post], s = x.querySelector("[data-counts]"); if (n && (n.likes || n.comments)) { s.removeAttribute("data-no-i18n"); s.textContent = `♥ ${np(n.likes)} · कमेन्ट ${np(n.comments)}`; } });
  }

  /* ── friends' pages ── */
  const HELP = '<p><b>अझै पाना छैन।</b><br>माथि “साथीलाई के सुनाउने?” थिचेर पहिलो पाना देखाउनुहोस्। साथीहरूले साझा गरेका र अरूले सार्वजनिक गरेका पाना यहाँ देखिन्छन्। लक गरिएका पाना कहिल्यै देखिँदैनन्।</p>';
  function friendCard(p, people) {
    const src = m => `${window.MeroNet?.base || ""}/api/media/${+m.id}?t=${encodeURIComponent(friends().token)}`, imgs = p.media.filter(m => m.kind === "image"), late = window.MeroTripMode?.data;
    const media = (imgs.length ? `<div class="fd-pics${late ? " late" : ""} n${Math.min(4, imgs.length)}">${imgs.slice(0, 4).map(m => `<img loading="lazy" alt="" ${late ? "data-src" : "src"}="${src(m)}" data-full>`).join("")}${late ? `<button type="button" data-fdlate>${np(imgs.length)} फोटो हेर्नुहोस्</button>` : ""}${imgs.length > 4 ? `<em>+${np(imgs.length - 4)}</em>` : ""}</div>` : "")
      + p.media.filter(m => m.kind !== "image").map(m => m.kind === "video" ? `<video class="fr-video" controls preload="metadata" playsinline src="${src(m)}"></video>` : `<audio class="fr-audio" controls preload="none" src="${src(m)}"></audio>`).join("");
    return card({ id: p.id, dot: !p.mine && p.uid && window.MeroSafety ? `<span data-uid="${p.uid}" data-name="${esc(p.author)}">${window.MeroSafety.dot(p.author)}</span>` : "", name: p.author, me: p.mine, avatar: people?.[p.code]?.avatar, when: when(p.date, p.time), where: [p.place, p.visibility === "public" ? "सार्वजनिक" : ""].filter(Boolean).join(" · "), mood: p.mood, title: p.title, body: p.content, media,
      sum: window.MeroTalk.summary(window.MeroTalk.take(p)), acts: window.MeroTalk.act(window.MeroTalk.take(p)), after: window.MeroTalk.tail(window.MeroTalk.take(p)) });
  }
  const lists = new Map();
  let who = 0, whose = "";
  const ICON = { pals: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M18.500 8v6M15.500 11h6"/></svg>' };
  const small = n => String(n || "").trim().split(/\s+/)[0];
  async function pals(box) {
    let l = []; try { l = (await friends().api("GET", "/api/friends")).friends; } catch { return; } const b = box.querySelector(".fd-pals"); if (!b) return; const T = window.MeroTalk;
    b.innerHTML = (l.length ? `<button type="button" class="all" data-pal="0" aria-pressed="${!who}"><span class="tk-face" aria-hidden="true">✦</span><span>सबै</span></button>` : "") + l.map(p => `<button type="button" data-pal="${p.id}" data-name="${esc(p.name)}" aria-pressed="${who === p.id}">${T.face(p.name, p.avatar)}<span data-no-i18n>${esc(small(p.name))}</span></button>`).join("") + `<button type="button" class="add" data-pal="add"><span class="tk-face" aria-hidden="true">＋</span><span>थप्नुहोस्</span></button>`;
    b.onclick = e => { const x = e.target.closest("[data-pal]"); if (!x) return; if (x.dataset.pal === "add") return app().showPage("friends"); who = +x.dataset.pal; whose = x.dataset.name || ""; b.querySelectorAll("[data-pal]").forEach(y => y.setAttribute("aria-pressed", y === x)); pages(box); };
  }
  function drawFriends(box) {
    if (!box) return; lists.get(box)?.stop(); lists.delete(box);
    if (!friends()?.token) { box.innerHTML = '<div class="fd-end"><p>साथीहरूका पाना हेर्न पहिले अनलाइन खाता जोड्नुहोस्।</p><button type="button" class="btn primary">साथीहरू खोल्नुहोस्</button></div>'; box.querySelector("button").onclick = () => app().showPage("friends"); return; }
    const T = window.MeroTalk, u = friends().user || {};
    box.innerHTML = `<div class="fd-top"><button type="button" class="fd-say">${T.face(u.name, window.MeroProfile?.media?.()?.avatar || u.avatar)}<span>साथीलाई के सुनाउने?</span></button><button type="button" class="fd-ic" data-pals aria-label="साथीहरू">${ICON.pals}<i class="tk-n" data-fr-badge hidden></i></button></div><div class="fd-pals" role="group" aria-label="कसका पाना"></div><button type="button" class="fd-new" hidden></button><div class="fd-body"></div>`;
    box.querySelector(".fd-say").onclick = write; box.querySelector("[data-pals]").onclick = () => app().showPage("friends"); box.querySelector(".fd-new").onclick = () => { who = 0; drawFriends(box); scrollTo(0, 0); };
    T.count(T.unseen); pals(box); pages(box); setTimeout(T.pulse, 700);
  }
  const write = () => { app().openEditor(); const v = $("#entryVisibility"); if (v) { v.value = "friends"; v.dispatchEvent(new Event("change", { bubbles: true })); } };
  function pages(outer) {
    const box = outer.querySelector(".fd-body"); lists.get(outer)?.stop();
    let before = "", before0 = 0; const text = new Map();
    const l = endless(box, async () => {
      const r = await friends().api("GET", "/api/feed?who=" + who + (before ? "&before=" + encodeURIComponent(before) : "")); before = r.next || "";
      const own = friends().noMoney; r.posts = r.posts.map(p => ({ ...p, title: own(p.title), content: own(p.content) })).filter(p => p.title || p.content || p.media.length);   // pages of friends whose app is older
      if (!before0) { before0 = 1; window.MeroTalk.since(r.now); } r.posts.forEach(p => text.set(String(p.id), plain(p.content)));
      return { more: !!r.next, html: r.posts.map(p => friendCard(p, r.people)).join("") };
    }, added => added.forEach(x => wire(x, text)), who ? `<p><span data-no-i18n>${esc(whose)}</span> ले अझै पाना देखाउनुभएको छैन।</p>` : HELP);
    lists.set(outer, l); l.more();
  }
  function wire(x, text) {
    const id = +x.dataset.post, more = x.querySelector(".fd-more");
    if (more) more.onclick = () => { const all = text.get(String(id)), open = more.dataset.open !== "1"; more.previousElementSibling.innerHTML = html(open ? all : cut(all)); more.dataset.open = open ? "1" : ""; more.textContent = open ? "कम देखाउनुहोस्" : "पूरा पढ्नुहोस्"; };
    window.MeroTalk.wire(x);
    const dot = x.querySelector("header [data-uid]"); if (dot) dot.querySelector("[data-sf]").onclick = () => window.MeroSafety.menu({ kind: "post", ref: id, id: +dot.dataset.uid, name: dot.dataset.name, after: () => document.querySelectorAll(".fd-post").forEach(y => { if (y.querySelector(`header [data-uid="${dot.dataset.uid}"]`)) y.remove(); }) });
    x.querySelectorAll("[data-full]").forEach(i => i.onclick = () => friends().openFull(i.src));
  }

  /* ── the page ── */
  let view = "mine", stale = true;
  function show(v) {
    view = v; const page = $("#page-feed"); page.dataset.view = v;
    page.querySelectorAll("[data-feed-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.feedTab === (v === "sum" ? "mine" : v)));
    if (v === "mine") { if (stale) { stale = false; drawMine(); } loadCounts(); }
    if (v === "friends") drawFriends($("#feedFriends"));
    if (v === "sum") window.MeroFeatures?.renderInsights2?.();
    window.scrollTo(0, 0);
  }
  function boot() {
    const page = $("#page-feed"); if (!app() || !page) return setTimeout(boot, 200);
    page.addEventListener("click", e => {
      const t = e.target.closest("[data-feed-tab],[data-feed-view]"); if (t) return show(t.dataset.feedTab || t.dataset.feedView);
      const k = e.target.closest("[data-counts]"), n = k && counts[k.closest("[data-post]").dataset.post]; if (n?.id && (n.likes || n.comments)) return window.MeroTalk.sheet(n.id, k.closest("[data-post]").querySelector("h2")?.textContent || "");
      const c = e.target.closest("[data-mine]"); if (c) app().openPostView(app().state.entries.find(x => x.id === c.dataset.post));
    });
    page.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("[data-mine]")) e.target.click(); });
    let was = false; const seen = () => { const on = page.classList.contains("active"); if (on && !was) show(view === "sum" ? "mine" : view); was = on; };
    new MutationObserver(seen).observe(page, { attributes: true, attributeFilter: ["class"] }); seen();
    // anything written, changed, deleted, locked or synced since the list was drawn
    let mark = ""; const look = () => { const m = app().state.entries.map(e => e.id + e.updated + e.visibility + !!e.locked).join(); if (m === mark) return; mark = m; stale = true; if (page.classList.contains("active") && view === "mine" && !$("dialog[open]")) { const y = scrollY; stale = false; drawMine(); scrollTo(0, y); } };
    look(); setInterval(() => { if (page.classList.contains("active")) look(); }, 2000);
    new MutationObserver(look).observe(page, { attributes: true, attributeFilter: ["class"] });
  }
  window.MeroFeed = { drawFriends, show, open: (id = 0, name = "") => { who = +id || 0; whose = name; app().showPage("feed"); show("friends"); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
