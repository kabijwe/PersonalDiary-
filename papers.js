/* Mero Diary · गोपनीयता नीति, श्रेय र इजाजत: the papers of the app, opened over the settings page. */
(() => {
  "use strict";
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n;
  const NET = [["Open-Meteo", "https://open-meteo.com/", "CC BY 4.0"], ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright", "ODbL"], ["BigDataCloud", "https://www.bigdatacloud.com/", ""], ["Overpass API", "https://overpass-api.de/", ""], ["FOSSGIS routing", "https://routing.openstreetmap.de/", ""], ["EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)", "https://cloudless.eox.at", "CC BY 4.0"], ["trisambat.com", "https://trisambat.com/", ""]];
  const IN = [["nepal-map.txt", "जिल्ला र पालिकाको नक्सा", "Map of districts and municipalities"], ["satellite.txt", "भू-उपग्रह चित्र", "Satellite picture"], ["himal-pictures.txt", "हिमालका चित्र", "Mountain pictures"], ["pana-pictures.txt", "पानाका रेखाचित्र", "Drawings on the pages"], ["d3-celestial.txt", "ताराको सूची", "Star catalogue"], ["leaflet.txt", "Leaflet", "Leaflet"], ["hijje-LGPL-2.1.txt", "हिज्जेको शब्दसूची", "Spelling word list"], ["special-elite.txt", "Special Elite", "Special Elite"], ["../fonts/OFL.txt", "अक्षर (SIL Open Font License)", "Fonts (SIL Open Font License)"]];
  const get = async u => { const r = await fetch(u); if (!r.ok) throw 0; return r.text(); };
  function box(title, html) {
    const d = document.createElement("dialog"); d.className = "sy paper-box"; d.setAttribute("aria-label", title); d.setAttribute("data-no-i18n", "");
    d.innerHTML = `<div class="paper-h"><b>${title}</b><button type="button" class="btn sm" data-x>${T("बन्द", "Close")}</button></div><div class="paper-b">${html}</div>`;
    document.body.append(d); d.addEventListener("close", () => d.remove()); d.onclick = e => { if (e.target === d || e.target.closest("[data-x]")) d.close(); }; d.showModal(); return d;
  }
  const style = document.createElement("style"); style.textContent = `.paper-box{width:min(720px,100vw / var(--font-scale,1));max-width:calc(100vw / var(--font-scale,1));height:calc(100dvh / var(--font-scale,1));max-height:calc(100dvh / var(--font-scale,1));margin:auto;padding:0;border:0;background:var(--canvas,var(--paper));color:var(--ink)}.paper-h{position:sticky;top:0;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 18px;background:inherit;border-bottom:1px solid var(--line)}.paper-h .btn{flex:none;width:auto;min-width:72px;min-height:44px;padding:0 14px;border-radius:12px}.paper-b{padding:6px 18px 40px;line-height:1.7;overflow-wrap:anywhere}.paper-b h1{font-size:1.4rem}.paper-b h2{font-size:1.1rem;margin:1.5em 0 .2em}.paper-b a{color:var(--theme-text,#c40014)}.paper-b .tw{overflow-x:auto}.paper-b table{border-collapse:collapse;min-width:520px;font-size:.92rem}.paper-b :is(td,th){text-align:left;vertical-align:top;padding:8px 10px 8px 0;border-bottom:1px solid var(--line)}.paper-b pre{white-space:pre-wrap;font-size:.8rem}.paper-b details{border-bottom:1px solid var(--line);padding:10px 0}.paper-b summary{cursor:pointer}`; document.head.append(style);
  async function privacy() {
    let h; try { const p = new DOMParser().parseFromString(await get("privacy.html"), "text/html").querySelector(en() ? "#en" : "#ne"); p.querySelector("p").remove(); h = p.innerHTML; } catch { h = `<p>${T("नीति खुलेन।", "The policy did not open.")}</p>`; }
    box(T("गोपनीयता नीति", "Privacy policy"), h).querySelectorAll('a[href^="http"]').forEach(a => { a.target = "_blank"; a.rel = "noopener"; });
  }
  function credits() {
    const d = box(T("श्रेय र इजाजत", "Credits and licences"), `<h2>${T("इन्टरनेटबाट आउने", "From the internet")}</h2><ul>${NET.map(x => `<li><a href="${x[1]}" target="_blank" rel="noopener">${x[0]}</a>${x[2] ? " · " + x[2] : ""}</li>`).join("")}</ul><h2>${T("एपभित्रै भएका", "Inside the app")}</h2>${IN.map(x => `<details data-f="${x[0]}"><summary>${T(x[1], x[2])}</summary><pre></pre></details>`).join("")}`);
    d.addEventListener("toggle", async e => { const t = e.target, p = t.querySelector?.("pre"); if (!t.open || !p || p.textContent) return; try { p.textContent = await get("licences/" + t.dataset.f); } catch { p.textContent = T("खुलेन।", "It did not open."); } }, true);
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-paper]"); if (b) ({ privacy, credits })[b.dataset.paper](); });
  window.MeroPapers = { privacy, credits };
})();
