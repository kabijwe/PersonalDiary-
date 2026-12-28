/* Mero Diary · सेटिङ → सूचना र एप → "अरूसँग एप साझा": यही फोनको WiFi/hotspot ठेगाना देखाउने, copy/share गर्ने */
(function () {
  "use strict";
  const np = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
  async function render(box) {
    let d; try { d = await (await fetch("/api/server/info")).json(); } catch { d = null; }
    if (!d || !d.ips) { box.innerHTML = `<p class="st-note">सर्भर (server.py) बाट खोल्दा मात्र यो देखिन्छ।</p>`; return; }
    const urls = []; d.ips.forEach(ip => { if (d.https_port) urls.push(["https://" + ip + ":" + d.https_port, "GPS, क्यामेरा र इन्स्टल चल्ने"]); urls.push(["http://" + ip + ":" + d.port, "हेर्न र लेख्न मात्र (GPS चल्दैन)"]); });
    box.innerHTML = urls.length ? `<p class="st-note">उही WiFi वा तपाईँको फोनको hotspot मा जोडिएका फोनले यो ठेगाना खोल्न सक्छन्। हरेकको डायरी उसकै फोनमा रहन्छ; साथी र च्याट यही सर्भरबाट चल्छन्।</p>
      ${urls.map(([u, n]) => `<div class="sv-row"><span><b>${u}</b><small>${n}</small></span><button type="button" class="btn secondary sm" data-sv-copy="${u}">Copy</button><button type="button" class="btn secondary sm" data-sv-share="${u}">साझा</button></div>`).join("")}
      ${d.https_port ? `<p class="st-note">HTTPS पहिलो पटक खोल्दा “सुरक्षित छैन” देखिन्छ → Advanced → Proceed।</p>` : `<p class="st-note">अरूको फोनमा GPS चलाउन Termux मा <b>pkg install openssl-tool</b> गरेर सर्भर फेरि चलाउनुहोस्, HTTPS ठेगाना पनि यहाँ आउँछ।</p>`}`
      : `<p class="st-note">यो फोन अहिले कुनै WiFi/hotspot मा जोडिएको छैन।</p>`;
    box.querySelectorAll("[data-sv-copy]").forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.svCopy); window.MeroApp?.toast?.("ठेगाना प्रति भयो।"); } catch { MeroAsk.text("यो ठेगाना प्रति गर्नुहोस्:", b.dataset.svCopy); } });
    box.querySelectorAll("[data-sv-share]").forEach(b => b.onclick = async () => { try { if (navigator.share) return await navigator.share({ title: "Mero Diary", text: "मेरो डायरी एप खोल्नुहोस्:", url: b.dataset.svShare }); } catch { return; } try { await navigator.clipboard.writeText(b.dataset.svShare); window.MeroApp?.toast?.("ठेगाना प्रति भयो।"); } catch {} });
  }
  function mount() {
    const body = document.querySelector('.st-sec[data-sec="notify"] .st-sec-body'); if (!body) return false;
    if (document.getElementById("svShare")) return true;
    body.insertAdjacentHTML("beforeend", `<h4 class="st-title">अरूसँग एप साझा</h4><div class="st-group sv-group" id="svShare"><p class="st-note">ठेगाना खोज्दै छ…</p></div>`);
    const box = document.getElementById("svShare"); render(box);
    body.closest(".st-sec").addEventListener("toggle", e => { if (e.target.open) render(box); });
    return true;
  }
  function boot() { const t = () => { if (!mount()) setTimeout(t, 500); }; t(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
