/* Mero Diary · रोमनबाट नेपाली: type "mero naam bikram ho" and each word turns into Devanagari when you press space
   or punctuation. Backspace right after a converted word brings the roman word back. Words in CAPITALS,
   with digits, links and e-mails stay as typed; start a word with \ to keep it in English.
   Toggle with the अ/A chip in the composer (and the chat box). */
(function () {
  "use strict";
  const KEY = "mero.translit";
  const on = () => localStorage.getItem(KEY) !== "0";
  const DICT = {
    ma: "म", ta: "त", ra: "र", ki: "कि", ke: "के", k: "के", ko: "को", ka: "का", lai: "लाई", le: "ले", ley: "ले", ma_: "मा",
    chha: "छ", cha: "छ", chhu: "छु", chu: "छु", chhau: "छौ", chhan: "छन्", chhin: "छिन्", chhaina: "छैन", chaina: "छैन", chhainan: "छैनन्", chhu_: "छु",
    ho: "हो", hoina: "होइन", hunchha: "हुन्छ", huncha: "हुन्छ", hudaina: "हुँदैन", hos: "होस्", huna: "हुन", bhayo: "भयो", bhaye: "भए", bhaera: "भएर", bhane: "भने", bhanne: "भन्ने", bhanyo: "भन्यो",
    gara: "गर", garnu: "गर्नु", garne: "गर्ने", garchhu: "गर्छु", garchha: "गर्छ", garchhan: "गर्छन्", garen: "गरेँ", gare: "गरे", garera: "गरेर", garyo: "गर्‍यो", garnus: "गर्नुस्", garnuhos: "गर्नुहोस्",
    thiyo: "थियो", thie: "थिए", thiye: "थिए", thiyen: "थिएँ", gayo: "गयो", gaye: "गएँ", aayo: "आयो", aaye: "आएँ", jaanchhu: "जान्छु", janchhu: "जान्छु", aauchhu: "आउँछु",
    aaja: "आज", aja: "आज", bholi: "भोलि", hijo: "हिजो", ahile: "अहिले", pachhi: "पछि", pahile: "पहिले", sadhai: "सधैँ", kahile: "कहिले",
    mero: "मेरो", meri: "मेरी", mera: "मेरा", timro: "तिम्रो", timi: "तिमी", tapai: "तपाईँ", tapain: "तपाईँ", tapaai: "तपाईँ", hami: "हामी", hamro: "हाम्रो", u: "ऊ", uni: "उनी", uniharu: "उनीहरू", malai: "मलाई", timilai: "तिमीलाई",
    yo: "यो", tyo: "त्यो", yaha: "यहाँ", tyaha: "त्यहाँ", kaha: "कहाँ", kina: "किन", kasari: "कसरी", kasto: "कस्तो", kati: "कति", kun: "कुन", ko_: "को",
    ani: "अनि", aani: "अनि", pani: "पनि", ali: "अलि", ni: "नि", nai: "नै", hai: "है", ta_: "त", sanga: "सँग", sangai: "सँगै", lagi: "लागि", tara: "तर", ra_: "र", wa: "वा", ba: "वा",
    sabai: "सबै", aru: "अरू", dherai: "धेरै", thorai: "थोरै", ramro: "राम्रो", naramro: "नराम्रो", thik: "ठिक", thikai: "ठिकै", sanchai: "सन्चै",
    ghar: "घर", sathi: "साथी", saathi: "साथी", aama: "आमा", buba: "बुबा", baba: "बाबा", didi: "दिदी", dai: "दाइ", bahini: "बहिनी", bhai: "भाइ", chhora: "छोरा", chhori: "छोरी",
    din: "दिन", raat: "रात", rati: "राति", bihana: "बिहान", diuso: "दिउँसो", beluka: "बेलुका", saanjh: "साँझ", hapta: "हप्ता", mahina: "महिना", barsa: "वर्ष",
    khana: "खाना", paani: "पानी", chiya: "चिया", kaam: "काम", kam: "काम", paisa: "पैसा", kharcha: "खर्च", aamdani: "आम्दानी",
    man: "मन", maya: "माया", khusi: "खुसी", dukha: "दुःख", sapana: "सपना", samjhana: "सम्झना", kabita: "कविता", diary: "डायरी", pana: "पाना",
    nepal: "नेपाल", nepali: "नेपाली", kathmandu: "काठमाडौँ", dadeldhura: "डडेल्धुरा", baitadi: "बैतडी", pokhara: "पोखरा",
    namaste: "नमस्ते", namaskar: "नमस्कार", dhanyabad: "धन्यवाद", dhanyawad: "धन्यवाद", maaf: "माफ", office: "अफिस", school: "स्कुल", phone: "फोन", mobile: "मोबाइल", internet: "इन्टरनेट"
  };
  const CONS = [["ksh", "क्ष"], ["gy", "ज्ञ"], ["chh", "छ"], ["shr", "श्र"], ["tr", "त्र"], ["kh", "ख"], ["gh", "घ"], ["ch", "च"], ["jh", "झ"], ["Th", "ठ"], ["Dh", "ढ"], ["th", "थ"], ["dh", "ध"], ["ph", "फ"], ["bh", "भ"], ["Sh", "ष"], ["sh", "श"],
    ["k", "क"], ["g", "ग"], ["c", "च"], ["j", "ज"], ["T", "ट"], ["D", "ड"], ["N", "ण"], ["t", "त"], ["d", "द"], ["n", "न"], ["p", "प"], ["f", "फ"], ["b", "ब"], ["m", "म"], ["y", "य"], ["r", "र"], ["l", "ल"], ["w", "व"], ["v", "व"], ["s", "स"], ["h", "ह"], ["q", "क"], ["z", "ज"], ["x", "क्स"]];
  const VOW = [["aa", "आ", "ा"], ["ai", "ऐ", "ै"], ["au", "औ", "ौ"], ["ee", "ई", "ी"], ["oo", "ऊ", "ू"], ["a", "अ", ""], ["A", "आ", "ा"], ["i", "इ", "ि"], ["I", "ई", "ी"], ["u", "उ", "ु"], ["U", "ऊ", "ू"], ["e", "ए", "े"], ["o", "ओ", "ो"]];
  const HAL = "्";
  function word(w) {
    const lw = w.toLowerCase();
    if (DICT[lw]) return DICT[lw];
    let out = "", i = 0, prevCons = false;
    const take = list => { for (const it of list) if (w.startsWith(it[0], i)) return it; for (const it of list) if (w.toLowerCase().startsWith(it[0].toLowerCase(), i) && it[0] === it[0].toLowerCase()) return it; return null; };
    while (i < w.length) {
      const ch = w[i];
      if (ch === "M") { out += "ं"; i++; prevCons = false; continue; }
      if (ch === "~") { out += "ँ"; i++; prevCons = false; continue; }
      const c = take(CONS);
      if (c) { if (prevCons) out += HAL; out += c[1]; i += c[0].length; prevCons = true; continue; }
      const v = take(VOW);
      if (v) {
        let vv = v; i += v[0].length;
        const atEnd = i >= w.length;
        if (atEnd && prevCons && v[0] === "i") vv = ["i", "ई", "ी"];     // word-final i is usually ी (तिमी, कसरी, नेपाली)
        out += prevCons ? vv[2] : vv[1]; prevCons = false; continue;
      }
      out += ch; i++; prevCons = false;
    }
    return out;
  }
  const KEEP = w => /\d|@|\/|^https?|^www\./i.test(w) || (w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w));
  const DELIM = /[\s.,!?;:।'"()\-]/;

  let last = null; // {el, start, roman, dev, delim}
  function onInput(e) {
    const el = e.target; if (!on() || !el.matches?.("[data-translit]")) return;
    if (!/^insert/.test(e.inputType || "insertText")) return;
    const pos = el.selectionStart; if (pos == null || pos !== el.selectionEnd) return;
    const v = el.value, d = v[pos - 1]; if (!d || !DELIM.test(d)) return;
    const before = v.slice(0, pos - 1), m = before.match(/(\\?)([A-Za-z~]+)$/); if (!m) return;
    const raw = m[2], start = before.length - m[0].length;
    if (m[1]) { el.value = v.slice(0, start) + raw + v.slice(pos - 1); el.selectionStart = el.selectionEnd = pos - 1; return; } // \word stays English
    if (KEEP(raw)) return;
    const dev = word(raw);
    let delim = d;
    if (d === "." && !/[0-9]/.test(v[pos] || "")) delim = "।";
    el.value = v.slice(0, start) + dev + delim + v.slice(pos);
    const np = start + dev.length + delim.length; el.selectionStart = el.selectionEnd = np;
    last = { el, start, roman: raw, dev, delim, at: np };
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function onBefore(e) {
    if (!last || e.target !== last.el || e.inputType !== "deleteContentBackward") return;
    const el = last.el, pos = el.selectionStart;
    if (pos !== last.at || el.value.slice(last.start, pos) !== last.dev + last.delim) { last = null; return; }
    e.preventDefault();
    el.value = el.value.slice(0, last.start) + last.roman + el.value.slice(pos);
    el.selectionStart = el.selectionEnd = last.start + last.roman.length;
    last = null; el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  document.addEventListener("input", e => { if (e.isTrusted) onInput(e); else if (last && e.target !== last.el) last = null; }, true);
  document.addEventListener("beforeinput", onBefore, true);
  document.addEventListener("keydown", e => { if (e.key === "Backspace" && last && e.target === last.el && !e.isComposing) { const fake = { target: e.target, inputType: "deleteContentBackward", preventDefault: () => e.preventDefault() }; onBefore(fake); } }, true);

  function chip(host, cls) {
    if (!host || host.querySelector(".tl-chip")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "tl-chip " + (cls || "");
    const paint = () => { b.textContent = on() ? "अ नेपाली" : "A English"; b.classList.toggle("on", on()); b.title = on() ? "रोमनमा टाइप गर्दा नेपालीमा बदलिन्छ" : "जस्तो टाइप गर्‍यो त्यस्तै"; };
    b.onclick = () => { localStorage.setItem(KEY, on() ? "0" : "1"); document.querySelectorAll(".tl-chip").forEach(x => x._paint?.()); window.MeroApp?.toast?.(on() ? "रोमनबाट नेपाली: खुला। Space थिच्दा शब्द नेपालीमा बदलिन्छ।" : "रोमनबाट नेपाली: बन्द।"); };
    b._paint = paint; paint(); host.prepend(b);
  }
  function mark() {
    ["#entryTitle", "#entryContent", "#grat1", "#grat2", "#grat3", "#exNote"].forEach(s => document.querySelector(s)?.setAttribute("data-translit", ""));
    document.querySelectorAll(".fr-chat textarea, .fr-chat input[type=text], #frChatInput, .fr-comment input, .fr-comment textarea").forEach(el => el.setAttribute("data-translit", ""));
    chip(document.querySelector("#editorDialog .ft-chips"), "wt-keep");
  }
  window.MeroTranslit = { word, isOn: on };
  function boot() { mark(); new MutationObserver(() => mark()).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
