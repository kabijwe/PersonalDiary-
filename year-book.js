/* Mero Diary · वर्षको किताब: the pages of one year as a real book in one file: cloth cover, title page, contents,
   a page for every month, every diary page in its own letterpad look, page curl, search-free and offline.
   The file is made on this phone. Every page has its place in it. A locked page and a letter to the
   future stand there closed, without their title or words (an opened one goes in only when asked for). */
(function () {
  "use strict";
  const app = () => window.MeroApp, np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const MONTHS = ["वैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मङ्सिर", "पुस", "माघ", "फागुन", "चैत"];
  const ART = window.MeroBookArt, CLOTH = ART.CLOTH;
  const day = e => String(e.date || "").slice(0, 10);
  function bs(e) { if (!/^\d{4}-\d\d-\d\d$/.test(day(e)) || Number.isNaN(Date.parse(day(e)))) return null; const d = window.KabijwePanchang?.bsEstimate(Date.parse(day(e) + "T12:00:00+05:45"), 12); return d && d.monthName ? { y: d.year, m: MONTHS.indexOf(d.monthName) + 1 || d.month, d: d.day, name: d.monthName } : null; }
  const npDay = t => new Date(t + 20700000).toISOString().slice(0, 10), future = e => !!(e.openOn && e.openOn > npDay(Date.now())), opened = e => !!e.locked && !future(e) && !!window.MeroLock?.isOpen?.(e);
  const dated = e => bs(e) ? e : Object.assign({}, e, { date: npDay(+e.created || +e.updated || Date.now()) });   // a page without a proper date stands on the day it was written
  // what may be printed of a page
  function printable(e, unlock) {
    if (future(e) || (e.locked && !(unlock && opened(e)))) return { id: e.id, date: e.date, created: e.created, updated: e.updated, type: "diary", visibility: "private", media: [], context: {}, title: future(e) ? "भविष्यमा खुल्ने पत्र" : "ताल्चा लगाएको पाना", content: future(e) ? "यो पत्र तोकिएको दिनमा मात्र खुल्छ।" : "यो पाना ताल्चामा छ। डायरी एपमा पासवर्डले खुल्छ।" };
    if (e.locked) { const v = Object.assign({}, window.MeroLock.display(e)); delete v.locked; return v; }
    return e;
  }

  /* ── what the finished file runs (written out as text; it must not use anything from outside itself) ── */
  function viewer(B, curl) {
    const $ = s => document.querySelector(s), np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), stage = $("#stage"), shell = $("#desk"), KEY = "mero.book." + B.id;
    const fill = h => h.replace(/data-im="(\d+)"/g, (m, i) => `src="${B.im[i]}"`).replace(/<i data-sg><\/i>/g, B.sg);
    const el = h => { const d = document.createElement("div"); d.innerHTML = h; return d.firstElementChild; };
    let P = [], mo = {}, at = 0, busy = false, bound = 0;
    const html = i => {
      const p = P[i]; if (!p) return ""; if (p.h) return p.h;
      const a = el(fill(B.pages[p.e])), b = a.querySelector(".lpg-bd"), n = a.querySelector(".lpg-info span:last-child"); if (n) { const x = B.info[p.e]; n.textContent = x.name.split(" ")[0] + " " + np(x.d) + (p.of > 1 ? " · " + np(p.i + 1) + "/" + np(p.of) : ""); if (mo[x.m]) n.dataset.go = mo[x.m]; }
      if (p.cut) { const w = document.createElement("div"); while (b.firstChild) w.appendChild(b.firstChild); w.style.marginTop = -p.y * 100 + "cqw"; b.appendChild(w); b.style.cssText = `flex:none;height:${p.t * 100}cqw;padding-top:0;padding-bottom:0;margin-top:${p.g * 100}cqw;margin-bottom:auto`; }
      return a.outerHTML;
    };
    // long writing is cut between two lines into as many pages as it needs, never through a line or a photo
    async function split(print) {
      const probe = document.createElement("div"); probe.className = "lpg-stage lpg-read probe"; const z = size(); probe.style.cssText = print ? "width:148mm;--bh:209mm" : `width:${z}px;--bh:${z * 1.414}px`; stage.after(probe); const W = probe.getBoundingClientRect().width, out = [];   // measured at the very width it is read at: lines must break at the same words
      for (let e = 0; e < B.pages.length; e++) {
        probe.innerHTML = fill(B.pages[e]); await Promise.all([...probe.querySelectorAll("img")].map(i => i.decode().catch(() => {})));
        const b = probe.querySelector(".lpg-bd"), cs = getComputedStyle(b), pad = parseFloat(cs.paddingTop), V = b.clientHeight - pad - 2;
        // no photo is taller than one page, so none ever has to be cut
        const ph = `--ph:${((V - 8) / W * 100).toFixed(2)}cqw;`; probe.firstElementChild.style.cssText += ph; if (!B.pages[e].includes("--ph:")) B.pages[e] = B.pages[e].replace('style="', 'style="' + ph);
        // side-by-side columns cannot be read across a page turn: writing that needs more pages runs in one column
        if (b.scrollHeight > b.clientHeight + 1 && probe.firstElementChild.dataset.cols !== "1") { probe.firstElementChild.dataset.cols = "1"; B.pages[e] = B.pages[e].replace(/data-cols="\d"/, 'data-cols="1"'); }
        const T = b.scrollHeight - pad - parseFloat(cs.paddingBottom);
        if (b.scrollHeight <= b.clientHeight + 1) { out.push([{ e }]); continue; }
        const top = b.getBoundingClientRect().top + pad, solid = [], walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), rg = document.createRange();
        while (walk.nextNode()) { rg.selectNodeContents(walk.currentNode); for (const q of rg.getClientRects()) solid.push([q.top - top + q.height * .1, q.bottom - top - q.height * .1]); }
        b.querySelectorAll("img,svg").forEach(x => { const q = x.getBoundingClientRect(); solid.push([q.top - top, q.bottom - top, 1]); });
        const part = []; let y = 0;
        while (T - y > 4 && part.length < 400) {
          // what is wholly inside this page, and above any photo that has to wait for the next one; line boxes may overlap a little
          const c = y + V, wait = Math.min(Infinity, ...solid.filter(s => s[2] && s[1] > c + 1).map(s => s[0])), fit = solid.filter(s => s[1] > y && s[1] <= c + .2 && s[1] <= wait + 8).map(s => s[1]);
          const end = fit.length ? Math.max(...fit) : c, next = Math.min(...solid.filter(s => s[1] > end + .5).map(s => s[0])), done = !Number.isFinite(next);
          part.push({ e, cut: 1, y: Math.max(0, y) / W, t: (Math.min(c, done ? T + 2 : end + 3) - y) / W, g: (pad + parseFloat(cs.marginTop)) / W });
          if (done) break; y = Math.max(y + 10, next - 2);   // the next page starts right at what did not fit
        }
        out.push(part); if (e % 12 === 0) { const w = $("#wait b"); if (w) w.textContent = np(Math.round(e / B.pages.length * 100)) + "%"; await new Promise(r => setTimeout(r)); }
      }
      probe.remove(); return out;
    }
    const page = (cls, body, st = "") => `<article class="lpg yb ${cls}" style="--paper:${B.paper};--pi:${B.ink};${st}">${body}</article>`;
    async function bind(print) {
      const parts = await split(print), years = [...new Set(B.info.map(x => Math.floor((x.m - 1) / 12)))], first = 2 + years.length, no = {}, count = {}, body = []; let m = -1; mo = {};
      parts.forEach((pp, e) => { const x = B.info[e]; count[x.m] = (count[x.m] || 0) + 1; if (x.m !== m) { m = x.m; mo[m] = first + body.length; body.push({ month: m }); } no[e] = first + body.length; pp.forEach((p, i) => body.push({ ...p, i, of: pp.length })); });
      body.forEach(p => { if (p.month) p.h = page("yb-month", B.months[p.month].replace(/data-e="(\d+)"/g, (s, e) => `data-go="${no[e]}"`), ""); });
      // the whole year on one page: twelve boxes, each opens its month
      const toc = years.map(y => ({ h: page("yb-toc", `<h2>विषय सूची</h2><p>वि.सं. ${np(y)} · ${np(B.info.filter(x => Math.floor((x.m - 1) / 12) === y).length)} पाना</p><div>${B.names.map((n, i) => { const k = y * 12 + i + 1; return count[k] ? `<a class="m" data-go="${mo[k]}"><b>${n}</b><span>${np(count[k])} पाना</span><u>पृष्ठ ${np(mo[k])}</u></a>` : `<a class="no"><b>${n}</b><span>खाली</span></a>`; }).join("")}</div><footer>महिना थिच्नुहोस्</footer>`) }));
      P = [{ h: B.cover }, { h: page("yb-title", B.title) }, ...toc, ...body, { h: page("yb-end", B.end) }, { h: B.back }];
    }
    const where = i => { const p = P[i] || {}, x = B.info[p.e] || (p.month && B.info.find(q => q.m === p.month)); return x ? x.name + (p.month ? "" : " " + np(x.d)) : np(i) + " / " + np(P.length - 2); };   // "पुस ९" says more than page 192
    function show(i) {
      at = Math.max(0, Math.min(P.length - 1, i)); stage.querySelectorAll(":scope>.lpg").forEach(x => x.remove()); const a = el(html(at)); a.id = "live"; stage.prepend(a);
      const k = P.length < 2 ? 0 : at / (P.length - 1), inside = at > 0 && at < P.length - 1; stage.style.setProperty("--l", inside ? 1 + k * 5 : 0); stage.style.setProperty("--r", inside ? 6 - k * 5 : at ? 0 : 3); stage.classList.toggle("shut", !inside);
      $("#num").textContent = at === 0 ? "आवरण" : at === P.length - 1 ? "पछिल्लो आवरण" : where(at); $("#slide").value = at; $("#prev").disabled = !at; $("#next").disabled = at === P.length - 1;
      document.body.dataset.at = at; try { localStorage.setItem(KEY, at); } catch {}
    }
    const lift = (n, low) => curl({ stage, shell, live: $("#live"), other: html(at + n), forward: n > 0, low });
    async function turn(n) { const to = at + n; if (busy || !P[to]) return; busy = true; try { const c = lift(n, true); if (c) await c.settle(n > 0, 800); show(to); } finally { busy = false; } }
    async function go(to) { if (busy || to === at || !P[to]) return; const n = to > at ? 1 : -1; busy = true; try { const c = curl({ stage, shell, live: $("#live"), other: html(to), forward: n > 0, low: true }); if (c) await c.settle(n > 0, 650); show(to); } finally { busy = false; } }
    function size() { const z = Math.min((innerWidth - 36) / 1, (innerHeight - $("#bar").offsetHeight - 40) / 1.414, 620); stage.style.width = z + "px"; stage.style.setProperty("--bh", z * 1.414 + "px"); return z; }
    async function start() {
      // a slow phone starts this script before the frame has any layout: every width is 0 then, and pages cut by it are nonsense
      for (let i = 0; i < 300 && !stage.getBoundingClientRect().width; i++) { size(); await new Promise(r => setTimeout(r, 20)); }
      size(); await document.fonts.ready; try { await Promise.all([...document.fonts].map(f => f.load().catch(() => {}))); } catch {}
      stage.style.visibility = "hidden"; bound = stage.clientWidth; await bind(); $("#slide").max = P.length - 1; let was = 0; try { was = +localStorage.getItem(KEY) || 0; } catch {}
      show(0); stage.style.visibility = ""; $("#wait").remove(); document.body.classList.add("ready"); setTimeout(() => rebind()); window.BOOK = { count: () => P.length, at: () => at, go, turn, show };
      if (was > 1 && was < P.length - 1) { const b = $("#cont"); b.hidden = false; b.textContent = "पहिले पढेको ठाउँ (" + where(was) + ") खोल्नुहोस्"; b.onclick = () => { b.hidden = true; go(was); }; setTimeout(() => { b.hidden = true; }, 9000); }
    }
    // another width (phone turned, window changed): the pages are cut anew and the same writing stays open
    let later = 0; const rebind = async () => { if (!window.BOOK) return; if (busy) { later = setTimeout(rebind, 300); return; } if (Math.abs(stage.clientWidth - bound) < 1) return; busy = true; try { const p = P[at], k = at / Math.max(1, P.length - 1); bound = stage.clientWidth; await bind(); const n = p && p.e != null ? P.findLastIndex(q => q.e === p.e && (q.y || 0) <= (p.y || 0) + .01) : -1; $("#slide").max = P.length - 1; show(n >= 0 ? n : at < 3 ? at : Math.round(k * (P.length - 1))); } finally { busy = false; } };
    addEventListener("resize", () => { size(); clearTimeout(later); later = setTimeout(rebind, 250); }); $("#prev").onclick = () => turn(-1); $("#next").onclick = () => turn(1); $("#toc").onclick = () => go(2);
    $("#slide").oninput = e => { const v = +e.target.value; $("#num").textContent = v ? where(v) : "आवरण"; }; $("#slide").onchange = e => go(+e.target.value);
    addEventListener("keydown", e => { const n = { ArrowRight: 1, PageDown: 1, " ": 1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (n && e.target.tagName !== "INPUT") { e.preventDefault(); turn(n); } else if (e.key === "Home") go(0); else if (e.key === "End") go(P.length - 1); });
    const full = $("#full"); if (!document.documentElement.requestFullscreen) full.hidden = true; full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
    // paper: every page after the other, A5
    const lay = () => { if (!$("#all")) { const a = document.createElement("div"); a.id = "all"; a.innerHTML = P.map((p, i) => `<div class="lpg-stage lpg-read">${html(i)}</div>`).join(""); document.body.appendChild(a); } };
    addEventListener("beforeprint", lay); addEventListener("afterprint", () => $("#all")?.remove());
    // paper has its own width, so the lines are cut for it anew
    $("#print").onclick = async () => { if (busy) return; busy = true; const kept = P; try { await bind(true); $("#all")?.remove(); lay(); } finally { P = kept; busy = false; } await Promise.all([...document.querySelectorAll("#all img")].map(i => i.decode().catch(() => {}))); print(); };
    // drag like paper; a tap on the right or left edge turns too
    let st = null, moved = 0;
    stage.addEventListener("pointerdown", e => { if (busy || (e.pointerType === "mouse" && e.button)) return; st = { x: e.clientX, y: e.clientY, t: Date.now(), dx: 0, w: stage.clientWidth, low: e.clientY - stage.getBoundingClientRect().top > stage.clientHeight * .35 }; moved = 0; });
    addEventListener("pointermove", e => {
      if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.c) { if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) { st = null; return; } if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.7) return; st.d = dx < 0 ? 1 : -1; if (!P[at + st.d]) { st = null; return; } st.c = lift(st.d, st.low); if (!st.c) { const d = st.d; st = null; moved = Date.now(); turn(d); return; } busy = true; }
      moved = Date.now(); st.dx = dx; st.c.drag(dx, dy);
    });
    const end = async e => { const s = st; st = null; if (!s) return; if (!s.c) return; const far = s.dx * s.d < 0 && (Math.abs(s.dx) > s.w / 3 || (Math.abs(s.dx) > s.w * .15 && Math.abs(s.dx) / (Date.now() - s.t + 1) > .45)); try { await s.c.settle(s.d > 0 ? far : !far, 460); if (far) show(at + s.d); } finally { busy = false; } };
    addEventListener("pointerup", end); addEventListener("pointercancel", end);
    stage.addEventListener("click", e => { if (Date.now() - moved < 350) return; const a = e.target.closest("[data-go]"); if (a) return go(+a.dataset.go); const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (x > .72) turn(1); else if (x < .28) turn(-1); });
    start();
  }

  const CSS = `*{box-sizing:border-box}html,body{margin:0;height:100%}body{font-family:Mukta,sans-serif;background:radial-gradient(120% 90% at 50% 30%,#3a322a,#17130f 75%);color:#efe6d6;overflow:hidden;-webkit-text-size-adjust:100%}
#desk{position:fixed;inset:0 0 var(--barh,76px);display:grid;place-items:center}
.lpg-stage{max-width:none;margin:0;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none}.lpg-stage .lpg{--u:calc(100cqw/360);width:100%;box-shadow:none;cursor:default}.probe{position:fixed;left:0;top:0;visibility:hidden}.lpg-stage .lpg{text-rendering:geometricPrecision}
#stage::before,#stage::after{content:"";position:absolute;z-index:-1;top:4px;bottom:-4px;border-radius:3px;background:repeating-linear-gradient(90deg,#efe7d6 0 1.2px,#b9ad97 1.2px 2px)}
#stage::before{left:calc(var(--l)*-1.6px);width:12px;transition:left .3s}#stage::after{right:calc(var(--r)*-1.6px);width:12px;transition:right .3s}#stage{isolation:isolate;filter:drop-shadow(0 18px 26px #000a)}#stage.shut::before{display:none}
.lpg-read .lpg-bd{overflow:hidden;-webkit-mask:none;mask:none}.lpg .book-photos.n1 img,.lpg-bd>img,.lpg-text img{max-height:var(--ph,92cqw)!important;object-fit:contain!important}.lpg .book-photos img{cursor:default}
#bar{position:fixed;left:0;right:0;bottom:0;min-height:76px;padding:6px max(12px,env(safe-area-inset-left)) calc(8px + env(safe-area-inset-bottom));display:grid;grid-template-columns:auto 1fr auto;gap:0 10px;align-items:center;max-width:720px;margin:auto;opacity:0;transition:opacity .3s}.ready #bar{opacity:1}
#bar button{min-width:48px;height:48px;border:0;border-radius:14px;background:#ffffff14;color:inherit;font:600 15px Mukta,sans-serif;padding:0 14px;cursor:pointer}#bar button:disabled{opacity:.3}#bar button:focus-visible,#slide:focus-visible{outline:2px solid #e9cf9a;outline-offset:2px}
.mid{display:grid;gap:0;text-align:center;font-size:14px}.mid input{width:100%;height:28px;margin:0;accent-color:#e9cf9a}.mid div{display:flex;justify-content:center;align-items:center;gap:4px}#bar .mid button{height:36px;background:none;min-width:44px;font-weight:500;font-size:14px;padding:0 10px;opacity:.85}
#wait{position:fixed;inset:0;display:grid;place-content:center;text-align:center;font-size:18px;z-index:9}#cont{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--barh,76px) + 14px);z-index:8;border:0;border-radius:999px;background:#e9cf9a;color:#2a2016;font:600 15px Mukta,sans-serif;padding:11px 20px;white-space:nowrap}#cont[hidden]{display:none}
.yb{padding:calc(44*var(--u)) calc(38*var(--u)) calc(30*var(--u))!important;color:var(--pi);font-family:var(--bf),Mukta,sans-serif}.yb h1,.yb h2,.yb p{margin:0}
.yb-cover,.yb-back{padding:0!important;color:var(--foil);background-color:var(--paper);border-radius:3px 9px 9px 3px!important;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='6' height='6'%3E%3Cpath d='M0 1h3M3 4h3' stroke='%23fff' stroke-opacity='.09'/%3E%3Cpath d='M1 3v3M4 0v3' stroke='%23000' stroke-opacity='.16'/%3E%3C/svg%3E"),linear-gradient(90deg,#0005 0,#0001 4%,#fff2 5.4%,#0003 7%,#0000 12%,#0000 80%,#0003)!important}
.yb-cover::after,.yb-back::after{display:none!important}.yb-orn{width:calc(170*var(--u));height:auto;fill:none;stroke:currentColor;stroke-width:1.1;stroke-linejoin:round;overflow:visible}.yb-orn .s{fill:currentColor;stroke:none}
.yb-back .yb-orn{position:absolute;left:0;right:0;top:0;bottom:0;margin:auto;opacity:.9}
.yb-title{align-items:center;text-align:center}.yb-title .yb-orn{margin-top:calc(34*var(--u));color:var(--red)}.yb-end .yb-orn{color:var(--red);margin-bottom:calc(20*var(--u))}.yb-title h1{font-size:calc(34*var(--u));font-weight:400;margin-top:calc(24*var(--u));line-height:1.4;overflow-wrap:anywhere}.yb-title .y{font-size:calc(20*var(--u));opacity:.75}.yb-title .k{display:grid;grid-template-columns:1fr 1fr;gap:calc(20*var(--u)) calc(34*var(--u));margin:calc(54*var(--u)) 0 auto;font:calc(14*var(--u))/1.4 Mukta,sans-serif}.yb-title .k b{display:block;font:calc(28*var(--u))/1.2 var(--bf),Mukta,sans-serif;font-weight:400;color:var(--red)}.yb-title .o{font:calc(13*var(--u))/1.6 Mukta,sans-serif;opacity:.7}
.yb-toc h2{font-size:calc(30*var(--u));font-weight:400;text-align:center}.yb-toc>p{text-align:center;font:calc(14*var(--u))/1.6 Mukta,sans-serif;opacity:.7;margin-bottom:calc(16*var(--u))}.yb-toc>div{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(4,1fr);gap:calc(10*var(--u))}.yb-toc a{display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px solid color-mix(in srgb,var(--pi) 26%,transparent);border-radius:calc(12*var(--u));font:calc(13.5*var(--u))/1.5 Mukta,sans-serif;text-align:center}
.yb-toc a.m{cursor:pointer}.yb-toc b{font:400 calc(21*var(--u))/1.4 var(--yb,inherit)}.yb-toc .m b{color:var(--red)}.yb-toc u{text-decoration:none;font-size:calc(11.5*var(--u));opacity:.6}.yb-toc .no{opacity:.38;border-style:dashed}.yb-toc footer{text-align:center;font:calc(12.5*var(--u)) Mukta,sans-serif;opacity:.6;margin-top:calc(10*var(--u))}@media print{.yb-toc footer{visibility:hidden}}
.yb-month{align-items:center;text-align:center;justify-content:center}.yb-month h2{font-size:calc(35*var(--u));font-weight:400;line-height:1.35}.yb-month p{font:calc(15*var(--u))/1.6 Mukta,sans-serif;opacity:.75}.yb-month svg{width:calc(84*var(--u));fill:none;stroke:currentColor;stroke-width:.9;overflow:visible;margin-bottom:calc(8*var(--u))}.yb-month svg .s{fill:var(--red);stroke:none}.yb-month .g{display:grid;grid-template-columns:repeat(7,calc(34*var(--u)));gap:calc(4*var(--u)) calc(7*var(--u));margin-top:calc(12*var(--u));font:calc(13*var(--u))/calc(28*var(--u)) Mukta,sans-serif}.yb-month .g>*{width:calc(28*var(--u));justify-self:center;height:calc(28*var(--u));border-radius:50%;font-style:normal}.yb-month .g small{font-size:calc(11*var(--u));opacity:.6;height:calc(20*var(--u));line-height:calc(20*var(--u))}.yb-month .g i{opacity:.55}.yb-month .g .on{background:var(--red);color:#fff;cursor:pointer}
.yb-month .r{align-self:stretch;margin-top:calc(14*var(--u));text-align:left;font:calc(14.5*var(--u))/1.5 Mukta,sans-serif}.yb-month .r b{display:block;font-weight:600;margin-bottom:calc(4*var(--u))}.yb-month .r a{display:flex;gap:calc(10*var(--u));padding:calc(3.5*var(--u)) 0;border-top:1px solid color-mix(in srgb,var(--pi) 16%,transparent);cursor:pointer}.yb-month .r span{min-width:calc(22*var(--u));color:var(--red)}.yb-month .r em{font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.yb-end{align-items:center;justify-content:center;text-align:center}.yb-end h2{font-size:calc(36*var(--u));font-weight:400}.yb-end p{font-size:calc(17*var(--u));line-height:1.8;margin-top:calc(14*var(--u));opacity:.85}
#all{display:none}@media print{@page{size:A5;margin:0}#all .lpg-grain::before,#all .lpg::after{display:none}#all .lpg-lokta{background-image:none!important}#all .yb-cover,#all .yb-back{background-image:none!important}html,body{height:auto;overflow:visible;background:#fff}body>*{display:none!important}#all{display:block!important}#all .lpg-stage{width:148mm;height:209mm!important;--bh:209mm;break-after:page;overflow:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact}#all .lpg-stage .lpg{height:209mm!important;border-radius:0!important}}`;

  function look() { const st = app().state.settings, lp = st.letterpad || {}; return { dark: document.body.classList.contains("dark"), auto: lp.k === "auto" }; }
  // entries → the whole book as one HTML text
  async function make({ list, title, year, name, cloth, design, font, photos, tell }) {
    const K = ART.ALL[design] ? design : "himal", ORN = ART.small(K);
    const S = window.MeroShare, st = app().state.settings, lp = Object.assign({}, st.letterpad || {}), L = look();
    if (L.auto) lp.k = "rekha";   // a book is printed on light paper unless a design was chosen
    const settings = Object.assign({}, st, { letterpad: lp }), im = [], kg = {}, seen = new Map(), pages = [], info = [], faces = new Set(["Mukta"]); let sg = "", paper = "#fbfbf9", ink = "#1d1d1d", face = "Kalam", shots = 0, words = 0; const places = new Set(), many = photos && list.reduce((n, e) => n + (e.media || []).length, 0) > 60;   // a phone must be able to hold them all
    for (let i = 0; i < list.length; i++) {
      const e = list[i], d = bs(e), src = photos ? e : Object.assign({}, e, { media: [] });
      const box = document.createElement("div"); box.innerHTML = app().letterPage(src, { number: 1, total: 1, settings, entry: Object.assign({}, e) }); const p = box.firstElementChild;
      p.dataset.shape = "a5"; p.style.removeProperty("--zm"); p.querySelectorAll(".book-photos [hidden]").forEach(x => x.removeAttribute("hidden")); p.querySelectorAll(".book-photos-more,.day-dot").forEach(x => x.remove());
      const pic = p.querySelector(".lpg-pic"), pn = pic?.style.borderImageSource.match(/(\w+)\.webp/)?.[1]; const want = p.querySelectorAll(".book-photos img").length; await S.bake(p, many ? 720 : 1080, many ? .8 : .9); if (pn && pic.parentNode) { kg[pn] ||= pic.style.borderImageSource; pic.style.borderImageSource = `var(--kg-${pn})`; } const gone = want - p.querySelectorAll(".book-photos img").length;
      if (gone > 0) { const m = p.querySelector(".book-media"), t = document.createElement("p"); t.className = "book-captions"; t.textContent = "▢ " + np(gone) + " फोटो यो फोनमा भेटिएन"; m?.append(t); }
      p.querySelectorAll(".book-photos").forEach(g => { if (!g.querySelector("img")) g.remove(); });
      p.querySelectorAll("img").forEach(x => { if (!x.closest(".lpg-bg") && !x.classList.contains("lpg-bg") && !x.closest(".lpg-seal")) shots++; if (!seen.has(x.src)) { seen.set(x.src, im.length); im.push(x.src); } x.setAttribute("data-im", seen.get(x.src)); x.removeAttribute("src"); x.removeAttribute("data-media-id"); x.removeAttribute("loading"); });
      const sign = p.querySelector("svg.lpg-sg"); if (sign) { sg = sign.outerHTML; const t = document.createElement("i"); t.setAttribute("data-sg", ""); sign.replaceWith(t); }
      S.faces(p).forEach(f => faces.add(f)); if (!i) { paper = p.style.getPropertyValue("--paper"); ink = p.style.getPropertyValue("--pi"); face = p.style.getPropertyValue("--hf").replace(/["']/g, "") || face; }
      pages.push(p.outerHTML); info.push({ m: d.y * 12 + d.m, name: d.name + (year ? "" : " " + np(d.y)), d: d.d, t: esc(e.title || "आजको डायरी") });
      words += (String(e.content || "").match(/\S+/g) || []).length; if (e.context?.place) places.add(e.context.place);
      if (i % 5 === 0) { tell?.(i / list.length); await new Promise(r => setTimeout(r)); }
    }
    const months = {}, WD = ["आ", "सो", "मं", "बु", "बि", "शु", "श"]; for (const m of new Set(info.map(x => x.m))) {
      const of = info.map((x, e) => ({ ...x, e })).filter(x => x.m === m), on = new Map(), y = Math.floor((m - 1) / 12), mm = (m - 1) % 12 + 1, M = window.MeroPatro; of.forEach(x => on.has(x.d) || on.set(x.d, x.e));
      let last = 30, off = 0; try { last = M?.monthDays?.(y, mm) || Math.max(30, ...on.keys()); const a = M?.bsToAdAny?.(y, mm, 1); if (a) off = new Date(a.ms).getUTCDay(); } catch {}
      // a few pages to remember: with a photo first, then the longest, in the order of the days
      const best = of.map(x => ({ x, w: (list[x.e].media?.length ? 5000 : 0) + Math.min(4000, String(list[x.e].content || "").length) })).sort((a, b) => b.w - a.w).slice(0, off + last > 35 ? 3 : 4).map(q => q.x).sort((a, b) => a.e - b.e);
      months[m] = `${ORN}<h2>${esc(of[0].name)}</h2><p>${np(of.length)} पाना</p><div class="g">${WD.map(w => `<small>${w}</small>`).join("")}${"<i></i>".repeat(off)}${Array.from({ length: last }, (_, i) => on.has(i + 1) ? `<a class="on" data-e="${on.get(i + 1)}">${np(i + 1)}</a>` : `<i>${np(i + 1)}</i>`).join("")}</div><div class="r"><b>यो महिनाका सम्झना</b>${best.map(x => `<a data-e="${x.e}"><span>${np(x.d)}</span><em>${x.t}</em></a>`).join("")}</div>`;
    }
    if (font) { face = font; faces.add(font); } else if (design) faces.add(face);
    const T = esc(title), Y = year ? np(year) : np(Math.floor((info[0].m - 1) / 12)) + "–" + np(Math.floor((info[info.length - 1].m - 1) / 12)), N = esc(name), [cl, foil] = CLOTH[cloth] || CLOTH[0], size = [...title].length > 18 ? 30 : 40;
    const cs = `--paper:${cl};--pi:${foil};--foil:${foil};--ts:${size};--rs:${Y.length > 5 ? 19 : 34}`, red = document.documentElement.style.getPropertyValue("--theme-accent") || "#b3202a";
    const B = { id: Date.now().toString(36), paper, ink, pages, info, im, sg, months, names: MONTHS,
      cover: `<article class="lpg yb-cover" style="${cs}">${ART.cover(K, T, Y, N)}</article>`,
      back: `<article class="lpg yb-back" style="${cs}">${ORN.replace("<svg", '<svg class="yb-orn"')}</article>`,
      title: `${ORN.replace("<svg", '<svg class="yb-orn"')}<h1>${T}</h1><p class="y">वि.सं. ${Y}</p><div class="k"><div><b>${np(list.length)}</b>पाना</div><div><b>${np(words)}</b>शब्द</div><div><b>${np(places.size)}</b>ठाउँ</div><div><b>${np(shots)}</b>तस्बिर</div></div><p class="o">यो किताब ${N}को हो।<br>भेट्नुभयो भने कृपया फिर्ता गरिदिनुहोस्।</p>`,
      end: `${ORN.replace("<svg", '<svg class="yb-orn"')}<h2>समाप्त</h2><p>${np(list.length)} दिनका कुरा,<br>${np(words)} शब्दमा।</p><p>— ${N}</p>` };
    const fonts = (await Promise.all([...faces].map(S.font))).join(""), js = `const still=matchMedia("(prefers-reduced-motion:reduce)"),fit=()=>true;(${viewer.toString()})(${JSON.stringify(B).replace(/</g, "\\u003c")},${window.MeroLetter.curl.toString()});`;
    return `<!DOCTYPE html><html lang="ne"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#17130f"><title>${T} · ${Y}</title><style>${fonts}${S.pageCss()}${CSS}${ART.CSS}:root{--bf:"${esc(face)}";--red:${esc(red)}${Object.entries(kg).map(([k, v]) => `;--kg-${k}:${v}`).join("")}}</style></head><body><div id="desk"><div class="lpg-stage lpg-read" id="stage" aria-live="polite"></div></div>
<button id="cont" type="button" hidden></button><div id="bar"><button id="prev" type="button" aria-label="अघिल्लो पाना">‹</button><div class="mid"><input id="slide" type="range" min="0" value="0" aria-label="पाना छान्नुहोस्"><div><button id="toc" type="button">सूची</button><span id="num"></span><button id="print" type="button">छाप्नुहोस्</button><button id="full" type="button" aria-label="पूरा पर्दा">⛶</button></div></div><button id="next" type="button" aria-label="अर्को पाना">›</button></div><div id="wait"><span>किताब बाँधिँदै छ<br><b></b></span></div><script>${js}<\/script></body></html>`;
  }

  /* ── choosing, reading, keeping ── */
  let box, run = 0;
  // trip = { list, title }: the same book, made of the pages of one trip
  function open(trip) {
    trip = trip?.list ? trip : null; const old = trip ? [] : (app().state.memories || []).map(m => ({ id: "m" + m.id, old: 1, title: m.title || "पुरानो सम्झना", content: m.text || "", date: m.date, type: "diary", visibility: "private", created: Date.parse(m.date) || 0, media: m.image ? [{ type: "image/jpeg", name: "", data: m.image }] : [], context: {} }));
    const can = (trip?.list || app().state.entries || []).concat(old).map(dated).sort((a, b) => day(a).localeCompare(day(b)) || a.created - b.created);
    if (!can.length) return app().toast("किताब बनाउन पाना छैन।");
    if (!box) { box = document.createElement("dialog"); box.id = "yearBook"; box.className = "ps yb-ask"; document.body.appendChild(box); box.addEventListener("click", e => { if (e.target === box) box.close(); }); box.addEventListener("close", () => { run++; box.innerHTML = ""; }); }
    const years = [...new Set(can.map(e => bs(e).y))].sort((a, b) => b - a), kept = app().state.settings.yearBook || {}, pick = { year: years.length > 1 ? 0 : years[0], design: ART.ALL[kept.design] ? kept.design : "himal", font: kept.font || "", cloth: CLOTH[kept.cloth] ? kept.cloth : 0, photos: true, unlock: false, old: true };
    const nick = window.MeroLetter.nickname(app().state.settings);
    box.innerHTML = `<div class="ps-in"><div class="ps-head"><b>${trip ? "यात्राको किताब" : "वर्षको किताब"}</b><button type="button" class="icon-btn" data-x aria-label="बन्द गर्नुहोस्">×</button></div><div class="yb-body">
      <div class="yb-pick"><div class="yb-mini yb-cov" data-no-i18n></div><div class="yb-set"><div class="lpg-seg" data-years>${years.length > 1 ? '<button type="button" data-y="0">सबै वर्ष</button>' : ""}${years.map(y => `<button type="button" data-y="${y}">${np(y)}</button>`).join("")}</div>
      <div class="yb-cl" role="group" aria-label="आवरणको रङ">${CLOTH.map((c, i) => `<button type="button" data-c="${i}" aria-label="रङ ${np(i + 1)}" style="background:${c[0]};color:${c[1]}">✦</button>`).join("")}</div></div></div>
      <div class="yb-ds" role="group" aria-label="आवरणको डिजाइन" data-no-i18n>${Object.entries(ART.ALL).map(([k, d]) => `<button type="button" data-d="${k}"><i>${ART.MORE?.includes(k) ? `<img src="${ART.thumb(k)}" alt="" loading="lazy">` : ART.svg(k, np(years[0]))}</i><span>${d[0][localStorage.getItem("mero.lang") === "en" ? 1 : 0]}</span></button>`).join("")}</div>
      <div class="yb-fo" role="group" aria-label="नामको अक्षर" data-no-i18n>${ART.FONT.map(x => `<button type="button" data-f="${x[0]}"${x[0] ? ` style="font-family:'${x[0]}',Mukta"` : ""}>${x[localStorage.getItem("mero.lang") === "en" ? 2 : 1]}</button>`).join("")}</div>
      <label class="yb-in">किताबको नाम<input name="t" maxlength="40" value="${esc(trip?.title || "मेरो डायरी")}"></label><label class="yb-in">लेखक<input name="n" maxlength="40" value="${esc(nick)}"></label>
      <label class="yb-ck"><input type="checkbox" name="p" checked> फोटो पनि राख्ने</label>${can.some(opened) ? '<label class="yb-ck"><input type="checkbox" name="u"> खोलिसकेका ताल्चाका पाना पनि पढ्न मिल्ने</label>' : ""}${old.length ? `<label class="yb-ck"><input type="checkbox" name="m" checked> पुराना सम्झना पनि राख्ने (${np(old.length)})</label>` : ""}<p class="ps-msg" data-count></p><details class="yb-list"><summary>कुन कुन पाना जान्छन्, हेर्नुहोस्</summary><ol data-no-i18n></ol></details></div>
      <p class="ps-msg" role="status"></p><div class="ps-btns"><button type="button" class="btn primary" data-read>किताब खोल्नुहोस्</button><button type="button" class="btn secondary" data-save>फाइल राख्नुहोस्</button></div></div>`;
    const q = s => box.querySelector(s), chosen = () => can.filter(e => (!pick.year || bs(e).y === pick.year) && (pick.old || !e.old)); let made = null, key = "";
    const paint = () => {
      const m = q(".yb-mini"), n = chosen().filter(e => (future(e) || (e.locked && !(pick.unlock && opened(e))))).length; const Y = pick.year ? np(pick.year) : np(years[years.length - 1]) + "–" + np(years[0]), nm = q("[name=t]").value || "मेरो डायरी", own = (window.MeroLetter.face?.(app().state.settings) || "Kalam"); box.style.setProperty("--paper1", CLOTH[pick.cloth][0]); box.style.setProperty("--foil1", CLOTH[pick.cloth][1]); m.style.cssText = `--paper:${CLOTH[pick.cloth][0]};--bf:"${pick.font || own}";--ts:${[...nm].length > 18 ? 30 : 40};--rs:${Y.length > 5 ? 19 : 34};background:${CLOTH[pick.cloth][0]};color:${CLOTH[pick.cloth][1]}`; m.innerHTML = ART.cover(pick.design, esc(nm), Y, esc(q("[name=n]").value));
      box.querySelectorAll("[data-d]").forEach(b => b.setAttribute("aria-pressed", b.dataset.d === pick.design)); box.querySelectorAll("[data-f]").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === pick.font));
      box.querySelectorAll("[data-y]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.y === pick.year)); box.querySelectorAll("[data-c]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.c === pick.cloth));
      q("[data-count]").textContent = np(chosen().length) + " पाना किताबमा जान्छन्।" + (n ? " ताल्चा लगाएका वा भविष्यका " + np(n) + " पाना बन्दै देखिन्छन्।" : "");
      if (q(".yb-list").open) q(".yb-list").dispatchEvent(new Event("toggle"));
    };
    const listed = () => { if (q(".yb-list").open) q(".yb-list ol").innerHTML = chosen().map(e => { const d = bs(e), v = printable(e, pick.unlock); return `<li><span>${np(d.d)} ${d.name} ${np(d.y)}</span> ${esc(v.title || "आजको डायरी")}</li>`; }).join(""); }; q(".yb-list").addEventListener("toggle", listed);
    async function build() {
      const k = JSON.stringify([pick, q("[name=t]").value, q("[name=n]").value]); if (made && key === k) return made; const mine = ++run, say = q('[role="status"]'); box.querySelectorAll(".ps-btns button").forEach(b => { b.disabled = true; });
      try { const h = await make({ list: chosen().map(e => printable(e, pick.unlock)), title: q("[name=t]").value.trim() || "मेरो डायरी", name: q("[name=n]").value.trim() || nick, year: pick.year, cloth: pick.cloth, design: pick.design, font: pick.font, photos: pick.photos, tell: x => { if (mine === run) say.textContent = "किताब तयार हुँदै छ… " + np(Math.round(x * 100)) + "%"; } }); if (mine !== run) return null; made = h; key = k; say.textContent = ""; return h; }
      catch (e) { console.warn(e); if (mine === run) say.textContent = "किताब बनेन। फोटो नराखी फेरि प्रयास गर्नुहोस्।"; return null; }
      finally { if (mine === run) box.querySelectorAll(".ps-btns button").forEach(b => { b.disabled = false; }); }
    }
    box.oninput = () => { pick.photos = q("[name=p]").checked; pick.unlock = !!q("[name=u]")?.checked; pick.old = q("[name=m]")?.checked !== false; paint(); };
    box.onclick = async e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if ("x" in d) return box.close(); if (d.y) pick.year = +d.y; if (d.c) pick.cloth = +d.c; if (d.d) pick.design = d.d; if ("f" in d) pick.font = d.f; if (d.c || d.d || "f" in d) { app().state.settings.yearBook = { design: pick.design, font: pick.font, cloth: pick.cloth }; app().persist(); } if (d.y || d.c || d.d || "f" in d) return paint();
      if ("read" in d) { const h = await build(); if (h) read(h); }
      if ("save" in d) { const h = await build(); if (h) await keep(h, (trip ? "Mero-Yatra-" : "Mero-Diary-") + (pick.year || years[years.length - 1] + "-" + years[0]) + ".html"); }
    };
    if (!document.getElementById("ybArt")) { const x = document.createElement("style"); x.id = "ybArt"; x.textContent = ART.CSS; document.head.append(x); } paint(); box.showModal();
  }
  function read(html) {
    const d = document.createElement("dialog"); d.className = "yb-read"; d.setAttribute("aria-label", "वर्षको किताब"); const f = document.createElement("iframe"); f.setAttribute("sandbox", "allow-scripts allow-modals"); f.setAttribute("allow", "fullscreen"); f.title = "वर्षको किताब"; f.srcdoc = window.MeroNative ? html.replace("<head>", '<head><script>window.print=()=>parent.postMessage({meroPrint:document.documentElement.outerHTML},"*")</script>') : html;
    const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "बन्द गर्नुहोस्"); x.onclick = () => d.close(); d.append(f, x); d.onclose = () => d.remove(); document.body.appendChild(d); d.showModal(); f.focus();
  }
  async function keep(html, name) {
    const say = box.querySelector('[role="status"]'), blob = new Blob([html], { type: "text/html" }), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    say.textContent = "Download मा राखियो: " + name + " (" + np((blob.size / 1048576).toFixed(1)) + " MB)। जुनसुकै फोन वा कम्प्युटरमा इन्टरनेट बिना खुल्छ। यो फाइल जसले पाउँछ, उसले सबै पाना पढ्न सक्छ।";
  }
  window.MeroBook = { open, make };
})();
