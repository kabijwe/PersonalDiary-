/* Mero Diary · share a diary page as text, as a picture of the page, or several pages as pictures.
   Pictures are drawn on this phone from the letterpad design; nothing is uploaded. */
(function () {
  "use strict";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  const app = () => window.MeroApp, WIDTH = 432, MAX = 10;   // browsers share at most 10 files at once

  const dataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
  const FACES = { Mukta: "mukta", Kalam: "kalam", "Playpen Sans Deva": "playpen-sans-deva", Tillana: "tillana", Amita: "amita", Dekko: "dekko", Gotu: "gotu", Martel: "martel", "Yatra One": "yatra-one", "Ranga": "ranga", "Jaini": "jaini", "Laila": "laila", "Baloo 2": "baloo-2", "Tiro Devanagari Sanskrit": "tiro-devanagari-sanskrit", "Rozha One": "rozha-one", "Modak": "modak", "Mero Type": "mero-type", "Mero Own": "", "Kalam Light": "kalam-light", "Kalam Bold": "kalam-bold", "Playpen Light": "playpen-light", "Playpen Bold": "playpen-bold", "Tillana Bold": "tillana-bold", "Ranga Bold": "ranga-bold", "Kurale": "kurale", "Mero Type Sura": "mero-type-sura", "Annapurna SIL": "annapurna-sil", "Alkatra": "alkatra", "Matangi": "matangi", "Rhodium Libre": "rhodium-libre", "Mero Serif": "noto-serif-devanagari", "Inknut Antiqua": "inknut-antiqua", "Bakbak One": "bakbak-one", "Gajraj One": "gajraj-one" }, fontCache = {};
  const font = name => name === "Mero Own" ? Promise.resolve(window.MeroLetter.ownFont()).then(async o => o ? `@font-face{font-family:"Mero Own";src:url(${await dataUrl(new Blob([o.data], { type: "font/ttf" }))})}` : "") : fontCache[name] ||= Promise.all([["latin", ""], ["devanagari", ";unicode-range:U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF"]].map(async ([set, range]) => {
    const r = await fetch(`fonts/${FACES[name]}-${set}.woff2`); if (!r.ok) throw new Error("font");
    return `@font-face{font-family:"${name}";src:url(${await dataUrl(await r.blob())}) format("woff2")${range}}`;
  })).then(a => a.join("")).catch(() => { delete fontCache[name]; return ""; });
  function pageCss() {
    const out = [];
    for (const sheet of document.styleSheets) { let rules; try { rules = sheet.cssRules; } catch { continue; } for (const r of rules) if (r.selectorText && /\.lpg|\.book-(photos|captions|extra|state|grat|media|h\b)|\.poem-stanza|\.letter-locked/.test(r.selectorText)) out.push(r.cssText); }
    return out.join("\n");
  }
  // photos become part of the picture; a video gives its first frame, a recording only a small note
  async function still(el, max = 1080, q = .9) {
    const video = el.tagName === "VIDEO";
    if (el.src) await new Promise(res => {
      const ready = () => video ? el.readyState >= 2 : el.complete; if (ready()) return res();
      el.addEventListener(video ? "loadeddata" : "load", res, { once: true }); el.addEventListener("error", res, { once: true }); setTimeout(res, 4000);
      if (video) { el.preload = "auto"; el.load(); }
    });
    const w = video ? el.videoWidth : el.naturalWidth, h = video ? el.videoHeight : el.naturalHeight; if (!w) return "";
    const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, w * k); c.height = Math.max(1, h * k);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(el, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", q);
  }

  // a long page becomes several pictures of readable size, cut only between lines and never through a photo
  function cuts(sheet, h, square, less = 0) {
    // columns are read top to bottom, so a page with columns stays one picture
    if (sheet.querySelector(".lpg").dataset.cols !== "1") { if (h <= WIDTH * 5) return [0, h]; square = false; }
    const tall = square ? WIDTH - 44 - less : WIDTH * 1.9, slack = square ? (WIDTH - 22) / tall : 1.3, out = [0]; if (h <= (square ? WIDTH + 2 : tall * slack)) return [0, h];
    const doc = sheet.ownerDocument, solid = [], walk = doc.createTreeWalker(sheet.querySelector(".lpg"), NodeFilter.SHOW_TEXT), rg = doc.createRange();
    while (walk.nextNode()) { rg.selectNodeContents(walk.currentNode); for (const q of rg.getClientRects()) solid.push([q.top + q.height * .1, q.bottom - q.height * .1]); }
    sheet.querySelectorAll("img:not(.lpg-bg),svg").forEach(x => { const q = x.getBoundingClientRect(); solid.push([q.top, q.bottom]); });
    while (h - out[out.length - 1] > tall * slack) {
      const from = out[out.length - 1]; let y = Math.floor(from + tall);
      const inked = v => solid.some(([a, b]) => a < v && b > v), least = from + tall * .4;
      while (y > least && inked(y)) y--;
      let low = y; while (low > least && y - low < 40 && !inked(low - 1)) low--;   // the middle of the gap, away from vowel signs
      out.push(y > least ? Math.round((y + low) / 2) : Math.floor(from + tall));
    }
    if (square && !less && h - out[out.length - 1] < 130) return cuts(sheet, h, square, 70);   // never a last square with only the footer
    return out.concat(h);
  }

  // photos and first frames of videos become part of the page itself; a recording becomes a small note
  async function bake(page, max, q) {
    await app().hydrateMedia(page);
    const pic = page.querySelector(".lpg-pic"); if (pic) { const u = pic.style.borderImageSource.match(/url\(["']?(.*?)["']?\)/)?.[1]; if (u && !u.startsWith("data:")) try { pic.style.borderImageSource = `url(${await dataUrl(await (await fetch(u)).blob())})`; } catch { pic.remove(); } }
    for (const v of page.querySelectorAll(".book-video-wrap")) { const src = await still(v.querySelector("video")); if (src) { const i = new Image(); i.src = src; i.style.width = "100%"; v.replaceWith(i); } else v.outerHTML = "<p>▶ भिडियो</p>"; }
    page.querySelectorAll(".book-audio").forEach(a => { a.outerHTML = "<p>♫ आवाज</p>"; });
    for (const i of page.querySelectorAll("img")) { if (i.src.startsWith("data:image/jpeg")) continue; i.removeAttribute("loading"); const src = i.src ? await still(i, max, q) : ""; if (src) i.src = src; else i.remove(); }
  }
  const facesOf = page => { const used = v => Object.keys(FACES).find(f => page.style.getPropertyValue(v).replace(/["']/g, "").trim() === f) || "Kalam"; return [...new Set([used("--lf"), used("--hf")])]; };

  // what: number of an open book page, or the HTML of a page
  async function picture(what) {
    const box = document.createElement("div"); box.innerHTML = typeof what === "string" ? what : app().bookPageHTML(what); const page = box.firstElementChild; if (!page) throw new Error("page");
    page.style.removeProperty("--zm"); await bake(page);
    const square = page.dataset.shape === "sq", faces = facesOf(page);
    const css = (await Promise.all(["Mukta", ...faces].map(font))).join("") + pageCss() + `*{box-sizing:border-box}.sheet{container-type:inline-size;width:${WIDTH}px}.lpg{min-height:${WIDTH * ({ sq: 1, a5: 1.41 }[page.dataset.shape] || (page.matches(".lpg-has-pic") ? 1.41 : .75))}px!important;border-radius:0!important;box-shadow:none!important}.lpg::after{display:none}.lpg:not(.lpg-ph-tape) .book-photos{overflow:hidden}`;
    // measured in a clean frame, so the picture is laid out exactly like it will be drawn
    const frame = document.createElement("iframe"); frame.setAttribute("aria-hidden", "true"); frame.tabIndex = -1; frame.style.cssText = `position:fixed;left:-9999px;top:0;width:${WIDTH}px;height:600px;border:0;visibility:hidden`; document.body.appendChild(frame);
    try {
      const doc = frame.contentDocument; doc.open(); doc.write('<!DOCTYPE html><html lang="ne"><body style="margin:0"></body></html>'); doc.close();
      const sheet = doc.createElement("div"); sheet.className = "sheet"; const st = doc.createElement("style"); st.textContent = css; sheet.append(st, doc.importNode(page, true)); doc.body.appendChild(sheet);
      await Promise.all([...sheet.querySelectorAll("img")].map(i => i.decode().catch(() => {})));
      await Promise.all([...faces.map(f => `17px "${f}"`), "13px Mukta"].map(f => doc.fonts.load(f, "अa").catch(() => {})));
      const lp = sheet.querySelector(".lpg"); window.MeroLetter.fit(lp);
      let h = Math.ceil(sheet.getBoundingClientRect().height); const k = 2.5, parts = cuts(sheet, h, square), blobs = [], drawn = !!lp.querySelector(".lpg-fr,.lpg-edge,.lpg-bg") || lp.matches(".lpg-grad,.lpg-lokta,.lpg-has-pic");
      // the last square is filled by the page itself, so its footer and frame end at the bottom
      if (square && parts.length > 2) { const more = WIDTH - 22 - (h - parts[parts.length - 2]); if (more > 0) { h += more; parts[parts.length - 1] = h; lp.style.setProperty("min-height", h + "px", "important"); } }
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH * k}" height="${h * k}" viewBox="0 0 ${WIDTH} ${h}"><foreignObject width="${WIDTH}" height="${h}">${new XMLSerializer().serializeToString(sheet)}</foreignObject></svg>`;
      const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await img.decode();
      for (let i = 0; i < parts.length - 1; i++) {
        // inside a cut page a little empty paper is kept above and below
        const pad0 = i ? 22 : 0, pad1 = i < parts.length - 2 ? 22 : 0, ph = parts[i + 1] - parts[i];
        const c = document.createElement("canvas"); c.width = WIDTH * k; c.height = Math.round((ph + pad0 + pad1) * k); const g = c.getContext("2d");
        if (square && parts.length > 2) c.height = WIDTH * k;
        g.fillStyle = lp.matches(".lpg-burnt") ? "#fff" : page.style.getPropertyValue("--paper"); g.fillRect(0, 0, c.width, c.height);
        // frames, edges and paper colours go on through a cut: the empty line at the cut is stretched into the margin
        const y1 = (pad0 + ph) * k; if (drawn && pad0) g.drawImage(img, 0, parts[i] * k, WIDTH * k, 1, 0, 0, WIDTH * k, pad0 * k + 1); if (drawn && c.height > y1) g.drawImage(img, 0, Math.min(h * k - 1, parts[i + 1] * k - 1), WIDTH * k, 1, 0, y1 - 1, WIDTH * k, c.height - y1 + 1);
        if (!drawn) [pad0 && 0, pad1 && (pad0 + ph) * k].forEach((y, j) => { if (j ? pad1 : pad0) g.drawImage(img, 0, 3 * k, WIDTH * k, 22 * k, 0, y, WIDTH * k, 22 * k); });   // empty paper from the top margin
        g.drawImage(img, 0, parts[i] * k, WIDTH * k, ph * k, 0, pad0 * k, WIDTH * k, ph * k);
        const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .92)); if (!blob) throw new Error("blob"); blobs.push(blob);
      }
      return blobs;
    } finally { frame.remove(); }
  }

  let dialog, urls = [], run = 0;
  const clear = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };
  const openPage = (html, date) => open(null, html, date);
  function open(entry, html, date) {
    if (entry?.type === "poem" && !entry.tripNote && !entry.locked && !(entry.openOn > new Date(Date.now() + 20700000).toISOString().slice(0, 10)) && window.MeroPoemPhoto) return window.MeroPoemPhoto.open(entry);      // a poem has pictures of its own
    const pages = html ? [{ date }] : app().bookPages(), at = html ? html : app().bookIndex();
    if (!dialog) { dialog = document.createElement("dialog"); dialog.id = "pageShare"; dialog.className = "ps"; document.body.appendChild(dialog); dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); }); dialog.addEventListener("close", () => { if (dialog.open) return; run++; clear(); dialog.innerHTML = ""; }); }
    const hidden = e => (e.locked && !window.MeroLock?.isOpen?.(e)) || (e.openOn && e.openOn > new Date(Date.now() + 20700000).toISOString().slice(0, 10));
    const draw = (title, body) => { clear(); dialog.innerHTML = `<div class="ps-in"><div class="ps-head"><b>${title}</b><button type="button" class="icon-btn" data-x aria-label="बन्द गर्नुहोस्">×</button></div>${body}</div>`; dialog.querySelector("[data-x]").onclick = () => dialog.close(); };
    const say = t => { const m = dialog.querySelector(".ps-msg"); if (m) m.textContent = t; };

    function choose() {
      draw("कसरी साझा गर्ने?", `<div class="ps-opts">
        <button type="button" data-how="text"><i>अ</i><span><b>शब्द मात्र</b><small>शीर्षक र लेख, फोटो बिना</small></span></button>
        <button type="button" data-how="one"><i class="ps-one"></i><span><b>यो पानाको फोटो</b><small>लेटरप्याड जस्तो देखिन्छ त्यस्तै</small></span></button>
        <button type="button" data-how="many"><i class="ps-one ps-many"></i><span><b>धेरै पानाका फोटो</b><small>एकै पटक १० पानासम्म छान्नुहोस्</small></span></button></div><p class="ps-msg" role="status"></p>`);
      dialog.querySelector(".ps-opts").onclick = e => {
        const how = e.target.closest("[data-how]")?.dataset.how; if (!how) return;
        if (how !== "many" && hidden(entry)) return say("यो पाना ताल्चामा छ। पहिले खोल्नुहोस्।");
        if (how === "text") { dialog.close(); window.MeroWriting?.share(entry); } else if (how === "one") make([at]); else list();
      };
    }
    function list() {
      const rows = pages.map((e, i) => [e, i]).filter(([e]) => !hidden(e)).reverse();
      draw("पाना छान्नुहोस्", `<div class="ps-list">${rows.map(([e, i]) => `<label><input type="checkbox" value="${i}"${i === at ? " checked" : ""}><span data-no-i18n><b>${esc(e.title || "आजको डायरी")}</b></span><small>${esc(np(e.date))}</small></label>`).join("")}</div><p class="ps-msg" role="status"></p><button type="button" class="btn primary" data-make></button>`);
      const go = dialog.querySelector("[data-make]"), picked = () => [...dialog.querySelectorAll("input:checked")].map(x => +x.value).sort((a, b) => a - b);
      const count = () => { const n = picked().length; go.textContent = "फोटो बनाउनुहोस्" + (n ? " · " + np(n) : ""); go.disabled = !n; };
      dialog.querySelector(".ps-list").onchange = e => { if (picked().length > MAX) { e.target.checked = false; say("एक पटकमा १० पानासम्म मात्र।"); } else say(""); count(); };
      go.onclick = () => make(picked()); count();
    }
    async function make(indexes) {
      const mine = ++run, files = []; let done = 0; draw("फोटो तयार हुँदै छ", `<p class="ps-msg" role="status">० / ${np(indexes.length)}</p>`);
      try {
        for (const i of indexes) { const blobs = await picture(i); if (mine !== run) return; blobs.forEach(blob => files.push(new File([blob], `mero-diary-${String((html ? pages[0] : pages[i]).date).slice(0, 10)}-${files.length + 1}.jpg`, { type: "image/jpeg" }))); say(`${np(++done)} / ${np(indexes.length)}`); }
      } catch (err) { console.error("page picture failed", err); if (mine === run) say("फोटो बनाउन सकिएन। फेरि प्रयास गर्नुहोस्।"); return; }
      const sets = []; for (let i = 0; i < files.length; i += MAX) sets.push(files.slice(i, i + MAX));
      const can = !!navigator.canShare?.({ files: sets[0] });
      draw("फोटो तयार भयो", `<div class="ps-pics${files.length === 1 ? " one" : ""}"></div><p class="ps-msg" role="status"></p><div class="ps-btns">${can ? sets.map((x, i) => `<button type="button" class="btn primary" data-send="${i}">साझा गर्नुहोस्${sets.length > 1 ? ` · ${np(i * MAX + 1)}–${np(i * MAX + x.length)}` : ""}</button>`).join("") : ""}<button type="button" class="btn secondary" data-save>फोनमा राख्नुहोस्</button></div>`);
      const pics = dialog.querySelector(".ps-pics"); files.forEach((f, i) => { const u = URL.createObjectURL(f), im = new Image(); urls.push(u); im.src = u; im.alt = "पाना " + np(i + 1); pics.appendChild(im); });
      dialog.querySelectorAll("[data-send]").forEach(b => b.onclick = async () => { try { await navigator.share({ files: sets[b.dataset.send] }); if (sets.length === 1) dialog.close(); } catch (x) { if (x?.name !== "AbortError") say("साझा गर्न सकिएन। फोनमा राखेर पठाउनुहोस्।"); } });
      dialog.querySelector("[data-save]").onclick = async () => { for (let i = 0; i < files.length; i++) { const a = document.createElement("a"); a.href = urls[i]; a.download = files[i].name; a.click(); await new Promise(r => setTimeout(r, 250)); } say("Download मा राखियो।"); };
    }
    if (html) make([html]); else choose(); dialog.showModal();
  }
  window.MeroShare = { open, openPage, picture, bake, font, pageCss, faces: page => ["Mukta", ...facesOf(page)] };
})();
