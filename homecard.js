/* Mero Diary · गृहपृष्ठको समय कार्ड: वि.सं. र ई.सं. मिति ठूलो पट्टीमा, स्थान तथा मौसमका विवरण टाइलमा।
   app.js ले यिनै id (timeBsDate, timeAdDate, timeWeekNumber …) मा पाठ राख्छ; यहाँ ठाउँ मात्र सारिन्छ। */
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  function arrange() {
    const card = $("#timeCard"), bsEl = $("#timeBsDate"), adEl = $("#timeAdDate"), wk = $("#timeWeekNumber"), date = $("#timeCard .time-date");
    if (!card || !bsEl || !adEl || !date) return false;
    if (card.dataset.hc) return true; card.dataset.hc = "1"; card.classList.add("hc");
    const strip = document.createElement("div"); strip.className = "hc-dates";
    strip.innerHTML = `<div class="hc-bs"><small>वि.सं.</small></div><div class="hc-ad"><small class="hc-ad-lab">ई.सं.</small></div>`;
    strip.querySelector(".hc-bs").appendChild(bsEl);
    const ad = strip.querySelector(".hc-ad"); ad.appendChild(adEl);
    if (wk) strip.querySelector(".hc-ad-lab").appendChild(wk);
    // समय र मौसमको पङ्क्तिमुनि पूरा चौडाइमा; तिथि त्यसको ठीक मुनि
    const side = $("#timeCard .time-date-side"), row = side?.parentElement;
    if (row) side.after(strip); else date.after(strip);
    const tithi = $("#timeTithi"); if (tithi) { tithi.classList.add("hc-tithi"); strip.appendChild(tithi); }
    // स्थानका विवरण टाइल
    const coords = $("#timeCard .location-coordinates"); if (coords) coords.classList.add("hc-tiles");
    return true;
  }
  const tryIt = () => { if (!arrange()) setTimeout(tryIt, 300); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tryIt); else tryIt();
})();
