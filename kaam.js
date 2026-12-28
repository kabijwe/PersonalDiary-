/* Mero Diary · यात्रामा गर्ने काम: every thing to do on a trip gets the picture of what it is, and what can be done today stands first
   in its own colour. Today = chosen by hand (plan[].day), said in the words ("आज"), near the last recorded place, or the last day.
   Each kind also knows its best hour. */
(() => {
  "use strict";
  const en = () => localStorage.getItem("mero.lang") === "en", T = (n, e) => en() ? e : n, np = s => en() ? String(s) : String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]), esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";"), DAY = 864e5, ymd = (t = Date.now()) => new Date(t + 207e5).toISOString().slice(0, 10);
  // key, words, path (24×24), best hours [from, to] with its reason
  const K = [
    ["rise", /सूर्योदय|घाम झुल्क|sunrise|suryoda|surjoda/i, "M3 18h18M6 18a6 6 0 0112 0M12 4v5M9 6.500L12 4l3 2.500M4 11l2 1.300M20 11l-2 1.300", [4, 7]],
    ["set", /सूर्यास्त|साँझको दृश्य|sunset|surya?st/i, "M3 18h18M6 18a6 6 0 0112 0M12 9V4M9 6.500L12 9l3-2.500M4 11l2 1.300M20 11l-2 1.300", [16, 19]],
    ["eat", /खाना|खाजा|मम|थकाली|रेस्टुरेन्ट|नास्ता|चिया|कफी|परिकार|खाने|food|lunch|dinner|breakfast|eat|restaurant|momo|coffee|tea\b|cafe|khana|khaja|chiya/i, "M7 3v8M4.500 3v5a2.500 2.500 0 005 0V3M7 11v10M17 3c-2 0-3 2.500-3 6s1 4 3 4zM17 3v18"],
    ["boat", /डुङ्गा|नाउ|ताल|दह\b|झील|boat|lake|\btaa?l\b|dunga|rafting|र्‍?याफ्टिङ|kayak/i, "M3 14h18l-3 5H6zM12 3v11M12 4l6 7h-6M3 21.500q2.200-1.500 4.500 0t4.500 0 4.500 0 4.500 0", [6, 17]],
    ["fall", /झरना|छाँगो|खोला|नदी|तातोपानी|waterfall|river|falls|hot spring|jharna|tatopani/i, "M5 3v7M9 3v11M13 3v9M17 3v12M3 18q2.200-1.500 4.500 0t4.500 0 4.500 0 4.500 0M3 21.500q2.200-1.500 4.500 0t4.500 0 4.500 0 4.500 0", [8, 17]],
    ["pray", /मन्दिर|दर्शन|पूजा|गुम्बा|स्तूप|चैत्य|मस्जिद|चर्च|आरती|धाम|temple|gumba|stupa|monaste|church|mosque|puja|mandir|darshan/i, "M12 2.500V5M5 11c3-.800 5.500-2.800 7-6 1.500 3.200 4 5.200 7 6zM7.500 11v4M16.500 11v4M3 17.500c3.200-.400 4.200-1.200 4.500-2.500h9c.300 1.300 1.300 2.100 4.500 2.500zM7 17.500V21M17 17.500V21M10.500 21v-3.500M13.500 21v-3.500M4 21h16", [5, 19]],
    ["camp", /होटल|लज|होमस्टे|बास|कोठा|टेन्ट|क्याम्प|hotel|lodge|homestay|stay|camp|tent|room/i, "M3 19V6M3 15h18v4M21 15v-2a3 3 0 00-3-3h-7v5M7 12.500a1.800 1.800 0 100-3.600 1.800 1.800 0 000 3.600"],
    ["ticket", /टिकट|अनुमति|पर्मिट|परमिट|दर्ता|ticket|permit|entry|booking|बुकिङ/i, "M4 7h16v3.500a1.800 1.800 0 000 3.500V17H4v-3a1.800 1.800 0 000-3.500zM14 7v2M14 11v2M14 15v2", [10, 16]],
    ["ride", /बस|गाडी|ट्याक्सी|जहाज|उडान|जिप|मोटरसाइकल|बाइक|केबलकार|फिर्ता|फर्क|bus|taxi|flight|jeep|bike|cable ?car|return|drive/i, "M5 16V7a2 2 0 012-2h10a2 2 0 012 2v9zM5 11h14M7.500 19v-3M16.500 19v-3M8 13.700h.01M16 13.700h.01"],
    ["fly", /प्याराग्लाइड|बन्जी|जिपलाइन|साहसिक|paraglid|bungee|zip ?line|swing|ultralight/i, "M3 10c2-5 5.500-6.500 9-6.500s7 1.500 9 6.500c-2-1.300-4-1.300-6 0-2-1.300-4-1.300-6 0-2-1.300-4-1.300-6 0zM9 10l3 7M15 10l-3 7M12 17v2.500M10 21.500l2-2 2 2", [9, 15]],
    ["hike", /पदयात्रा|हिँड|हाइक|ट्रेक|उकालो|चढ्ने|डाँडा|चुचुरो|बेसक्याम्प|कोट\b|hik|trek|walk|climb|hill|base ?camp|view ?point|danda/i, "M2.500 19.500L9 8l3.500 5.500L15 10l6.500 9.500zM7.200 11.200l1.800 1.300 1.800-1.700", [6, 15]],
    ["wild", /जङ्गल|जंगल|सफारी|गैँडा|हात्ती|चरा|निकुञ्ज|चिडियाखाना|jungle|safari|rhino|bird|national park|zoo/i, "M12 21v-7M12 14c-4 0-6-2-6-5 0-2 1.500-3.500 3-3.500C9.500 3.800 10.700 3 12 3s2.500.800 3 2.500c1.500 0 3 1.500 3 3.500 0 3-2 5-6 5zM7 21h10M12 16.500l3-2.500", [6, 17]],
    ["cave", /गुफा|cave|gufa/i, "M3 20C3 10 7 4 12 4s9 6 9 16zM9 20c0-5 1-8 3-8s3 3 3 8", [9, 17]],
    ["shop", /किन|बजार|सामान|उपहार|कोसेली|पसल|buy|shop|market|gift|bazaar?|kinna/i, "M5 8h14l1 12.500H4zM8.500 10.500V7a3.500 3.500 0 017 0v3.500", [10, 19]],
    ["see", /सङ्ग्रहालय|संग्रहालय|दरबार|दृश्य|हेर्न|घुम्न|museum|palace|durbar|see|visit|view|sightsee|ghum/i, "M2.500 12C5 7.500 8.300 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-5.800 6.500-9.500 6.500S5 16.500 2.500 12zM12 15a3 3 0 100-6 3 3 0 000 6", [9, 17]],
    ["pic", /फोटो|तस्बिर|भिडियो|टिकटक|रिल|photo|picture|video|reel|selfie/i, "M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.500 3.500 0 100-7 3.500 3.500 0 000 7z"],
    ["meet", /भेट|साथी|आफन्त|मामाघर|फुपू|meet|friend|family|relative/i, "M9 11a3.200 3.200 0 100-6.400A3.200 3.200 0 009 11zM3 20c.500-4 2.500-6 6-6s5.500 2 6 6M16 11a2.700 2.700 0 100-5.400M17 14c2.500.300 3.700 2.300 4 5"],
    ["med", /औषधि|डाक्टर|अस्पताल|medicine|doctor|hospital/i, "M5 8h14v11H5zM9 8V5h6v3M12 10.500v6M9 13.500h6"],
    ["rest", /आराम|सुत्न|rest|relax|sleep/i, "M19.500 14.500A8 8 0 1110 4.200a6.500 6.500 0 009.500 10.300z"],
    ["go", /./, "M6 21V4M6 5h11l-2.500 3.500L17 12H6"]
  ];
  const kind = s => K.find(k => k[1].test(s || "")) || K[K.length - 1], icon = s => { const k = kind(s); return `<i class="km-i km-${k[0]}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${k[2]}"/></svg></i>`; };
  const last = t => window.MeroTrips?.summary(t)?.pts?.at(-1);
  function why(t, p, l = last(t)) {   // "" or the reason it can be done today
    if (p.done || p.day === "no") return ""; if (p.day) return p.day <= ymd() ? T("आजका लागि छानिएको", "Chosen for today") : ""; if (/(^|\s)आज|\btoday\b|\baaja\b/i.test(p.text)) return T("आज भनेर लेखिएको", "Written for today");
    const s = l && window.MeroTools?.spot?.(p.text); if (s && Number.isFinite(s.latitude)) { const d = window.MeroRecords.km(l, s); if (d < 15) return d < 1 ? T("यहीँ नजिकै छ", "Right here") : T(`यहाँबाट ${np(Math.round(d))} कि.मि.`, `${Math.round(d)} km from here`); if (d > 60) return ""; }
    if (t.plannedDays && Date.now() > t.start + (t.plannedDays - 1) * DAY) return T("यात्राको अन्तिम दिन", "Last day of the trip"); return "";
  }
  const now = (t, p) => !!why(t, p), sort = t => { const l = last(t), W = new Map((t.plan || []).map(p => [p, p.done ? 2 : why(t, p, l) ? 0 : 1])); return [...W.keys()].sort((a, b) => W.get(a) - W.get(b)); };
  function best(p) { const h = kind(p.text)[3]; if (!h) return ""; const n = new Date(Date.now() + 207e5).getUTCHours(), say = `${np(h[0] % 12 || 12)}–${np(h[1] % 12 || 12)}`; return n >= h[0] && n < h[1] ? T("अहिले ठिक समय", "A good time now") : T(`राम्रो समय ${say} बजे`, `Best ${h[0] % 12 || 12}–${h[1] % 12 || 12} o'clock`); }
  function list(t) {
    const P = sort(t); if (!P.length) return ""; const l = last(t), A = P.filter(p => !p.done && why(t, p, l)), B = P.filter(p => !p.done && !A.includes(p)), C = P.filter(p => p.done);
    const row = (p, on) => { const w = on ? why(t, p, l) : "", b = p.done ? "" : best(p); return `<li class="${on ? "on" : ""}${p.done ? " done" : ""}"><label>${icon(p.text)}<span><b>${esc(p.text)}</b>${w || b ? `<small>${[w, b].filter(Boolean).join(" · ")}</small>` : ""}</span><input type="checkbox" data-tr-pdone="${esc(p.id)}"${p.done ? " checked" : ""}></label>${p.done ? "" : `<button type="button" data-kaam-day="${esc(p.id)}" aria-pressed="${on}">${T("आज", "Today")}</button>`}</li>`; };
    return `<section class="km" data-no-i18n><h3>${T("गर्ने काम", "Things to do")} <small>${np(C.length)}/${np(P.length)}</small></h3>${A.length ? `<ul class="km-now" aria-label="${T("आज सकिने", "Can be done today")}">${A.map(p => row(p, true)).join("")}</ul>` : ""}${B.length ? `<ul>${B.map(p => row(p, false)).join("")}</ul>` : ""}${C.length ? `<details><summary>${T(`सकिएका ${np(C.length)}`, `Done ${C.length}`)}</summary><ul>${C.map(p => row(p, false)).join("")}</ul></details>` : ""}</section>`;
  }
  function today(t, id) { const p = t?.plan?.find(x => x.id === id); if (!p) return; p.day = why(t, p) ? "no" : ymd(); window.MeroApp.persist(); }
  window.MeroKaam = { icon, kind: s => kind(s)[0], list, sort, now, why, today };
})();
