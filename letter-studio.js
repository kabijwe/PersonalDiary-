/* Mero Diary · the Letterpad page: one place for the design of every diary page. The preview is the real page (letterpad.js),
   the same controls as over an open page, and a small writing desk whose text can go to the diary, a picture or a PDF. */
(function () {
  "use strict";
  const $ = s => document.querySelector(s), app = () => window.MeroApp, L = () => window.MeroLetter;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const SAMPLE = {
    all: { type: "diary", title: "पहाडको बिहान", content: "आज बिहानै डाँडासम्म हिँडेँ। हिमाल खुलेको थियो, हावा चिसो तर मन हल्का। फर्किँदा बाटोमा पुरानो साथी भेटियो।" },
    poem: { type: "poem", title: "एउटा सानो कविता", content: "जून झर्‍यो आँगनमा,\nमैले मुठी खोलेँ,\n\nउज्यालो बस्यो हातमा,\nर म केही बोलिनँ।" },
    trip: { type: "diary", tripNote: true, title: "यात्राको पहिलो दिन", content: "बाटो लामो थियो, तर हरेक घुम्तीमा नयाँ दृश्य। बेलुका खोला किनारमा बास बस्यौँ।" }
  };
  const PIC = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#8fa8bc"/><path d="M0 330 170 90 300 260 420 140 600 330V400H0z" fill="#dfe7ec"/><path d="M0 300Q300 260 600 320V400H0z" fill="#3b5443"/></svg>');
  let ui, preview, page = null, writing = false, draft = { title: "", content: "", type: "poem", media: [] };

  const newest = f => app().state.entries.filter(e => !e.locked && !e.openOn && f(e)).sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.created - a.created)[0];
  // a page that really follows the design being changed: one with a design of its own would show nothing
  const plain = e => !e.pageStyle?.lp;
  function choose(scope) {
    const today = new Date(Date.now() + 20700000).toISOString().slice(0, 10), base = { id: "", date: today, media: [], context: app().editorContext, created: Date.now() };
    page = scope === "page" ? newest(e => !e.tripNote) : newest(e => plain(e) && L().kind(e) === (scope === "all" ? "" : scope)) || Object.assign(base, SAMPLE[scope]);
  }
  const shown = () => writing ? Object.assign(draft, { date: new Date(Date.now() + 20700000).toISOString().slice(0, 10), id: "", context: app().editorContext, created: Date.now() }) : page;
  function html(sample) {
    const e = shown(), all = app().state.entries.filter(x => !x.tripNote).length || 1;
    // the photo tab needs a photo to show; it is only an example in the preview
    const see = sample && ui?.tab() === "फोटो" && !(e.media || []).some(m => m.type?.startsWith("image/")) ? Object.assign({}, e, { media: [{ type: "image/svg+xml", data: PIC }] }) : e;
    return app().letterPage(see, { number: all, total: all, entry: e });
  }
  function show() {
    const stage = $("#lpStage"); if (!stage) return; stage.innerHTML = html(true); app().hydrateMedia(stage); L().fit(stage.firstElementChild);
    $("#lpTitleNow").textContent = writing ? "नयाँ लेखाइ" : page?.id ? page.title || "आजको डायरी" : "नमुना पाना"; $("#lpTitleNow").toggleAttribute("data-no-i18n", !writing && !!page?.id);
  }
  let timer = 0; const later = () => { clearTimeout(timer); timer = setTimeout(() => app().persist(), 250); };
  function write(on) {
    writing = on; $("#page-letterpad").classList.toggle("lp-writing", on); $("#lpWrite").textContent = on ? "‹ डिजाइन" : "यो पानामा लेख्नुहोस्"; $("#lpWrite").classList.toggle("primary", !on); $("#lpWrite").classList.toggle("secondary", on);
    if (!on) choose(ui.scope()); show(); ui.draw(); preview.scrollTop = 0; if (on) $("#lpTitle").focus({ preventScroll: true });
  }
  const has = () => { if (draft.title.trim() || draft.content.trim()) return true; app().toast("पहिले केही लेख्नुहोस्।"); $("#lpBody").focus(); return false; };

  // the paper itself, nothing of the app around it
  async function print() {
    document.querySelector("#lpPrint")?.remove(); const box = document.createElement("div"); box.id = "lpPrint"; box.innerHTML = `<div class="lpg-stage">${html(false)}</div>`; document.body.appendChild(box);
    await app().hydrateMedia(box); await Promise.all([...box.querySelectorAll("img")].map(i => { i.loading = "eager"; return i.decode().catch(() => {}); }));
    const end = () => { document.body.classList.remove("print-letter"); box.remove(); window.removeEventListener("afterprint", end); };
    document.body.classList.add("print-letter"); window.addEventListener("afterprint", end); L().fit(box.querySelector(".lpg")); window.print();
  }

  function saved() {
    const list = $("#templateList"), t = app().state.templates || []; if (!list) return;
    list.innerHTML = t.length ? t.map(x => `<span><button type="button" class="template-chip" data-template="${esc(x.id)}" data-no-i18n>${esc(x.name)}</button><button type="button" data-template-x="${esc(x.id)}" aria-label="मेटाउनुहोस्">×</button></span>`).join("") : "";
  }
  function build() {
    const box = $("#page-letterpad");
    box.innerHTML = `<div class="lp-head"><button type="button" class="lp-x" id="lpClose" aria-label="बन्द, गृहपृष्ठमा जानुहोस्"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h1>Letterpad</h1><span id="lpTitleNow"></span><div class="lpg-acts" id="lpActs"></div></div>
      <div class="lp-view"><div class="lpg-stage" id="lpStage"></div></div>
      <section class="lpg-panel" id="lpPanel" aria-label="लेटरप्याड डिजाइन"></section>
      <section class="lp-desk"><input id="lpTitle" placeholder="शीर्षक" aria-label="शीर्षक" maxlength="120"><textarea id="lpBody" rows="5" placeholder="यहाँ आफ्ना पङ्क्तिहरू लेख्नुहोस्..." aria-label="लेख"></textarea>
        <div class="lpg-seg"><button type="button" data-kind="poem">कविता</button><button type="button" data-kind="diary">डायरी</button><label class="lpg-pick">फोटो<input type="file" id="lpImage" accept="image/*"></label><button type="button" id="lpKeep">डायरीमा राख्नुहोस्</button><button type="button" id="saveTemplate">पछिका लागि राख्नुहोस्</button></div><div id="templateList"></div></section>
      <div class="lp-do"><button type="button" class="btn primary" id="lpWrite">यो पानामा लेख्नुहोस्</button><button type="button" class="btn secondary" id="lpShare">साझा</button><button type="button" class="btn secondary" id="printLetter">PDF / छाप्नुहोस्</button></div>`;
    preview = box.querySelector(".lp-view");
    const st = app().state; choose("all");
    ui = L().panel($("#lpPanel"), {
      settings: st.settings, getEntry: shown, changed: () => { show(); later(); },
      bar: $("#lpActs"), scopes: () => writing ? ["all"] : ["all", "poem", "trip", ...(newest(e => !e.tripNote) ? ["page"] : [])],
      onScope: s => { choose(s); show(); },
      preview: t => { show(); const pic = preview.querySelector(".book-media"); preview.scrollTop = t === "फुटर" ? preview.scrollHeight : t === "फोटो" && pic ? pic.getBoundingClientRect().top - preview.getBoundingClientRect().top + preview.scrollTop - 90 : 0; }
    });
    const kinds = () => box.querySelectorAll("[data-kind]").forEach(b => b.setAttribute("aria-pressed", b.dataset.kind === draft.type)); kinds();
    $("#lpWrite").onclick = () => write(!writing);
    // what was written but not kept is asked about once; the design itself is saved as it changes
    $("#lpClose").onclick = async () => { if (writing && (draft.title.trim() || draft.content.trim()) && !(st.templates || []).some(x => x.body === draft.content && x.title === draft.title) && !await MeroAsk.yes("लेखेको कुरा राखिएको छैन। बन्द गर्ने?")) return; app().persist(); app().showPage("home"); };
    $("#lpTitle").oninput = e => { draft.title = e.target.value; show(); }; $("#lpBody").oninput = e => { draft.content = e.target.value; show(); };
    $("#lpImage").onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { draft.media = [{ type: f.type, name: f.name, data: r.result }]; show(); }; r.readAsDataURL(f); e.target.value = ""; };
    box.addEventListener("click", async e => {
      const k = e.target.closest("[data-kind]"), t = e.target.closest("[data-template]"), x = e.target.closest("[data-template-x]");
      if (k) { draft.type = k.dataset.kind; kinds(); show(); }
      if (t) { const s = st.templates.find(y => y.id === t.dataset.template); if (!s) return; draft = { title: s.title || "", content: s.body || "", type: s.type || "poem", media: s.image ? [{ type: "image/jpeg", name: "photo", data: s.image }] : [] };
        if (s.lp) draft.pageStyle = { lp: s.lp }; else if (/^#[0-9a-f]{6}$/i.test(s.paper || "")) draft.pageStyle = { lp: { k: "saf", t: { saf: { paper: s.paper, pi: s.color, ac: s.color } } } };
        $("#lpTitle").value = draft.title; $("#lpBody").value = draft.content; kinds(); show(); }
      if (x && await MeroAsk.yes("यो लेखाइ मेटाउने?")) { st.templates = st.templates.filter(y => y.id !== x.dataset.templateX); app().persist(); saved(); }
    });
    $("#lpKeep").onclick = () => { if (has()) app().openEditor({ title: draft.title, content: draft.content, type: draft.type, media: draft.media.slice() }); };
    $("#saveTemplate").onclick = () => { if (!has()) return; (st.templates ||= []).push({ id: "t" + Date.now().toString(36), name: draft.title.trim().slice(0, 40) || "लेखाइ", title: draft.title, body: draft.content, type: draft.type, image: draft.media[0]?.data || "", lp: draft.pageStyle?.lp, created: Date.now() }); app().persist(); saved(); app().toast("राखियो।"); };
    $("#lpShare").onclick = () => { if (!writing || has()) window.MeroShare.openPage(html(false), shown().date); };
    $("#printLetter").onclick = () => { if (!writing || has()) print(); };
    saved(); show(); ui.draw();
    new MutationObserver(() => { if (box.classList.contains("active")) { if (!writing) choose(ui.scope()); show(); ui.fresh(); ui.draw(); } }).observe(box, { attributes: true, attributeFilter: ["class"] });
    new ResizeObserver(() => L().fit($("#lpStage").firstElementChild)).observe($("#lpStage"));
  }
  window.MeroStudio = { saved };
  (function boot() { if (!app()?.letterPage || !$("#page-letterpad")) return setTimeout(boot, 100); build(); })();
})();
