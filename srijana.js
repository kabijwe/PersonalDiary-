/* Mero Diary · मेरो सिर्जना पृष्ठ: सानो शीर्षक + लेख्ने बटन, खोज र फिल्टर एकै लाइनमा, फिल्टर बटनभित्र,
   प्रयोग भएका #ह्यासट्याग गन्तीअनुसार, दिन/हप्ता/महिना/वर्षको छोटो सारांश र मिति क्रममा समूह। */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const app = () => window.MeroApp, st = () => app()?.state || {};
  const np = v => String(v).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAY = 864e5;
  const ymd = t => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(t));
  const MONTHS = ["वैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मङ्सिर", "पुस", "माघ", "फागुन", "चैत"];
  function bsOf(d) {                                   // d = "YYYY-MM-DD"
    const ms = Date.parse(d + "T00:00:00Z");
    try { const r = window.MeroPatro?.adToBsAny?.(ms) || window.MeroPatro?.adToBs?.(ms); if (r) return r; } catch {}
    return null;
  }
  const dayOf = e => e.date || ymd(e.created || Date.now());
  const PERIODS = [["day", "दिन"], ["week", "हप्ता"], ["month", "महिना"], ["year", "वर्ष"]];
  let period = "day";

  // समूहको key र नाम
  function groupOf(d) {
    const today = ymd(Date.now()), yest = ymd(Date.now() - DAY), b = bsOf(d);
    if (period === "day") return [d, d === today ? "आज" : d === yest ? "हिजो" : b ? np(b.day) + " " + b.monthName + " " + np(b.year) : d];
    if (period === "week") {                           // आइतबारदेखि शनिबारसम्म
      const ms = Date.parse(d + "T00:00:00Z"), start = ms - new Date(ms).getUTCDay() * DAY, end = start + 6 * DAY;
      const k = ymd(start), s = bsOf(k), e = bsOf(ymd(end)), cur = Date.parse(today + "T00:00:00Z"), curStart = cur - new Date(cur).getUTCDay() * DAY;
      const lab = start === curStart ? "यो हप्ता" : start === curStart - 7 * DAY ? "गएको हप्ता" : "हप्ता";
      return [k, lab + (s && e ? " (" + np(s.day) + (s.month !== e.month ? " " + s.monthName : "") + "–" + np(e.day) + " " + e.monthName + ")" : "")];
    }
    if (period === "month") return b ? [b.year + "-" + b.month, b.monthName + " " + np(b.year)] : [d.slice(0, 7), d.slice(0, 7)];
    return b ? [String(b.year), "वि.सं. " + np(b.year)] : [d.slice(0, 4), d.slice(0, 4)];
  }
  const words = t => String(t || "").trim().split(/\s+/).filter(Boolean).length;
  function summary(list) {
    const moods = {}; let w = 0, ph = 0;
    list.forEach(e => { w += words(e.content); ph += (e.media || []).filter(m => (m.type || "").startsWith("image/")).length; if (e.mood) moods[e.mood] = (moods[e.mood] || 0) + 1; });
    const top = Object.entries(moods).sort((a, b) => b[1] - a[1])[0];
    return [np(list.length) + " पाना", np(w.toLocaleString("en-IN")) + " शब्द", ph ? np(ph) + " तस्बिर" : "", top ? "प्रायः मूड: " + top[0] : ""].filter(Boolean).join(" · ");
  }

  /* ---------- एक पटक मात्र: पृष्ठको ढाँचा मिलाउने ---------- */
  function shell() {
    const page = $("#page-poetry"), list = $("#diaryList"), ft = $("#ftFilters"), tb = $("#page-poetry .toolbar");
    if (!page || !list || !ft || !tb || page.dataset.srj) return !!page?.dataset.srj;
    if (!$("#f2View") || !$("#wtCats")) return false;                 // अरू मोड्युल तयार भएपछि मात्र
    page.dataset.srj = "1"; page.classList.add("srj");
    // लेख्ने बटन: गृहपृष्ठकै तल दायाँको गोलो बटन (app.js ले यो पृष्ठमा पनि देखाउँछ)
    // खोज + फिल्टर बटन; बाँकी फिल्टर प्यानलमा
    tb.insertAdjacentHTML("beforeend", `<button type="button" class="srj-fbtn" id="srjFilterBtn" aria-expanded="false" aria-controls="srjFilters"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>फिल्टर<b id="srjFilterN" hidden></b></button>`);
    const panel = document.createElement("div"); panel.id = "srjFilters"; panel.className = "srj-filters"; panel.hidden = true;
    const visRow = document.createElement("div"); visRow.className = "ft-row"; visRow.appendChild($("#diaryFilter"));
    panel.appendChild(visRow);
    ft.querySelectorAll(":scope > .ft-row, :scope > .f2-view").forEach(n => panel.appendChild(n));
    tb.after(panel);
    $("#srjFilterBtn").onclick = () => { panel.hidden = !panel.hidden; $("#srjFilterBtn").setAttribute("aria-expanded", String(!panel.hidden)); };
    panel.addEventListener("change", badge); panel.addEventListener("click", () => setTimeout(badge, 0));
    // वर्ग र ह्यासट्याग फिल्टर प्यानलमाथि; अवधि ट्याब र सारांश सूचीमाथि
    const cats = $("#wtCats");
    const per = document.createElement("div"); per.className = "srj-period"; per.setAttribute("role", "tablist"); per.setAttribute("aria-label", "अवधि");
    per.innerHTML = PERIODS.map(([k, l]) => `<button type="button" role="tab" data-srjp="${k}">${l}</button>`).join("");
    const sum = document.createElement("div"); sum.className = "srj-sum"; sum.id = "srjSum"; sum.setAttribute("aria-live", "polite");
    // माथि अड्किने पट्टी: खोज + फिल्टर, फिल्टर प्यानल, अवधि ट्याब
    const sticky = document.createElement("div"); sticky.className = "srj-sticky"; sticky.id = "srjSticky";
    // शीर्षक, खोज+फिल्टर, फिल्टर प्यानल, अवधि ट्याब, वर्ग र ह्यासट्याग सबै एउटै अड्किने भागमा (आधा अड्कँदा झट्का देखिन्थ्यो)
    const head = $(".page-heading", page);
    head.before(sticky); sticky.append(head, tb, panel, per, cats, ft); list.before(sum);
    const measure = () => { const top = parseFloat(getComputedStyle(sticky).top) || 0; page.style.setProperty("--srj-top", Math.round(top + sticky.offsetHeight) + "px"); };
    measure(); window.addEventListener("resize", measure); new ResizeObserver(measure).observe(sticky);
    per.addEventListener("click", e => { const b = e.target.closest("[data-srjp]"); if (!b) return; period = b.dataset.srjp; arrange(); });
    new MutationObserver(() => schedule()).observe(list, { childList: true, attributes: true, subtree: true, attributeFilter: ["hidden"] });
    return true;
  }
  function badge() {
    let n = 0;
    ["diaryFilter", "ftMood", "ftMedia", "ftFrom", "ftTo", "f2Weather"].forEach(id => { const el = $("#" + id); if (el && el.value && el.value !== "all") n++; });
    document.querySelectorAll("#f2View [data-v].on").forEach(() => n++);
    const b = $("#srjFilterN"); if (b) { b.hidden = !n; b.textContent = np(n); }
  }

  /* ---------- हरेक render पछि: मिति क्रममा समूह र सारांश ---------- */
  let busy = false, tmr = 0, lastSig = "";
  document.addEventListener("mero:enter", e => { if (e.detail === "poetry") { period = "day"; $("#wtCats [data-cat=all]:not(.on)")?.click(); if ($("#diaryFilter") && $("#diaryFilter").value !== "all") { $("#diaryFilter").value = "all"; $("#diaryFilter").dispatchEvent(new Event("change", { bubbles: true })); } $("#ftTags .on")?.click(); $("#ftReset")?.click(); if ($("#srjFilters")) $("#srjFilters").hidden = true; $("#srjFilterBtn")?.setAttribute("aria-expanded", "false"); setTimeout(badge, 0); arrange(); } });
  const schedule = () => { if (busy) return; clearTimeout(tmr); tmr = setTimeout(arrange, 30); };
  function arrange() {
    const list = $("#diaryList"); if (!list || !$("#page-poetry")?.dataset.srj) return;
    busy = true;
    try {
      document.querySelectorAll("[data-srjp]").forEach(b => { const on = b.dataset.srjp === period; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
      const all = st().entries || [], byId = new Map(all.map(e => [e.id, e]));
      const rows = [...list.querySelectorAll(":scope > [data-entry-open]")];
      const key = r => { const e = byId.get(r.dataset.entryOpen); return e ? dayOf(e) + "|" + String(e.created || 0).padStart(15, "0") : ""; };
      rows.sort((a, b) => key(b).localeCompare(key(a)));
      // केही नबदलिएको भए फेरि नबनाउने (अरू मोड्युलसँग अनन्त लुप नहोस्)
      const sig = period + "|" + ymd(Date.now()) + "|" + rows.map(r => r.dataset.entryOpen + (r.hidden ? "-" : "+")).join(",") + "|" + all.length;
      const inPlace = !rows.some((r, i) => list.querySelectorAll(":scope > [data-entry-open]")[i] !== r);
      const needHeads = rows.some(r => !r.hidden), haveHeads = !!list.querySelector(":scope > .srj-group");
      if (sig === lastSig && inPlace && haveHeads === needHeads) return;   // पाना फेरि बनेपछि शीर्षक हराए भने फेरि बनाउने
      lastSig = sig;
      list.querySelectorAll(".srj-group").forEach(h => h.remove());
      rows.forEach(r => list.appendChild(r));
      const groups = new Map();
      rows.forEach(r => { const e = byId.get(r.dataset.entryOpen); if (!e) return; const [k, label] = groupOf(dayOf(e)); if (!groups.has(k)) groups.set(k, { label, rows: [], vis: [] }); const g = groups.get(k); g.rows.push(r); if (!r.hidden) g.vis.push(e); });
      groups.forEach(g => {
        if (!g.vis.length) return;
        const h = document.createElement("div"); h.className = "srj-group";
        h.innerHTML = `<b>${esc(g.label)}</b><small>${esc(summary(g.vis))}</small>`; h.setAttribute("role", "heading"); h.setAttribute("aria-level", "3");
        list.insertBefore(h, g.rows.find(r => !r.hidden) || g.rows[0]);
      });
      // अहिलेको अवधिको सारांश (फिल्टर लागेका पाना मात्र)
      const visible = rows.filter(r => !r.hidden).map(r => byId.get(r.dataset.entryOpen)).filter(Boolean);
      const [curK, curLabel] = groupOf(ymd(Date.now())), cur = visible.filter(e => groupOf(dayOf(e))[0] === curK);
      const title = { day: "आज", week: curLabel, month: "यो महिना · " + curLabel, year: "यो वर्ष · " + curLabel }[period];
      // अहिलेको अवधिमा पाना भए त्यसको समूह शीर्षकले नै सारांश देखाउँछ; नभए मात्र यो कार्ड
      const s = $("#srjSum"); if (s) { s.hidden = cur.length > 0; s.innerHTML = `<b>${esc(title)}</b><span>यो अवधिमा अहिलेसम्म पाना छैन।</span>`; }
      badge();
    } finally { setTimeout(() => { busy = false; }, 0); }
  }

  function boot() {
    const tryIt = () => { if (!app()?.state || !shell()) return setTimeout(tryIt, 400); arrange(); };
    tryIt();
    window.addEventListener("mero:entry-saved", () => setTimeout(arrange, 100));
  }
  window.MeroSrijana = { arrange };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
