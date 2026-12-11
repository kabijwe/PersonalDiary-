/* Mero Diary · गृहपृष्ठको समय कार्ड: पुरानै ढाँचा; वि.सं. र ई.सं. मितिको "गते" मात्र हाइलाइट,
   र ऋतुको लामो विवरणको सट्टा ऋतु + अहिलेको मौसम मिलाएर १५–२० शब्दको छोटो सुझाव। */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const NE = "०१२३४५६७८९", toEn = s => String(s).replace(/[०-९]/g, d => NE.indexOf(d));

  // app.js ले पाठ बदल्दा span हराउँछ, त्यसैले हरेक परिवर्तनपछि फेरि गते मात्र बेर्ने
  function wrapDay(el) {
    if (!el || el.querySelector(".hc-day")) return;
    const t = el.textContent, m = t.match(/^(\s*)([0-9०-९]{1,2})(\s)/); if (!m) return;
    el.textContent = ""; el.append(m[1]);
    const b = document.createElement("span"); b.className = "hc-day"; b.textContent = m[2];
    el.append(b, t.slice(m[1].length + m[2].length));
  }

  const SEASON = { "वसन्त": "न धेरै जाडो न गर्मी, रमाइलो समय", "ग्रीष्म": "चर्को घाम र गर्मीको समय", "वर्षा": "झरी, पहिरो र बाढीको समय",
    "शरद": "सफा आकाश र स्वच्छ हावाको समय", "हेमन्त": "चिसो बढ्दो, बिहान कुहिरो लाग्ने समय", "शिशिर": "कठ्याङ्ग्रिने चिसो र शीतलहरको समय" };
  function tip() {
    const season = ($("#seasonName")?.textContent || "").replace(/^ऋतु\s*[·:：]?\s*/, "").trim();
    const tTxt = $("#weatherTemp")?.textContent || "", cond = ($("#weatherCondition")?.textContent || "").trim();
    const t = parseFloat(toEn(tTxt).replace(/[^\d.-]/g, "")), hour = +new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", hourCycle: "h23" }).format(new Date());
    const night = hour >= 19 || hour < 6, parts = [];
    if (Number.isFinite(t)) parts.push(t < 5 ? "धेरै चिसो छ, बाक्लो न्यानो लुगा, टोपी र पन्जा लगाउनुहोस्" : t < 12 ? "चिसो छ, न्यानो लुगा लगाउनुहोस्" + (night ? " र राति बाहिर कम निस्कनुहोस्" : "") : t < 20 ? "हल्का न्यानो लुगा लगाउँदा ठीक हुन्छ" : t < 28 ? "मौसम आरामदायी छ" : "गर्मी छ, पानी धेरै पिउनुहोस् र घामबाट जोगिनुहोस्");
    if (/वर्षा|झरी|बौछार|चट्याङ/.test(cond)) parts.push("बाहिर जाँदा छाता बोक्नुहोस्");
    else if (/कुहिरो/.test(cond)) parts.push("सवारी चलाउँदा बत्ती बाल्नुहोस्, बिस्तारै चलाउनुहोस्");
    else if (/हिउँ/.test(cond)) parts.push("बाटो चिप्लो हुन सक्छ, होसियार हुनुहोस्");
    else if (/सफा/.test(cond) && !night && Number.isFinite(t) && t < 20) parts.push("दिउँसो घाम ताप्न राम्रो");
    const head = [season && season + " ऋतु", Number.isFinite(t) && !/--/.test(tTxt) ? tTxt.trim() + (cond && !/लोड/.test(cond) ? " " + cond : "") : ""].filter(Boolean).join(" · ");
    const body = [SEASON[season], ...parts].filter(Boolean).join("; ");
    return head && body ? head + ": " + body + "।" : "";
  }
  function paint() {
    wrapDay($("#timeBsDate")); wrapDay($("#timeAdDate"));
    const box = $("#hcTip"), txt = tip(); if (box && txt && box.textContent !== txt) box.textContent = txt;
  }
  function boot() {
    const card = $("#timeCard"), line = $("#timeCard .season-line"); if (!card || !line) return setTimeout(boot, 300);
    card.classList.add("hc");
    if (!$("#hcTip")) { const p = document.createElement("p"); p.id = "hcTip"; p.className = "hc-tip"; p.setAttribute("aria-live", "polite"); line.after(p); }
    const mo = new MutationObserver(() => { mo.disconnect(); paint(); watch(); });
    const watch = () => ["timeBsDate", "timeAdDate", "weatherTemp", "weatherCondition", "seasonName"].forEach(id => { const el = $("#" + id); if (el) mo.observe(el, { childList: true, characterData: true, subtree: true }); });
    paint(); watch(); setInterval(paint, 10 * 60000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
